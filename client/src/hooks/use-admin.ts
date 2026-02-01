import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { User, AdminMeditation, Video, AdminMessage } from "@shared/schema";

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
    mutationFn: async (data: { title: string; description?: string; script: string; category?: string; isPublished?: boolean }) => {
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
