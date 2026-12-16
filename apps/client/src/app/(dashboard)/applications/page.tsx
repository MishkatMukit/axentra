"use client";

import { JOB_STATUSES, JOB_TYPES, type JobStatus, type JobType, WORK_MODES, type WorkMode } from "@axentra/contracts";
import { Plus } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { controlClass } from "@/components/ui/field";
import { type ListFilters, useApplications, useCreateApplication } from "@/features/applications/api";
import { ApplicationForm } from "@/features/applications/application-form";
import { EditApplication } from "@/features/applications/edit-application";
import { JOB_TYPE_LABEL, STATUS_LABEL, WORK_MODE_LABEL } from "@/features/applications/labels";
import { StatusBadge } from "@/features/applications/status-badge";
import { ViewSwitch } from "@/features/applications/view-switch";

const LIMIT = 20;
const filterClass = `h-9 w-auto text-[13px] ${controlClass}`;

export default function ApplicationsPage() {
  const [status, setStatus] = useState<JobStatus | "">("");
  const [jobType, setJobType] = useState<JobType | "">("");
  const [workMode, setWorkMode] = useState<WorkMode | "">("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDeferredValue(search.trim());

  const filters: ListFilters = { page, limit: LIMIT, status: status || undefined, jobType: jobType || undefined, workMode: workMode || undefined, q: q || undefined };
  const list = useApplications(filters);
  const create = useCreateApplication();
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Any filter change goes back to page 1
  const onFilter = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };
  const hasFilters = Boolean(status || jobType || workMode || q);
  const total = list.data?.meta.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold">Applications</h1>
        <div className="flex items-center gap-3">
          <ViewSwitch />
          <Button onClick={() => setCreating(true)}>
            <Plus aria-hidden className="size-4" /> New application
          </Button>
        </div>
      </div>

      <div role="search" className="flex flex-wrap gap-2">
        <input
          type="search"
          aria-label="Search company or position"
          placeholder="Search company or position"
          value={search}
          onChange={(e) => onFilter(setSearch)(e.target.value)}
          className={`h-9 w-64 text-[13px] ${controlClass}`}
        />
        <select aria-label="Status" value={status} onChange={(e) => onFilter(setStatus)(e.target.value as JobStatus | "")} className={filterClass}>
          <option value="">All statuses</option>
          {JOB_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <select aria-label="Job type" value={jobType} onChange={(e) => onFilter(setJobType)(e.target.value as JobType | "")} className={filterClass}>
          <option value="">All job types</option>
          {JOB_TYPES.map((t) => (
            <option key={t} value={t}>
              {JOB_TYPE_LABEL[t]}
            </option>
          ))}
        </select>
        <select aria-label="Work mode" value={workMode} onChange={(e) => onFilter(setWorkMode)(e.target.value as WorkMode | "")} className={filterClass}>
          <option value="">All work modes</option>
          {WORK_MODES.map((m) => (
            <option key={m} value={m}>
              {WORK_MODE_LABEL[m]}
            </option>
          ))}
        </select>
      </div>

      {list.isPending ? (
        <div role="status" aria-label="Loading applications" className="flex flex-col gap-px overflow-hidden rounded-lg border border-border">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-11 animate-pulse bg-surface" />
          ))}
        </div>
      ) : list.isError ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
          <p className="text-[15px]">Could not load applications: {list.error.message}</p>
          <Button variant="secondary" onClick={() => list.refetch()}>
            Try again
          </Button>
        </div>
      ) : total === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
          {hasFilters ? (
            <p className="text-[15px] text-text-muted">No applications match these filters.</p>
          ) : (
            <>
              <h2 className="font-display text-lg font-semibold">Track your first application</h2>
              <p className="text-[15px] text-text-muted">
                Add a role you applied to (or want to). Paste its job description to unlock tailoring and prep later.
              </p>
              <Button onClick={() => setCreating(true)}>Add an application</Button>
            </>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-border bg-surface-muted text-text-muted">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Company</th>
                <th scope="col" className="px-3 py-2 font-medium">Position</th>
                <th scope="col" className="px-3 py-2 font-medium">Status</th>
                <th scope="col" className="px-3 py-2 font-medium">Applied</th>
                <th scope="col" className="px-3 py-2 font-medium">Type</th>
                <th scope="col" className="px-3 py-2 font-medium">Location</th>
              </tr>
            </thead>
            <tbody>
              {list.data.items.map((a) => (
                <tr key={a.id} className="border-b border-border last:border-0 hover:bg-surface-muted">
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(a.id)}
                      className="rounded-sm text-left font-medium text-text hover:underline focus-visible:outline-2 focus-visible:outline-ink-950"
                    >
                      {a.companyName}
                    </button>
                  </td>
                  <td className="px-3 py-2">{a.position}</td>
                  <td className="px-3 py-2">
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="px-3 py-2 tabular-nums">{a.appliedDate}</td>
                  <td className="px-3 py-2">
                    {JOB_TYPE_LABEL[a.jobType]} · {WORK_MODE_LABEL[a.workMode]}
                  </td>
                  <td className="px-3 py-2">{a.location}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {total > LIMIT && (
        <nav aria-label="Pagination" className="flex items-center gap-3 text-[13px]">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span className="tabular-nums text-text-muted">
            Page {page} of {pages} · {total} total
          </span>
          <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </nav>
      )}

      <Dialog open={creating} onClose={() => setCreating(false)} title="New application" wide>
        <ApplicationForm
          submitLabel="Add application"
          pending={create.isPending}
          error={create.isError ? create.error.message : undefined}
          onSubmit={(input) => create.mutate(input, { onSuccess: () => setCreating(false) })}
        />
      </Dialog>
      <Dialog open={editingId !== null} onClose={() => setEditingId(null)} title="Edit application" wide>
        {editingId && <EditApplication id={editingId} onDone={() => setEditingId(null)} />}
      </Dialog>
    </div>
  );
}
