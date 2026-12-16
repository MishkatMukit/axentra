import { type ApproveTailorRunInput, type ProposedTailorDiff, type ResumeJson, ResumeJsonSchema, type TailorBulletDiff } from "@axentra/contracts";
import { z } from "zod";

export const TailorLlmOutputSchema = z.object({
  extractedJdKeywords: z.array(z.string()),
  missingKeywords: z.array(z.string()),
  estimatedAtsBefore: z.number().int().min(0).max(100),
  estimatedAtsAfter: z.number().int().min(0).max(100),
  summarySuggestion: z
    .object({
      proposedText: z.string(),
      matchedJdKeywords: z.array(z.string()),
      rationale: z.string(),
    })
    .nullable(),
  bulletSuggestions: z.array(
    z.object({
      bulletId: z.string(),
      proposedText: z.string(),
      matchedJdKeywords: z.array(z.string()),
      rationale: z.string(),
    }),
  ),
});

export type TailorLlmOutput = z.infer<typeof TailorLlmOutputSchema>;

const uniqueTrimmed = (items: string[]): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const val = raw.trim();
    const key = val.toLowerCase();
    if (!val || seen.has(key)) continue;
    seen.add(key);
    out.push(val);
  }
  return out;
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Boundaries include + and # so "C" does not false-match inside "C++" or "C#"
export const containsTerm = (haystack: string, term: string): boolean => {
  const clean = term.trim();
  if (!clean) return false;
  return new RegExp(`(?:^|[^a-z0-9+#])${escapeRegex(clean)}(?=$|[^a-z0-9+#])`, "i").test(haystack);
};

const resumeText = (cv: ResumeJson): string =>
  [
    cv.summary,
    ...cv.skills.flatMap((s) => [s.category, ...s.items]),
    ...cv.experience.flatMap((e) => [e.company, e.role, ...e.bullets.map((b) => b.text)]),
    ...cv.projects.flatMap((p) => [p.name, ...p.techStack, ...p.bullets.map((b) => b.text)]),
    ...cv.education.flatMap((e) => [e.institution, e.degree]),
  ].join("\n");

/** Resolves LLM diffs against the source CV and strips suggestions that inject unowned missing skills. */
export const groundTailorResult = (cv: ResumeJson, raw: TailorLlmOutput) => {
  const extractedJdKeywords = uniqueTrimmed(raw.extractedJdKeywords);
  const missingKeywords = uniqueTrimmed(raw.missingKeywords);
  const sourceText = resumeText(cv);
  const absentMissing = missingKeywords.filter((kw) => !containsTerm(sourceText, kw));
  const absentSet = new Set(absentMissing.map((k) => k.toLowerCase()));
  const introducesAbsentSkill = (text: string) => absentMissing.some((kw) => containsTerm(text, kw));

  const bulletMap = new Map<string, { section: "experience" | "projects"; parentLabel: string; originalText: string }>();
  for (const exp of cv.experience) {
    for (const b of exp.bullets) {
      bulletMap.set(b.bulletId, { section: "experience", parentLabel: `${exp.company} — ${exp.role}`, originalText: b.text });
    }
  }
  for (const proj of cv.projects) {
    for (const b of proj.bullets) {
      bulletMap.set(b.bulletId, { section: "projects", parentLabel: proj.name, originalText: b.text });
    }
  }

  const seenBullets = new Set<string>();
  const bullets: TailorBulletDiff[] = [];
  for (const item of raw.bulletSuggestions) {
    if (seenBullets.has(item.bulletId)) continue;
    const source = bulletMap.get(item.bulletId);
    const proposedText = item.proposedText.trim();
    if (!source || !proposedText || proposedText.length > 500) continue;
    if (proposedText === source.originalText.trim() || introducesAbsentSkill(proposedText)) continue;
    seenBullets.add(item.bulletId);
    bullets.push({
      bulletId: item.bulletId,
      section: source.section,
      parentLabel: source.parentLabel,
      originalText: source.originalText,
      proposedText,
      matchedJdKeywords: uniqueTrimmed(item.matchedJdKeywords).filter((k) => !absentSet.has(k.toLowerCase())),
      rationale: item.rationale.trim(),
    });
  }

  let summary: ProposedTailorDiff["summary"] = null;
  if (raw.summarySuggestion) {
    const proposedSummary = raw.summarySuggestion.proposedText.trim();
    if (proposedSummary && proposedSummary.length <= 1500 && proposedSummary !== cv.summary.trim() && !introducesAbsentSkill(proposedSummary)) {
      summary = {
        originalText: cv.summary,
        proposedText: proposedSummary,
        matchedJdKeywords: uniqueTrimmed(raw.summarySuggestion.matchedJdKeywords).filter((k) => !absentSet.has(k.toLowerCase())),
        rationale: raw.summarySuggestion.rationale.trim(),
      };
    }
  }

  const estimatedAtsBefore = raw.estimatedAtsBefore;
  const estimatedAtsAfter = Math.max(estimatedAtsBefore, raw.estimatedAtsAfter);
  const proposedDiff: ProposedTailorDiff = { summary, bullets };

  return { extractedJdKeywords, missingKeywords, proposedDiff, estimatedAtsBefore, estimatedAtsAfter };
};

/** Applies accepted or edited diff choices onto a cloned ResumeJson and validates against the canonical schema. */
export const applyTailorDiff = (sourceCv: ResumeJson, diff: ProposedTailorDiff, approval: ApproveTailorRunInput): ResumeJson => {
  const proposedBulletIds = new Set(diff.bullets.map((b) => b.bulletId));
  const acceptedBullets = new Map<string, string>();
  for (const decision of approval.bullets) {
    if (!proposedBulletIds.has(decision.bulletId) || decision.action === "REJECT") continue;
    const suggested = diff.bullets.find((b) => b.bulletId === decision.bulletId)!;
    acceptedBullets.set(decision.bulletId, decision.action === "EDIT" ? decision.editedText! : suggested.proposedText);
  }

  let nextSummary = sourceCv.summary;
  if (diff.summary && approval.summary && approval.summary.action !== "REJECT") {
    nextSummary = approval.summary.action === "EDIT" ? approval.summary.editedText! : diff.summary.proposedText;
  }

  return ResumeJsonSchema.parse({
    ...sourceCv,
    summary: nextSummary,
    experience: sourceCv.experience.map((exp) => ({
      ...exp,
      bullets: exp.bullets.map((b) => ({ ...b, text: acceptedBullets.get(b.bulletId) ?? b.text })),
    })),
    projects: sourceCv.projects.map((proj) => ({
      ...proj,
      bullets: proj.bullets.map((b) => ({ ...b, text: acceptedBullets.get(b.bulletId) ?? b.text })),
    })),
  });
};
