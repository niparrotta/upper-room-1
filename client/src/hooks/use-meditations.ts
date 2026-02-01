import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type CreateMeditationRequest } from "@shared/routes";

export function useMeditations() {
  return useQuery({
    queryKey: [api.meditations.list.path],
    queryFn: async () => {
      const res = await fetch(api.meditations.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch meditations");
      return api.meditations.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateMeditation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateMeditationRequest) => {
      // Validate input manually here if form lib doesn't catch it, though zod schema on backend is mostly source of truth
      // But we can check api.meditations.create.input.parse(data);
      
      const res = await fetch(api.meditations.create.path, {
        method: api.meditations.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      
      if (!res.ok) {
        if (res.status === 400) {
           // Try to parse validation error
           const error = await res.json();
           throw new Error(error.message || "Validation failed");
        }
        throw new Error("Failed to create meditation");
      }
      return api.meditations.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.meditations.list.path] });
    },
  });
}
