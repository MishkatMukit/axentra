import type { ResumeJson } from "@axentra/contracts";
import { toResumeHighlights } from "../../infrastructure/ai/prompts/interviewSystem.js";
import { resumesRepository } from "./resumes.repository.js";

// Public facade: other modules read resume-derived insights only through here
export const resumesFacade = {
  getLatestMissingKeywords(userId: string, jobApplicationId: string) {
    return resumesRepository.findLatestCompletedMissingKeywords(userId, jobApplicationId);
  },
  async getResumeHighlights(userId: string, versionId: string) {
    const version = await resumesRepository.findVersion(userId, versionId);
    if (!version) return null;
    return toResumeHighlights(version.structuredJson as ResumeJson);
  },
};
