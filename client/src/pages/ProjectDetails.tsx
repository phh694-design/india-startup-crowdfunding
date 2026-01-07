import { useParams, Link } from "wouter";
import { useProject, useProjectUpdates, useCreateProjectUpdate, useDeleteProjectUpdate, useProjectComments, useCreateComment, usePinComment, useHideComment, useDeleteComment, useCreatePaymentOrder, useVerifyPayment } from "@/hooks/use-projects";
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
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogDescription
} from "@/components/ui/dialog";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { Calendar, Tag, Share2, AlertCircle, CheckCircle2, ShieldCheck, ShieldAlert, Clock, Gift, MessageSquare, Megaphone, Pin, EyeOff, Trash2, MoreVertical, Send, Eye } from "lucide-react";
import { useState, useEffect } from "react";
import { format } from "date-fns";
import type { RewardTier, ProjectComment, ProjectUpdate } from "@shared/schema";

// Razorpay types
declare global {
  interface Window {
    Razorpay: any;
  }
}

export default function ProjectDetails() {
  const { id } = useParams();
  const projectId = Number(id);
  const { data: project, isLoading } = useProject(projectId);
  const { isAuthenticated, user } = useAuth();
  
  const { data: rewardTiers = [] } = useQuery<RewardTier[]>({
    queryKey: ['/api/projects', projectId, 'tiers'],
    enabled: !!projectId,
  });
  
  const { data: updates = [] } = useProjectUpdates(projectId);
  const { data: comments = [] } = useProjectComments(projectId);
  
  const createUpdateMutation = useCreateProjectUpdate();
  const deleteUpdateMutation = useDeleteProjectUpdate();
  const createCommentMutation = useCreateComment();
  const pinCommentMutation = usePinComment();
  const hideCommentMutation = useHideComment();
  const deleteCommentMutation = useDeleteComment();
  
  // Payment hooks
  const createOrderMutation = useCreatePaymentOrder();
  const verifyPaymentMutation = useVerifyPayment();
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  
  const [pledgeAmount, setPledgeAmount] = useState("");
  const [selectedTierId, setSelectedTierId] = useState<number | null>(null);
  const [isPledgeDialogOpen, setIsPledgeDialogOpen] = useState(false);
  const [newUpdateTitle, setNewUpdateTitle] = useState("");
  const [newUpdateContent, setNewUpdateContent] = useState("");
  const [newComment, setNewComment] = useState("");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const isPending = project?.status === "pending_approval";
  
  const selectedTier = rewardTiers.find(t => t.id === selectedTierId);
  const isCreator = user?.id === project?.creatorId;

  // Load Razorpay script
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);
    return () => {
      document.body.removeChild(script);
    };
  }, []);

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

  const handleSelectTier = (tierId: number) => {
    const tier = rewardTiers.find(t => t.id === tierId);
    if (tier) {
      setSelectedTierId(tierId);
      setPledgeAmount(String(Number(tier.amount)));
      setIsPledgeDialogOpen(true);
    }
  };
  
  const handlePledge = async () => {
    if (!pledgeAmount || isNaN(Number(pledgeAmount)) || !selectedTierId) return;
    
    setIsProcessingPayment(true);
    
    try {
      // Step 1: Create Razorpay order
      const orderData = await createOrderMutation.mutateAsync({
        projectId,
        rewardTierId: selectedTierId,
        amount: pledgeAmount,
      });

      // Step 2: Open Razorpay checkout
      const options = {
        key: orderData.keyId,
        amount: orderData.amount * 100, // Amount in paise
        currency: orderData.currency,
        name: "IndiaStart",
        description: `Backing: ${project?.title}`,
        order_id: orderData.orderId,
        handler: async function (response: any) {
          // Step 3: Verify payment on backend
          try {
            await verifyPaymentMutation.mutateAsync({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            
            setIsPledgeDialogOpen(false);
            setPledgeAmount("");
            setSelectedTierId(null);
          } catch (error) {
            console.error("Payment verification failed:", error);
          }
          setIsProcessingPayment(false);
        },
        prefill: {
          name: user?.firstName || "",
          email: user?.email || "",
        },
        theme: {
          color: "#4F46E5",
        },
        modal: {
          ondismiss: function() {
            setIsProcessingPayment(false);
          }
        }
      };

      if (window.Razorpay) {
        const rzp = new window.Razorpay(options);
        rzp.open();
      } else {
        throw new Error("Payment system not loaded. Please refresh the page.");
      }
    } catch (error) {
      console.error("Payment error:", error);
      setIsProcessingPayment(false);
    }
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
                  <AlertCircle className="w-5 h-5 text-primary" /> About Crowdfunding
                </h4>
                <p className="text-sm mt-2 text-muted-foreground leading-relaxed">
                  This is a reward-based crowdfunding project. By backing this project, you are supporting a creator's vision in exchange for rewards—not making an investment. Project timelines and outcomes may change. IndiaStart connects creators with supporters but does not guarantee project completion or reward delivery.
                </p>
              </div>
            </div>

            {/* Reward Tiers */}
            {rewardTiers.length > 0 && (
              <div className="space-y-6">
                <h3 className="font-display font-bold text-2xl flex items-center gap-2">
                  <Gift className="w-6 h-6 text-primary" /> Select a Reward
                </h3>
                <div className="space-y-4">
                  {rewardTiers.map((tier) => {
                    const isSoldOut = tier.maxBackers && tier.currentBackers >= tier.maxBackers;
                    return (
                      <Card 
                        key={tier.id} 
                        className={`p-6 border-border/50 transition-colors ${isSoldOut ? 'opacity-60' : 'hover:border-primary/30 cursor-pointer'}`}
                        data-testid={`card-reward-tier-${tier.id}`}
                      >
                        <div className="flex items-start justify-between gap-4 flex-wrap">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                              <h4 className="font-bold text-lg text-secondary">{tier.title}</h4>
                              {tier.maxBackers && (
                                <Badge variant="outline" className="text-xs">
                                  {isSoldOut ? 'Sold Out' : `${tier.currentBackers}/${tier.maxBackers} claimed`}
                                </Badge>
                              )}
                            </div>
                            <p className="text-muted-foreground mb-3">{tier.description}</p>
                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                              <Calendar className="w-3 h-3" /> Est. delivery: {tier.estimatedDelivery}
                            </p>
                          </div>
                          <div className="text-right flex-shrink-0 space-y-2">
                            <p className="text-2xl font-bold text-primary">₹{Number(tier.amount).toLocaleString()}</p>
                            <p className="text-xs text-muted-foreground">or more</p>
                            <Button 
                              size="sm" 
                              onClick={() => handleSelectTier(tier.id)}
                              disabled={isSoldOut || project.status !== 'active'}
                              data-testid={`button-select-tier-${tier.id}`}
                            >
                              {isSoldOut ? 'Sold Out' : 'Select'}
                            </Button>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Updates & Community Section */}
            <Tabs defaultValue="updates" className="mt-12">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="updates" className="gap-2">
                  <Megaphone className="w-4 h-4" /> Updates ({updates.length})
                </TabsTrigger>
                <TabsTrigger value="comments" className="gap-2">
                  <MessageSquare className="w-4 h-4" /> Q&A ({comments.filter(c => !c.isHidden).length})
                </TabsTrigger>
              </TabsList>

              {/* Updates Tab */}
              <TabsContent value="updates" className="space-y-6 mt-6">
                {isCreator && (
                  <Card className="p-4 border-dashed border-2 border-primary/30">
                    <h4 className="font-bold mb-3">Post an Update</h4>
                    <div className="space-y-3">
                      <Input 
                        placeholder="Update title..." 
                        value={newUpdateTitle}
                        onChange={(e) => setNewUpdateTitle(e.target.value)}
                        data-testid="input-update-title"
                      />
                      <Textarea 
                        placeholder="Share news, milestones, or progress with your backers..."
                        value={newUpdateContent}
                        onChange={(e) => setNewUpdateContent(e.target.value)}
                        rows={3}
                        data-testid="input-update-content"
                      />
                      <Button 
                        onClick={() => {
                          if (newUpdateTitle.trim() && newUpdateContent.trim()) {
                            createUpdateMutation.mutate({
                              projectId,
                              data: { title: newUpdateTitle, content: newUpdateContent }
                            }, {
                              onSuccess: () => {
                                setNewUpdateTitle("");
                                setNewUpdateContent("");
                              }
                            });
                          }
                        }}
                        disabled={createUpdateMutation.isPending || !newUpdateTitle.trim() || !newUpdateContent.trim()}
                        data-testid="button-post-update"
                      >
                        {createUpdateMutation.isPending ? "Posting..." : "Post Update"}
                      </Button>
                    </div>
                  </Card>
                )}

                {updates.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Megaphone className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No updates yet</p>
                    {isCreator && <p className="text-sm">Share news with your backers!</p>}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {updates.map((update) => (
                      <Card key={update.id} className="p-5" data-testid={`card-update-${update.id}`}>
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <h4 className="font-bold text-lg text-secondary">{update.title}</h4>
                            <p className="text-xs text-muted-foreground mb-3">
                              {update.createdAt && format(new Date(update.createdAt), 'MMM d, yyyy')}
                              {update.creatorName && ` by ${update.creatorName}`}
                            </p>
                            <p className="text-muted-foreground whitespace-pre-wrap">{update.content}</p>
                          </div>
                          {isCreator && (
                            <Button 
                              size="icon" 
                              variant="ghost"
                              onClick={() => deleteUpdateMutation.mutate({ updateId: update.id, projectId })}
                              data-testid={`button-delete-update-${update.id}`}
                            >
                              <Trash2 className="w-4 h-4 text-muted-foreground" />
                            </Button>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* Comments/Q&A Tab */}
              <TabsContent value="comments" className="space-y-6 mt-6">
                {isAuthenticated ? (
                  <Card className="p-4">
                    <div className="flex gap-3">
                      <Avatar className="h-10 w-10">
                        <AvatarFallback>{user?.firstName?.charAt(0) || "U"}</AvatarFallback>
                      </Avatar>
                      <div className="flex-1 space-y-2">
                        <Textarea 
                          placeholder="Ask a question or leave a comment..."
                          value={newComment}
                          onChange={(e) => setNewComment(e.target.value)}
                          rows={2}
                          data-testid="input-comment"
                        />
                        <div className="flex justify-end">
                          <Button 
                            size="sm"
                            onClick={() => {
                              if (newComment.trim()) {
                                createCommentMutation.mutate({
                                  projectId,
                                  data: { content: newComment, parentId: replyTo }
                                }, {
                                  onSuccess: () => {
                                    setNewComment("");
                                    setReplyTo(null);
                                  }
                                });
                              }
                            }}
                            disabled={createCommentMutation.isPending || !newComment.trim()}
                            data-testid="button-post-comment"
                          >
                            <Send className="w-4 h-4 mr-2" />
                            {createCommentMutation.isPending ? "Posting..." : "Post"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </Card>
                ) : (
                  <Card className="p-4 text-center">
                    <p className="text-muted-foreground mb-2">Log in to ask questions or comment</p>
                    <a href="/api/login">
                      <Button size="sm">Log In</Button>
                    </a>
                  </Card>
                )}

                {comments.filter(c => !c.isHidden || isCreator).length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No comments yet</p>
                    <p className="text-sm">Be the first to ask a question!</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {comments
                      .filter(c => !c.parentId) // Top-level comments only
                      .filter(c => !c.isHidden || isCreator)
                      .map((comment) => {
                        const replies = comments.filter(c => c.parentId === comment.id && (!c.isHidden || isCreator));
                        return (
                          <Card key={comment.id} className={`p-4 ${comment.isPinned ? 'border-primary/50 bg-primary/5' : ''}`} data-testid={`card-comment-${comment.id}`}>
                            <div className="flex gap-3">
                              <Avatar className="h-8 w-8">
                                {comment.userImage && <AvatarImage src={comment.userImage} />}
                                <AvatarFallback>{comment.userName?.charAt(0) || "U"}</AvatarFallback>
                              </Avatar>
                              <div className="flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-semibold text-sm">{comment.userName || "Anonymous"}</span>
                                  {comment.isCreator && (
                                    <Badge variant="secondary" className="text-xs">Creator</Badge>
                                  )}
                                  {comment.isPinned && (
                                    <Badge variant="outline" className="text-xs gap-1">
                                      <Pin className="w-3 h-3" /> Pinned
                                    </Badge>
                                  )}
                                  {comment.isHidden && (
                                    <Badge variant="outline" className="text-xs text-muted-foreground">
                                      <EyeOff className="w-3 h-3 mr-1" /> Hidden
                                    </Badge>
                                  )}
                                  <span className="text-xs text-muted-foreground">
                                    {comment.createdAt && format(new Date(comment.createdAt), 'MMM d, yyyy')}
                                  </span>
                                </div>
                                <p className="mt-1 text-sm">{comment.content}</p>

                                {/* Replies */}
                                {replies.length > 0 && (
                                  <div className="mt-4 pl-4 border-l-2 border-border space-y-3">
                                    {replies.map(reply => (
                                      <div key={reply.id} className="flex gap-3" data-testid={`card-reply-${reply.id}`}>
                                        <Avatar className="h-6 w-6">
                                          {reply.userImage && <AvatarImage src={reply.userImage} />}
                                          <AvatarFallback className="text-xs">{reply.userName?.charAt(0) || "U"}</AvatarFallback>
                                        </Avatar>
                                        <div className="flex-1">
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span className="font-semibold text-xs">{reply.userName || "Anonymous"}</span>
                                            {reply.isCreator && <Badge variant="secondary" className="text-xs">Creator</Badge>}
                                            {reply.isPinned && <Badge variant="outline" className="text-xs"><Pin className="w-3 h-3" /></Badge>}
                                          </div>
                                          <p className="text-sm">{reply.content}</p>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Comment Actions */}
                              {(isCreator || user?.id === comment.userId) && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button size="icon" variant="ghost" className="h-8 w-8">
                                      <MoreVertical className="w-4 h-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    {isCreator && (
                                      <DropdownMenuItem 
                                        onClick={() => pinCommentMutation.mutate({ commentId: comment.id, isPinned: !comment.isPinned, projectId })}
                                      >
                                        <Pin className="w-4 h-4 mr-2" />
                                        {comment.isPinned ? 'Unpin' : 'Pin'}
                                      </DropdownMenuItem>
                                    )}
                                    <DropdownMenuItem 
                                      onClick={() => hideCommentMutation.mutate({ commentId: comment.id, isHidden: !comment.isHidden, projectId })}
                                    >
                                      {comment.isHidden ? <Eye className="w-4 h-4 mr-2" /> : <EyeOff className="w-4 h-4 mr-2" />}
                                      {comment.isHidden ? 'Show' : 'Hide'}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem 
                                      onClick={() => deleteCommentMutation.mutate({ commentId: comment.id, projectId })}
                                      className="text-destructive"
                                    >
                                      <Trash2 className="w-4 h-4 mr-2" />
                                      Delete
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              )}
                            </div>
                          </Card>
                        );
                      })}
                  </div>
                )}
              </TabsContent>
            </Tabs>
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

                  <Dialog open={isPledgeDialogOpen} onOpenChange={(open) => {
                    setIsPledgeDialogOpen(open);
                    if (!open) {
                      setSelectedTierId(null);
                      setPledgeAmount("");
                    }
                  }}>
                    <DialogTrigger asChild>
                      <Button 
                        size="lg" 
                        className="w-full text-lg py-6 font-bold rounded-xl shadow-lg shadow-primary/25 hover:shadow-primary/40 hover:-translate-y-0.5 transition-all"
                        disabled={project.status !== 'active' || rewardTiers.length === 0}
                        onClick={() => {
                          if (rewardTiers.length > 0 && !selectedTierId) {
                            // Find first available (not sold out) tier
                            const availableTier = rewardTiers.find(t => !t.maxBackers || t.currentBackers < t.maxBackers);
                            if (availableTier) {
                              handleSelectTier(availableTier.id);
                            }
                          }
                        }}
                        data-testid="button-support-project"
                      >
                        {isPending ? "Awaiting Approval" : rewardTiers.length === 0 ? "No Rewards Available" : "Support this Project"}
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-md">
                      <DialogHeader>
                        <DialogTitle className="text-2xl font-display">Complete Your Pledge</DialogTitle>
                        <DialogDescription>Select a reward tier and confirm your contribution.</DialogDescription>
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
                          {selectedTier && (
                            <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <h4 className="font-bold text-secondary">{selectedTier.title}</h4>
                                <Badge variant="outline">Min ₹{Number(selectedTier.amount).toLocaleString()}</Badge>
                              </div>
                              <p className="text-sm text-muted-foreground">{selectedTier.description}</p>
                              <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                                <Calendar className="w-3 h-3" /> Est. delivery: {selectedTier.estimatedDelivery}
                              </p>
                            </div>
                          )}
                          <div className="space-y-2">
                            <label className="text-sm font-medium">Your Contribution (₹)</label>
                            <Input
                              type="number"
                              placeholder={`Min ₹${selectedTier ? Number(selectedTier.amount).toLocaleString() : '100'}`}
                              value={pledgeAmount}
                              onChange={(e) => setPledgeAmount(e.target.value)}
                              min={selectedTier ? Number(selectedTier.amount) : 100}
                              className="text-lg py-6"
                              data-testid="input-pledge-amount"
                            />
                            {selectedTier && Number(pledgeAmount) < Number(selectedTier.amount) && pledgeAmount !== "" && (
                              <p className="text-xs text-destructive">
                                Minimum contribution for this reward is ₹{Number(selectedTier.amount).toLocaleString()}
                              </p>
                            )}
                          </div>
                          {/* Risk Disclosure */}
                          <div className="p-3 bg-muted/50 rounded-lg border border-border/50">
                            <p className="text-xs text-muted-foreground leading-relaxed">
                              <strong>Before You Pledge:</strong> Your pledge supports this project in exchange for the selected reward. This is not a purchase or investment—it's a contribution to help bring this idea to life. Rewards are fulfilled by the creator, not IndiaStart. Delivery timelines are estimates and may vary. Pledges are generally non-refundable unless the project is cancelled.
                            </p>
                          </div>
                          <Button 
                            className="w-full py-6 text-lg font-bold" 
                            onClick={handlePledge}
                            disabled={
                              isProcessingPayment || 
                              !pledgeAmount || 
                              !selectedTierId ||
                              (selectedTier && Number(pledgeAmount) < Number(selectedTier.amount))
                            }
                            data-testid="button-confirm-pledge"
                          >
                            {isProcessingPayment ? "Processing..." : `Pledge ₹${Number(pledgeAmount || 0).toLocaleString()}`}
                          </Button>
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
