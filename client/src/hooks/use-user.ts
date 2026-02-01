import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { User } from "@shared/schema";

export function useCurrentUser() {
  return useQuery<User>({
    queryKey: ["/api/users/me"],
  });
}

export function useUpdateUser() {
  return useMutation({
    mutationFn: async (data: { phoneNumber?: string; email?: string }) => {
      const response = await apiRequest("PATCH", "/api/users/me", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users/me"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
    },
  });
}
