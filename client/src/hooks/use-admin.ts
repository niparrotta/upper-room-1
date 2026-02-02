import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { User, AdminMeditation, Video, AdminMessage, ReadingPlan, ChapterVideo, VoiceProfile } from "@shared/schema";

export function useAdminUsers() {
  return useQuery<User[]>({
    queryKey: ["/api/admin/users"],
  });
}

export function useUpdateAdminUser() {
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { isAdmin?: boolean; phoneNumber?: string } }) => {
      const response = await apiRequest("PATCH", `/api/admin/users/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
    },
  });
}

export function useAdminMeditations() {
  return useQuery<AdminMeditation[]>({
    queryKey: ["/api/admin/meditations"],
  });
}

export function useCreateAdminMeditation() {
  return useMutation({
    mutationFn: async (data: { title: string; description?: string; script: string; category?: string; gender?: string; language?: string; isPublished?: boolean }) => {
      const response = await apiRequest("POST", "/api/admin/meditations", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/meditations"] });
    },
  });
}

export function useUpdateAdminMeditation() {
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<AdminMeditation> }) => {
      const response = await apiRequest("PATCH", `/api/admin/meditations/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/meditations"] });
    },
  });
}

export function useDeleteAdminMeditation() {
  return useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("DELETE", `/api/admin/meditations/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/meditations"] });
    },
  });
}

export function useGenerateMeditationVariants() {
  return useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("POST", `/api/admin/meditations/${id}/generate-variants`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/meditations"] });
    },
  });
}

export function useQuickAddMeditation() {
  return useMutation({
    mutationFn: async (data: { title: string; script: string; category?: string; publishAll?: boolean }) => {
      const response = await apiRequest("POST", "/api/admin/meditations/quick-add", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/meditations"] });
    },
  });
}

export function useGenerateMeditationAudio() {
  return useMutation({
    mutationFn: async ({ id, voiceId }: { id: number; voiceId?: string }) => {
      const response = await apiRequest("POST", `/api/admin/meditations/${id}/generate-audio`, { voiceId });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/meditations"] });
    },
  });
}

export function useUploadMeditationAudio() {
  return useMutation({
    mutationFn: async ({ id, file }: { id: number; file: File }) => {
      const formData = new FormData();
      formData.append('audio', file);
      
      const response = await fetch(`/api/admin/meditations/${id}/upload-audio`, {
        method: 'POST',
        credentials: 'include',
        body: formData
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to upload audio');
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/meditations"] });
    },
  });
}

export function useElevenLabsVoices() {
  return useQuery<Array<{ voice_id: string; name: string }>>({
    queryKey: ["/api/admin/elevenlabs/voices"],
  });
}

export function useAdminVideos() {
  return useQuery<Video[]>({
    queryKey: ["/api/admin/videos"],
  });
}

export function useCreateAdminVideo() {
  return useMutation({
    mutationFn: async (data: { title: string; description?: string; url: string; category?: string; isPublished?: boolean }) => {
      const response = await apiRequest("POST", "/api/admin/videos", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/videos"] });
    },
  });
}

export function useUpdateAdminVideo() {
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Video> }) => {
      const response = await apiRequest("PATCH", `/api/admin/videos/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/videos"] });
    },
  });
}

export function useDeleteAdminVideo() {
  return useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("DELETE", `/api/admin/videos/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/videos"] });
    },
  });
}

export function useSendAdminMessage() {
  return useMutation({
    mutationFn: async (data: { toUserId: string; subject: string; content: string }) => {
      const response = await apiRequest("POST", "/api/admin/messages", data);
      return response.json();
    },
  });
}

// Reading Plan Hooks
export function useReadingPlans() {
  return useQuery<ReadingPlan[]>({
    queryKey: ["/api/reading-plan"],
  });
}

export function useCreateReadingPlan() {
  return useMutation({
    mutationFn: async (data: { title: string; startDate: string; isActive?: boolean }) => {
      const response = await apiRequest("POST", "/api/reading-plan", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reading-plan"] });
    },
  });
}

export function useUpdateReadingPlan() {
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<ReadingPlan> }) => {
      const response = await apiRequest("PATCH", `/api/reading-plan/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reading-plan"] });
    },
  });
}

// Chapter Video Hooks
export function useChapterVideos() {
  return useQuery<ChapterVideo[]>({
    queryKey: ["/api/chapter-videos"],
  });
}

export function useCreateChapterVideo() {
  return useMutation({
    mutationFn: async (data: {
      planId?: number | null;
      dayNumber?: number;
      chapterOrder?: number;
      bookName: string;
      chapterNumber: number;
      title: string;
      videoUrl?: string;
      thumbnailUrl?: string;
      durationSeconds?: number;
      language?: string;
      textContent?: string;
    }) => {
      const response = await apiRequest("POST", "/api/chapter-videos", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/chapter-videos"] });
    },
  });
}

export function useUpdateChapterVideo() {
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<ChapterVideo> }) => {
      const response = await apiRequest("PATCH", `/api/chapter-videos/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/chapter-videos"] });
    },
  });
}

export function useDeleteChapterVideo() {
  return useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("DELETE", `/api/chapter-videos/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/chapter-videos"] });
    },
  });
}

// Voice Profile Admin Hooks
export function useAdminVoiceProfiles() {
  return useQuery<VoiceProfile[]>({
    queryKey: ["/api/admin/voice-profiles"],
  });
}

export function useDeleteVoiceProfile() {
  return useMutation({
    mutationFn: async (userId: string) => {
      const response = await apiRequest("DELETE", `/api/admin/voice-profiles/${userId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/voice-profiles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
    },
  });
}

export function useResetVoiceAttempts() {
  return useMutation({
    mutationFn: async (userId: string) => {
      const response = await apiRequest("POST", `/api/admin/voice-profiles/${userId}/reset-attempts`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/voice-profiles"] });
    },
  });
}
