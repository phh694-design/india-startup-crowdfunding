import { Navbar } from "@/components/Navbar";
import { useCreateProject } from "@/hooks/use-projects";
import { useAuth } from "@/hooks/use-auth";
import { useVerificationStatus } from "@/hooks/use-verification";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { insertProjectSchema } from "@shared/schema";
import { useLocation, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Rocket, UploadCloud, ShieldAlert } from "lucide-react";
import { useEffect } from "react";

// Extend the schema for the form validation
const formSchema = insertProjectSchema.extend({
  goalAmount: z.preprocess(
    (val) => String(val).trim(),
    z.string().refine(
      (val) => !isNaN(Number(val)) && Number(val) >= 100,
      { message: "Goal must be at least ₹100" }
    )
  ),
  imageUrl: z.string().url("Please enter a valid image URL"),
  deadline: z.preprocess(
    (val) => (typeof val === "string" ? new Date(val) : val),
    z.date().refine(
      (date) => !isNaN(date.getTime()) && date > new Date(),
      { message: "Deadline must be a valid future date" }
    )
  ),
});

type FormValues = z.infer<typeof formSchema>;

export default function CreateProject() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { data: verificationStatus, isLoading: verificationLoading } = useVerificationStatus();
  const [, setLocation] = useLocation();
  const createMutation = useCreateProject();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      category: "",
      imageUrl: "",
      goalAmount: "",
      deadline: undefined,
    },
  });

  // Redirect if not logged in
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      window.location.href = "/api/login";
    }
  }, [isAuthenticated, authLoading]);

  const onSubmit = (data: FormValues) => {
    createMutation.mutate(data, {
      onSuccess: () => {
        setLocation("/dashboard");
      },
    });
  };

  if (authLoading || verificationLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const isVerified = verificationStatus?.isVerified ?? false;

  return (
    <div className="min-h-screen bg-secondary/5 font-body pb-20">
      <Navbar />
      
      <div className="container-custom max-w-3xl pt-12">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-display font-bold text-secondary">Launch Your Project</h1>
          <p className="mt-2 text-muted-foreground">Share your creative idea and offer rewards to your supporters.</p>
        </div>

        {!isVerified && (
          <Card className="mb-6 border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800">
            <CardContent className="flex flex-col sm:flex-row items-center gap-4 py-6">
              <ShieldAlert className="h-10 w-10 text-amber-600 dark:text-amber-400 flex-shrink-0" />
              <div className="text-center sm:text-left flex-1">
                <p className="font-semibold text-amber-800 dark:text-amber-200">Verification Required</p>
                <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                  You must complete basic creator verification before launching a project. This helps build trust with your supporters.
                </p>
              </div>
              <Link href="/verification">
                <Button className="whitespace-nowrap" data-testid="button-go-to-verification">
                  Complete Verification
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}

        <Card className="border-border/50 shadow-xl bg-white/80 backdrop-blur-sm">
          <CardHeader className="border-b border-border/50 bg-secondary/5">
            <CardTitle className="flex items-center gap-2">
              <Rocket className="w-5 h-5 text-primary" /> Project Details
            </CardTitle>
            <CardDescription>
              Fill in the details carefully. A compelling story attracts more supporters.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-8">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                
                {/* Title */}
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Project Title</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Eco-Friendly Water Bottle" className="h-12 text-lg" {...field} />
                      </FormControl>
                      <FormDescription>Make it catchy and descriptive.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Category & Goal Row */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="category"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-base font-semibold">Category</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="h-12">
                              <SelectValue placeholder="Select a category" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {["Tech", "Film", "Art", "Social", "Games", "Music", "Food"].map((cat) => (
                              <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="goalAmount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-base font-semibold">Goal Amount (₹)</FormLabel>
                        <FormControl>
                          <Input type="number" placeholder="50000" className="h-12" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Description */}
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Description</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Tell us about your project..." 
                          className="min-h-[150px] resize-y text-base" 
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Image URL (Stock for now) */}
                <FormField
                  control={form.control}
                  name="imageUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Cover Image URL</FormLabel>
                      <div className="flex gap-4">
                        <FormControl>
                          <Input placeholder="https://..." className="h-12 flex-1" {...field} />
                        </FormControl>
                        <Button type="button" variant="outline" className="h-12 px-4" onClick={() => {
                          // Insert a stock Unsplash image for demo purposes
                          form.setValue("imageUrl", "https://images.unsplash.com/photo-1555596873-fa7b2ee7a01d?auto=format&fit=crop&w=800&q=80");
                        }}>
                          <UploadCloud className="w-4 h-4 mr-2" /> Use Stock
                        </Button>
                      </div>
                      <FormDescription>
                        {/* Descriptive comment for Unsplash URL */}
                        {/* tech workspace laptop creative */}
                        Use an image URL. For demo, click "Use Stock".
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Deadline */}
                <FormField
                  control={form.control}
                  name="deadline"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-base font-semibold">Deadline</FormLabel>
                      <FormControl>
                        <Input 
                          type="date" 
                          className="h-12 w-full" 
                          onChange={(e) => field.onChange(new Date(e.target.value))}
                          // Basic date string formatting for input value
                          value={field.value ? new Date(field.value).toISOString().split('T')[0] : ''}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Creator Agreement */}
                <div className="bg-amber-50 dark:bg-amber-950/30 p-4 rounded-lg border border-amber-200/50 dark:border-amber-800/30">
                  <p className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                    <strong>Creator Agreement:</strong> By launching this project, you agree that this is a reward-based campaign. 
                    You are responsible for delivering promised rewards to your supporters. 
                    This platform does not facilitate equity offerings, profit-sharing, or investment returns. 
                    Ensure your project complies with applicable Indian laws including consumer protection regulations.
                  </p>
                </div>

                <div className="pt-4">
                  <Button 
                    type="submit" 
                    size="lg" 
                    className="w-full h-14 text-lg font-bold shadow-lg shadow-primary/25"
                    disabled={createMutation.isPending || !isVerified}
                    data-testid="button-launch-project"
                  >
                    {createMutation.isPending ? (
                      <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Launching...</>
                    ) : !isVerified ? (
                      "Complete Verification to Launch"
                    ) : (
                      "Launch Project"
                    )}
                  </Button>
                </div>

              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
