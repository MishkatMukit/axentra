"use client";

import { FileText, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { useCreateResume, useResumes } from "@/features/resumes/api";

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

export default function ResumesPage() {
  const resumes = useResumes();
  const create = useCreateResume();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("Master CV");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate(title.trim(), { onSuccess: (doc) => router.push(`/resumes/${doc.id}`) });
  };

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold">Resumes</h1>
        <Button onClick={() => setCreating(true)}>
          <Plus aria-hidden className="size-4" /> New resume
        </Button>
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
        <p className="rounded-lg border border-border bg-surface p-6 text-[15px] text-text-muted">
          No resumes yet. Create a Master CV: every tailored version starts from it.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {resumes.data.map((doc) => (
            <li key={doc.id}>
              <Link
                href={`/resumes/${doc.id}`}
                className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4 hover:border-ink-950/30 focus-visible:outline-2 focus-visible:outline-ink-950"
              >
                <FileText aria-hidden className="size-5 text-text-muted" />
                <div className="flex-1">
                  <p className="font-medium">{doc.title}</p>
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
    </div>
  );
}
