import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient, getQueryFn } from "@/lib/queryClient";
import type { VoiceProfile } from "@shared/schema";

export function useVoiceProfile() {
  return useQuery<VoiceProfile | null>({
    queryKey: ["/api/voice-profile"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });
}

export function useUploadVoiceSample() {
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("voiceSample", file);
      
      const response = await fetch("/api/voice-profile/upload", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to upload voice sample");
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/voice-profile"] });
    },
  });
}

export function useDeleteVoiceProfile() {
  return useMutation({
    mutationFn: async () => {
      const response = await apiRequest("DELETE", "/api/voice-profile");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/voice-profile"] });
    },
  });
}
