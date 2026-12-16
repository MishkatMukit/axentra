"use client";

import { FileText, Plus, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { FileDrop } from "@/components/motion/file-drop";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { useCreateResume, useResumes } from "@/features/resumes/api";
import { parseImportedResume } from "@/features/resumes/import-resume";
import { api } from "@/lib/api";

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

export default function ResumesPage() {
  const resumes = useResumes();
  const create = useCreateResume();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [title, setTitle] = useState("Master CV");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate(title.trim(), { onSuccess: (doc) => router.push(`/resumes/${doc.id}`) });
  };

  const handleImportUpload = async (file: File, progress: (p: number) => void) => {
    progress(0.2);
    const text = await file.text();
    const parsed = parseImportedResume(file.name, text);
    progress(0.5);
    const doc = await create.mutateAsync(parsed.title);
    progress(0.8);
    await api(`/resumes/${doc.id}/versions`, {
      method: "POST",
      body: { structuredJson: parsed.structuredJson },
    });
    progress(1);
    setImporting(false);
    router.push(`/resumes/${doc.id}`);
  };

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">Documents · Resume studio</p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-ink-950">Resumes</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" className="h-9" onClick={() => setImporting(true)}>
            <Upload aria-hidden="true" className="size-4" /> Import file
          </Button>
          <Button size="sm" className="h-9 font-semibold" onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" className="size-4" /> New resume
          </Button>
        </div>
      </div>

      {resumes.isPending ? (
        <div role="status" aria-label="Loading resumes" className="h-24 animate-pulse rounded-lg bg-border/60" />
      ) : resumes.isError ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
          <p className="text-[15px]">Could not load resumes: {resumes.error.message}</p>
          <Button variant="secondary" onClick={() => resumes.refetch()}>
            Try again
          </Button>
        </div>
      ) : resumes.data.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="flex flex-col justify-center gap-3 rounded-xl border border-border bg-surface p-6 lg:col-span-6">
            <h2 className="font-display text-lg font-semibold text-ink-950">Start your Master CV</h2>
            <p className="text-[14px] text-text-muted">
              Create an empty structured resume or drop a `.json`, `.md`, or `.txt` CV file to pre-populate bullets.
            </p>
            <div>
              <Button size="sm" onClick={() => setCreating(true)}>
                <Plus aria-hidden="true" className="size-4" /> Create Master CV
              </Button>
            </div>
          </div>
          <div className="lg:col-span-6">
            <FileDrop
              title="Import CV file"
              accept={[".json", ".txt", ".md", "application/json", "text/plain", "text/markdown"]}
              maxSize={1024 * 1024}
              multiple={false}
              upload={handleImportUpload}
            />
          </div>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {resumes.data.map((doc) => (
            <li key={doc.id}>
              <Link
                href={`/resumes/${doc.id}`}
                className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4 transition-colors hover:border-ink-950/30 focus-visible:outline-2 focus-visible:outline-ink-950"
              >
                <FileText aria-hidden="true" className="size-5 text-mint-700" />
                <div className="flex-1">
                  <p className="font-medium text-ink-950">{doc.title}</p>
                  <p className="text-[13px] text-text-muted">
                    {doc.kind === "MASTER" ? "Master" : "Tailored"} ·{" "}
                    {doc.latestVersion ? `v${doc.latestVersion.versionNumber}, saved ${shortDate(doc.latestVersion.createdAt)}` : "Not saved yet"}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={creating} onClose={() => setCreating(false)} title="New resume">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={80} />
          {create.isError && (
            <p role="alert" className="text-[13px] text-status-danger">
              {create.error.message}
            </p>
          )}
          <Button type="submit" disabled={create.isPending || !title.trim()} className="self-end">
            {create.isPending ? "Creating…" : "Create"}
          </Button>
        </form>
      </Dialog>

      <Dialog open={importing} onClose={() => setImporting(false)} title="Import CV file">
        <FileDrop
          title="Drop a CV file"
          accept={[".json", ".txt", ".md", "application/json", "text/plain", "text/markdown"]}
          maxSize={1024 * 1024}
          multiple={false}
          upload={handleImportUpload}
          className="border-0 p-0 shadow-none"
        />
      </Dialog>
    </div>
  );
}
