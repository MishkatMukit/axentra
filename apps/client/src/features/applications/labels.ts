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

// Status tokens (globals.css), shared by the table, Kanban and funnel. Text always accompanies color.
export const STATUS_TONE: Record<JobStatus, string> = {
  SAVED: "text-status-neutral bg-status-neutral/10",
  APPLIED: "text-status-info bg-status-info/10",
  SCREENING: "text-status-info bg-status-info/10",
  OA_ASSIGNMENT: "text-status-warning bg-status-warning/10",
  TECHNICAL_INTERVIEW: "text-status-warning bg-status-warning/10",
  FINAL_INTERVIEW: "text-status-warning bg-status-warning/10",
  OFFER: "text-status-success bg-status-success/10",
  REJECTED: "text-status-danger bg-status-danger/10",
  WITHDRAWN: "text-status-neutral bg-status-neutral/10",
  GHOSTED: "text-status-neutral bg-status-neutral/10",
};

export const JOB_TYPE_LABEL: Record<JobType, string> = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  INTERNSHIP: "Internship",
  CONTRACT: "Contract",
  FREELANCE: "Freelance",
};

export const WORK_MODE_LABEL: Record<WorkMode, string> = { REMOTE: "Remote", HYBRID: "Hybrid", ONSITE: "On-site" };
