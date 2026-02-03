import { useQuery } from "@tanstack/react-query";
import type { AdminMeditation } from "@shared/schema";

export function useMeditationList() {
  return useQuery<AdminMeditation[]>({
    queryKey: ['/api/meditation-scripts'],
    queryFn: async () => {
      const res = await fetch(`/api/meditation-scripts?t=${Date.now()}`, { 
        credentials: "include",
        cache: 'no-store'
      });
      if (res.status === 401) return [];
      if (!res.ok) throw new Error("Failed to fetch meditations");
      return res.json();
    },
  });
}
