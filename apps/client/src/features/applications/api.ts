import type {
  Application,
  ApplicationDetail,
  CreateApplicationInput,
  ListApplicationsQuery,
  UpdateApplicationInput,
  UpdateStatusInput,
} from "@axentra/contracts";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiRequest } from "@/lib/api";

export type ListFilters = Partial<ListApplicationsQuery>;

const toQueryString = (filters: ListFilters) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== "") params.set(key, String(value));
  return params.size ? `?${params}` : "";
};

export const applicationKeys = {
  all: ["applications"] as const,
  list: (filters: ListFilters) => ["applications", "list", filters] as const,
  detail: (id: string) => ["applications", "detail", id] as const,
};

export const useApplications = (filters: ListFilters) =>
  useQuery({
    queryKey: applicationKeys.list(filters),
    queryFn: async () => {
      const { data, meta } = await apiRequest<Application[]>(`/applications${toQueryString(filters)}`);
      return { items: data ?? [], meta: meta ?? { page: 1, limit: 20, total: 0 } };
    },
    placeholderData: keepPreviousData,
  });

export const useApplication = (id: string | null) =>
  useQuery({
    queryKey: applicationKeys.detail(id ?? ""),
    queryFn: () => api<ApplicationDetail>(`/applications/${id}`),
    enabled: Boolean(id),
  });

// Every write refreshes lists and the touched detail
const useInvalidate = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: applicationKeys.all });
};

export const useCreateApplication = () => {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: CreateApplicationInput) => api<ApplicationDetail>("/applications", { method: "POST", body: input }),
    onSuccess: invalidate,
  });
};

export const useUpdateApplication = (id: string) => {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: UpdateApplicationInput) => api<ApplicationDetail>(`/applications/${id}`, { method: "PATCH", body: input }),
    onSuccess: invalidate,
  });
};

export const useChangeStatus = () => {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, ...input }: UpdateStatusInput & { id: string }) =>
      api<ApplicationDetail>(`/applications/${id}/status`, { method: "PATCH", body: input }),
    onSettled: invalidate,
  });
};

export const useDeleteApplication = () => {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/applications/${id}`, { method: "DELETE" }),
    onSuccess: invalidate,
  });
};
