import { useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";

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
