import { ParsedJdSchema } from "@axentra/contracts";
import { llm } from "../../infrastructure/ai/index.js";
import { PARSE_JD_PROMPT } from "../../infrastructure/ai/prompts/parseJd.js";
import type { JobData } from "../../shared/event-bus.js";
import type { JobHandlers } from "../../shared/jobs.js";
import { analyticsFacade } from "../analytics/index.js";
import { applicationsRepository } from "./applications.repository.js";

export const applicationsJobs: JobHandlers = {
  // Safe to retry: the result is saved only if the JD is still the one that was parsed, and tags are insert-if-missing
  "applications.parse_jd": {
    async run({ userId, applicationId }: JobData<"application.jd_updated">, log) {
      const app = await applicationsRepository.findJobDescription(userId, applicationId);
      if (!app?.jobDescriptionRaw) return log.info("application gone or JD removed, nothing to parse");

      const parsed = await llm.generateStructured({
        promptVersion: PARSE_JD_PROMPT.version,
        systemPrompt: PARSE_JD_PROMPT.system,
        userPayload: { jobDescription: app.jobDescriptionRaw },
        outputSchema: ParsedJdSchema,
        userId,
        module: "applications",
        operation: "parse_jd",
      });

      if (!(await applicationsRepository.saveParsedJd(userId, applicationId, app.jobDescriptionRaw, parsed))) {
        return log.info("JD changed while parsing; the newer job parses it");
      }
      await analyticsFacade.upsertSkillTags([...parsed.requiredSkills, ...parsed.niceToHaveSkills]);
      log.info({ skills: parsed.requiredSkills.length + parsed.niceToHaveSkills.length }, "JD parsed");
    },
  },
};
