import type { ResumeDocument, ResumeDocumentDetail, ResumeDownload, ResumeJson, ResumeVersion } from "@axentra/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export const resumeKeys = {
  all: ["resumes"] as const,
  doc: (id: string) => ["resumes", "doc", id] as const,
  version: (id: string) => ["resumes", "version", id] as const,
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
