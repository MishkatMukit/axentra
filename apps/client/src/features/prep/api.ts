import type {
  CreatePrepSessionInput,
  PrepItemPublicDto,
  PrepSessionDetail,
  PrepSessionSummary,
} from "@axentra/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiRequest } from "@/lib/api";

export const prepKeys = {
  all: ["prep"] as const,
  list: () => ["prep", "list"] as const,
  detail: (id: string) => ["prep", "detail", id] as const,
};

export const usePrepSessions = () =>
  useQuery({
    queryKey: prepKeys.list(),
    queryFn: async () => (await apiRequest<PrepSessionSummary[]>("/prep/sessions?limit=50")).data ?? [],
  });

export const usePrepSession = (id: string) =>
  useQuery({
    queryKey: prepKeys.detail(id),
    queryFn: () => api<PrepSessionDetail>(`/prep/sessions/${id}`),
    refetchInterval: (q) => {
      const status = q.state.data?.status;
      return (status === "GENERATING" || status === "SUBMITTED") && q.state.dataUpdateCount < 60 ? 2000 : false;
    },
  });

export const useCreatePrepSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, ...body }: CreatePrepSessionInput & { key: string }) =>
      api<PrepSessionDetail>("/prep/sessions", {
        method: "POST",
        body,
        headers: { "Idempotency-Key": key },
      }),
    onSuccess: (session) => {
      queryClient.setQueryData(prepKeys.detail(session.id), session);
      return queryClient.invalidateQueries({ queryKey: prepKeys.list() });
    },
  });
};

export const useSavePrepResponse = (sessionId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, userResponse }: { itemId: string; userResponse: string }) =>
      api<PrepItemPublicDto>(`/prep/sessions/${sessionId}/items/${itemId}`, {
        method: "PATCH",
        body: { userResponse },
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData<PrepSessionDetail>(prepKeys.detail(sessionId), (prev) => {
        if (!prev || prev.status !== "IN_PROGRESS") return prev;
        return {
          ...prev,
          items: prev.items.map((item) => (item.id === updated.id ? updated : item)),
        };
      });
    },
  });
};

export const useSubmitPrepSession = (sessionId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (key: string) =>
      api<PrepSessionDetail>(`/prep/sessions/${sessionId}/submit`, {
        method: "POST",
        headers: { "Idempotency-Key": key },
      }),
    onSuccess: (session) => {
      queryClient.setQueryData(prepKeys.detail(sessionId), session);
      return queryClient.invalidateQueries({ queryKey: prepKeys.list() });
    },
  });
};
