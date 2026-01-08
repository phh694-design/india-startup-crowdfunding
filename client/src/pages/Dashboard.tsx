import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/hooks/use-auth";
import { useProjects, useMyPledges, useCreatorPledges, useUpdatePledgeStatus } from "@/hooks/use-projects";
import { useVerificationStatus } from "@/hooks/use-verification";
import { ProjectCard } from "@/components/ProjectCard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlusCircle, PackageOpen, HeartHandshake, ShieldCheck, ShieldAlert, Gift, Clock, CheckCircle2, Loader2, Truck } from "lucide-react";
import { Link } from "wouter";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { RewardStatus, REWARD_STATUSES } from "@shared/schema";
import { formatINR } from "@shared/constants";

const statusConfig: Record<string, { label: string; icon: typeof Clock; variant: "default" | "secondary" | "outline" }> = {
  pending: { label: "Pending", icon: Clock, variant: "secondary" },
  in_progress: { label: "In Progress", icon: Truck, variant: "outline" },
  delivered: { label: "Delivered", icon: CheckCircle2, variant: "default" },
};

export default function Dashboard() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { data: verificationStatus, isLoading: verificationLoading } = useVerificationStatus();
  const { data: allProjects, isLoading: projectsLoading } = useProjects();
  const { data: myPledges, isLoading: pledgesLoading } = useMyPledges();
  const { data: creatorPledges, isLoading: creatorPledgesLoading } = useCreatorPledges();
  const updateStatus = useUpdatePledgeStatus();

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      window.location.href = "/api/login";
    }
  }, [isAuthenticated, authLoading]);

  if (authLoading || projectsLoading || verificationLoading || pledgesLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container-custom py-12">
          <Skeleton className="h-12 w-48 mb-8" />
          <Skeleton className="h-[400px] w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  // Filter projects created by current user
  const myProjects = allProjects?.filter(p => p.creatorId === user?.id) || [];
  
  const isVerified = verificationStatus?.isVerified ?? false;
  
  const handleStatusUpdate = (pledgeId: number, newStatus: string) => {
    updateStatus.mutate({ pledgeId, status: newStatus as RewardStatus });
  };

  return (
    <div className="min-h-screen bg-background font-body">
      <Navbar />
      
      <div className="container-custom py-12">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-10">
          <div>
            <h1 className="text-3xl md:text-4xl font-display font-bold text-secondary">Dashboard</h1>
            <p className="text-muted-foreground mt-1">Manage your campaigns and track your support activity.</p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <Link href="/verification">
              <Button variant="outline" className="gap-2" data-testid="button-verification-status">
                {isVerified ? (
                  <>
                    <ShieldCheck className="h-4 w-4 text-green-600" />
                    <span className="text-green-700 dark:text-green-400">Verified</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="h-4 w-4 text-amber-600" />
                    <span className="text-amber-700 dark:text-amber-400">Get Verified</span>
                  </>
                )}
              </Button>
            </Link>
            <Link href="/create-project">
              <Button className="shadow-lg shadow-primary/20" data-testid="button-new-project">
                <PlusCircle className="mr-2 h-4 w-4" /> New Project
              </Button>
            </Link>
          </div>
        </div>

        <Tabs defaultValue="created" className="space-y-8">
          <TabsList className="bg-secondary/5 p-1 rounded-xl flex-wrap">
            <TabsTrigger value="created" className="rounded-lg data-[state=active]:bg-white dark:data-[state=active]:bg-secondary/20 data-[state=active]:shadow-sm">
              <PackageOpen className="mr-2 h-4 w-4" /> My Projects
            </TabsTrigger>
            <TabsTrigger value="backed" className="rounded-lg data-[state=active]:bg-white dark:data-[state=active]:bg-secondary/20 data-[state=active]:shadow-sm">
              <Gift className="mr-2 h-4 w-4" /> My Rewards
            </TabsTrigger>
            {myProjects.length > 0 && (
              <TabsTrigger value="fulfillment" className="rounded-lg data-[state=active]:bg-white dark:data-[state=active]:bg-secondary/20 data-[state=active]:shadow-sm">
                <Truck className="mr-2 h-4 w-4" /> Fulfillment
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="created" className="space-y-6">
            {myProjects.length === 0 ? (
              <Card className="border-dashed border-2 border-border/60 bg-transparent shadow-none">
                <CardContent className="flex flex-col items-center justify-center py-20 text-center">
                  <div className="bg-primary/10 p-4 rounded-full mb-4">
                    <PackageOpen className="h-8 w-8 text-primary" />
                  </div>
                  <h3 className="text-xl font-bold text-secondary">No projects yet</h3>
                  <p className="text-muted-foreground mt-2 max-w-sm mx-auto">
                    You haven't launched any campaigns yet. Start your journey today!
                  </p>
                  <Link href="/create-project">
                    <Button className="mt-6" variant="outline">Create your first project</Button>
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {myProjects.map((project) => (
                  <ProjectCard key={project.id} project={project} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="backed" className="space-y-4">
            {!myPledges || myPledges.length === 0 ? (
              <Card className="border-dashed border-2 border-border/60 bg-transparent shadow-none">
                <CardContent className="flex flex-col items-center justify-center py-20 text-center">
                  <div className="bg-secondary/10 p-4 rounded-full mb-4">
                    <Gift className="h-8 w-8 text-secondary" />
                  </div>
                  <h3 className="text-xl font-bold text-secondary">No rewards yet</h3>
                  <p className="text-muted-foreground mt-2 max-w-sm mx-auto">
                    You haven't supported any projects yet. Explore creative ideas and get exclusive rewards.
                  </p>
                  <Link href="/">
                    <Button className="mt-6" variant="outline">Explore Projects</Button>
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {myPledges.map((pledge) => {
                  const config = statusConfig[pledge.rewardStatus] || statusConfig.pending;
                  const StatusIcon = config.icon;
                  return (
                    <Card key={pledge.id} data-testid={`card-pledge-${pledge.id}`}>
                      <CardContent className="p-4 sm:p-6">
                        <div className="flex flex-col sm:flex-row gap-4">
                          <img 
                            src={pledge.projectImage} 
                            alt={pledge.projectTitle}
                            className="w-full sm:w-24 h-32 sm:h-24 object-cover rounded-lg"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                              <Link href={`/project/${pledge.projectId}`}>
                                <h3 className="font-semibold text-lg hover:text-primary transition-colors" data-testid={`text-project-title-${pledge.id}`}>
                                  {pledge.projectTitle}
                                </h3>
                              </Link>
                              <Badge variant={config.variant} className="gap-1">
                                <StatusIcon className="h-3 w-3" />
                                {config.label}
                              </Badge>
                            </div>
                            <p className="text-muted-foreground text-sm mb-2">{pledge.tierTitle}</p>
                            <p className="text-sm text-muted-foreground/80 line-clamp-2">{pledge.tierDescription}</p>
                            <div className="flex flex-wrap items-center gap-4 mt-3 text-sm">
                              <span className="font-medium text-primary">Pledged: {formatINR(pledge.amount)}</span>
                              <span className="text-muted-foreground">Est. Delivery: {pledge.estimatedDelivery}</span>
                            </div>
                            {pledge.statusNote && (
                              <p className="mt-2 text-sm bg-muted/50 p-2 rounded-md">{pledge.statusNote}</p>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="fulfillment" className="space-y-4">
            {creatorPledgesLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : !creatorPledges || creatorPledges.length === 0 ? (
              <Card className="border-dashed border-2 border-border/60 bg-transparent shadow-none">
                <CardContent className="flex flex-col items-center justify-center py-20 text-center">
                  <div className="bg-secondary/10 p-4 rounded-full mb-4">
                    <Truck className="h-8 w-8 text-secondary" />
                  </div>
                  <h3 className="text-xl font-bold text-secondary">No backers yet</h3>
                  <p className="text-muted-foreground mt-2 max-w-sm mx-auto">
                    When people support your projects, you can manage reward fulfillment here.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">Manage Reward Fulfillment</CardTitle>
                    <CardDescription>Update the status of rewards for your backers</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {creatorPledges.map((pledge: any) => {
                        const config = statusConfig[pledge.rewardStatus] || statusConfig.pending;
                        return (
                          <div 
                            key={pledge.id} 
                            className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 bg-muted/30 rounded-lg"
                            data-testid={`card-fulfillment-${pledge.id}`}
                          >
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate" data-testid={`text-backer-${pledge.id}`}>
                                {pledge.backerName || "Anonymous"}
                              </p>
                              <p className="text-sm text-muted-foreground truncate">{pledge.projectTitle} - {pledge.tierTitle}</p>
                              <p className="text-sm text-primary">{formatINR(pledge.amount)}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <Select 
                                value={pledge.rewardStatus} 
                                onValueChange={(value) => handleStatusUpdate(pledge.id, value)}
                                disabled={updateStatus.isPending}
                              >
                                <SelectTrigger className="w-36" data-testid={`select-status-${pledge.id}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="pending">Pending</SelectItem>
                                  <SelectItem value="in_progress">In Progress</SelectItem>
                                  <SelectItem value="delivered">Delivered</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
