import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import type { AdminMeditation } from "@shared/schema";
import { z } from "zod";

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

// Hook for fetching personalized meditation scripts (admin-created, filtered by user preferences)
export function useMeditationScripts() {
  return useQuery<(AdminMeditation & { generationStatus?: string | null })[]>({
    queryKey: ['/api/meditation-scripts'],
    queryFn: async () => {
      // Add cache-busting timestamp to bypass any browser/SW caching
      const cacheBuster = `_cb=${Date.now()}`;
      const res = await fetch(`/api/meditation-scripts?${cacheBuster}`, { 
        credentials: "include",
        cache: 'no-store'
      });
      if (res.status === 401) return [];
      if (!res.ok) throw new Error("Failed to fetch meditation scripts");
      return res.json();
    },
  });
}

type CreateMeditationInput = z.infer<typeof api.meditations.create.input>;

export function useCreateMeditation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateMeditationInput) => {
      const res = await fetch(api.meditations.create.path, {
        method: api.meditations.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      
      if (!res.ok) {
        if (res.status === 400) {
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

// Generate a meditation using the user's cloned voice
export function useGenerateVoiceMeditation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (scriptId: number) => {
      const res = await fetch('/api/voice-meditations/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scriptId }),
        credentials: 'include',
      });
      
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || 'Failed to generate voice meditation');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/meditation-scripts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/voice-meditations'] });
    },
  });
}

// Get user's voice meditations
export function useVoiceMeditations() {
  return useQuery({
    queryKey: ['/api/voice-meditations'],
    queryFn: async () => {
      const res = await fetch('/api/voice-meditations', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch voice meditations');
      return res.json();
    },
  });
}
