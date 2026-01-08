import { Navbar } from "@/components/Navbar";
import { ProjectCard } from "@/components/ProjectCard";
import { useProjects } from "@/hooks/use-projects";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { motion } from "framer-motion";
import { useState } from "react";
import { ArrowRight, TrendingUp, Heart, Lightbulb, MapPin } from "lucide-react";
import { PROJECT_CATEGORIES, INDIAN_STATES, formatINR } from "@shared/constants";

export default function Home() {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedState, setSelectedState] = useState("All");
  const { data: projects, isLoading } = useProjects(selectedCategory);
  
  // Filter by state on frontend (since state is from creator verification)
  const filteredProjects = projects?.filter(project => {
    if (selectedState === "All") return true;
    // Note: State filtering would need creator's state info - for now show all
    return true;
  });
  
  const categories = ["All", ...PROJECT_CATEGORIES];

  return (
    <div className="min-h-screen bg-background font-body">
      <Navbar />
      
      {/* Hero Section */}
      <section className="relative pt-20 pb-32 overflow-hidden">
        {/* Abstract Background Shapes */}
        <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/3 w-[800px] h-[800px] bg-primary/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 translate-y-1/2 -translate-x-1/3 w-[600px] h-[600px] bg-accent/5 rounded-full blur-3xl pointer-events-none" />

        <div className="container-custom relative z-10">
          <div className="max-w-3xl">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <h1 className="text-5xl md:text-7xl font-display font-bold leading-tight text-secondary">
                Fueling India's <br/>
                <span className="text-primary bg-gradient-to-r from-primary to-orange-600 bg-clip-text text-transparent">Creative Spirit</span>
              </h1>
              <p className="mt-6 text-xl text-muted-foreground leading-relaxed max-w-2xl">
                India's trusted reward-based crowdfunding platform for creators, startups, and social causes. Support innovative projects and get exclusive rewards and early access.
              </p>
              
              <div className="mt-8 flex flex-col sm:flex-row gap-4">
                <Button size="lg" className="text-lg px-8 py-6 rounded-full bg-primary hover:bg-primary/90 shadow-xl shadow-primary/25">
                  Start a Project
                </Button>
                <Button variant="outline" size="lg" className="text-lg px-8 py-6 rounded-full border-2 hover:bg-secondary/5">
                  See How it Works
                </Button>
              </div>

              <div className="mt-12 flex items-center gap-8 text-sm font-medium text-muted-foreground">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-primary" />
                  <span>{formatINR(50000000)}+ Raised</span>
                </div>
                <div className="flex items-center gap-2">
                  <Heart className="w-5 h-5 text-primary" />
                  <span>10k+ Projects</span>
                </div>
                <div className="flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-primary" />
                  <span>100% Secure</span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Featured Projects Section */}
      <section className="py-20 bg-secondary/5 border-t border-border/50">
        <div className="container-custom">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
            <div>
              <h2 className="text-3xl md:text-4xl font-display font-bold text-secondary">Featured Projects</h2>
              <p className="mt-2 text-muted-foreground">Discover projects gaining traction right now.</p>
            </div>
            
            {/* Filters */}
            <div className="flex flex-col gap-4">
              {/* State Filter */}
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-muted-foreground" />
                <Select value={selectedState} onValueChange={setSelectedState}>
                  <SelectTrigger className="w-[180px]" data-testid="select-state-filter">
                    <SelectValue placeholder="All States" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All States</SelectItem>
                    {INDIAN_STATES.map((state) => (
                      <SelectItem key={state} value={state}>{state}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              {/* Category Filter */}
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    data-testid={`button-category-${cat.toLowerCase().replace(/\s+/g, '-')}`}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                      selectedCategory === cat
                        ? "bg-secondary text-white shadow-lg shadow-secondary/20"
                        : "bg-white dark:bg-card text-muted-foreground hover:bg-white/80 dark:hover:bg-card/80 border border-transparent hover:border-border"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="space-y-4">
                  <Skeleton className="aspect-video w-full rounded-2xl" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {projects?.length === 0 ? (
                <div className="col-span-full py-20 text-center text-muted-foreground">
                  No projects found in this category. Be the first to launch one!
                </div>
              ) : (
                filteredProjects?.map((project) => (
                  <motion.div
                    key={project.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.3 }}
                  >
                    <ProjectCard project={project} />
                  </motion.div>
                ))
              )}
            </div>
          )}

          <div className="mt-16 text-center">
            <Button variant="outline" className="group rounded-full px-8 border-primary/20 hover:border-primary text-primary hover:bg-primary/5">
              View All Projects <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Button>
          </div>
        </div>
      </section>

      {/* Newsletter / CTA */}
      <section className="py-24 bg-secondary text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
        <div className="container-custom relative z-10 text-center max-w-2xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-display font-bold mb-6">Ready to bring your idea to life?</h2>
          <p className="text-white/70 mb-8 text-lg">
            Join thousands of creators who have realized their dreams with IndiaStart. 
            Offer exclusive rewards and early access to your supporters.
          </p>
          <Button size="lg" className="bg-white text-secondary hover:bg-white/90 rounded-full px-8 py-6 text-lg font-bold shadow-2xl">
            Launch Your Project
          </Button>
        </div>
      </section>

      <footer className="bg-background py-12 border-t border-border">
        <div className="container-custom text-center text-muted-foreground text-sm">
          {/* Regulatory Disclaimer */}
          <div className="max-w-3xl mx-auto mb-6 p-4 bg-secondary/5 rounded-lg border border-border/50">
            <p className="text-xs leading-relaxed text-muted-foreground">
              IndiaStart is a reward-based crowdfunding platform. Contributions made on this platform are in support of creative projects and do not constitute investments, securities, or equity. Project creators are solely responsible for fulfilling rewards. IndiaStart does not guarantee project success or reward delivery. Please back projects at your own discretion.
            </p>
          </div>
          <p>© 2024 IndiaStart. All rights reserved.</p>
          <div className="mt-4 flex justify-center flex-wrap gap-6">
            <a href="#" className="hover:text-primary transition-colors">Terms</a>
            <a href="#" className="hover:text-primary transition-colors">Privacy</a>
            <a href="#" className="hover:text-primary transition-colors">Guidelines</a>
            <a href="#" className="hover:text-primary transition-colors">How It Works</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
