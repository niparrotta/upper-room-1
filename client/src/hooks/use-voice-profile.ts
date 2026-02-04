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
      console.log("[VoiceUpload] Starting upload for file:", file.name, "type:", file.type, "size:", file.size);
      
      const formData = new FormData();
      formData.append("voiceSample", file);
      
      try {
        const response = await fetch("/api/voice-profile/upload", {
          method: "POST",
          body: formData,
          credentials: "include",
        });
        
        console.log("[VoiceUpload] Response status:", response.status);
        
        if (!response.ok) {
          const error = await response.json();
          console.error("[VoiceUpload] Error response:", error);
          throw new Error(error.message || "Failed to upload voice sample");
        }
        
        const result = await response.json();
        console.log("[VoiceUpload] Success:", result);
        return result;
      } catch (err) {
        console.error("[VoiceUpload] Upload failed:", err);
        throw err;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/voice-profile"] });
    },
  });
}

export function useDeleteVoiceProfile() {
  return useMutation({
    mutationFn: async () => {
      // Use force-reset to bypass ElevenLabs API (handles orphaned profiles)
      const response = await apiRequest("DELETE", "/api/voice-profile/force-reset");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/voice-profile"] });
      queryClient.invalidateQueries({ queryKey: ["/api/voice-meditations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/meditation-scripts"] });
    },
  });
}
