"use client";

import { ArrowLeft, FileDiff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/field";
import { useApplications } from "@/features/applications/api";
import { useDownloadPdf, useRequestTailor, useResumeDocument, useResumeVersion, useSaveVersion, useTailorRuns } from "@/features/resumes/api";
import { EMPTY_RESUME, ResumeEditor } from "@/features/resumes/resume-editor";
import { useAuth } from "@/lib/auth";

export default function ResumeEditorPage({ params }: { params: Promise<{ docId: string }> }) {
  const { docId } = use(params);
  const router = useRouter();
  const doc = useResumeDocument(docId);
  const save = useSaveVersion(docId);
  const { user } = useAuth();
  // null = follow the latest version
  const [picked, setPicked] = useState<string | null>(null);
  const latestId = doc.data?.versions[0]?.id;
  const versionId = picked ?? latestId;
  const version = useResumeVersion(versionId);
  const applications = useApplications({ page: 1, limit: 100 });
  const tailorRuns = useTailorRuns(versionId);
  const requestTailor = useRequestTailor();
  const [selectedAppId, setSelectedAppId] = useState("");
  const [tailorKey, setTailorKey] = useState(() => crypto.randomUUID());
  const [savedNumber, setSavedNumber] = useState<number | null>(null);
  const download = useDownloadPdf();

  if (doc.isPending || (versionId && version.isPending)) {
    return <div role="status" aria-label="Loading resume" className="h-96 max-w-3xl animate-pulse rounded-lg bg-border/60" />;
  }
  if (doc.isError || version.isError) {
    const error = doc.error ?? version.error;
    return (
      <div role="alert" className="flex max-w-3xl flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
        <p className="text-[15px]">Could not load this resume: {error?.message}</p>
        <Button variant="secondary" onClick={() => (doc.isError ? doc.refetch() : version.refetch())}>
          Try again
        </Button>
      </div>
    );
  }

  const nextNumber = (doc.data.versions[0]?.versionNumber ?? 0) + 1;
  const viewingOld = versionId && versionId !== latestId;

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <Link href="/resumes" className="inline-flex items-center gap-1 self-start text-[13px] text-text-muted hover:text-text">
        <ArrowLeft aria-hidden className="size-3.5" /> Resumes
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold">{doc.data.title}</h1>
        {doc.data.versions.length > 0 && (
          <div className="w-44">
            <SelectField label="Version" value={versionId} onChange={(e) => setPicked(e.target.value === latestId ? null : e.target.value)}>
              {doc.data.versions.map((v) => (
                <option key={v.id} value={v.id}>
                  v{v.versionNumber}
                  {v.id === latestId ? " (latest)" : ""}
                </option>
              ))}
            </SelectField>
          </div>
        )}
      </div>

      {version.data && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              disabled={!version.data.pdfReady || download.isPending}
              onClick={() => download.mutate(version.data.id, { onSuccess: ({ url }) => window.location.assign(url) })}
            >
              {version.data.pdfReady ? (download.isPending ? "Preparing…" : `Download v${version.data.versionNumber} PDF`) : "Building PDF…"}
            </Button>
            {download.isError && (
              <p role="alert" className="text-[13px] text-status-danger">
                {download.error.message}
              </p>
            )}
          </div>

          <section className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-60 flex-1">
                <SelectField
                  label="Tailor this version to an application"
                  value={selectedAppId}
                  onChange={(e) => {
                    setSelectedAppId(e.target.value);
                    setTailorKey(crypto.randomUUID());
                  }}
                >
                  <option value="">Select an application with a job description…</option>
                  {(applications.data?.items ?? [])
                    .filter((a) => a.hasJobDescription)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.companyName} — {a.position}
                      </option>
                    ))}
                </SelectField>
              </div>
              <Button
                variant="primary"
                size="sm"
                disabled={!selectedAppId || requestTailor.isPending}
                onClick={() =>
                  requestTailor.mutate(
                    { versionId: version.data.id, jobApplicationId: selectedAppId, key: tailorKey },
                    {
                      onSuccess: (run) => router.push(`/resumes/tailor/${run.id}`),
                      onError: () => setTailorKey(crypto.randomUUID()),
                    },
                  )
                }
              >
                <FileDiff aria-hidden className="size-3.5" />
                {requestTailor.isPending ? "Starting…" : "Tailor CV"}
              </Button>
            </div>
            {requestTailor.isError && (
              <p role="alert" className="text-[13px] text-status-danger">
                {requestTailor.error.message}
              </p>
            )}
            {(tailorRuns.data?.length ?? 0) > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-2 text-[13px]">
                <span className="text-text-muted">Recent runs:</span>
                {tailorRuns.data!.slice(0, 5).map((r) => {
                  const target = applications.data?.items.find((a) => a.id === r.jobApplicationId);
                  return (
                    <Link
                      key={r.id}
                      href={`/resumes/tailor/${r.id}`}
                      className="rounded-sm border border-border bg-surface-muted px-2 py-0.5 text-[12px] text-text hover:border-ink-950/30"
                    >
                      {target ? target.companyName : "Tailor"} · {r.status.toLowerCase()}
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      <p aria-live="polite" className="text-[13px] text-text-muted">
        {savedNumber
          ? `Saved as version ${savedNumber}.`
          : viewingOld
            ? `Viewing an older version. Saving creates version ${nextNumber}; this one stays as it is.`
            : `Versions are never overwritten: saving creates version ${nextNumber}.`}
      </p>

      <ResumeEditor
        // Remount when the loaded version changes so the form shows it
        key={versionId ?? "new"}
        initial={version.data?.structuredJson ?? { ...EMPTY_RESUME, basics: { ...EMPTY_RESUME.basics, email: user?.email ?? "" } }}
        pending={save.isPending}
        serverError={save.error?.message}
        onSave={(cv) =>
          save.mutate(cv, {
            onSuccess: async (v) => {
              await doc.refetch();
              setPicked(null);
              setSavedNumber(v.versionNumber);
            },
          })
        }
      />
    </div>
  );
}
