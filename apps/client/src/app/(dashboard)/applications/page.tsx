"use client";

import { JOB_STATUSES, JOB_TYPES, type JobStatus, type JobType, WORK_MODES, type WorkMode } from "@axentra/contracts";
import { BookOpen, Check, Download, FileCheck2, MapPin, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { baseControlClass } from "@/components/ui/field";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "@/components/ui/select";
import { downloadCsv } from "@/features/analytics/format";
import {
  type ListFilters,
  useApplications,
  useBoard,
  useChangeStatus,
  useCreateApplication,
  useDeleteApplication,
} from "@/features/applications/api";
import { ApplicationForm } from "@/features/applications/application-form";
import { EditApplication } from "@/features/applications/edit-application";
import { buildApplicationsCsv, computeStatusCounts, formatRelativeDays, formatShortDate } from "@/features/applications/format";
import { JOB_TYPE_LABEL, STATUS_LABEL, WORK_MODE_LABEL } from "@/features/applications/labels";
import { StatusBadge } from "@/features/applications/status-badge";
import { ViewSwitch } from "@/features/applications/view-switch";

const LIMIT = 20;

const STATUS_OPTIONS = [{ value: "", label: "All statuses" }, ...JOB_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))];
const JOB_TYPE_OPTIONS = [{ value: "", label: "All job types" }, ...JOB_TYPES.map((t) => ({ value: t, label: JOB_TYPE_LABEL[t] }))];
const WORK_MODE_OPTIONS = [{ value: "", label: "All locations" }, ...WORK_MODES.map((m) => ({ value: m, label: WORK_MODE_LABEL[m] }))];

function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: string; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <Select items={options} value={value} onValueChange={(next) => onChange((next ?? "") as T)}>
      <SelectTrigger aria-label={label} size="default" className="w-auto min-w-34 shrink-0">
        <SelectValue />
      </SelectTrigger>
      <SelectPopup>
        {options.map((opt) => (
          <SelectItem key={opt.value || "__all"} value={opt.value}>
            {opt.label}
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
}

const STRIP_STAGES: { status: "" | JobStatus; label: string; dot: string }[] = [
  { status: "", label: "All roles", dot: "bg-ink-950" },
  { status: "SAVED", label: "Saved", dot: "bg-status-neutral" },
  { status: "APPLIED", label: "Applied", dot: "bg-status-info" },
  { status: "TECHNICAL_INTERVIEW", label: "Technical", dot: "bg-status-warning" },
  { status: "OFFER", label: "Offer", dot: "bg-mint-500" },
  { status: "REJECTED", label: "Rejected", dot: "bg-status-danger" },
];

export default function ApplicationsPage() {
  const [status, setStatus] = useState<JobStatus | "">("");
  const [jobType, setJobType] = useState<JobType | "">("");
  const [workMode, setWorkMode] = useState<WorkMode | "">("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDeferredValue(search.trim());

  const filters: ListFilters = {
    page,
    limit: LIMIT,
    status: status || undefined,
    jobType: jobType || undefined,
    workMode: workMode || undefined,
    q: q || undefined,
  };
  const list = useApplications(filters);
  const allCount = useApplications({ page: 1, limit: 1 });
  const summaryPool = useBoard();
  const create = useCreateApplication();
  const changeStatus = useChangeStatus();
  const deleteApp = useDeleteApplication();

  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  const onFilter =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
      setSelectedIds(new Set());
      setConfirmDelete(false);
    };

  const goToPage = (nextPage: number) => {
    setPage(nextPage);
    setSelectedIds(new Set());
    setConfirmDelete(false);
  };

  const hasFilters = Boolean(status || jobType || workMode || q);
  const items = list.data?.items ?? [];
  const total = list.data?.meta.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / LIMIT));
  const counts = computeStatusCounts(summaryPool.data ?? [], allCount.data?.meta.total ?? total);

  const visibleIds = items.map((a) => a.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
  const selectedRows = items.filter((a) => selectedIds.has(a.id));

  const toggleAllVisible = () => {
    setConfirmDelete(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const id of visibleIds) next.delete(id);
      } else {
        for (const id of visibleIds) next.add(id);
      }
      return next;
    });
  };

  const toggleRow = (id: string) => {
    setConfirmDelete(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const clearFilters = () => {
    setStatus("");
    setJobType("");
    setWorkMode("");
    setSearch("");
    setPage(1);
    setSelectedIds(new Set());
  };

  const runBulkStatus = async (target: JobStatus) => {
    if (selectedIds.size === 0 || bulkBusy) return;
    setBulkBusy(true);
    setBulkError(null);
    setConfirmDelete(false);
    try {
      await Promise.all([...selectedIds].map((id) => changeStatus.mutateAsync({ id, status: target })));
      setSelectedIds(new Set());
    } catch (err) {
      setBulkError(err instanceof Error ? err.message : "Could not update selected applications");
    } finally {
      setBulkBusy(false);
    }
  };

  const runBulkDelete = async () => {
    if (selectedIds.size === 0 || bulkBusy) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBulkBusy(true);
    setBulkError(null);
    try {
      await Promise.all([...selectedIds].map((id) => deleteApp.mutateAsync(id)));
      setSelectedIds(new Set());
      setConfirmDelete(false);
    } catch (err) {
      setBulkError(err instanceof Error ? err.message : "Could not delete selected applications");
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div className="relative flex w-full flex-col gap-5 pb-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">Pipeline · Applications</p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-ink-950">Manage applications</h1>
          <p className="mt-0.5 text-[13px] text-text-muted">Review, filter, and advance every role across your job pipeline.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ViewSwitch />
          <button
            type="button"
            disabled={items.length === 0}
            onClick={() => downloadCsv("axentra-applications.csv", buildApplicationsCsv(items))}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-[13px] font-medium text-ink-950 transition-colors hover:bg-surface-muted disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export
          </button>
          <Button size="sm" className="h-9 px-3.5 text-[13px] font-semibold" onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" className="size-4" />
            New application
          </Button>
        </div>
      </div>

      <div
        role="group"
        aria-label="Filter by pipeline stage"
        className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface sm:grid-cols-3 sm:divide-x lg:grid-cols-6 lg:divide-y-0"
      >
        {STRIP_STAGES.map((stage) => {
          const active = status === stage.status;
          return (
            <button
              key={stage.status || "ALL"}
              type="button"
              aria-pressed={active}
              onClick={() => onFilter(setStatus)(stage.status)}
              className={`flex flex-col items-start gap-1.5 px-4 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ink-950 ${
                active ? "border-b-2 border-b-ink-950 bg-surface-muted/40" : "hover:bg-surface-muted/50"
              }`}
            >
              <span className="flex items-center gap-1.5 text-[12px] font-medium text-text-muted">
                <span className={`h-2 w-2 rounded-xs ${stage.dot}`} aria-hidden="true" />
                {stage.label}
              </span>
              <span className="font-display text-2xl font-semibold tabular-nums text-ink-950">{counts[stage.status]}</span>
            </button>
          );
        })}
      </div>

      <div role="search" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search job title or company"
              placeholder="Search job title or company…"
              value={search}
              onChange={(e) => onFilter(setSearch)(e.target.value)}
              className={`h-9 w-full pr-3 pl-9 text-[13px] ${baseControlClass}`}
            />
          </div>

          <FilterSelect label="Status" value={status} options={STATUS_OPTIONS} onChange={onFilter(setStatus)} />
          <FilterSelect label="Job type" value={jobType} options={JOB_TYPE_OPTIONS} onChange={onFilter(setJobType)} />
          <FilterSelect label="Work mode" value={workMode} options={WORK_MODE_OPTIONS} onChange={onFilter(setWorkMode)} />

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-9 rounded-md border border-border bg-surface px-2.5 text-[12px] font-medium text-text-muted hover:bg-surface-muted hover:text-ink-950"
            >
              Reset
            </button>
          )}
        </div>

        <span className="px-1 text-[12px] font-medium tabular-nums text-text-muted">
          {total} {total === 1 ? "role" : "roles"}
        </span>
      </div>

      {bulkError && (
        <div role="alert" className="rounded-md border border-status-danger/30 bg-status-danger/5 px-4 py-2.5 text-[13px] text-status-danger">
          {bulkError}
        </div>
      )}

      {list.isPending ? (
        <div role="status" aria-label="Loading applications" className="flex flex-col gap-px overflow-hidden rounded-lg border border-border">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-14 animate-pulse bg-surface" />
          ))}
        </div>
      ) : list.isError ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
          <p className="text-[14px] text-status-danger">Could not load applications: {list.error.message}</p>
          <Button variant="secondary" size="sm" onClick={() => list.refetch()}>
            Try again
          </Button>
        </div>
      ) : total === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
          {hasFilters ? (
            <>
              <p className="text-[14px] text-text-muted">No applications match these filters.</p>
              <Button variant="secondary" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            </>
          ) : (
            <>
              <h2 className="font-display text-lg font-semibold text-ink-950">Track your first application</h2>
              <p className="text-[14px] text-text-muted">
                Add a role you applied to (or saved). Paste its job description to unlock CV tailoring and job-post prep drills.
              </p>
              <Button size="sm" onClick={() => setCreating(true)}>
                <Plus className="size-4" aria-hidden="true" />
                Add an application
              </Button>
            </>
          )}
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-2 md:hidden" aria-label="Applications">
            {items.map((a) => (
              <li key={a.id} className="rounded-lg border border-border bg-surface p-3">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(a.id)}
                    onChange={() => toggleRow(a.id)}
                    aria-label={`Select ${a.position} at ${a.companyName}`}
                    className="mt-1 h-4 w-4 shrink-0 accent-mint-500"
                  />
                  <button
                    type="button"
                    onClick={() => setEditingId(a.id)}
                    className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-ink-950"
                  >
                    <span className="block truncate font-semibold text-ink-950">{a.position}</span>
                    <span className="mt-0.5 block truncate text-[13px] text-text-muted">
                      {a.companyName} · {WORK_MODE_LABEL[a.workMode]}
                    </span>
                  </button>
                  <StatusBadge status={a.status} />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-[12px] text-text-muted">
                  <span className="tabular-nums">{formatShortDate(a.appliedDate)}</span>
                  {a.hasJobDescription ? (
                    <Link href={`/prep?mode=JOB_POST_BASED&applicationId=${a.id}`} className="font-medium text-mint-700 underline-offset-2 hover:underline">
                      Job-post drill
                    </Link>
                  ) : (
                    <span>No job description</span>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface md:block">
            <table className="w-full text-left text-[13px]">
            <thead className="border-b border-border bg-surface-muted/70 text-[12px] text-text-muted">
              <tr>
                <th scope="col" className="w-10 px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleAllVisible}
                    aria-label="Select all visible applications"
                    className="h-4 w-4 rounded border-border accent-mint-500 focus-visible:outline-2 focus-visible:outline-ink-950"
                  />
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium">Role & location</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Company</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Type</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Prep</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Applied</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((a) => {
                const checked = selectedIds.has(a.id);
                const monogram = a.companyName.trim().slice(0, 1).toUpperCase() || "?";

                return (
                  <tr
                    key={a.id}
                    className={`transition-colors ${checked ? "bg-mint-500/5" : "hover:bg-surface-muted/50"}`}
                  >
                    <td className="px-3 py-3 align-middle">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRow(a.id)}
                        aria-label={`Select ${a.position} at ${a.companyName}`}
                        className="h-4 w-4 rounded border-border accent-mint-500 focus-visible:outline-2 focus-visible:outline-ink-950"
                      />
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(a.id)}
                            className="rounded-sm text-left font-semibold text-ink-950 hover:text-mint-700 hover:underline focus-visible:outline-2 focus-visible:outline-ink-950"
                          >
                            {a.position}
                          </button>
                          {a.hasJobDescription && (
                            <span
                              title="Job description attached"
                              className="inline-flex items-center gap-1 rounded border border-mint-700/25 bg-mint-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-mint-700"
                            >
                              <FileCheck2 className="h-3 w-3" aria-hidden="true" />
                              JD
                            </span>
                          )}
                        </div>
                        <span className="flex items-center gap-1 text-[12px] text-text-muted">
                          <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{a.location}</span>
                          <span>·</span>
                          <span>{WORK_MODE_LABEL[a.workMode]}</span>
                        </span>
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-border bg-surface-muted font-display text-[11px] font-bold text-ink-950">
                          {monogram}
                        </span>
                        <span className="font-medium text-ink-950">{a.companyName}</span>
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-ink-950">{JOB_TYPE_LABEL[a.jobType]}</span>
                        {a.salaryRange && <span className="text-[11px] tabular-nums text-text-muted">{a.salaryRange}</span>}
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      {a.hasJobDescription ? (
                        <Link
                          href={`/prep?mode=JOB_POST_BASED&applicationId=${a.id}`}
                          className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-1 text-[11px] font-medium text-ink-950 hover:border-mint-700/40 hover:bg-mint-500/10 hover:text-mint-700"
                        >
                          <BookOpen className="h-3 w-3" aria-hidden="true" />
                          Drill
                        </Link>
                      ) : (
                        <span className="text-[12px] text-text-muted">No JD</span>
                      )}
                    </td>

                    <td className="px-3 py-3 tabular-nums">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium text-ink-950">{formatShortDate(a.appliedDate)}</span>
                        <span className="text-[11px] text-text-muted">{formatRelativeDays(a.appliedDate)}</span>
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <StatusBadge status={a.status} />
                    </td>

                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setEditingId(a.id)}
                        aria-label={`Edit ${a.position} at ${a.companyName}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-transparent text-text-muted hover:border-border hover:bg-surface-muted hover:text-ink-950 focus-visible:outline-2 focus-visible:outline-ink-950"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            </table>
          </div>
        </>
      )}

      {total > LIMIT && (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-3 text-[13px]">
          <span className="tabular-nums text-text-muted">
            Page {page} of {pages} · {total} total
          </span>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => goToPage(page - 1)}>
              Previous
            </Button>
            <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => goToPage(page + 1)}>
              Next
            </Button>
          </div>
        </nav>
      )}

      <AnimatePresence>
        {selectedIds.size > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            role="region"
            aria-label="Bulk actions for selected applications"
            className="fixed right-4 bottom-5 left-4 z-30 mx-auto flex w-fit max-w-full flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-ink-950 px-3.5 py-2.5 text-[12px] text-white shadow-xl"
          >
            <span className="flex items-center gap-2 pr-2 font-medium">
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-mint-500 px-1.5 font-display text-[11px] font-bold tabular-nums text-ink-950">
                {selectedIds.size}
              </span>
              selected
            </span>

            <span className="h-4 w-px bg-white/15" aria-hidden="true" />

            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => runBulkStatus("SCREENING")}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-white/90 hover:bg-white/10 hover:text-white disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5 text-mint-400" aria-hidden="true" />
              Screening
            </button>

            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => runBulkStatus("TECHNICAL_INTERVIEW")}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-white/90 hover:bg-white/10 hover:text-white disabled:opacity-50"
            >
              Technical
            </button>

            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => downloadCsv("axentra-selected-applications.csv", buildApplicationsCsv(selectedRows))}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-white/90 hover:bg-white/10 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export
            </button>

            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => runBulkStatus("REJECTED")}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-rose-300 hover:bg-white/10 disabled:opacity-50"
            >
              Reject
            </button>

            <button
              type="button"
              disabled={bulkBusy}
              onClick={runBulkDelete}
              className={`inline-flex items-center gap-1 rounded px-2 py-1 disabled:opacity-50 ${
                confirmDelete ? "bg-status-danger text-white font-semibold" : "text-rose-300 hover:bg-white/10"
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {confirmDelete ? "Confirm delete" : "Delete"}
            </button>

            <button
              type="button"
              aria-label="Clear selection"
              onClick={() => {
                setSelectedIds(new Set());
                setConfirmDelete(false);
              }}
              className="ml-1 rounded p-1 text-white/70 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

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
