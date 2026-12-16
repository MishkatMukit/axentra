import type {
  ApproveTailorResult,
  ApproveTailorRunInput,
  ResumeDocument,
  ResumeDocumentDetail,
  ResumeDownload,
  ResumeJson,
  ResumeTailorRun,
  ResumeVersion,
} from "@axentra/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export const resumeKeys = {
  all: ["resumes"] as const,
  doc: (id: string) => ["resumes", "doc", id] as const,
  version: (id: string) => ["resumes", "version", id] as const,
  tailorRun: (id: string) => ["resumes", "tailor-run", id] as const,
  tailorRuns: (versionId?: string) => ["resumes", "tailor-runs", versionId ?? "all"] as const,
};

export const useResumes = () => useQuery({ queryKey: resumeKeys.all, queryFn: () => api<ResumeDocument[]>("/resumes") });

export const useResumeDocument = (id: string) =>
  useQuery({ queryKey: resumeKeys.doc(id), queryFn: () => api<ResumeDocumentDetail>(`/resumes/${id}`) });

// Version content never changes; only pdfReady flips once, so poll until then (about 2 minutes at most)
export const useResumeVersion = (id: string | undefined) =>
  useQuery({
    queryKey: resumeKeys.version(id ?? ""),
    queryFn: () => api<ResumeVersion>(`/resumes/versions/${id}`),
    enabled: Boolean(id),
    staleTime: Infinity,
    refetchInterval: (q) => (q.state.data && !q.state.data.pdfReady && q.state.dataUpdateCount < 40 ? 3000 : false),
  });

export const useDownloadPdf = () =>
  useMutation({ mutationFn: (versionId: string) => api<ResumeDownload>(`/resumes/versions/${versionId}/download`) });

export const useCreateResume = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (title: string) => api<ResumeDocumentDetail>("/resumes", { method: "POST", body: { title } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: resumeKeys.all }),
  });
};

export const useSaveVersion = (docId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (structuredJson: ResumeJson) =>
      api<ResumeVersion>(`/resumes/${docId}/versions`, { method: "POST", body: { structuredJson } }),
    onSuccess: (version) => {
      queryClient.setQueryData(resumeKeys.version(version.id), version);
      return queryClient.invalidateQueries({ queryKey: resumeKeys.all });
    },
  });
};

export const useTailorRuns = (versionId?: string) =>
  useQuery({
    queryKey: resumeKeys.tailorRuns(versionId),
    queryFn: () => api<ResumeTailorRun[]>(versionId ? `/resumes/tailor-runs?versionId=${encodeURIComponent(versionId)}` : "/resumes/tailor-runs"),
    enabled: versionId === undefined || Boolean(versionId),
  });

export const useTailorRun = (runId: string) =>
  useQuery({
    queryKey: resumeKeys.tailorRun(runId),
    queryFn: () => api<ResumeTailorRun>(`/resumes/tailor-runs/${runId}`),
    refetchInterval: (q) => (q.state.data?.status === "PENDING" && q.state.dataUpdateCount < 60 ? 2000 : false),
  });

export const useRequestTailor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ versionId, jobApplicationId, key }: { versionId: string; jobApplicationId: string; key: string }) =>
      api<ResumeTailorRun>(`/resumes/versions/${versionId}/tailor`, {
        method: "POST",
        body: { jobApplicationId },
        headers: { "Idempotency-Key": key },
      }),
    onSuccess: (run) => {
      queryClient.setQueryData(resumeKeys.tailorRun(run.id), run);
      return queryClient.invalidateQueries({ queryKey: resumeKeys.tailorRuns(run.sourceVersionId) });
    },
  });
};

export const useApproveTailor = (runId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, ...body }: ApproveTailorRunInput & { key: string }) =>
      api<ApproveTailorResult>(`/resumes/tailor-runs/${runId}/approve`, {
        method: "POST",
        body,
        headers: { "Idempotency-Key": key },
      }),
    onSuccess: (result) => {
      queryClient.setQueryData(resumeKeys.tailorRun(runId), result.run);
      queryClient.setQueryData(resumeKeys.version(result.version.id), result.version);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: resumeKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["applications"] }),
      ]);
    },
  });
};
