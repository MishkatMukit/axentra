import type { Application, JobStatus } from "@axentra/contracts";
import { escapeCsvCell } from "@/features/analytics/format";
import { JOB_TYPE_LABEL, STATUS_LABEL, WORK_MODE_LABEL } from "./labels";

export const formatRelativeDays = (isoDate: string, now = new Date()): string => {
  const target = new Date(`${isoDate}T00:00:00Z`);
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.round((todayUtc - target.getTime()) / 86_400_000);

  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  const weeks = Math.floor(diffDays / 7);
  if (diffDays < 30) return `${weeks} ${weeks === 1 ? "week" : "weeks"} ago`;
  const months = Math.floor(diffDays / 30);
  return `${months} ${months === 1 ? "month" : "months"} ago`;
};

export const formatShortDate = (isoDate: string): string =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export const computeStatusCounts = (apps: Application[], totalFallback: number): Record<"" | JobStatus, number> => {
  const counts: Record<"" | JobStatus, number> = {
    "": Math.max(totalFallback, apps.length),
    SAVED: 0,
    APPLIED: 0,
    SCREENING: 0,
    OA_ASSIGNMENT: 0,
    TECHNICAL_INTERVIEW: 0,
    FINAL_INTERVIEW: 0,
    OFFER: 0,
    REJECTED: 0,
    WITHDRAWN: 0,
    GHOSTED: 0,
  };
  for (const app of apps) counts[app.status] += 1;
  return counts;
};

export const buildApplicationsCsv = (items: Application[]): string => {
  const header = ["Company", "Position", "Status", "Applied Date", "Job Type", "Work Mode", "Location", "Salary", "Has JD"];
  const rows = items.map((a) => [
    a.companyName,
    a.position,
    STATUS_LABEL[a.status],
    a.appliedDate,
    JOB_TYPE_LABEL[a.jobType],
    WORK_MODE_LABEL[a.workMode],
    a.location,
    a.salaryRange ?? "",
    a.hasJobDescription ? "Yes" : "No",
  ]);
  return [header, ...rows].map((r) => r.map(escapeCsvCell).join(",")).join("\r\n") + "\r\n";
};
