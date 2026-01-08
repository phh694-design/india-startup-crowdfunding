import { pgTable, text, serial, integer, boolean, timestamp, numeric } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
// Import auth models
export * from "./models/auth";
import { users } from "./models/auth";

// === TABLE DEFINITIONS ===

// Project status: pending_approval -> active -> completed/cancelled
export const PROJECT_STATUSES = ["pending_approval", "active", "completed", "cancelled"] as const;
export type ProjectStatus = typeof PROJECT_STATUSES[number];

// Funding state for escrow logic:
// funding -> succeeded_hold -> ready_for_payout -> paid_out
// funding -> failed_refund_pending -> failed_refunded
export const FUNDING_STATES = [
  "funding",              // Campaign is live, accepting pledges
  "succeeded_hold",       // Goal reached, funds held for X days
  "ready_for_payout",     // Hold period complete, eligible for payout
  "paid_out",             // Creator has been paid
  "failed_refund_pending", // Deadline passed without goal, refunds pending
  "failed_refunded",      // All refunds processed
] as const;
export type FundingState = typeof FUNDING_STATES[number];

// Refund status for individual payment transactions
export const REFUND_STATUSES = ["none", "pending", "processing", "refunded", "failed"] as const;
export type RefundStatus = typeof REFUND_STATUSES[number];

// Reward fulfillment status: pending -> in_progress -> delivered
export const REWARD_STATUSES = ["pending", "in_progress", "delivered"] as const;
export type RewardStatus = typeof REWARD_STATUSES[number];

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id),
  title: text("title").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url").notNull(),
  goalAmount: numeric("goal_amount").notNull(),
  currentAmount: numeric("current_amount").default("0").notNull(),
  category: text("category").notNull(), // e.g. "Tech", "Film", "Social"
  status: text("status").default("pending_approval").notNull(), // pending_approval, active, completed, cancelled
  fundingState: text("funding_state").default("funding").notNull(), // Escrow state machine
  holdReleaseAt: timestamp("hold_release_at"), // When funds become eligible for payout (deadline + hold days)
  deadline: timestamp("deadline").notNull(),
  isFlagged: boolean("is_flagged").default(false).notNull(), // Admin flag for suspicious campaigns
  flagReason: text("flag_reason"), // Reason for flagging
  isPaused: boolean("is_paused").default(false).notNull(), // Admin can pause campaign
  pauseReason: text("pause_reason"), // Reason for pausing
  createdAt: timestamp("created_at").defaultNow(),
});

// Reward Tiers - backers choose a tier when pledging
export const rewardTiers = pgTable("reward_tiers", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  title: text("title").notNull(),
  description: text("description").notNull(),
  amount: numeric("amount").notNull(), // Minimum pledge for this tier
  estimatedDelivery: text("estimated_delivery").notNull(), // e.g. "March 2026"
  maxBackers: integer("max_backers"), // null = unlimited
  currentBackers: integer("current_backers").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const pledges = pgTable("pledges", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  backerId: text("backer_id").notNull().references(() => users.id),
  rewardTierId: integer("reward_tier_id").notNull().references(() => rewardTiers.id),
  amount: numeric("amount").notNull(),
  rewardStatus: text("reward_status").default("pending").notNull(), // pending, in_progress, delivered
  statusNote: text("status_note"), // Optional note from creator
  createdAt: timestamp("created_at").defaultNow(),
});

// Project Updates - creator announcements
export const projectUpdates = pgTable("project_updates", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  creatorId: text("creator_id").notNull().references(() => users.id),
  title: text("title").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Project Comments - Q&A and discussions
export const projectComments = pgTable("project_comments", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  userId: text("user_id").notNull().references(() => users.id),
  content: text("content").notNull(),
  parentId: integer("parent_id"), // For threading/replies
  isPinned: boolean("is_pinned").default(false).notNull(), // Creator can pin official replies
  isHidden: boolean("is_hidden").default(false).notNull(), // Moderation: hide instead of delete
  createdAt: timestamp("created_at").defaultNow(),
});

// Payment Transactions - tracks Razorpay orders and payments
export const PAYMENT_STATUSES = ["pending", "authorized", "captured", "failed", "refunded"] as const;
export type PaymentStatus = typeof PAYMENT_STATUSES[number];

export const paymentTransactions = pgTable("payment_transactions", {
  id: serial("id").primaryKey(),
  pledgeId: integer("pledge_id").references(() => pledges.id),
  projectId: integer("project_id").notNull().references(() => projects.id),
  backerId: text("backer_id").notNull().references(() => users.id),
  razorpayOrderId: text("razorpay_order_id").unique(),
  razorpayPaymentId: text("razorpay_payment_id"),
  razorpaySignature: text("razorpay_signature"),
  amount: numeric("amount").notNull(),
  currency: text("currency").default("INR").notNull(),
  status: text("status").default("pending").notNull(), // pending, authorized, captured, failed, refunded
  paymentMethod: text("payment_method"), // upi, card, netbanking, wallet
  errorCode: text("error_code"),
  errorDescription: text("error_description"),
  // Refund tracking for escrow
  refundStatus: text("refund_status").default("none").notNull(), // none, pending, processing, refunded, failed
  razorpayRefundId: text("razorpay_refund_id"),
  refundedAt: timestamp("refunded_at"),
  refundErrorMessage: text("refund_error_message"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Creator Payouts - tracks payouts to creators after campaign success
export const PAYOUT_STATUSES = ["pending", "processing", "processed", "failed"] as const;
export type PayoutStatus = typeof PAYOUT_STATUSES[number];

export const creatorPayouts = pgTable("creator_payouts", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  creatorId: text("creator_id").notNull().references(() => users.id),
  razorpayPayoutId: text("razorpay_payout_id"),
  razorpayTransferId: text("razorpay_transfer_id"), // For Razorpay Route transfers
  grossAmount: numeric("gross_amount").notNull(), // Total raised
  platformFee: numeric("platform_fee").notNull(), // 5% platform fee
  gstAmount: numeric("gst_amount").notNull(), // 18% GST on platform fee
  netAmount: numeric("net_amount").notNull(), // Amount to creator
  status: text("status").default("pending").notNull(),
  eligibleAt: timestamp("eligible_at"), // When payout becomes eligible (after hold period)
  processedAt: timestamp("processed_at"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Funding Events - audit log for compliance and debugging
export const FUNDING_EVENT_TYPES = [
  "campaign_started",
  "deadline_reached",
  "goal_met",
  "goal_not_met",
  "hold_started",
  "hold_released",
  "refund_initiated",
  "refund_completed",
  "refund_failed",
  "payout_eligible",
  "payout_initiated",
  "payout_completed",
  "payout_failed",
] as const;
export type FundingEventType = typeof FUNDING_EVENT_TYPES[number];

export const fundingEvents = pgTable("funding_events", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  eventType: text("event_type").notNull(), // From FUNDING_EVENT_TYPES
  previousState: text("previous_state"), // Previous funding state
  newState: text("new_state"), // New funding state
  metadata: text("metadata"), // JSON string with additional details
  createdAt: timestamp("created_at").defaultNow(),
});

// Creator Verification (Basic KYC)
export const creatorVerifications = pgTable("creator_verifications", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id).unique(),
  legalName: text("legal_name").notNull(),
  startupName: text("startup_name").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  linkedinUrl: text("linkedin_url").notNull(),
  idType: text("id_type").notNull(), // PAN, Aadhaar, Passport
  isVerified: boolean("is_verified").default(true).notNull(), // Basic verification auto-approves
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// === RELATIONS ===

export const projectsRelations = relations(projects, ({ one, many }) => ({
  creator: one(users, {
    fields: [projects.creatorId],
    references: [users.id],
  }),
  pledges: many(pledges),
  rewardTiers: many(rewardTiers),
}));

export const rewardTiersRelations = relations(rewardTiers, ({ one }) => ({
  project: one(projects, {
    fields: [rewardTiers.projectId],
    references: [projects.id],
  }),
}));

export const pledgesRelations = relations(pledges, ({ one }) => ({
  project: one(projects, {
    fields: [pledges.projectId],
    references: [projects.id],
  }),
  backer: one(users, {
    fields: [pledges.backerId],
    references: [users.id],
  }),
  rewardTier: one(rewardTiers, {
    fields: [pledges.rewardTierId],
    references: [rewardTiers.id],
  }),
}));

export const creatorVerificationsRelations = relations(creatorVerifications, ({ one }) => ({
  user: one(users, {
    fields: [creatorVerifications.userId],
    references: [users.id],
  }),
}));

export const projectUpdatesRelations = relations(projectUpdates, ({ one }) => ({
  project: one(projects, {
    fields: [projectUpdates.projectId],
    references: [projects.id],
  }),
  creator: one(users, {
    fields: [projectUpdates.creatorId],
    references: [users.id],
  }),
}));

export const projectCommentsRelations = relations(projectComments, ({ one }) => ({
  project: one(projects, {
    fields: [projectComments.projectId],
    references: [projects.id],
  }),
  user: one(users, {
    fields: [projectComments.userId],
    references: [users.id],
  }),
  parent: one(projectComments, {
    fields: [projectComments.parentId],
    references: [projectComments.id],
  }),
}));

export const paymentTransactionsRelations = relations(paymentTransactions, ({ one }) => ({
  pledge: one(pledges, {
    fields: [paymentTransactions.pledgeId],
    references: [pledges.id],
  }),
  project: one(projects, {
    fields: [paymentTransactions.projectId],
    references: [projects.id],
  }),
  backer: one(users, {
    fields: [paymentTransactions.backerId],
    references: [users.id],
  }),
}));

export const creatorPayoutsRelations = relations(creatorPayouts, ({ one }) => ({
  project: one(projects, {
    fields: [creatorPayouts.projectId],
    references: [projects.id],
  }),
  creator: one(users, {
    fields: [creatorPayouts.creatorId],
    references: [users.id],
  }),
}));

// === BASE SCHEMAS ===

export const insertProjectSchema = createInsertSchema(projects).omit({ 
  id: true, 
  creatorId: true,
  currentAmount: true, 
  createdAt: true,
  status: true 
});

export const insertPledgeSchema = createInsertSchema(pledges).omit({ 
  id: true, 
  createdAt: true,
  backerId: true 
});

export const insertCreatorVerificationSchema = createInsertSchema(creatorVerifications).omit({
  id: true,
  userId: true,
  isVerified: true,
  createdAt: true,
  updatedAt: true,
});

export const insertRewardTierSchema = createInsertSchema(rewardTiers).omit({
  id: true,
  projectId: true,
  currentBackers: true,
  createdAt: true,
});

export const insertProjectUpdateSchema = createInsertSchema(projectUpdates).omit({
  id: true,
  projectId: true,
  creatorId: true,
  createdAt: true,
});

export const insertProjectCommentSchema = createInsertSchema(projectComments).omit({
  id: true,
  projectId: true,
  userId: true,
  isPinned: true,
  isHidden: true,
  createdAt: true,
});

// === EXPLICIT API CONTRACT TYPES ===

export type Project = typeof projects.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Pledge = typeof pledges.$inferSelect;
export type InsertPledge = z.infer<typeof insertPledgeSchema>;

export type CreateProjectRequest = InsertProject;
export type CreatePledgeRequest = InsertPledge;

export type CreatorVerification = typeof creatorVerifications.$inferSelect;
export type InsertCreatorVerification = z.infer<typeof insertCreatorVerificationSchema>;

export type RewardTier = typeof rewardTiers.$inferSelect;
export type InsertRewardTier = z.infer<typeof insertRewardTierSchema>;

export type ProjectUpdate = typeof projectUpdates.$inferSelect;
export type InsertProjectUpdate = z.infer<typeof insertProjectUpdateSchema>;

export type ProjectComment = typeof projectComments.$inferSelect;
export type InsertProjectComment = z.infer<typeof insertProjectCommentSchema>;

// Comment with user info for display
export type CommentWithUser = ProjectComment & {
  userName?: string | null;
  userImage?: string | null;
  isCreator?: boolean;
  replies?: CommentWithUser[];
};

export type ProjectResponse = Project & { 
  creatorName?: string; 
  creatorImage?: string;
  creatorVerified?: boolean;
  rewardTiers?: RewardTier[];
};

export type ProjectListResponse = ProjectResponse[];

// Project creation with reward tiers
export type CreateProjectWithTiersRequest = {
  project: z.infer<typeof insertProjectSchema>;
  rewardTiers: InsertRewardTier[];
};

// Reward status update schema
export const updateRewardStatusSchema = z.object({
  status: z.enum(REWARD_STATUSES),
  note: z.string().optional(),
});

export type UpdateRewardStatusRequest = z.infer<typeof updateRewardStatusSchema>;

// Pledge with related data for backer dashboard
export type PledgeWithDetails = Pledge & {
  projectTitle: string;
  projectImage: string;
  tierTitle: string;
  tierDescription: string;
  estimatedDelivery: string;
};

// Payment types
export type PaymentTransaction = typeof paymentTransactions.$inferSelect;
export type CreatorPayout = typeof creatorPayouts.$inferSelect;
export type FundingEvent = typeof fundingEvents.$inferSelect;

// Insert schema for funding events
export const insertFundingEventSchema = createInsertSchema(fundingEvents).omit({
  id: true,
  createdAt: true,
});
export type InsertFundingEvent = z.infer<typeof insertFundingEventSchema>;

// Razorpay order creation request
export const createPaymentOrderSchema = z.object({
  projectId: z.number(),
  rewardTierId: z.number(),
  amount: z.string(),
});

export type CreatePaymentOrderRequest = z.infer<typeof createPaymentOrderSchema>;

// Razorpay payment verification request
export const verifyPaymentSchema = z.object({
  razorpayOrderId: z.string(),
  razorpayPaymentId: z.string(),
  razorpaySignature: z.string(),
});

export type VerifyPaymentRequest = z.infer<typeof verifyPaymentSchema>;
