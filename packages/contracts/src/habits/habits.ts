import { z } from "zod";

export const TRACKING_MODES = ["BINARY", "COUNT", "DURATION_MINUTES", "TIME_BLOCKS"] as const;
export const TIME_BLOCKS = ["MORNING", "AFTERNOON", "EVENING", "NIGHT"] as const;
export const HABIT_CATEGORIES = ["CAREER", "STUDY", "HEALTH", "MINDSET"] as const;
export const DAY_STATUSES = ["MISSED", "PARTIAL", "COMPLETED", "SKIPPED_REST_DAY"] as const;

export const TrackingModeSchema = z.enum(TRACKING_MODES);
export const TimeBlockSchema = z.enum(TIME_BLOCKS);
export const HabitCategorySchema = z.enum(HABIT_CATEGORIES);
export const DayStatusSchema = z.enum(DAY_STATUSES);

const HabitFieldsSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  category: HabitCategorySchema,
  contributesToCareer: z.boolean().default(true),
  trackingMode: TrackingModeSchema,
  targetValue: z.number().int().min(1, "Target must be at least 1").max(1440).default(1),
  unitLabel: z.string().trim().max(20).nullish(),
  targetTimeBlocks: z.array(TimeBlockSchema).default([]),
  scheduledWeekdays: z.array(z.number().int().min(1).max(7)).min(1, "Pick at least one day").default([1, 2, 3, 4, 5, 6, 7]),
  // Defaults to min(6, scheduled days) in normalizeHabit
  weeklyTargetDays: z.number().int().min(1).max(7).optional(),
});

// Mode-specific rules (spec section 5.6), applied to both create and the merged result of an update
export const normalizeHabit = <T extends z.infer<typeof HabitFieldsSchema>>(habit: T, ctx: z.RefinementCtx) => {
  const scheduledWeekdays = [...new Set(habit.scheduledWeekdays)].sort((a, b) => a - b);
  const targetTimeBlocks = [...new Set(habit.targetTimeBlocks)];
  if (habit.trackingMode === "TIME_BLOCKS" && targetTimeBlocks.length === 0) {
    ctx.addIssue({ code: "custom", path: ["targetTimeBlocks"], message: "At least one time block is required" });
  }
  const weeklyTargetDays = habit.weeklyTargetDays ?? Math.min(6, scheduledWeekdays.length);
  if (weeklyTargetDays > scheduledWeekdays.length) {
    ctx.addIssue({ code: "custom", path: ["weeklyTargetDays"], message: "Weekly goal cannot exceed the scheduled days" });
  }
  return {
    ...habit,
    scheduledWeekdays,
    weeklyTargetDays,
    // Fields that don't apply to a mode are normalized so the rollup formulas see consistent targets
    targetValue: habit.trackingMode === "BINARY" ? 1 : habit.trackingMode === "TIME_BLOCKS" ? targetTimeBlocks.length : habit.targetValue,
    targetTimeBlocks: habit.trackingMode === "TIME_BLOCKS" ? targetTimeBlocks : [],
    unitLabel: habit.trackingMode === "DURATION_MINUTES" ? "min" : habit.trackingMode === "COUNT" ? (habit.unitLabel ?? null) : null,
  };
};

export const CreateHabitSchema = HabitFieldsSchema.transform(normalizeHabit);

// The tracking mode is fixed after creation: changing it would make past rollups meaningless
export const UpdateHabitSchema = HabitFieldsSchema.omit({ trackingMode: true }).partial();

export const HabitSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: HabitCategorySchema,
  contributesToCareer: z.boolean(),
  trackingMode: TrackingModeSchema,
  targetValue: z.number(),
  unitLabel: z.string().nullable(),
  targetTimeBlocks: z.array(TimeBlockSchema),
  scheduledWeekdays: z.array(z.number()),
  weeklyTargetDays: z.number(),
  isArchived: z.boolean(),
  createdAt: z.string(),
});

export type TrackingMode = z.infer<typeof TrackingModeSchema>;
export type TimeBlock = z.infer<typeof TimeBlockSchema>;
export type HabitCategory = z.infer<typeof HabitCategorySchema>;
export type DayStatus = z.infer<typeof DayStatusSchema>;
export type CreateHabitInput = z.output<typeof CreateHabitSchema>;
export type UpdateHabitInput = z.infer<typeof UpdateHabitSchema>;
export type Habit = z.infer<typeof HabitSchema>;

// valueDelta applies to COUNT / DURATION_MINUTES; timeBlock is required for TIME_BLOCKS (checked against the habit)
export const CreateCheckInSchema = z.object({
  valueDelta: z.number().int().min(1).max(1440).default(1),
  timeBlock: TimeBlockSchema.optional(),
  note: z.string().trim().max(280).optional(),
});

export const CheckInSchema = z.object({
  id: z.string(),
  habitId: z.string(),
  localDate: z.string(),
  occurredAt: z.string(),
  valueDelta: z.number(),
  timeBlock: TimeBlockSchema.nullable(),
  note: z.string().nullable(),
});

export const RollupSchema = z.object({
  habitId: z.string(),
  localDate: z.string(),
  achievedValue: z.number(),
  targetValueSnapshot: z.number(),
  completedTimeBlocks: z.array(TimeBlockSchema),
  completionRatio: z.number(),
  status: DayStatusSchema,
});

export const CheckInResultSchema = z.object({ checkIn: CheckInSchema.nullable(), rollup: RollupSchema });

export type CreateCheckInInput = z.infer<typeof CreateCheckInSchema>;
export type CheckIn = z.infer<typeof CheckInSchema>;
export type Rollup = z.infer<typeof RollupSchema>;
export type CheckInResult = z.infer<typeof CheckInResultSchema>;

export const TodayHabitSchema = z.object({
  habit: HabitSchema,
  scheduledToday: z.boolean(),
  rollup: RollupSchema.nullable(),
  checkIns: z.array(CheckInSchema), // oldest first: the intraday timeline
});

export const TodaySchema = z.object({ localDate: z.string(), habits: z.array(TodayHabitSchema) });

export type TodayHabit = z.infer<typeof TodayHabitSchema>;
export type Today = z.infer<typeof TodaySchema>;

// Up to 12 weeks of rollups (spec section 5.6); both ends inclusive, defaults to the 12 weeks ending today
export const MATRIX_MAX_DAYS = 84;
export const MatrixQuerySchema = z
  .object({ from: z.iso.date().optional(), to: z.iso.date().optional() })
  .refine((q) => !q.from || !q.to || q.from <= q.to, "from must not be after to");

export const MatrixHabitSchema = z.object({
  habit: HabitSchema,
  // null = a future day or a day before the habit existed
  days: z.array(z.object({ date: z.string(), status: DayStatusSchema.nullable(), ratio: z.number() })),
  currentStreak: z.number(),
  longestStreak: z.number(),
  weeks: z.array(z.object({ weekStart: z.string(), completedDays: z.number(), targetDays: z.number(), met: z.boolean() })),
});

export const MatrixSchema = z.object({ from: z.string(), to: z.string(), today: z.string(), habits: z.array(MatrixHabitSchema) });

export type MatrixQuery = z.infer<typeof MatrixQuerySchema>;
export type MatrixHabit = z.infer<typeof MatrixHabitSchema>;
export type Matrix = z.infer<typeof MatrixSchema>;
