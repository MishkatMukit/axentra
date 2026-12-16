import type { CheckInResult, CreateCheckInInput, CreateHabitSchema, Habit, TimeBlock, Today, UpdateHabitInput } from "@axentra/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { z } from "zod";
import { api } from "@/lib/api";

export const habitKeys = { all: ["habits"] as const, today: ["habits", "today"] as const };

export const useToday = () => useQuery({ queryKey: habitKeys.today, queryFn: () => api<Today>("/habits/today") });

export const useCreateHabit = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: z.input<typeof CreateHabitSchema>) => api<Habit>("/habits", { method: "POST", body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: habitKeys.all }),
  });
};

export const useUpdateHabit = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateHabitInput) => api<Habit>(`/habits/${id}`, { method: "PATCH", body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: habitKeys.all }),
  });
};

export const useArchiveHabit = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/habits/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: habitKeys.all }),
  });
};

// Applies a change to one habit's check-in list in the cached Today view; returns the previous cache for rollback
const useOptimisticToday = () => {
  const queryClient = useQueryClient();
  return async (habitId: string, change: (checkIns: Today["habits"][number]["checkIns"]) => Today["habits"][number]["checkIns"]) => {
    await queryClient.cancelQueries({ queryKey: habitKeys.today });
    const previous = queryClient.getQueryData<Today>(habitKeys.today);
    queryClient.setQueryData<Today>(habitKeys.today, (today) =>
      today && { ...today, habits: today.habits.map((h) => (h.habit.id === habitId ? { ...h, checkIns: change(h.checkIns) } : h)) },
    );
    return previous;
  };
};

type CheckInVars = { habitId: string; key: string } & Partial<CreateCheckInInput> & { timeBlock?: TimeBlock };

export const useCheckIn = () => {
  const queryClient = useQueryClient();
  const optimistic = useOptimisticToday();
  return useMutation({
    // The key is created by the caller once per tap, so a network retry replays instead of double counting
    mutationFn: ({ habitId, key, ...body }: CheckInVars) =>
      api<CheckInResult>(`/habits/${habitId}/check-ins`, { method: "POST", body, headers: { "Idempotency-Key": key } }),
    onMutate: async ({ habitId, key, valueDelta = 1, timeBlock }) => ({
      previous: await optimistic(habitId, (list) => [
        ...list,
        { id: `pending-${key}`, habitId, localDate: "", occurredAt: new Date().toISOString(), valueDelta, timeBlock: timeBlock ?? null, note: null },
      ]),
    }),
    onError: (_e, _v, ctx) => queryClient.setQueryData(habitKeys.today, ctx?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: habitKeys.all }),
  });
};

export const useUndoCheckIn = () => {
  const queryClient = useQueryClient();
  const optimistic = useOptimisticToday();
  return useMutation({
    mutationFn: ({ habitId, checkInId }: { habitId: string; checkInId: string }) =>
      api<CheckInResult>(`/habits/${habitId}/check-ins/${checkInId}`, { method: "DELETE" }),
    onMutate: async ({ habitId, checkInId }) => ({ previous: await optimistic(habitId, (list) => list.filter((c) => c.id !== checkInId)) }),
    onError: (_e, _v, ctx) => queryClient.setQueryData(habitKeys.today, ctx?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: habitKeys.all }),
  });
};
