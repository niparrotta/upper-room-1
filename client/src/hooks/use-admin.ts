import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { User, Video, AdminMessage, ReadingPlan, ChapterVideo, WalkEvent } from "@shared/schema";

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

export function useDeleteAdminUser() {
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/admin/users/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/leaderboard"] });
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

export function useAdminEvents() {
  return useQuery<WalkEvent[]>({
    queryKey: ["/api/admin/events"],
  });
}

export function useCreateEvent() {
  return useMutation({
    mutationFn: async (data: Omit<WalkEvent, "id" | "createdAt">) => {
      const response = await apiRequest("POST", "/api/admin/events", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/events"] });
    },
  });
}

export function useUpdateEvent() {
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<WalkEvent> }) => {
      const response = await apiRequest("PATCH", `/api/admin/events/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/events"] });
    },
  });
}

export function useDeleteEvent() {
  return useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("DELETE", `/api/admin/events/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/events"] });
    },
  });
}

export function useAICompose() {
  return useMutation({
    mutationFn: async (data: { prompt: string; recipientName?: string }) => {
      const response = await apiRequest("POST", "/api/admin/ai-compose", data);
      return response.json() as Promise<{ subject: string; content: string }>;
    },
  });
}

export function useBroadcastMessage() {
  return useMutation({
    mutationFn: async (data: { subject: string; content: string }) => {
      const response = await apiRequest("POST", "/api/admin/messages/broadcast", data);
      return response.json() as Promise<{ sent: number; total: number }>;
    },
  });
}
