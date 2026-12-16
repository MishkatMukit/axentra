"use client";

import { CreateHabitSchema, type Habit, HABIT_CATEGORIES, type HabitCategory, TIME_BLOCKS, type TimeBlock, TRACKING_MODES, type TrackingMode, UpdateHabitSchema } from "@axentra/contracts";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { useCreateHabit, useUpdateHabit } from "./api";

const MODE_LABEL: Record<TrackingMode, string> = { BINARY: "Done / not done", COUNT: "Count", DURATION_MINUTES: "Minutes", TIME_BLOCKS: "Time blocks" };
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

// Checkbox groups are easier as plain state; the shared contract still validates before sending.
// Pass `habit` to edit it: the tracking mode is fixed after creation, so that field is locked.
export function CreateHabit({ habit, onDone }: { habit?: Habit; onDone: () => void }) {
  const created = useCreateHabit();
  const updated = useUpdateHabit(habit?.id ?? "");
  const create = habit ? updated : created;
  const [name, setName] = useState(habit?.name ?? "");
  const [category, setCategory] = useState<HabitCategory>(habit?.category ?? "CAREER");
  const [trackingMode, setMode] = useState<TrackingMode>(habit?.trackingMode ?? "BINARY");
  const [targetValue, setTarget] = useState(habit?.targetValue ?? 1);
  const [unitLabel, setUnit] = useState(habit?.unitLabel ?? "");
  const [targetTimeBlocks, setBlocks] = useState<TimeBlock[]>(habit?.targetTimeBlocks ?? []);
  const [scheduledWeekdays, setDays] = useState(habit?.scheduledWeekdays ?? [1, 2, 3, 4, 5, 6, 7]);
  const [contributesToCareer, setCareer] = useState(habit?.contributesToCareer ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input = { name, category, trackingMode, targetValue, unitLabel: unitLabel || null, targetTimeBlocks, scheduledWeekdays, contributesToCareer };
    const { trackingMode: _locked, ...changes } = input;
    const parsed = habit ? UpdateHabitSchema.safeParse(changes) : CreateHabitSchema.safeParse(input);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    if (habit) updated.mutate(changes, { onSuccess: onDone });
    else created.mutate(input, { onSuccess: onDone });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <TextField label="Name" placeholder="Solve 2 LeetCode problems" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Category" value={category} onChange={(e) => setCategory(e.target.value as HabitCategory)}>
          {HABIT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c[0] + c.slice(1).toLowerCase()}
            </option>
          ))}
        </SelectField>
        <SelectField label="Track as" disabled={Boolean(habit)} value={trackingMode} onChange={(e) => setMode(e.target.value as TrackingMode)}>
          {TRACKING_MODES.map((m) => (
            <option key={m} value={m}>
              {MODE_LABEL[m]}
            </option>
          ))}
        </SelectField>
        {(trackingMode === "COUNT" || trackingMode === "DURATION_MINUTES") && (
          <TextField
            label={trackingMode === "COUNT" ? "Daily target" : "Daily minutes"}
            type="number"
            min={1}
            value={targetValue}
            onChange={(e) => setTarget(Number(e.target.value))}
            error={errors.targetValue}
          />
        )}
        {trackingMode === "COUNT" && <TextField label="Unit" placeholder="problems" value={unitLabel} onChange={(e) => setUnit(e.target.value)} />}
      </div>

      {trackingMode === "TIME_BLOCKS" && (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-[13px] font-medium">Time blocks</legend>
          <div className="flex flex-wrap gap-3">
            {TIME_BLOCKS.map((b) => (
              <label key={b} className="flex items-center gap-1.5 text-[13px]">
                <input type="checkbox" checked={targetTimeBlocks.includes(b)} onChange={() => setBlocks(toggle(targetTimeBlocks, b))} />
                {b[0] + b.slice(1).toLowerCase()}
              </label>
            ))}
          </div>
          {errors.targetTimeBlocks && <p className="text-[13px] text-status-danger">{errors.targetTimeBlocks}</p>}
        </fieldset>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="text-[13px] font-medium">Scheduled days</legend>
        <div className="flex flex-wrap gap-3">
          {WEEKDAYS.map((d, i) => (
            <label key={d} className="flex items-center gap-1.5 text-[13px]">
              <input type="checkbox" checked={scheduledWeekdays.includes(i + 1)} onChange={() => setDays(toggle(scheduledWeekdays, i + 1))} />
              {d}
            </label>
          ))}
        </div>
        {(errors.scheduledWeekdays || errors.weeklyTargetDays) && (
          <p className="text-[13px] text-status-danger">{errors.scheduledWeekdays ?? errors.weeklyTargetDays}</p>
        )}
      </fieldset>

      <label className="flex items-center gap-2 text-[13px]">
        <input type="checkbox" checked={contributesToCareer} onChange={(e) => setCareer(e.target.checked)} />
        Counts toward career readiness
      </label>

      {create.isError && (
        <p role="alert" className="text-[13px] text-status-danger">
          {create.error.message}
        </p>
      )}
      <Button type="submit" className="self-start" disabled={create.isPending}>
        {create.isPending ? "Saving…" : habit ? "Save changes" : "Add habit"}
      </Button>
    </form>
  );
}
