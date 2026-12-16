"use client";

import { JOB_STATUSES, type JobStatus } from "@axentra/contracts";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/field";
import { useDownloadPdf, useResumeVersion } from "@/features/resumes/api";
import { useApplication, useChangeStatus, useDeleteApplication, useUpdateApplication } from "./api";
import { ApplicationForm } from "./application-form";
import { STATUS_LABEL } from "./labels";

export function EditApplication({ id, onDone }: { id: string; onDone: () => void }) {
  const detail = useApplication(id);
  const update = useUpdateApplication(id);
  const changeStatus = useChangeStatus();
  const remove = useDeleteApplication();
  const linkedResume = useResumeVersion(detail.data?.resumeVersionId ?? undefined);
  const downloadPdf = useDownloadPdf();
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (detail.isPending) {
    return <div role="status" aria-label="Loading application" className="h-80 animate-pulse rounded-md bg-surface-muted" />;
  }
  if (detail.isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p className="text-[15px]">Could not load this application: {detail.error.message}</p>
        <Button variant="secondary" onClick={() => detail.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const app = detail.data;
  return (
    <div className="flex flex-col gap-6">
      <SelectField
        label="Status"
        value={app.status}
        disabled={changeStatus.isPending}
        error={changeStatus.isError ? changeStatus.error.message : undefined}
        onChange={(e) => changeStatus.mutate({ id, status: e.target.value as JobStatus })}
      >
        {JOB_STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </SelectField>

      {(app.resumeVersionId || app.hasJobDescription) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface-muted p-3 text-[13px]">
          <div>
            <p className="font-medium text-text">
              {app.resumeVersionId
                ? `Linked resume${linkedResume.data ? ` (v${linkedResume.data.versionNumber})` : ""}`
                : "No tailored resume linked yet"}
            </p>
            {app.resumeVersionId && linkedResume.data && (
              <p className="text-text-muted">{linkedResume.data.pdfReady ? "PDF ready" : "PDF building…"}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {app.resumeVersionId && linkedResume.data && (
              <Button
                variant="secondary"
                size="sm"
                disabled={!linkedResume.data.pdfReady || downloadPdf.isPending}
                onClick={() => downloadPdf.mutate(linkedResume.data.id, { onSuccess: ({ url }) => window.location.assign(url) })}
              >
                {linkedResume.data.pdfReady ? "Download PDF" : "Building…"}
              </Button>
            )}
            <Link href={linkedResume.data ? `/resumes/${linkedResume.data.documentId}` : "/resumes"} className="text-mint-700 hover:underline">
              {linkedResume.data ? "View resume" : "Tailor from resumes"}
            </Link>
            {app.hasJobDescription && (
              <Link href={`/prep?mode=JOB_POST_BASED&applicationId=${app.id}`} className="text-mint-700 hover:underline">
                Practice prep
              </Link>
            )}
          </div>
          {downloadPdf.isError && (
            <p role="alert" className="w-full text-[13px] text-status-danger">
              {downloadPdf.error.message}
            </p>
          )}
        </div>
      )}

      <ApplicationForm
        key={app.id}
        initial={app}
        submitLabel="Save changes"
        pending={update.isPending}
        error={update.isError ? update.error.message : undefined}
        onSubmit={(input) => update.mutate(input, { onSuccess: onDone })}
      />

      <div className="flex items-center gap-3 border-t border-border pt-4">
        {confirmDelete ? (
          <>
            <Button variant="danger" size="sm" disabled={remove.isPending} onClick={() => remove.mutate(id, { onSuccess: onDone })}>
              {remove.isPending ? "Deleting…" : `Delete ${app.companyName}`}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
              Keep it
            </Button>
          </>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(true)}>
            Delete application
          </Button>
        )}
        {remove.isError && <p className="text-[13px] text-status-danger">{remove.error.message}</p>}
      </div>
    </div>
  );
}
