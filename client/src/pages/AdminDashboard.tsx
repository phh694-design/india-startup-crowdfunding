import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle, XCircle, Flag, Pause, Play, Eye, ShieldCheck, ShieldAlert, Clock, AlertTriangle, Loader2 } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatINR } from "@shared/constants";
import { useToast } from "@/hooks/use-toast";

interface AdminProject {
  id: number;
  creatorId: string;
  title: string;
  description: string;
  imageUrl: string;
  goalAmount: string;
  currentAmount: string;
  category: string;
  status: string;
  deadline: string;
  createdAt: string;
  fundingState: string | null;
  isFlagged: boolean | null;
  flagReason: string | null;
  isPaused: boolean | null;
  pauseReason: string | null;
  creatorVerified: boolean;
  creatorVerification?: {
    legalName: string;
    startupName: string | null;
    city: string;
    state: string;
    linkedinUrl: string | null;
    idType: string;
  } | null;
}

const statusColors: Record<string, string> = {
  pending_approval: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
  active: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  completed: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

export default function AdminDashboard() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [flagReason, setFlagReason] = useState("");
  const [pauseReason, setPauseReason] = useState("");

  const { data: adminCheck, isLoading: adminCheckLoading } = useQuery<{ isAdmin: boolean }>({
    queryKey: ["/api/admin/check"],
    enabled: isAuthenticated,
  });

  const { data: projects, isLoading: projectsLoading } = useQuery<AdminProject[]>({
    queryKey: ["/api/admin/projects"],
    enabled: adminCheck?.isAdmin === true,
  });

  const approveMutation = useMutation({
    mutationFn: async (projectId: number) => {
      return apiRequest("POST", `/api/admin/projects/${projectId}/approve`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/projects"] });
      toast({ title: "Project approved successfully" });
    },
    onError: () => {
      toast({ title: "Failed to approve project", variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (projectId: number) => {
      return apiRequest("POST", `/api/admin/projects/${projectId}/reject`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/projects"] });
      toast({ title: "Project rejected" });
    },
    onError: () => {
      toast({ title: "Failed to reject project", variant: "destructive" });
    },
  });

  const flagMutation = useMutation({
    mutationFn: async ({ projectId, reason }: { projectId: number; reason: string }) => {
      return apiRequest("POST", `/api/admin/projects/${projectId}/flag`, { reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/projects"] });
      toast({ title: "Project flagged" });
      setFlagReason("");
    },
    onError: () => {
      toast({ title: "Failed to flag project", variant: "destructive" });
    },
  });

  const unflagMutation = useMutation({
    mutationFn: async (projectId: number) => {
      return apiRequest("POST", `/api/admin/projects/${projectId}/unflag`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/projects"] });
      toast({ title: "Flag removed" });
    },
    onError: () => {
      toast({ title: "Failed to remove flag", variant: "destructive" });
    },
  });

  const pauseMutation = useMutation({
    mutationFn: async ({ projectId, reason }: { projectId: number; reason: string }) => {
      return apiRequest("POST", `/api/admin/projects/${projectId}/pause`, { reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/projects"] });
      toast({ title: "Project paused" });
      setPauseReason("");
    },
    onError: () => {
      toast({ title: "Failed to pause project", variant: "destructive" });
    },
  });

  const unpauseMutation = useMutation({
    mutationFn: async (projectId: number) => {
      return apiRequest("POST", `/api/admin/projects/${projectId}/unpause`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/projects"] });
      toast({ title: "Project unpaused" });
    },
    onError: () => {
      toast({ title: "Failed to unpause project", variant: "destructive" });
    },
  });

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      window.location.href = "/api/login";
    }
  }, [isAuthenticated, authLoading]);

  useEffect(() => {
    if (!adminCheckLoading && adminCheck && !adminCheck.isAdmin) {
      setLocation("/");
    }
  }, [adminCheck, adminCheckLoading, setLocation]);

  if (authLoading || adminCheckLoading || projectsLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container-custom py-12">
          <Skeleton className="h-12 w-64 mb-8" />
          <Skeleton className="h-[600px] w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!adminCheck?.isAdmin) {
    return null;
  }

  const pendingProjects = projects?.filter((p) => p.status === "pending_approval") || [];
  const activeProjects = projects?.filter((p) => p.status === "active") || [];
  const flaggedProjects = projects?.filter((p) => p.isFlagged) || [];
  const pausedProjects = projects?.filter((p) => p.isPaused) || [];

  const renderProjectRow = (project: AdminProject) => (
    <Card key={project.id} className="overflow-hidden" data-testid={`card-admin-project-${project.id}`}>
      <CardContent className="p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <img
            src={project.imageUrl}
            alt={project.title}
            className="w-full md:w-32 h-24 object-cover rounded-md"
          />
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
              <div>
                <Link href={`/projects/${project.id}`}>
                  <h3 className="font-semibold text-lg hover:text-primary transition-colors" data-testid={`text-project-title-${project.id}`}>
                    {project.title}
                  </h3>
                </Link>
                <p className="text-sm text-muted-foreground">{project.category}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge className={statusColors[project.status] || "bg-gray-100"}>
                  {project.status.replace("_", " ")}
                </Badge>
                {project.creatorVerified ? (
                  <Badge variant="outline" className="gap-1 text-green-600 border-green-300">
                    <ShieldCheck className="h-3 w-3" />
                    Verified
                  </Badge>
                ) : (
                  <Badge variant="outline" className="gap-1 text-amber-600 border-amber-300">
                    <ShieldAlert className="h-3 w-3" />
                    Unverified
                  </Badge>
                )}
                {project.isFlagged && (
                  <Badge variant="destructive" className="gap-1">
                    <Flag className="h-3 w-3" />
                    Flagged
                  </Badge>
                )}
                {project.isPaused && (
                  <Badge variant="secondary" className="gap-1">
                    <Pause className="h-3 w-3" />
                    Paused
                  </Badge>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm mb-3">
              <div>
                <span className="text-muted-foreground">Goal:</span>{" "}
                <span className="font-medium">{formatINR(Number(project.goalAmount))}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Raised:</span>{" "}
                <span className="font-medium">{formatINR(Number(project.currentAmount))}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Deadline:</span>{" "}
                <span className="font-medium">{new Date(project.deadline).toLocaleDateString()}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Created:</span>{" "}
                <span className="font-medium">{new Date(project.createdAt).toLocaleDateString()}</span>
              </div>
            </div>

            {project.creatorVerification && (
              <div className="bg-muted/50 rounded-md p-2 text-sm mb-3">
                <p><span className="text-muted-foreground">Creator:</span> {project.creatorVerification.legalName}</p>
                {project.creatorVerification.startupName && (
                  <p><span className="text-muted-foreground">Startup:</span> {project.creatorVerification.startupName}</p>
                )}
                <p><span className="text-muted-foreground">Location:</span> {project.creatorVerification.city}, {project.creatorVerification.state}</p>
                <p><span className="text-muted-foreground">ID Type:</span> {project.creatorVerification.idType}</p>
              </div>
            )}

            {project.flagReason && (
              <div className="bg-red-50 dark:bg-red-900/20 rounded-md p-2 text-sm mb-3">
                <span className="text-red-600 dark:text-red-400 font-medium">Flag Reason:</span> {project.flagReason}
              </div>
            )}

            {project.pauseReason && (
              <div className="bg-amber-50 dark:bg-amber-900/20 rounded-md p-2 text-sm mb-3">
                <span className="text-amber-600 dark:text-amber-400 font-medium">Pause Reason:</span> {project.pauseReason}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {project.status === "pending_approval" && (
                <>
                  <Button
                    size="sm"
                    onClick={() => approveMutation.mutate(project.id)}
                    disabled={approveMutation.isPending}
                    data-testid={`button-approve-${project.id}`}
                  >
                    {approveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4 mr-1" />}
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => rejectMutation.mutate(project.id)}
                    disabled={rejectMutation.isPending}
                    data-testid={`button-reject-${project.id}`}
                  >
                    {rejectMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4 mr-1" />}
                    Reject
                  </Button>
                </>
              )}

              {!project.isFlagged ? (
                <Dialog>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="outline" data-testid={`button-flag-${project.id}`}>
                      <Flag className="h-4 w-4 mr-1" />
                      Flag
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Flag Project</DialogTitle>
                      <DialogDescription>
                        Provide a reason for flagging this project. This will be visible to admins.
                      </DialogDescription>
                    </DialogHeader>
                    <Textarea
                      placeholder="Enter reason for flagging..."
                      value={flagReason}
                      onChange={(e) => setFlagReason(e.target.value)}
                      data-testid="input-flag-reason"
                    />
                    <Button
                      onClick={() => flagMutation.mutate({ projectId: project.id, reason: flagReason })}
                      disabled={!flagReason.trim() || flagMutation.isPending}
                      data-testid="button-confirm-flag"
                    >
                      {flagMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                      Confirm Flag
                    </Button>
                  </DialogContent>
                </Dialog>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => unflagMutation.mutate(project.id)}
                  disabled={unflagMutation.isPending}
                  data-testid={`button-unflag-${project.id}`}
                >
                  {unflagMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flag className="h-4 w-4 mr-1" />}
                  Remove Flag
                </Button>
              )}

              {project.status === "active" && (
                <>
                  {!project.isPaused ? (
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button size="sm" variant="outline" data-testid={`button-pause-${project.id}`}>
                          <Pause className="h-4 w-4 mr-1" />
                          Pause
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Pause Campaign</DialogTitle>
                          <DialogDescription>
                            Provide a reason for pausing this campaign. This will temporarily stop it from accepting pledges.
                          </DialogDescription>
                        </DialogHeader>
                        <Textarea
                          placeholder="Enter reason for pausing..."
                          value={pauseReason}
                          onChange={(e) => setPauseReason(e.target.value)}
                          data-testid="input-pause-reason"
                        />
                        <Button
                          onClick={() => pauseMutation.mutate({ projectId: project.id, reason: pauseReason })}
                          disabled={!pauseReason.trim() || pauseMutation.isPending}
                          data-testid="button-confirm-pause"
                        >
                          {pauseMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                          Confirm Pause
                        </Button>
                      </DialogContent>
                    </Dialog>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => unpauseMutation.mutate(project.id)}
                      disabled={unpauseMutation.isPending}
                      data-testid={`button-unpause-${project.id}`}
                    >
                      {unpauseMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 mr-1" />}
                      Unpause
                    </Button>
                  )}
                </>
              )}

              <Link href={`/projects/${project.id}`}>
                <Button size="sm" variant="ghost" data-testid={`button-view-${project.id}`}>
                  <Eye className="h-4 w-4 mr-1" />
                  View
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="min-h-screen bg-background font-body">
      <Navbar />

      <div className="container-custom py-12">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-10">
          <div>
            <h1 className="text-3xl md:text-4xl font-display font-bold text-secondary">Admin Dashboard</h1>
            <p className="text-muted-foreground mt-1">Manage projects, approvals, and platform moderation.</p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <Badge variant="outline" className="text-lg px-4 py-2">
              {projects?.length || 0} Total Projects
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="p-4 text-center">
              <div className="flex items-center justify-center gap-2 mb-2">
                <Clock className="h-5 w-5 text-amber-500" />
                <span className="text-2xl font-bold">{pendingProjects.length}</span>
              </div>
              <p className="text-sm text-muted-foreground">Pending Approval</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="flex items-center justify-center gap-2 mb-2">
                <CheckCircle className="h-5 w-5 text-green-500" />
                <span className="text-2xl font-bold">{activeProjects.length}</span>
              </div>
              <p className="text-sm text-muted-foreground">Active</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="flex items-center justify-center gap-2 mb-2">
                <Flag className="h-5 w-5 text-red-500" />
                <span className="text-2xl font-bold">{flaggedProjects.length}</span>
              </div>
              <p className="text-sm text-muted-foreground">Flagged</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="flex items-center justify-center gap-2 mb-2">
                <Pause className="h-5 w-5 text-amber-500" />
                <span className="text-2xl font-bold">{pausedProjects.length}</span>
              </div>
              <p className="text-sm text-muted-foreground">Paused</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="pending" className="space-y-6">
          <TabsList className="bg-secondary/5 p-1 rounded-xl flex-wrap">
            <TabsTrigger value="pending" className="rounded-lg data-[state=active]:bg-white dark:data-[state=active]:bg-secondary/20 data-[state=active]:shadow-sm" data-testid="tab-pending">
              <Clock className="mr-2 h-4 w-4" />
              Pending ({pendingProjects.length})
            </TabsTrigger>
            <TabsTrigger value="all" className="rounded-lg data-[state=active]:bg-white dark:data-[state=active]:bg-secondary/20 data-[state=active]:shadow-sm" data-testid="tab-all-projects">
              <Eye className="mr-2 h-4 w-4" />
              All Projects
            </TabsTrigger>
            <TabsTrigger value="flagged" className="rounded-lg data-[state=active]:bg-white dark:data-[state=active]:bg-secondary/20 data-[state=active]:shadow-sm" data-testid="tab-flagged">
              <AlertTriangle className="mr-2 h-4 w-4" />
              Flagged ({flaggedProjects.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pending" className="space-y-4">
            {pendingProjects.length === 0 ? (
              <Card className="border-dashed border-2 border-border/60 bg-transparent shadow-none">
                <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                  <CheckCircle className="h-12 w-12 text-green-500 mb-4" />
                  <h3 className="text-xl font-bold text-secondary">All caught up</h3>
                  <p className="text-muted-foreground mt-2">No projects pending approval.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">{pendingProjects.map(renderProjectRow)}</div>
            )}
          </TabsContent>

          <TabsContent value="all" className="space-y-4">
            {!projects || projects.length === 0 ? (
              <Card className="border-dashed border-2 border-border/60 bg-transparent shadow-none">
                <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                  <Eye className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-xl font-bold text-secondary">No projects yet</h3>
                  <p className="text-muted-foreground mt-2">Projects will appear here once created.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">{projects.map(renderProjectRow)}</div>
            )}
          </TabsContent>

          <TabsContent value="flagged" className="space-y-4">
            {flaggedProjects.length === 0 ? (
              <Card className="border-dashed border-2 border-border/60 bg-transparent shadow-none">
                <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                  <Flag className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-xl font-bold text-secondary">No flagged projects</h3>
                  <p className="text-muted-foreground mt-2">Flagged projects will appear here.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">{flaggedProjects.map(renderProjectRow)}</div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
