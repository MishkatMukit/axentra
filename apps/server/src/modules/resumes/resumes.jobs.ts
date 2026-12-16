import type { ResumeJson } from "@axentra/contracts";
import { pdfRenderer } from "../../infrastructure/pdf/index.js";
import { storage } from "../../infrastructure/storage/index.js";
import type { JobData } from "../../shared/event-bus.js";
import type { JobHandlers } from "../../shared/jobs.js";
import { resumesRepository } from "./resumes.repository.js";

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
};
