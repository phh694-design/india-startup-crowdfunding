import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/hooks/use-auth";
import { useProjects } from "@/hooks/use-projects";
import { useVerificationStatus } from "@/hooks/use-verification";
import { ProjectCard } from "@/components/ProjectCard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PlusCircle, PackageOpen, HeartHandshake, ShieldCheck, ShieldAlert } from "lucide-react";
import { Link } from "wouter";
import { useEffect } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { data: verificationStatus, isLoading: verificationLoading } = useVerificationStatus();
  // In a real app, we'd have specific endpoints for "my projects" and "my pledges"
  // For MVP, we fetch all and filter client-side (not efficient for scale, but works for MVP)
  const { data: allProjects, isLoading: projectsLoading } = useProjects();

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      window.location.href = "/api/login";
    }
  }, [isAuthenticated, authLoading]);

  if (authLoading || projectsLoading || verificationLoading) {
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
  
  // Mock backed projects (since we don't have the "my pledges" endpoint in this MVP scope yet)
  const backedProjects: any[] = []; 
  
  const isVerified = verificationStatus?.isVerified ?? false;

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
          <TabsList className="bg-secondary/5 p-1 rounded-xl">
            <TabsTrigger value="created" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
              <PackageOpen className="mr-2 h-4 w-4" /> Created Projects
            </TabsTrigger>
            <TabsTrigger value="backed" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
              <HeartHandshake className="mr-2 h-4 w-4" /> Supported Projects
            </TabsTrigger>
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

          <TabsContent value="backed">
            <Card className="border-dashed border-2 border-border/60 bg-transparent shadow-none">
              <CardContent className="flex flex-col items-center justify-center py-20 text-center">
                <div className="bg-secondary/10 p-4 rounded-full mb-4">
                  <HeartHandshake className="h-8 w-8 text-secondary" />
                </div>
                <h3 className="text-xl font-bold text-secondary">No contributions yet</h3>
                <p className="text-muted-foreground mt-2 max-w-sm mx-auto">
                  You haven't supported any projects yet. Explore creative ideas and get exclusive rewards.
                </p>
                <Link href="/">
                  <Button className="mt-6" variant="outline">Explore Projects</Button>
                </Link>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
