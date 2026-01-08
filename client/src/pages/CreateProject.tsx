import { Navbar } from "@/components/Navbar";
import { useCreateProject } from "@/hooks/use-projects";
import { useAuth } from "@/hooks/use-auth";
import { useVerificationStatus } from "@/hooks/use-verification";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useFieldArray } from "react-hook-form";
import { z } from "zod";
import { insertProjectSchema, insertRewardTierSchema } from "@shared/schema";
import { PROJECT_VALIDATION } from "@shared/routes";
import { PROJECT_CATEGORIES } from "@shared/constants";
import { useLocation, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Rocket, UploadCloud, ShieldAlert, Plus, Trash2, Gift, Clock } from "lucide-react";
import { useEffect, useState } from "react";

const rewardTierSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().min(1, "Description is required"),
  amount: z.string().refine(
    (val) => !isNaN(Number(val)) && Number(val) >= 1,
    { message: "Amount must be at least ₹1" }
  ),
  estimatedDelivery: z.string().min(1, "Estimated delivery is required"),
  maxBackers: z.string().optional(),
});

const formSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().min(
    PROJECT_VALIDATION.MIN_DESCRIPTION_LENGTH,
    `Description must be at least ${PROJECT_VALIDATION.MIN_DESCRIPTION_LENGTH} characters`
  ),
  category: z.string().min(1, "Category is required"),
  goalAmount: z.string().refine(
    (val) => !isNaN(Number(val)) && Number(val) >= 100,
    { message: "Goal must be at least ₹100" }
  ),
  imageUrl: z.string().url("Please enter a valid image URL"),
  deadline: z.string().refine(
    (val) => {
      const date = new Date(val);
      const maxDate = new Date();
      maxDate.setDate(maxDate.getDate() + PROJECT_VALIDATION.MAX_DEADLINE_DAYS);
      return !isNaN(date.getTime()) && date > new Date() && date <= maxDate;
    },
    { message: `Deadline must be within ${PROJECT_VALIDATION.MAX_DEADLINE_DAYS} days from today` }
  ),
  rewardTiers: z.array(rewardTierSchema).min(
    PROJECT_VALIDATION.MIN_REWARD_TIERS,
    `At least ${PROJECT_VALIDATION.MIN_REWARD_TIERS} reward tier is required`
  ),
});

type FormValues = z.infer<typeof formSchema>;

export default function CreateProject() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { data: verificationStatus, isLoading: verificationLoading } = useVerificationStatus();
  const [, setLocation] = useLocation();
  const createMutation = useCreateProject();
  const [descLength, setDescLength] = useState(0);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      category: "",
      imageUrl: "",
      goalAmount: "",
      deadline: "",
      rewardTiers: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "rewardTiers",
  });

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      window.location.href = "/api/login";
    }
  }, [isAuthenticated, authLoading]);

  const onSubmit = (data: FormValues) => {
    const payload = {
      project: {
        title: data.title,
        description: data.description,
        category: data.category,
        goalAmount: data.goalAmount,
        imageUrl: data.imageUrl,
        deadline: new Date(data.deadline),
      },
      rewardTiers: data.rewardTiers.map(tier => ({
        title: tier.title,
        description: tier.description,
        amount: tier.amount,
        estimatedDelivery: tier.estimatedDelivery,
        maxBackers: tier.maxBackers ? Number(tier.maxBackers) : null,
      })),
    };
    
    createMutation.mutate(payload as any, {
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

  const addRewardTier = () => {
    append({
      title: "",
      description: "",
      amount: "",
      estimatedDelivery: "",
      maxBackers: "",
    });
  };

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
                  You must complete basic creator verification before launching a project.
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

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            <Card className="border-border/50 shadow-xl bg-white/80 dark:bg-card backdrop-blur-sm">
              <CardHeader className="border-b border-border/50 bg-secondary/5">
                <CardTitle className="flex items-center gap-2">
                  <Rocket className="w-5 h-5 text-primary" /> Project Details
                </CardTitle>
                <CardDescription>
                  Fill in the details carefully. A compelling story attracts more supporters.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-8 space-y-8">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Project Title</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Eco-Friendly Water Bottle" className="h-12 text-lg" {...field} data-testid="input-title" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="category"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-base font-semibold">Category</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="h-12" data-testid="select-category">
                              <SelectValue placeholder="Select a category" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {PROJECT_CATEGORIES.map((cat) => (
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
                          <Input type="number" placeholder="50000" className="h-12" {...field} data-testid="input-goal" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">
                        Description 
                        <span className={`ml-2 text-sm font-normal ${descLength < PROJECT_VALIDATION.MIN_DESCRIPTION_LENGTH ? 'text-amber-600' : 'text-green-600'}`}>
                          ({descLength}/{PROJECT_VALIDATION.MIN_DESCRIPTION_LENGTH} min characters)
                        </span>
                      </FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Tell us about your project in detail..." 
                          className="min-h-[150px] resize-y text-base" 
                          {...field}
                          onChange={(e) => {
                            field.onChange(e);
                            setDescLength(e.target.value.length);
                          }}
                          data-testid="input-description"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="imageUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Cover Image URL</FormLabel>
                      <div className="flex gap-4">
                        <FormControl>
                          <Input placeholder="https://..." className="h-12 flex-1" {...field} data-testid="input-image" />
                        </FormControl>
                        <Button type="button" variant="outline" className="h-12 px-4" onClick={() => {
                          form.setValue("imageUrl", "https://images.unsplash.com/photo-1555596873-fa7b2ee7a01d?auto=format&fit=crop&w=800&q=80");
                        }}>
                          <UploadCloud className="w-4 h-4 mr-2" /> Use Stock
                        </Button>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="deadline"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-base font-semibold">
                        Deadline
                        <span className="ml-2 text-sm font-normal text-muted-foreground">
                          (max {PROJECT_VALIDATION.MAX_DEADLINE_DAYS} days)
                        </span>
                      </FormLabel>
                      <FormControl>
                        <Input 
                          type="date" 
                          className="h-12 w-full" 
                          {...field}
                          data-testid="input-deadline"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <Card className="border-border/50 shadow-xl bg-white/80 dark:bg-card backdrop-blur-sm">
              <CardHeader className="border-b border-border/50 bg-secondary/5">
                <CardTitle className="flex items-center gap-2">
                  <Gift className="w-5 h-5 text-primary" /> Reward Tiers
                </CardTitle>
                <CardDescription>
                  Define the rewards supporters will receive at different pledge levels. At least 1 tier is required.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-8 space-y-6">
                {fields.length === 0 && (
                  <div className="text-center py-8 border-2 border-dashed border-border rounded-lg">
                    <Gift className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
                    <p className="text-muted-foreground">No reward tiers yet. Add at least one to continue.</p>
                  </div>
                )}

                {fields.map((field, index) => (
                  <Card key={field.id} className="border-border/50 bg-secondary/5">
                    <CardHeader className="pb-4">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-lg">Tier {index + 1}</CardTitle>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => remove(index)}
                          data-testid={`button-remove-tier-${index}`}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name={`rewardTiers.${index}.title`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Tier Name</FormLabel>
                              <FormControl>
                                <Input placeholder="e.g. Early Bird" {...field} data-testid={`input-tier-title-${index}`} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`rewardTiers.${index}.amount`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Minimum Pledge (₹)</FormLabel>
                              <FormControl>
                                <Input type="number" placeholder="500" {...field} data-testid={`input-tier-amount-${index}`} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      <FormField
                        control={form.control}
                        name={`rewardTiers.${index}.description`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Reward Description</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Describe what supporters get at this tier..." 
                                className="min-h-[80px]"
                                {...field} 
                                data-testid={`input-tier-description-${index}`}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name={`rewardTiers.${index}.estimatedDelivery`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="flex items-center gap-1">
                                <Clock className="w-3 h-3" /> Estimated Delivery
                              </FormLabel>
                              <FormControl>
                                <Input placeholder="e.g. March 2026" {...field} data-testid={`input-tier-delivery-${index}`} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`rewardTiers.${index}.maxBackers`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Max Backers (optional)</FormLabel>
                              <FormControl>
                                <Input type="number" placeholder="Unlimited" {...field} data-testid={`input-tier-max-${index}`} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </CardContent>
                  </Card>
                ))}

                <Button
                  type="button"
                  variant="outline"
                  className="w-full h-12"
                  onClick={addRewardTier}
                  data-testid="button-add-tier"
                >
                  <Plus className="w-4 h-4 mr-2" /> Add Reward Tier
                </Button>

                {form.formState.errors.rewardTiers?.root && (
                  <p className="text-sm text-destructive text-center">
                    {form.formState.errors.rewardTiers.root.message}
                  </p>
                )}
              </CardContent>
            </Card>

            <Card className="border-amber-200/50 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800/30">
              <CardContent className="p-4">
                <p className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                  <strong>Creator Agreement:</strong> By launching this project, you agree that this is a reward-based campaign. 
                  You are responsible for delivering promised rewards to your supporters. 
                  This platform does not facilitate equity offerings, profit-sharing, or investment returns. 
                  Projects require admin approval before going live.
                </p>
              </CardContent>
            </Card>

            <Button 
              type="submit" 
              size="lg" 
              className="w-full h-14 text-lg font-bold shadow-lg shadow-primary/25"
              disabled={createMutation.isPending || !isVerified || fields.length === 0}
              data-testid="button-launch-project"
            >
              {createMutation.isPending ? (
                <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Submitting for Approval...</>
              ) : !isVerified ? (
                "Complete Verification to Launch"
              ) : fields.length === 0 ? (
                "Add at least 1 Reward Tier"
              ) : (
                "Submit for Approval"
              )}
            </Button>
          </form>
        </Form>
      </div>
    </div>
  );
}
