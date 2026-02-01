import { useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";
import type { ReadingPlan, ChapterVideo } from "@shared/schema";

export function useDailyReading() {
  return useQuery({
    queryKey: [api.readings.today.path],
    queryFn: async () => {
      const res = await fetch(api.readings.today.path, { credentials: "include" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch daily reading");
      return api.readings.today.responses[200].parse(await res.json());
    },
  });
}

export function useReadingsList() {
  return useQuery({
    queryKey: [api.readings.list.path],
    queryFn: async () => {
      const res = await fetch(api.readings.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch readings list");
      return api.readings.list.responses[200].parse(await res.json());
    },
  });
}

export interface TodayReadingPlan {
  plan: ReadingPlan | null;
  dayNumber: number;
  chapters: ChapterVideo[];
  message?: string;
}

export function useTodayReadingPlan() {
  return useQuery<TodayReadingPlan>({
    queryKey: ["/api/reading-plan/today"],
    queryFn: async () => {
      const res = await fetch("/api/reading-plan/today", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch reading plan");
      return res.json();
    },
  });
}
