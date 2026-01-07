import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/hooks/use-auth";
import { useVerification, useSubmitVerification } from "@/hooks/use-verification";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { insertCreatorVerificationSchema } from "@shared/schema";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, ShieldCheck, CheckCircle2, AlertCircle } from "lucide-react";
import { useEffect } from "react";

const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
  "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Delhi", "Jammu and Kashmir", "Ladakh", "Puducherry", "Chandigarh",
  "Andaman and Nicobar Islands", "Dadra and Nagar Haveli and Daman and Diu", "Lakshadweep"
];

const ID_TYPES = [
  { value: "PAN", label: "PAN Card" },
  { value: "Aadhaar", label: "Aadhaar Card" },
  { value: "Passport", label: "Passport" },
];

const formSchema = insertCreatorVerificationSchema.extend({
  legalName: z.string().min(2, "Legal name must be at least 2 characters"),
  startupName: z.string().min(2, "Startup/Project name must be at least 2 characters"),
  city: z.string().min(2, "City is required"),
  state: z.string().min(2, "State is required"),
  linkedinUrl: z.string().url("Please enter a valid LinkedIn URL").refine(
    (url) => url.includes("linkedin.com"),
    "Must be a LinkedIn URL"
  ),
  idType: z.enum(["PAN", "Aadhaar", "Passport"], { required_error: "Please select an ID type" }),
});

type FormValues = z.infer<typeof formSchema>;

export default function Verification() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { data: existingVerification, isLoading: verificationLoading } = useVerification();
  const [, setLocation] = useLocation();
  const submitMutation = useSubmitVerification();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      legalName: "",
      startupName: "",
      city: "",
      state: "",
      linkedinUrl: "",
      idType: undefined,
    },
  });

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      window.location.href = "/api/login";
    }
  }, [isAuthenticated, authLoading]);

  useEffect(() => {
    if (existingVerification) {
      form.reset({
        legalName: existingVerification.legalName,
        startupName: existingVerification.startupName,
        city: existingVerification.city,
        state: existingVerification.state,
        linkedinUrl: existingVerification.linkedinUrl,
        idType: existingVerification.idType as "PAN" | "Aadhaar" | "Passport",
      });
    }
  }, [existingVerification, form]);

  const onSubmit = (data: FormValues) => {
    submitMutation.mutate(data, {
      onSuccess: () => {
        setLocation("/create-project");
      },
    });
  };

  if (authLoading || verificationLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const isAlreadyVerified = existingVerification?.isVerified;

  return (
    <div className="min-h-screen bg-secondary/5 font-body pb-20">
      <Navbar />
      
      <div className="container-custom max-w-2xl pt-12">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-display font-bold text-secondary">Creator Verification</h1>
          <p className="mt-2 text-muted-foreground">Complete basic verification to launch projects on IndiaStart.</p>
        </div>

        {isAlreadyVerified && (
          <Card className="mb-6 border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-800">
            <CardContent className="flex items-center gap-4 py-4">
              <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400" />
              <div>
                <p className="font-semibold text-green-800 dark:text-green-200">Verified (Basic)</p>
                <p className="text-sm text-green-700 dark:text-green-300">You are verified and can launch projects.</p>
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="border-border/50 shadow-xl bg-white/80 backdrop-blur-sm">
          <CardHeader className="border-b border-border/50 bg-secondary/5">
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" /> {isAlreadyVerified ? "Update Verification" : "Basic KYC Details"}
            </CardTitle>
            <CardDescription>
              This information helps build trust with supporters. No documents are uploaded at this stage.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-8">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                
                <FormField
                  control={form.control}
                  name="legalName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Legal Name</FormLabel>
                      <FormControl>
                        <Input placeholder="As per government ID" className="h-12" {...field} data-testid="input-legal-name" />
                      </FormControl>
                      <FormDescription>Your full legal name as it appears on your ID.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="startupName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Startup / Project Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Your company or project name" className="h-12" {...field} data-testid="input-startup-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="city"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-base font-semibold">City</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Mumbai" className="h-12" {...field} data-testid="input-city" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="state"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-base font-semibold">State</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger className="h-12" data-testid="select-state">
                              <SelectValue placeholder="Select state" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {INDIAN_STATES.map((state) => (
                              <SelectItem key={state} value={state}>{state}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="linkedinUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">LinkedIn Profile URL</FormLabel>
                      <FormControl>
                        <Input placeholder="https://linkedin.com/in/yourprofile" className="h-12" {...field} data-testid="input-linkedin" />
                      </FormControl>
                      <FormDescription>Helps supporters verify your professional background.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="idType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">ID Type (for future KYC)</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="h-12" data-testid="select-id-type">
                            <SelectValue placeholder="Select ID type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {ID_TYPES.map((id) => (
                            <SelectItem key={id.value} value={id.value}>{id.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription>We do not upload or store your ID at this stage.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="bg-amber-50 dark:bg-amber-950/30 p-4 rounded-lg border border-amber-200/50 dark:border-amber-800/30">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                      <strong>Note:</strong> This is basic verification only. For payouts above ₹50,000, 
                      additional KYC documentation (PAN, Aadhaar, bank details) may be required as per RBI guidelines.
                    </p>
                  </div>
                </div>

                <div className="pt-4">
                  <Button 
                    type="submit" 
                    size="lg" 
                    className="w-full h-14 text-lg font-bold shadow-lg shadow-primary/25"
                    disabled={submitMutation.isPending}
                    data-testid="button-submit-verification"
                  >
                    {submitMutation.isPending ? (
                      <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Submitting...</>
                    ) : isAlreadyVerified ? (
                      "Update Verification"
                    ) : (
                      "Complete Verification"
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
