import type { ParsedJd } from "@axentra/contracts";
import { resumesFacade } from "../resumes/index.js";
import { applicationsRepository } from "./applications.repository.js";

// Public facade (spec section 5.3 & 5.4): other modules read application context only through here
export const applicationsFacade = {
  async getJobContext(userId: string, applicationId: string) {
    const row = await applicationsRepository.findJobContext(userId, applicationId);
    if (!row) return null;
    return {
      id: row.id,
      companyName: row.companyName,
      position: row.position,
      jobDescriptionRaw: row.jobDescriptionRaw,
      parsedJd: (row.parsedJdJson as ParsedJd | null) ?? null,
    };
  },
  async getPrepContext(userId: string, applicationId: string) {
    const [job, missingKeywords] = await Promise.all([
      this.getJobContext(userId, applicationId),
      resumesFacade.getLatestMissingKeywords(userId, applicationId),
    ]);
    if (!job) return null;
    return { ...job, missingKeywords };
  },
  linkResumeVersion(userId: string, applicationId: string, resumeVersionId: string) {
    return applicationsRepository.linkResumeVersion(userId, applicationId, resumeVersionId);
  },
};
