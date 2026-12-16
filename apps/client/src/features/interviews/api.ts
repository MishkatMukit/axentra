import type {
  CreateInterviewInput,
  InterviewDetail,
  InterviewSummary,
  ProvisionInterviewResponse,
  ResumeInterviewResponse,
} from "@axentra/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api, apiRequest } from "@/lib/api";

export const interviewKeys = {
  all: ["interviews"] as const,
  list: () => ["interviews", "list"] as const,
  detail: (id: string) => ["interviews", "detail", id] as const,
};

export const useInterviews = () =>
  useQuery({
    queryKey: interviewKeys.list(),
    queryFn: async () => (await apiRequest<InterviewSummary[]>("/interviews?limit=50")).data ?? [],
  });

export const useInterview = (id: string) =>
  useQuery({
    queryKey: interviewKeys.detail(id),
    queryFn: () => api<InterviewDetail>(`/interviews/${id}`),
    refetchInterval: (q) => {
      const state = q.state.data?.state;
      return (state === "COMPLETED" || state === "EVALUATING") && q.state.dataUpdateCount < 60 ? 2000 : false;
    },
  });

export const useProvisionInterview = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, ...body }: CreateInterviewInput & { key: string }) =>
      api<ProvisionInterviewResponse>("/interviews", {
        method: "POST",
        body,
        headers: { "Idempotency-Key": key },
      }),
    onSuccess: (res) => {
      queryClient.setQueryData(interviewKeys.detail(res.interview.id), res.interview);
      return queryClient.invalidateQueries({ queryKey: interviewKeys.list() });
    },
  });
};

export const useEndInterview = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<InterviewDetail>(`/interviews/${id}/end`, { method: "POST" }),
    onSuccess: (interview) => {
      queryClient.setQueryData(interviewKeys.detail(id), interview);
      return queryClient.invalidateQueries({ queryKey: interviewKeys.list() });
    },
  });
};

export const useResumeInterview = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<ResumeInterviewResponse>(`/interviews/${id}/resume`, { method: "POST" }),
    onSuccess: (res) => {
      queryClient.setQueryData(interviewKeys.detail(id), res.interview);
      return queryClient.invalidateQueries({ queryKey: interviewKeys.list() });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        return queryClient.invalidateQueries({ queryKey: interviewKeys.detail(id) });
      }
    },
  });
};

export const useReEvaluateInterview = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<InterviewDetail>(`/interviews/${id}/re-evaluate`, { method: "POST" }),
    onSuccess: (interview) => {
      queryClient.setQueryData(interviewKeys.detail(id), interview);
      return queryClient.invalidateQueries({ queryKey: interviewKeys.list() });
    },
  });
};
