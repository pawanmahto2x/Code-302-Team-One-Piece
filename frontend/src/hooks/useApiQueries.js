import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteSavedRoadmapPersisted,
  fetchEda,
  fetchMetrics,
  fetchPopularShelves,
  fetchRoles,
  fetchSkills,
  generateRoadmap,
  listSavedRoadmaps,
  recommendCourses,
  saveRoadmapPersisted,
  sendAgentChat,
} from "@/api";

export function useAfterPaint() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let timer = null;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => setReady(true), 0);
    });
    return () => {
      cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
    };
  }, []);

  return ready;
}

export function useSlowRequestNotice(isLoading, delayMs = 5000) {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      setIsSlow(false);
      return;
    }
    const timer = setTimeout(() => setIsSlow(true), delayMs);
    return () => clearTimeout(timer);
  }, [isLoading, delayMs]);

  return isSlow;
}

export function useRolesQuery({ enabled = true } = {}) {
  return useQuery({
    queryKey: ["roles"],
    queryFn: fetchRoles,
    enabled,
    staleTime: 1000 * 60 * 10,
    retry: 1,
  });
}

export function useSkillsQuery({ enabled = true } = {}) {
  return useQuery({
    queryKey: ["skills"],
    queryFn: fetchSkills,
    enabled,
    staleTime: 1000 * 60 * 10,
    retry: 1,
  });
}

export function useMetricsQuery() {
  return useQuery({
    queryKey: ["metrics"],
    queryFn: fetchMetrics,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });
}

export function useEdaQuery() {
  return useQuery({
    queryKey: ["eda"],
    queryFn: fetchEda,
    staleTime: 1000 * 60 * 10,
    retry: 1,
  });
}

export function useSavedRoadmapsQuery({ enabled = true } = {}) {
  return useQuery({
    queryKey: ["saved-roadmaps"],
    queryFn: listSavedRoadmaps,
    enabled,
    staleTime: 1000 * 30,
    retry: 1,
  });
}

export function useRecommendQuery(payload) {
  return useQuery({
    queryKey: ["recommend", payload],
    queryFn: () => recommendCourses(payload),
    enabled: Boolean(payload),
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
}

export function useRoadmapMutation() {
  return useMutation({
    mutationFn: (payload) => generateRoadmap(payload),
  });
}

export function useAgentChatMutation() {
  return useMutation({
    mutationFn: (payload) => sendAgentChat(payload),
  });
}

export function useSaveRoadmapMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => saveRoadmapPersisted(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["saved-roadmaps"] });
    },
  });
}

export function useDeleteRoadmapMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => deleteSavedRoadmapPersisted(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["saved-roadmaps"] });
    },
  });
}

export function usePopularShelvesQuery({ domain = "", level = "", limit = 8, enabled = true } = {}) {
  return useQuery({
    queryKey: ["popular", domain || "", level || "", limit],
    queryFn: () => fetchPopularShelves({ domain, level, limit }),
    enabled,
    staleTime: 1000 * 60 * 10,
    retry: 1,
  });
}
