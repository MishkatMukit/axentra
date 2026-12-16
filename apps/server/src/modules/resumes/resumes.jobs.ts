import type { ResumeJson } from "@axentra/contracts";
import { llm } from "../../infrastructure/ai/index.js";
import { TAILOR_CV_PROMPT } from "../../infrastructure/ai/prompts/tailorCv.js";
import { pdfRenderer } from "../../infrastructure/pdf/index.js";
import { storage } from "../../infrastructure/storage/index.js";
import type { JobData } from "../../shared/event-bus.js";
import type { JobHandlers } from "../../shared/jobs.js";
import { applicationsFacade } from "../applications/index.js";
import { resumesRepository } from "./resumes.repository.js";
import { groundTailorResult, TailorLlmOutputSchema } from "./tailor.js";

export const resumesJobs: JobHandlers = {
  // Safe to retry: a built version is skipped, and the upload overwrites the same key
  "resumes.compile_pdf": {
    async run({ userId, versionId }: JobData<"resume.version_created">, log) {
      const version = await resumesRepository.findVersion(userId, versionId);
      if (!version) return log.info("version gone, nothing to build");
      if (version.pdfObjectKey) return log.info("PDF already built");

      const buffer = await pdfRenderer.renderResumePdf(version.structuredJson as ResumeJson, version.templateKey);
      const { storageKey, bytes } = await storage.uploadBuffer({
        key: `axentra/${userId}/resumes/${versionId}.pdf`,
        buffer,
        assetKind: "DOCUMENT",
        mimeType: "application/pdf",
      });
      await resumesRepository.setPdfKey(versionId, storageKey);
      log.info({ bytes }, "resume PDF built");
    },
  },

  "resumes.run_tailor": {
    async run({ userId, runId }: JobData<"resume.tailor_requested">, log) {
      const run = await resumesRepository.findTailorRunWithSource(userId, runId);
      if (!run || run.status !== "PENDING") return log.info("tailor run missing or already finished");

      const job = await applicationsFacade.getJobContext(userId, run.jobApplicationId);
      if (!job || (!job.parsedJd && !job.jobDescriptionRaw)) {
        await resumesRepository.failTailorRun(userId, runId, "Application or job description is no longer available");
        return log.warn("application or JD missing, marked tailor run failed");
      }

      const sourceCv = run.sourceVersion.structuredJson as ResumeJson;
      const raw = await llm.generateStructured({
        promptVersion: TAILOR_CV_PROMPT.version,
        systemPrompt: TAILOR_CV_PROMPT.system,
        userPayload: {
          resume: sourceCv,
          job: {
            companyName: job.companyName,
            position: job.position,
            parsedJd: job.parsedJd,
            // Fallback when JD parsing has not finished yet
            jobDescriptionRaw: job.parsedJd ? null : job.jobDescriptionRaw,
          },
        },
        outputSchema: TailorLlmOutputSchema,
        userId,
        module: "resumes",
        operation: "tailor_cv",
      });

      const grounded = groundTailorResult(sourceCv, raw);
      await resumesRepository.completeTailorRun(userId, runId, grounded);
      log.info({ bullets: grounded.proposedDiff.bullets.length, missing: grounded.missingKeywords.length }, "tailor run completed");
    },
    async onFinalFailure({ userId, runId }: JobData<"resume.tailor_requested">, errorMessage) {
      await resumesRepository.failTailorRun(userId, runId, errorMessage);
    },
  },
};
