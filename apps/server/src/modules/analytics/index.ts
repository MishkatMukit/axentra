import { analyticsRepository } from "./analytics.repository.js";
import { skillSlug } from "./skillSlug.js";

export { skillSlug };

export const analyticsFacade = {
  // shortcut: every new tag gets category "uncategorized"; classify tags when the weak-spot dashboard (M5) needs categories
  upsertSkillTags: async (names: string[]) => {
    const bySlug = new Map(names.map((n) => [skillSlug(n), n.trim()] as const).filter(([slug]) => slug));
    await analyticsRepository.createSkillTags([...bySlug].map(([slug, displayName]) => ({ slug, displayName, category: "uncategorized" })));
    return [...bySlug.keys()];
  },
  // shortcut: returns [] until M5 adds UserSkillMastery; generic prep falls back to default tracks
  async getWeakestSkillTags(_userId: string, _limit = 5): Promise<string[]> {
    return [];
  },
};
