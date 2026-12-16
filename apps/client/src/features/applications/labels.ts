import type { JobStatus, JobType, WorkMode } from "@axentra/contracts";

export const STATUS_LABEL: Record<JobStatus, string> = {
  SAVED: "Saved",
  APPLIED: "Applied",
  SCREENING: "Screening",
  OA_ASSIGNMENT: "Assessment",
  TECHNICAL_INTERVIEW: "Technical",
  FINAL_INTERVIEW: "Final round",
  OFFER: "Offer",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  GHOSTED: "Ghosted",
};

export const STATUS_DOT: Record<JobStatus, string> = {
  SAVED: "bg-status-neutral",
  APPLIED: "bg-status-info",
  SCREENING: "bg-status-info",
  OA_ASSIGNMENT: "bg-status-warning",
  TECHNICAL_INTERVIEW: "bg-status-warning",
  FINAL_INTERVIEW: "bg-status-warning",
  OFFER: "bg-mint-500",
  REJECTED: "bg-status-danger",
  WITHDRAWN: "bg-status-neutral",
  GHOSTED: "bg-status-neutral",
};

// Status tokens (globals.css), shared by the table, Kanban and funnel. Text always accompanies color.
export const STATUS_TONE: Record<JobStatus, string> = {
  SAVED: "border border-border bg-surface-muted text-status-neutral",
  APPLIED: "border border-status-info/25 bg-status-info/10 text-status-info",
  SCREENING: "border border-status-info/25 bg-status-info/10 text-status-info",
  OA_ASSIGNMENT: "border border-status-warning/25 bg-status-warning/10 text-status-warning",
  TECHNICAL_INTERVIEW: "border border-status-warning/25 bg-status-warning/10 text-status-warning",
  FINAL_INTERVIEW: "border border-status-warning/25 bg-status-warning/10 text-status-warning",
  OFFER: "border border-mint-700/25 bg-mint-500/12 text-mint-700",
  REJECTED: "border border-status-danger/25 bg-status-danger/10 text-status-danger",
  WITHDRAWN: "border border-border bg-surface-muted text-status-neutral",
  GHOSTED: "border border-border bg-surface-muted text-status-neutral",
};

export const JOB_TYPE_LABEL: Record<JobType, string> = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  INTERNSHIP: "Internship",
  CONTRACT: "Contract",
  FREELANCE: "Freelance",
};

export const WORK_MODE_LABEL: Record<WorkMode, string> = { REMOTE: "Remote", HYBRID: "Hybrid", ONSITE: "On-site" };
