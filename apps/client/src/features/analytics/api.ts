import type { AiUsageResponse, ReadinessResponse, SkillMastery } from "@axentra/contracts";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export const analyticsKeys = {
  all: ["analytics"] as const,
  readiness: (days: number) => ["analytics", "readiness", days] as const,
  skills: () => ["analytics", "skills"] as const,
  aiUsage: (days: number) => ["analytics", "ai-usage", days] as const,
};

export const useReadiness = (days = 30) =>
  useQuery({
    queryKey: analyticsKeys.readiness(days),
    queryFn: () => api<ReadinessResponse>(`/analytics/readiness?days=${days}`),
  });

export const useSkillMasteries = () =>
  useQuery({
    queryKey: analyticsKeys.skills(),
    queryFn: () => api<SkillMastery[]>("/analytics/skills"),
  });

export const useAiUsage = (days = 30) =>
  useQuery({
    queryKey: analyticsKeys.aiUsage(days),
    queryFn: () => api<AiUsageResponse>(`/analytics/ai-usage?days=${days}`),
  });
