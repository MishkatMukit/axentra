import { DateTime } from "luxon";
import { profileFacade } from "../profile/index.js";
import { habitsRepository } from "./habits.repository.js";
import { resolveLocalDate } from "./localDate.js";

// Public facade: analytics reads local date and career habit window only through here
export const habitsFacade = {
  async getLocalToday(userId: string, at = new Date()): Promise<string> {
    const prefs = await profileFacade.getSchedulePreferences(userId);
    return resolveLocalDate(at, prefs);
  },
  async getCareerHabitWindow(userId: string, windowDays: number, at = new Date()) {
    const prefs = await profileFacade.getSchedulePreferences(userId);
    const today = resolveLocalDate(at, prefs);
    const from = DateTime.fromISO(today, { zone: "utc" }).minus({ days: windowDays - 1 }).toISODate()!;
    const [activeHabits, rollups] = await Promise.all([habitsRepository.listActive(userId), habitsRepository.rollupsBetween(userId, from, today)]);

    return {
      today,
      from,
      habits: activeHabits
        .filter((h) => h.contributesToCareer)
        .map((h) => ({
          id: h.id,
          scheduledWeekdays: h.scheduledWeekdays,
          createdDate: resolveLocalDate(h.createdAt, prefs),
        })),
      rollups: rollups.map((r) => ({
        habitId: r.habitId,
        localDate: r.localDate.toISOString().slice(0, 10),
        completionRatio: r.completionRatio,
      })),
    };
  },
};
