import { Link } from "wouter";
import { type Project } from "@shared/schema";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { CalendarClock, MapPin, IndianRupee } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface ProjectCardProps {
  project: Project;
}

export function ProjectCard({ project }: ProjectCardProps) {
  const percentFunded = Math.min(100, Math.round((Number(project.currentAmount) / Number(project.goalAmount)) * 100));
  const daysLeft = Math.max(0, Math.ceil((new Date(project.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));

  return (
    <Link href={`/projects/${project.id}`}>
      <div className="group cursor-pointer h-full">
        <Card className="h-full overflow-hidden border-border/50 bg-card hover:shadow-xl hover:shadow-primary/5 hover:-translate-y-1 transition-all duration-300 rounded-2xl">
          <div className="relative aspect-video overflow-hidden">
            <img 
              src={project.imageUrl} 
              alt={project.title}
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute top-3 left-3">
              <span className="px-3 py-1 text-xs font-bold uppercase tracking-wider bg-white/90 backdrop-blur text-secondary rounded-full shadow-sm">
                {project.category}
              </span>
            </div>
          </div>

          <CardHeader className="p-5 pb-2">
            <h3 className="text-xl font-display font-bold text-secondary group-hover:text-primary transition-colors line-clamp-1">
              {project.title}
            </h3>
            <p className="text-muted-foreground text-sm line-clamp-2 mt-2 h-10">
              {project.description}
            </p>
          </CardHeader>

          <CardContent className="p-5 pt-2">
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm font-medium">
                  <span className="text-primary">{percentFunded}% funded</span>
                  <span className="text-muted-foreground">₹{Number(project.currentAmount).toLocaleString()}</span>
                </div>
                <Progress value={percentFunded} className="h-2 bg-secondary/10" indicatorClassName="bg-primary" />
              </div>
            </div>
          </CardContent>

          <CardFooter className="p-5 pt-0 flex justify-between items-center text-sm text-muted-foreground border-t border-border/50 bg-secondary/5 mt-auto h-12">
            <div className="flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4" />
              <span>{daysLeft} days left</span>
            </div>
            <div className="flex items-center gap-1.5">
              <IndianRupee className="w-4 h-4" />
              <span>Goal: ₹{Number(project.goalAmount).toLocaleString()}</span>
            </div>
          </CardFooter>
        </Card>
      </div>
    </Link>
  );
}
