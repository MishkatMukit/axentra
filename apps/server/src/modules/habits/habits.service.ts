import { CreateHabitSchema, type CreateHabitInput, type Habit, type TimeBlock, type UpdateHabitInput } from "@axentra/contracts";
import httpStatus from "http-status";
import { AppError } from "../../shared/errors.js";
import { type HabitRow, habitsRepository } from "./habits.repository.js";

const notFound = () => new AppError("Habit not found", httpStatus.NOT_FOUND);

export const toHabit = (row: HabitRow): Habit => ({
  id: row.id,
  name: row.name,
  category: row.category as Habit["category"],
  contributesToCareer: row.contributesToCareer,
  trackingMode: row.trackingMode,
  targetValue: row.targetValue,
  unitLabel: row.unitLabel,
  targetTimeBlocks: row.targetTimeBlocks as TimeBlock[],
  scheduledWeekdays: row.scheduledWeekdays,
  weeklyTargetDays: row.weeklyTargetDays,
  isArchived: row.isArchived,
  createdAt: row.createdAt.toISOString(),
});

const create = async (userId: string, input: CreateHabitInput): Promise<Habit> => toHabit(await habitsRepository.create(userId, input));

const list = async (userId: string): Promise<Habit[]> => (await habitsRepository.listActive(userId)).map(toHabit);

const update = async (userId: string, id: string, patch: UpdateHabitInput): Promise<Habit> => {
  const current = await habitsRepository.findOwned(userId, id);
  if (!current) throw notFound();
  // Re-run the create rules on the merged habit so cross-field checks (blocks, weekly goal) still hold
  const { trackingMode: _mode, ...merged } = CreateHabitSchema.parse({ ...toHabit(current), ...patch });
  if (!(await habitsRepository.update(userId, id, merged))) throw notFound();
  return toHabit((await habitsRepository.findOwned(userId, id))!);
};

const archive = async (userId: string, id: string): Promise<void> => {
  if (!(await habitsRepository.archive(userId, id))) throw notFound();
};

export const habitsService = { create, list, update, archive };
