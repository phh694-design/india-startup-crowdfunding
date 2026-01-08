import { db } from "./db";
import {
  users, projects, pledges, creatorVerifications, rewardTiers, projectUpdates, projectComments,
  paymentTransactions, creatorPayouts, fundingEvents,
  type User,
  type Project, type InsertProject,
  type Pledge, type InsertPledge,
  type CreatorVerification, type InsertCreatorVerification,
  type RewardTier, type InsertRewardTier,
  type PledgeWithDetails,
  type ProjectUpdate, type InsertProjectUpdate,
  type ProjectComment, type InsertProjectComment,
  type PaymentTransaction, type CreatorPayout, type FundingEvent, type InsertFundingEvent,
  type FundingState,
} from "@shared/schema";
import { eq, like, desc, sql, and, isNull, lte } from "drizzle-orm";
// Re-export auth storage for the auth module
export { authStorage, type IAuthStorage } from "./replit_integrations/auth/storage";

export interface IStorage {
  // Projects
  getProjects(category?: string, search?: string): Promise<Project[]>;
  getProject(id: number): Promise<Project | undefined>;
  createProject(project: InsertProject & { creatorId: string; status?: string }): Promise<Project>;
  updateProjectStatus(projectId: number, status: string): Promise<Project | undefined>;
  
  // Reward Tiers
  getRewardTiers(projectId: number): Promise<RewardTier[]>;
  getRewardTier(id: number): Promise<RewardTier | undefined>;
  createRewardTiers(projectId: number, tiers: InsertRewardTier[]): Promise<RewardTier[]>;
  incrementRewardTierBackers(tierId: number): Promise<void>;
  
  // Pledges
  createPledge(pledge: InsertPledge & { backerId: string }): Promise<Pledge>;
  getPledgesForProject(projectId: number): Promise<Pledge[]>;
  getPledgesForBacker(backerId: string): Promise<PledgeWithDetails[]>;
  getPledgesForCreator(creatorId: string): Promise<(Pledge & { projectTitle: string; tierTitle: string; backerName?: string | null })[]>;
  updatePledgeStatus(pledgeId: number, status: string, note?: string): Promise<Pledge | undefined>;
  getPledge(pledgeId: number): Promise<Pledge | undefined>;

  // Creator Verification
  getCreatorVerification(userId: string): Promise<CreatorVerification | undefined>;
  createOrUpdateCreatorVerification(data: InsertCreatorVerification & { userId: string }): Promise<CreatorVerification>;
  isCreatorVerified(userId: string): Promise<boolean>;

  // Project Updates
  getProjectUpdates(projectId: number): Promise<(ProjectUpdate & { creatorName?: string | null })[]>;
  createProjectUpdate(projectId: number, creatorId: string, data: InsertProjectUpdate): Promise<ProjectUpdate>;
  deleteProjectUpdate(updateId: number): Promise<boolean>;
  getProjectUpdate(updateId: number): Promise<ProjectUpdate | undefined>;

  // Project Comments
  getProjectComments(projectId: number): Promise<(ProjectComment & { userName?: string | null; userImage?: string | null; isCreator?: boolean })[]>;
  createProjectComment(projectId: number, userId: string, data: InsertProjectComment): Promise<ProjectComment>;
  getProjectComment(commentId: number): Promise<ProjectComment | undefined>;
  updateCommentPin(commentId: number, isPinned: boolean): Promise<ProjectComment | undefined>;
  updateCommentHide(commentId: number, isHidden: boolean): Promise<ProjectComment | undefined>;
  deleteProjectComment(commentId: number): Promise<boolean>;

  // Payment Transactions
  createPaymentTransaction(data: {
    projectId: number;
    backerId: string;
    amount: string;
    razorpayOrderId: string;
  }): Promise<PaymentTransaction>;
  getPaymentTransactionByOrderId(razorpayOrderId: string): Promise<PaymentTransaction | undefined>;
  updatePaymentTransaction(razorpayOrderId: string, data: Partial<PaymentTransaction>): Promise<PaymentTransaction | undefined>;
  getPaymentTransactionsForProject(projectId: number): Promise<PaymentTransaction[]>;
  getCapturedTransactionsForProject(projectId: number): Promise<PaymentTransaction[]>;

  // Escrow / Funding State Management
  updateProjectFundingState(projectId: number, fundingState: FundingState, holdReleaseAt?: Date): Promise<Project | undefined>;
  getProjectsAtDeadline(): Promise<Project[]>;
  getProjectsReadyForPayout(): Promise<Project[]>;
  createFundingEvent(data: InsertFundingEvent): Promise<FundingEvent>;
  getFundingEvents(projectId: number): Promise<FundingEvent[]>;
  
  // Refunds
  updateTransactionRefundStatus(
    transactionId: number,
    refundStatus: string,
    razorpayRefundId?: string,
    errorMessage?: string
  ): Promise<PaymentTransaction | undefined>;
  
  // Creator Payouts
  createCreatorPayout(data: {
    projectId: number;
    creatorId: string;
    grossAmount: string;
    platformFee: string;
    gstAmount: string;
    netAmount: string;
    eligibleAt: Date;
  }): Promise<CreatorPayout>;
  getCreatorPayout(projectId: number): Promise<CreatorPayout | undefined>;
  updateCreatorPayoutStatus(
    payoutId: number,
    status: string,
    razorpayPayoutId?: string,
    razorpayTransferId?: string,
    errorMessage?: string
  ): Promise<CreatorPayout | undefined>;
  getPayoutsReadyForProcessing(): Promise<CreatorPayout[]>;
  
  // Admin operations
  getAllProjects(): Promise<Project[]>;
  getUser(userId: string): Promise<User | undefined>;
  isUserAdmin(userId: string): Promise<boolean>;
  approveProject(projectId: number): Promise<Project | undefined>;
  rejectProject(projectId: number): Promise<Project | undefined>;
  flagProject(projectId: number, reason: string): Promise<Project | undefined>;
  unflagProject(projectId: number): Promise<Project | undefined>;
  pauseProject(projectId: number, reason: string): Promise<Project | undefined>;
  unpauseProject(projectId: number): Promise<Project | undefined>;
  getCreatorVerificationByUserId(userId: string): Promise<CreatorVerification | undefined>;
}

export class DatabaseStorage implements IStorage {
  async getProjects(category?: string, search?: string): Promise<Project[]> {
    let query = db.select().from(projects).orderBy(desc(projects.createdAt));
    
    if (category) {
      query = query.where(eq(projects.category, category)) as any;
    }
    
    if (search) {
      query = query.where(like(projects.title, `%${search}%`)) as any;
    }
    
    return await query;
  }

  async getProject(id: number): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project;
  }

  async createProject(project: InsertProject & { creatorId: string; status?: string }): Promise<Project> {
    const [newProject] = await db.insert(projects).values(project).returning();
    return newProject;
  }

  async updateProjectStatus(projectId: number, status: string): Promise<Project | undefined> {
    const [updated] = await db
      .update(projects)
      .set({ status })
      .where(eq(projects.id, projectId))
      .returning();
    return updated;
  }

  async getRewardTiers(projectId: number): Promise<RewardTier[]> {
    return await db.select().from(rewardTiers).where(eq(rewardTiers.projectId, projectId));
  }

  async getRewardTier(id: number): Promise<RewardTier | undefined> {
    const [tier] = await db.select().from(rewardTiers).where(eq(rewardTiers.id, id));
    return tier;
  }

  async createRewardTiers(projectId: number, tiers: InsertRewardTier[]): Promise<RewardTier[]> {
    if (tiers.length === 0) return [];
    const tiersWithProjectId = tiers.map(tier => ({ ...tier, projectId }));
    return await db.insert(rewardTiers).values(tiersWithProjectId).returning();
  }

  async incrementRewardTierBackers(tierId: number): Promise<void> {
    await db.execute(sql`
      UPDATE reward_tiers 
      SET current_backers = current_backers + 1
      WHERE id = ${tierId}
    `);
  }

  async createPledge(pledge: InsertPledge & { backerId: string }): Promise<Pledge> {
    // Transaction to insert pledge, update project total, and increment tier backers atomically
    return await db.transaction(async (tx) => {
      // Atomically increment tier backers with max check
      const result = await tx.execute(sql`
        UPDATE reward_tiers 
        SET current_backers = current_backers + 1
        WHERE id = ${pledge.rewardTierId}
        AND (max_backers IS NULL OR current_backers < max_backers)
        RETURNING id
      `);
      
      if (result.rowCount === 0) {
        throw new Error("This reward tier is no longer available.");
      }
      
      const [newPledge] = await tx.insert(pledges).values(pledge).returning();
      
      // Update project current amount
      await tx.execute(sql`
        UPDATE projects 
        SET current_amount = current_amount + ${pledge.amount}
        WHERE id = ${pledge.projectId}
      `);
      
      return newPledge;
    });
  }

  async getPledgesForProject(projectId: number): Promise<Pledge[]> {
    return await db.select().from(pledges).where(eq(pledges.projectId, projectId));
  }

  async getPledge(pledgeId: number): Promise<Pledge | undefined> {
    const [pledge] = await db.select().from(pledges).where(eq(pledges.id, pledgeId));
    return pledge;
  }

  async getPledgesForBacker(backerId: string): Promise<PledgeWithDetails[]> {
    const result = await db
      .select({
        id: pledges.id,
        projectId: pledges.projectId,
        backerId: pledges.backerId,
        rewardTierId: pledges.rewardTierId,
        amount: pledges.amount,
        rewardStatus: pledges.rewardStatus,
        statusNote: pledges.statusNote,
        createdAt: pledges.createdAt,
        projectTitle: projects.title,
        projectImage: projects.imageUrl,
        tierTitle: rewardTiers.title,
        tierDescription: rewardTiers.description,
        estimatedDelivery: rewardTiers.estimatedDelivery,
      })
      .from(pledges)
      .innerJoin(projects, eq(pledges.projectId, projects.id))
      .innerJoin(rewardTiers, eq(pledges.rewardTierId, rewardTiers.id))
      .where(eq(pledges.backerId, backerId))
      .orderBy(desc(pledges.createdAt));
    return result;
  }

  async getPledgesForCreator(creatorId: string): Promise<(Pledge & { projectTitle: string; tierTitle: string; backerName?: string | null })[]> {
    const result = await db
      .select({
        id: pledges.id,
        projectId: pledges.projectId,
        backerId: pledges.backerId,
        rewardTierId: pledges.rewardTierId,
        amount: pledges.amount,
        rewardStatus: pledges.rewardStatus,
        statusNote: pledges.statusNote,
        createdAt: pledges.createdAt,
        projectTitle: projects.title,
        tierTitle: rewardTiers.title,
        backerName: users.firstName,
      })
      .from(pledges)
      .innerJoin(projects, eq(pledges.projectId, projects.id))
      .innerJoin(rewardTiers, eq(pledges.rewardTierId, rewardTiers.id))
      .leftJoin(users, eq(pledges.backerId, users.id))
      .where(eq(projects.creatorId, creatorId))
      .orderBy(desc(pledges.createdAt));
    return result;
  }

  async updatePledgeStatus(pledgeId: number, status: string, note?: string): Promise<Pledge | undefined> {
    const [updated] = await db
      .update(pledges)
      .set({ rewardStatus: status, statusNote: note ?? null })
      .where(eq(pledges.id, pledgeId))
      .returning();
    return updated;
  }

  async getCreatorVerification(userId: string): Promise<CreatorVerification | undefined> {
    const [verification] = await db.select().from(creatorVerifications).where(eq(creatorVerifications.userId, userId));
    return verification;
  }

  async createOrUpdateCreatorVerification(data: InsertCreatorVerification & { userId: string }): Promise<CreatorVerification> {
    const existing = await this.getCreatorVerification(data.userId);
    
    if (existing) {
      const [updated] = await db
        .update(creatorVerifications)
        .set({
          ...data,
          updatedAt: new Date(),
        })
        .where(eq(creatorVerifications.userId, data.userId))
        .returning();
      return updated;
    }
    
    const [created] = await db.insert(creatorVerifications).values({
      ...data,
      isVerified: true, // Basic verification auto-approves
    }).returning();
    return created;
  }

  async isCreatorVerified(userId: string): Promise<boolean> {
    const verification = await this.getCreatorVerification(userId);
    return verification?.isVerified ?? false;
  }

  // Project Updates
  async getProjectUpdates(projectId: number): Promise<(ProjectUpdate & { creatorName?: string | null })[]> {
    const result = await db
      .select({
        id: projectUpdates.id,
        projectId: projectUpdates.projectId,
        creatorId: projectUpdates.creatorId,
        title: projectUpdates.title,
        content: projectUpdates.content,
        createdAt: projectUpdates.createdAt,
        creatorName: users.firstName,
      })
      .from(projectUpdates)
      .leftJoin(users, eq(projectUpdates.creatorId, users.id))
      .where(eq(projectUpdates.projectId, projectId))
      .orderBy(desc(projectUpdates.createdAt));
    return result;
  }

  async createProjectUpdate(projectId: number, creatorId: string, data: InsertProjectUpdate): Promise<ProjectUpdate> {
    const [update] = await db.insert(projectUpdates).values({ ...data, projectId, creatorId }).returning();
    return update;
  }

  async getProjectUpdate(updateId: number): Promise<ProjectUpdate | undefined> {
    const [update] = await db.select().from(projectUpdates).where(eq(projectUpdates.id, updateId));
    return update;
  }

  async deleteProjectUpdate(updateId: number): Promise<boolean> {
    const result = await db.delete(projectUpdates).where(eq(projectUpdates.id, updateId));
    return (result.rowCount ?? 0) > 0;
  }

  // Project Comments
  async getProjectComments(projectId: number): Promise<(ProjectComment & { userName?: string | null; userImage?: string | null; isCreator?: boolean })[]> {
    const project = await this.getProject(projectId);
    const result = await db
      .select({
        id: projectComments.id,
        projectId: projectComments.projectId,
        userId: projectComments.userId,
        content: projectComments.content,
        parentId: projectComments.parentId,
        isPinned: projectComments.isPinned,
        isHidden: projectComments.isHidden,
        createdAt: projectComments.createdAt,
        userName: users.firstName,
        userImage: users.profileImageUrl,
      })
      .from(projectComments)
      .leftJoin(users, eq(projectComments.userId, users.id))
      .where(eq(projectComments.projectId, projectId))
      .orderBy(desc(projectComments.isPinned), projectComments.createdAt);
    
    return result.map(c => ({
      ...c,
      isCreator: c.userId === project?.creatorId,
    }));
  }

  async createProjectComment(projectId: number, userId: string, data: InsertProjectComment): Promise<ProjectComment> {
    const [comment] = await db.insert(projectComments).values({ ...data, projectId, userId }).returning();
    return comment;
  }

  async getProjectComment(commentId: number): Promise<ProjectComment | undefined> {
    const [comment] = await db.select().from(projectComments).where(eq(projectComments.id, commentId));
    return comment;
  }

  async updateCommentPin(commentId: number, isPinned: boolean): Promise<ProjectComment | undefined> {
    const [updated] = await db
      .update(projectComments)
      .set({ isPinned })
      .where(eq(projectComments.id, commentId))
      .returning();
    return updated;
  }

  async updateCommentHide(commentId: number, isHidden: boolean): Promise<ProjectComment | undefined> {
    const [updated] = await db
      .update(projectComments)
      .set({ isHidden })
      .where(eq(projectComments.id, commentId))
      .returning();
    return updated;
  }

  async deleteProjectComment(commentId: number): Promise<boolean> {
    const result = await db.delete(projectComments).where(eq(projectComments.id, commentId));
    return (result.rowCount ?? 0) > 0;
  }

  // Payment Transactions
  async createPaymentTransaction(data: {
    projectId: number;
    backerId: string;
    amount: string;
    razorpayOrderId: string;
  }): Promise<PaymentTransaction> {
    const [transaction] = await db.insert(paymentTransactions).values(data).returning();
    return transaction;
  }

  async getPaymentTransactionByOrderId(razorpayOrderId: string): Promise<PaymentTransaction | undefined> {
    const [transaction] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.razorpayOrderId, razorpayOrderId));
    return transaction;
  }

  async updatePaymentTransaction(razorpayOrderId: string, data: Partial<PaymentTransaction>): Promise<PaymentTransaction | undefined> {
    const [updated] = await db
      .update(paymentTransactions)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(paymentTransactions.razorpayOrderId, razorpayOrderId))
      .returning();
    return updated;
  }

  async getPaymentTransactionsForProject(projectId: number): Promise<PaymentTransaction[]> {
    return await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.projectId, projectId))
      .orderBy(desc(paymentTransactions.createdAt));
  }

  async getCapturedTransactionsForProject(projectId: number): Promise<PaymentTransaction[]> {
    return await db
      .select()
      .from(paymentTransactions)
      .where(and(
        eq(paymentTransactions.projectId, projectId),
        eq(paymentTransactions.status, "captured")
      ))
      .orderBy(desc(paymentTransactions.createdAt));
  }

  // === ESCROW / FUNDING STATE MANAGEMENT ===

  async updateProjectFundingState(projectId: number, fundingState: FundingState, holdReleaseAt?: Date): Promise<Project | undefined> {
    const updateData: { fundingState: FundingState; holdReleaseAt?: Date } = { fundingState };
    if (holdReleaseAt) {
      updateData.holdReleaseAt = holdReleaseAt;
    }
    const [updated] = await db
      .update(projects)
      .set(updateData)
      .where(eq(projects.id, projectId))
      .returning();
    return updated;
  }

  async getProjectsAtDeadline(): Promise<Project[]> {
    // Get active projects whose deadline has passed and are still in "funding" state
    const now = new Date();
    return await db
      .select()
      .from(projects)
      .where(and(
        eq(projects.status, "active"),
        eq(projects.fundingState, "funding"),
        lte(projects.deadline, now)
      ));
  }

  async getProjectsReadyForPayout(): Promise<Project[]> {
    // Get projects in hold that are ready to release (holdReleaseAt has passed)
    const now = new Date();
    return await db
      .select()
      .from(projects)
      .where(and(
        eq(projects.fundingState, "succeeded_hold"),
        lte(projects.holdReleaseAt, now)
      ));
  }

  async createFundingEvent(data: InsertFundingEvent): Promise<FundingEvent> {
    const [event] = await db.insert(fundingEvents).values(data).returning();
    return event;
  }

  async getFundingEvents(projectId: number): Promise<FundingEvent[]> {
    return await db
      .select()
      .from(fundingEvents)
      .where(eq(fundingEvents.projectId, projectId))
      .orderBy(desc(fundingEvents.createdAt));
  }

  // === REFUNDS ===

  async updateTransactionRefundStatus(
    transactionId: number,
    refundStatus: string,
    razorpayRefundId?: string,
    errorMessage?: string
  ): Promise<PaymentTransaction | undefined> {
    const updateData: any = {
      refundStatus,
      updatedAt: new Date(),
    };
    if (razorpayRefundId) {
      updateData.razorpayRefundId = razorpayRefundId;
      updateData.refundedAt = new Date();
      updateData.status = "refunded";
    }
    if (errorMessage) {
      updateData.refundErrorMessage = errorMessage;
    }
    const [updated] = await db
      .update(paymentTransactions)
      .set(updateData)
      .where(eq(paymentTransactions.id, transactionId))
      .returning();
    return updated;
  }

  // === CREATOR PAYOUTS ===

  async createCreatorPayout(data: {
    projectId: number;
    creatorId: string;
    grossAmount: string;
    platformFee: string;
    gstAmount: string;
    netAmount: string;
    eligibleAt: Date;
  }): Promise<CreatorPayout> {
    const [payout] = await db.insert(creatorPayouts).values(data).returning();
    return payout;
  }

  async getCreatorPayout(projectId: number): Promise<CreatorPayout | undefined> {
    const [payout] = await db
      .select()
      .from(creatorPayouts)
      .where(eq(creatorPayouts.projectId, projectId));
    return payout;
  }

  async updateCreatorPayoutStatus(
    payoutId: number,
    status: string,
    razorpayPayoutId?: string,
    razorpayTransferId?: string,
    errorMessage?: string
  ): Promise<CreatorPayout | undefined> {
    const updateData: any = { status };
    if (razorpayPayoutId) updateData.razorpayPayoutId = razorpayPayoutId;
    if (razorpayTransferId) updateData.razorpayTransferId = razorpayTransferId;
    if (errorMessage) updateData.errorMessage = errorMessage;
    if (status === "processed") updateData.processedAt = new Date();
    
    const [updated] = await db
      .update(creatorPayouts)
      .set(updateData)
      .where(eq(creatorPayouts.id, payoutId))
      .returning();
    return updated;
  }

  async getPayoutsReadyForProcessing(): Promise<CreatorPayout[]> {
    const now = new Date();
    return await db
      .select()
      .from(creatorPayouts)
      .where(and(
        eq(creatorPayouts.status, "pending"),
        lte(creatorPayouts.eligibleAt, now)
      ));
  }

  // Admin operations
  async getAllProjects(): Promise<Project[]> {
    return await db.select().from(projects).orderBy(desc(projects.createdAt));
  }

  async getUser(userId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    return user;
  }

  async isUserAdmin(userId: string): Promise<boolean> {
    const user = await this.getUser(userId);
    return user?.isAdmin ?? false;
  }

  async approveProject(projectId: number): Promise<Project | undefined> {
    const [updated] = await db
      .update(projects)
      .set({ status: "active" })
      .where(eq(projects.id, projectId))
      .returning();
    return updated;
  }

  async rejectProject(projectId: number): Promise<Project | undefined> {
    const [updated] = await db
      .update(projects)
      .set({ status: "cancelled" })
      .where(eq(projects.id, projectId))
      .returning();
    return updated;
  }

  async flagProject(projectId: number, reason: string): Promise<Project | undefined> {
    const [updated] = await db
      .update(projects)
      .set({ isFlagged: true, flagReason: reason })
      .where(eq(projects.id, projectId))
      .returning();
    return updated;
  }

  async unflagProject(projectId: number): Promise<Project | undefined> {
    const [updated] = await db
      .update(projects)
      .set({ isFlagged: false, flagReason: null })
      .where(eq(projects.id, projectId))
      .returning();
    return updated;
  }

  async pauseProject(projectId: number, reason: string): Promise<Project | undefined> {
    const [updated] = await db
      .update(projects)
      .set({ isPaused: true, pauseReason: reason })
      .where(eq(projects.id, projectId))
      .returning();
    return updated;
  }

  async unpauseProject(projectId: number): Promise<Project | undefined> {
    const [updated] = await db
      .update(projects)
      .set({ isPaused: false, pauseReason: null })
      .where(eq(projects.id, projectId))
      .returning();
    return updated;
  }

  async getCreatorVerificationByUserId(userId: string): Promise<CreatorVerification | undefined> {
    return await this.getCreatorVerification(userId);
  }
}

export const storage = new DatabaseStorage();
