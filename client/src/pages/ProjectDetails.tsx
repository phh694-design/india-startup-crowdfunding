import { useParams, Link } from "wouter";
import { useProject, usePledgeProject } from "@/hooks/use-projects";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogDescription
} from "@/components/ui/dialog";
import { Calendar, Tag, Share2, AlertCircle, CheckCircle2, ShieldCheck, ShieldAlert, Clock, Gift } from "lucide-react";
import { useState } from "react";
import { format } from "date-fns";
import type { RewardTier } from "@shared/schema";

export default function ProjectDetails() {
  const { id } = useParams();
  const projectId = Number(id);
  const { data: project, isLoading } = useProject(projectId);
  const { isAuthenticated } = useAuth();
  const pledgeMutation = usePledgeProject();
  
  const { data: rewardTiers = [] } = useQuery<RewardTier[]>({
    queryKey: ['/api/projects', projectId, 'tiers'],
    enabled: !!projectId,
  });
  
  const [pledgeAmount, setPledgeAmount] = useState("");
  const [isPledgeDialogOpen, setIsPledgeDialogOpen] = useState(false);
  const isPending = project?.status === "pending_approval";

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container-custom py-12 space-y-8">
          <Skeleton className="h-12 w-3/4" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
            <Skeleton className="lg:col-span-2 h-[400px] rounded-xl" />
            <div className="space-y-6">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container-custom py-20 text-center">
          <h1 className="text-3xl font-display font-bold">Project Not Found</h1>
          <Link href="/">
            <Button className="mt-4">Go Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  const percentFunded = Math.round((Number(project.currentAmount) / Number(project.goalAmount)) * 100);
  const daysLeft = Math.max(0, Math.ceil((new Date(project.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));

  const handlePledge = () => {
    if (!pledgeAmount || isNaN(Number(pledgeAmount))) return;
    pledgeMutation.mutate(
      { id: projectId, amount: pledgeAmount },
      {
        onSuccess: () => {
          setIsPledgeDialogOpen(false);
          setPledgeAmount("");
        }
      }
    );
  };

  return (
    <div className="min-h-screen bg-background font-body">
      <Navbar />
      
      <main className="container-custom py-12">
        {isPending && (
          <div className="mb-6 p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl flex items-center gap-3">
            <Clock className="w-6 h-6 text-amber-600 dark:text-amber-400 flex-shrink-0" />
            <div>
              <p className="font-semibold text-amber-800 dark:text-amber-200">Pending Approval</p>
              <p className="text-sm text-amber-700 dark:text-amber-300">
                This project is under review and not yet accepting contributions.
              </p>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="mb-8 max-w-4xl">
          <div className="flex items-center gap-3 text-sm font-medium text-primary mb-4 flex-wrap">
            <Tag className="w-4 h-4" />
            <span>{project.category}</span>
            {isPending && (
              <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-300">
                <Clock className="w-3 h-3 mr-1" /> Pending Approval
              </Badge>
            )}
          </div>
          <h1 className="text-4xl md:text-5xl font-display font-bold text-secondary leading-tight">
            {project.title}
          </h1>
          <p className="mt-4 text-xl text-muted-foreground">
            {project.description}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* Main Content (Image + Story) */}
          <div className="lg:col-span-2 space-y-12">
            <div className="rounded-2xl overflow-hidden shadow-2xl">
              <img 
                src={project.imageUrl} 
                alt={project.title} 
                className="w-full h-auto object-cover"
              />
            </div>

            <div className="prose prose-lg dark:prose-invert max-w-none">
              <h3 className="font-display font-bold text-2xl">About this project</h3>
              <p className="text-muted-foreground leading-relaxed">
                {project.description}
              </p>
              <div className="bg-secondary/5 p-6 rounded-xl border border-border mt-8">
                <h4 className="font-bold flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-primary" /> Risks and Challenges
                </h4>
                <p className="text-sm mt-2">
                  Every project comes with risks. We've planned extensively, but supply chain delays are possible. 
                  We commit to monthly updates to keep all supporters informed.
                </p>
              </div>
            </div>

            {/* Reward Tiers */}
            {rewardTiers.length > 0 && (
              <div className="space-y-6">
                <h3 className="font-display font-bold text-2xl flex items-center gap-2">
                  <Gift className="w-6 h-6 text-primary" /> Reward Tiers
                </h3>
                <div className="space-y-4">
                  {rewardTiers.map((tier) => (
                    <Card key={tier.id} className="p-6 border-border/50 hover:border-primary/30 transition-colors">
                      <div className="flex items-start justify-between gap-4 flex-wrap">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <h4 className="font-bold text-lg text-secondary">{tier.title}</h4>
                            {tier.maxBackers && (
                              <Badge variant="outline" className="text-xs">
                                {tier.currentBackers}/{tier.maxBackers} claimed
                              </Badge>
                            )}
                          </div>
                          <p className="text-muted-foreground mb-3">{tier.description}</p>
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <Calendar className="w-3 h-3" /> Est. delivery: {tier.estimatedDelivery}
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-2xl font-bold text-primary">₹{Number(tier.amount).toLocaleString()}</p>
                          <p className="text-xs text-muted-foreground">or more</p>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar (Funding Stats + Actions) */}
          <div className="lg:col-span-1">
            <div className="sticky top-28 space-y-6">
              {/* Creator Card */}
              <div className="flex items-center gap-4 p-4 rounded-xl bg-white dark:bg-slate-900 border border-border shadow-sm">
                <Avatar className="h-12 w-12 border-2 border-white shadow-md">
                  <AvatarFallback className="bg-primary text-white font-bold text-lg">
                    {(project as any).creatorName?.charAt(0) || "C"}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Created by</p>
                  <p className="font-bold text-secondary">{(project as any).creatorName || "Anonymous Creator"}</p>
                </div>
                {(project as any).creatorVerified ? (
                  <div className="flex items-center gap-1 px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-full text-xs font-semibold" data-testid="badge-verified">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Verified</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 px-2 py-1 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 rounded-full text-xs font-semibold" data-testid="badge-unverified">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>Unverified</span>
                  </div>
                )}
              </div>

              {/* Funding Progress Card */}
              <Card className="p-6 border-2 border-primary/10 shadow-xl shadow-primary/5">
                <div className="space-y-6">
                  <div className="space-y-2">
                    <div className="h-2 w-full bg-secondary/10 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-primary rounded-full transition-all duration-1000 ease-out"
                        style={{ width: `${Math.min(100, percentFunded)}%` }} 
                      />
                    </div>
                    <div className="flex justify-between items-end">
                      <span className="text-3xl font-display font-bold text-primary">₹{Number(project.currentAmount).toLocaleString()}</span>
                      <span className="text-sm font-medium text-muted-foreground mb-1">of ₹{Number(project.goalAmount).toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 py-4 border-y border-border/50">
                    <div>
                      <span className="block text-2xl font-bold text-secondary">{percentFunded}%</span>
                      <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Funded</span>
                    </div>
                    <div>
                      <span className="block text-2xl font-bold text-secondary">{daysLeft}</span>
                      <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Days to go</span>
                    </div>
                  </div>

                  <Dialog open={isPledgeDialogOpen} onOpenChange={setIsPledgeDialogOpen}>
                    <DialogTrigger asChild>
                      <Button 
                        size="lg" 
                        className="w-full text-lg py-6 font-bold rounded-xl shadow-lg shadow-primary/25 hover:shadow-primary/40 hover:-translate-y-0.5 transition-all"
                        disabled={project.status !== 'active'}
                        data-testid="button-support-project"
                      >
                        {isPending ? "Awaiting Approval" : "Support this Project"}
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-md">
                      <DialogHeader>
                        <DialogTitle className="text-2xl font-display">Support this Project</DialogTitle>
                        <DialogDescription>Contribute to {project.title} and receive exclusive rewards from the creator.</DialogDescription>
                      </DialogHeader>
                      
                      {!isAuthenticated ? (
                        <div className="py-6 text-center space-y-4">
                          <p>You need to be logged in to support this project.</p>
                          <a href="/api/login" className="block w-full">
                            <Button className="w-full">Log In to Continue</Button>
                          </a>
                        </div>
                      ) : (
                        <div className="space-y-4 py-4">
                          <div className="space-y-2">
                            <label className="text-sm font-medium">Contribution Amount (₹)</label>
                            <Input
                              type="number"
                              placeholder="Min ₹100"
                              value={pledgeAmount}
                              onChange={(e) => setPledgeAmount(e.target.value)}
                              className="text-lg py-6"
                              data-testid="input-pledge-amount"
                            />
                          </div>
                          <Button 
                            className="w-full py-6 text-lg font-bold" 
                            onClick={handlePledge}
                            disabled={pledgeMutation.isPending || !pledgeAmount}
                            data-testid="button-confirm-pledge"
                          >
                            {pledgeMutation.isPending ? "Processing..." : "Confirm Support"}
                          </Button>
                          <p className="text-xs text-muted-foreground text-center">
                            This is a contribution for rewards, not an investment.
                          </p>
                        </div>
                      )}
                    </DialogContent>
                  </Dialog>

                  <div className="flex justify-center">
                    <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-primary gap-2">
                      <Share2 className="w-4 h-4" /> Share this project
                    </Button>
                  </div>
                </div>
              </Card>

              {/* Deadline Info */}
              <div className="text-center text-sm text-muted-foreground bg-secondary/5 p-4 rounded-xl">
                <p>All or nothing. This project will only be funded if it reaches its goal by {format(new Date(project.deadline), 'MMM d, yyyy')}.</p>
              </div>

              {/* Reward-Based Disclaimer */}
              <div className="text-xs text-muted-foreground bg-amber-50 dark:bg-amber-950/30 p-4 rounded-xl border border-amber-200/50 dark:border-amber-800/30">
                <p className="font-semibold mb-1 text-amber-800 dark:text-amber-200">Not an Investment</p>
                <p className="leading-relaxed">
                  Your contribution is a donation or pre-purchase for rewards offered by the creator. 
                  This is not an investment and you will not receive equity, profit-sharing, or financial returns. 
                  Reward delivery is the creator's responsibility.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
