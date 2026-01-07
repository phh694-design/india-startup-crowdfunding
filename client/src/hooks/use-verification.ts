import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type VerificationInput } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import type { CreatorVerification } from "@shared/schema";

export function useVerification() {
  return useQuery<CreatorVerification | null>({
    queryKey: [api.verification.get.path],
    queryFn: async () => {
      const res = await fetch(api.verification.get.path, { credentials: "include" });
      if (res.status === 401) return null;
      if (!res.ok) throw new Error("Failed to fetch verification");
      return res.json();
    },
  });
}

export function useVerificationStatus() {
  return useQuery<{ isVerified: boolean }>({
    queryKey: [api.verification.status.path],
    queryFn: async () => {
      const res = await fetch(api.verification.status.path, { credentials: "include" });
      if (res.status === 401) return { isVerified: false };
      if (!res.ok) throw new Error("Failed to fetch verification status");
      return res.json();
    },
  });
}

export function useSubmitVerification() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: VerificationInput) => {
      const res = await fetch(api.verification.create.path, {
        method: api.verification.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });

      if (!res.ok) {
        if (res.status === 401) throw new Error("Please login to complete verification");
        const error = await res.json();
        throw new Error(error.message || "Failed to submit verification");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.verification.get.path] });
      queryClient.invalidateQueries({ queryKey: [api.verification.status.path] });
      toast({
        title: "Verification Complete!",
        description: "You can now launch projects on IndiaStart.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
