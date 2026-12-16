import { type ResumeJson, ResumeJsonSchema } from "@axentra/contracts";

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;

export const parseImportedResume = (
  fileName: string,
  rawText: string,
): { title: string; structuredJson: ResumeJson } => {
  const trimmed = rawText.trim();
  if (!trimmed) throw new Error("The selected file is empty.");

  const baseTitle = fileName.replace(/\.[^.]+$/, "").trim().slice(0, 80) || "Imported CV";

  if (fileName.toLowerCase().endsWith(".json")) {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(trimmed);
    } catch {
      throw new Error("Invalid JSON file.");
    }
    const check = ResumeJsonSchema.safeParse(parsedJson);
    if (!check.success) {
      const firstIssue = check.error.issues[0];
      throw new Error(firstIssue ? `Invalid CV JSON (${firstIssue.path.join(".") || "root"}: ${firstIssue.message})` : "JSON does not match ResumeJsonSchema.");
    }
    return {
      title: check.data.basics.fullName.slice(0, 80) || baseTitle,
      structuredJson: check.data,
    };
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const firstHeading = (lines[0] ?? baseTitle).replace(/^#+\s*/, "").slice(0, 120) || baseTitle;
  const emailMatch = trimmed.match(EMAIL_RE)?.[0] ?? "";

  const bulletLines = lines
    .filter((l) => /^[-*•]\s+/.test(l))
    .map((l) => l.replace(/^[-*•]\s+/, "").trim())
    .filter((l) => l.length > 0)
    .slice(0, 12);

  const summarySource = lines
    .filter((l) => !/^[-*•]\s+/.test(l))
    .slice(1)
    .join(" ")
    .slice(0, 1500);

  const structuredJson = ResumeJsonSchema.parse({
    basics: {
      fullName: firstHeading,
      email: emailMatch,
      phone: "",
      location: "",
      links: [],
    },
    summary: summarySource || (bulletLines.length === 0 ? trimmed.slice(0, 1500) : ""),
    skills: [],
    experience:
      bulletLines.length > 0
        ? [
            {
              id: crypto.randomUUID(),
              company: "Imported Experience",
              role: "Experience",
              startDate: "2024-01",
              endDate: "Present",
              bullets: bulletLines.map((text) => ({
                bulletId: crypto.randomUUID(),
                text: text.slice(0, 500),
              })),
            },
          ]
        : [],
    projects: [],
    education: [],
  });

  return { title: baseTitle, structuredJson };
};
