import { resumesRepository } from "./resumes.repository.js";

// Public facade: other modules read resume-derived insights only through here
export const resumesFacade = {
  getLatestMissingKeywords(userId: string, jobApplicationId: string) {
    return resumesRepository.findLatestCompletedMissingKeywords(userId, jobApplicationId);
  },
};
