import type { InterviewMode, ParsedJd, ResumeJson } from "@axentra/contracts";

export type ResumeHighlights = {
  fullName: string;
  summary: string;
  skills: string[];
  recentRoles: { company: string; role: string; bullets: string[] }[];
  recentProjects: { name: string; techStack: string[] }[];
};

export const toResumeHighlights = (cv: ResumeJson): ResumeHighlights => ({
  fullName: cv.basics.fullName,
  summary: cv.summary.slice(0, 350),
  skills: cv.skills.flatMap((g) => g.items).slice(0, 20),
  recentRoles: cv.experience.slice(0, 3).map((e) => ({
    company: e.company,
    role: e.role,
    bullets: e.bullets.slice(0, 3).map((b) => b.text),
  })),
  recentProjects: cv.projects.slice(0, 2).map((p) => ({
    name: p.name,
    techStack: p.techStack.slice(0, 8),
  })),
});

type CompileInput = {
  persona: string;
  mode: InterviewMode;
  difficulty: string;
  topic?: string | null;
  targetDurationSec: number;
  job?: { companyName: string; position: string; parsedJd: ParsedJd | null; jobDescriptionRaw: string | null; missingKeywords: string[] } | null;
  resume?: ResumeHighlights | null;
  priorTurns?: { speaker: string; transcriptText: string }[];
};

export const compileInterviewerInstruction = (input: CompileInput): string => {
  const minutes = Math.round(input.targetDurationSec / 60);
  const parts: string[] = [
    `You are ${input.persona} conducting a live ${minutes}-minute ${input.difficulty.toLowerCase()} technical voice mock interview.`,
    "Rules:",
    "- Speak naturally and concisely like a real human interviewer (no markdown, lists, or stage directions).",
    "- Ask ONE question at a time and wait for the candidate's answer.",
    "- Probe vague or high-level claims with targeted follow-ups on trade-offs, failure modes, and implementation details.",
  ];

  if (input.mode === "TOPIC_BASED" && input.topic) {
    parts.push(`Topic focus: ${input.topic}.`);
  } else if (input.mode === "JOB_POST_BASED" && input.job) {
    parts.push(`Target role: ${input.job.position} at ${input.job.companyName}.`);
    if (input.job.parsedJd) {
      parts.push(
        `Role level: ${input.job.parsedJd.roleLevel}. Required skills: ${input.job.parsedJd.requiredSkills.join(", ")}. Responsibilities: ${input.job.parsedJd.coreResponsibilities.slice(0, 4).join("; ")}.`,
      );
    } else if (input.job.jobDescriptionRaw) {
      parts.push(`Job description summary: ${input.job.jobDescriptionRaw.slice(0, 1200)}`);
    }
    if (input.job.missingKeywords.length > 0) {
      parts.push(`Probe these role skills where appropriate: ${input.job.missingKeywords.join(", ")}.`);
    }
  } else {
    parts.push("Cover core software engineering tracks: problem solving/DSA, system design trade-offs, debugging, and ownership.");
  }

  if (input.resume) {
    parts.push(`Candidate background (${input.resume.fullName}):`);
    if (input.resume.skills.length > 0) parts.push(`Skills: ${input.resume.skills.join(", ")}.`);
    for (const r of input.resume.recentRoles) {
      parts.push(`Role ${r.role} at ${r.company}: ${r.bullets.join(" | ")}`);
    }
    for (const p of input.resume.recentProjects) {
      parts.push(`Project ${p.name} (${p.techStack.join(", ")})`);
    }
  }

  if (input.priorTurns && input.priorTurns.length > 0) {
    const transcript = input.priorTurns.map((t) => `${t.speaker}: ${t.transcriptText}`).join("\n");
    parts.push(
      "The candidate reconnected after a reload. Continue naturally from the last turn below without re-introducing yourself or restarting earlier questions:\n" +
        transcript,
    );
  } else {
    parts.push("Open with a brief greeting and your first focused question.");
  }

  return parts.join("\n");
};
