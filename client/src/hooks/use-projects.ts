import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type CreateProjectInput, type PledgeInput } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import type { PledgeWithDetails, UpdateRewardStatusRequest } from "@shared/schema";

export function useProjects(category?: string, search?: string) {
  const queryParams = new URLSearchParams();
  if (category && category !== "All") queryParams.append("category", category);
  if (search) queryParams.append("search", search);

  const url = `${api.projects.list.path}?${queryParams.toString()}`;

  return useQuery({
    queryKey: [api.projects.list.path, category, search],
    queryFn: async () => {
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch projects");
      return api.projects.list.responses[200].parse(await res.json());
    },
  });
}

export function useProject(id: number) {
  return useQuery({
    queryKey: [api.projects.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.projects.get.path, { id });
      const res = await fetch(url, { credentials: "include" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch project");
      return api.projects.get.responses[200].parse(await res.json());
    },
    enabled: !!id,
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: CreateProjectInput) => {
      // Validate with schema before sending
      const validated = api.projects.create.input.parse(data);
      
      const res = await fetch(api.projects.create.path, {
        method: api.projects.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });

      if (!res.ok) {
        if (res.status === 401) throw new Error("Please login to create a project");
        const error = await res.json();
        throw new Error(error.message || "Failed to create project");
      }
      return api.projects.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.projects.list.path] });
      toast({
        title: "Success!",
        description: "Your project has been launched successfully.",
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

export function usePledgeProject() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, amount, rewardTierId }: { id: number; amount: string; rewardTierId: number }) => {
      const url = buildUrl(api.projects.pledge.path, { id });
      
      const res = await fetch(url, {
        method: api.projects.pledge.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, rewardTierId }),
        credentials: "include",
      });

      if (!res.ok) {
        if (res.status === 401) throw new Error("Please login to support this project");
        const error = await res.json();
        throw new Error(error.message || "Failed to pledge");
      }
      return api.projects.pledge.responses[201].parse(await res.json());
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.projects.get.path, variables.id] });
      queryClient.invalidateQueries({ queryKey: [api.projects.list.path] });
      queryClient.invalidateQueries({ queryKey: ['/api/projects', variables.id, 'tiers'] });
      queryClient.invalidateQueries({ queryKey: [api.me.pledges.path] });
      toast({
        title: "Thank you for your support!",
        description: "Your contribution has been received. The creator will deliver your rewards.",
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

export function useMyPledges() {
  return useQuery<PledgeWithDetails[]>({
    queryKey: [api.me.pledges.path],
    queryFn: async () => {
      const res = await fetch(api.me.pledges.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch your pledges");
      return res.json();
    },
  });
}

export function useCreatorPledges() {
  return useQuery({
    queryKey: [api.creator.pledges.path],
    queryFn: async () => {
      const res = await fetch(api.creator.pledges.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch pledges");
      return res.json();
    },
  });
}

export function useUpdatePledgeStatus() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ pledgeId, status, note }: { pledgeId: number } & UpdateRewardStatusRequest) => {
      const url = buildUrl(api.creator.updatePledgeStatus.path, { pledgeId });
      const res = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, note }),
        credentials: "include",
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to update status");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.creator.pledges.path] });
      toast({
        title: "Status Updated",
        description: "Reward fulfillment status has been updated.",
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
