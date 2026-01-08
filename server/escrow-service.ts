import Razorpay from "razorpay";
import { storage } from "./storage";
import type { Project, PaymentTransaction } from "@shared/schema";

const HOLD_DAYS = 7;
const PLATFORM_FEE_PERCENT = 5;
const GST_PERCENT = 18;

let razorpay: Razorpay | null = null;

// Simple in-memory lock to prevent concurrent job execution
let isJobRunning = false;

function getRazorpay(): Razorpay {
  if (!razorpay) {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      throw new Error("Razorpay credentials not configured");
    }
    razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }
  return razorpay;
}

export async function processProjectDeadlines(): Promise<void> {
  console.log("[Escrow] Processing project deadlines...");
  
  try {
    const projectsAtDeadline = await storage.getProjectsAtDeadline();
    console.log(`[Escrow] Found ${projectsAtDeadline.length} projects at deadline`);
    
    for (const project of projectsAtDeadline) {
      await processProjectDeadline(project);
    }
  } catch (error) {
    console.error("[Escrow] Error processing deadlines:", error);
  }
}

async function processProjectDeadline(project: Project): Promise<void> {
  // Idempotency check - re-fetch project to ensure it's still in "funding" state
  const currentProject = await storage.getProject(project.id);
  if (!currentProject || currentProject.fundingState !== "funding") {
    console.log(`[Escrow] Project ${project.id} already processed or state changed, skipping...`);
    return;
  }
  
  const currentAmount = Number(currentProject.currentAmount);
  const goalAmount = Number(currentProject.goalAmount);
  const isGoalMet = currentAmount >= goalAmount;
  
  console.log(`[Escrow] Project ${project.id}: ${currentProject.title} - Current: ${currentAmount}, Goal: ${goalAmount}, Met: ${isGoalMet}`);
  
  await storage.createFundingEvent({
    projectId: project.id,
    eventType: "deadline_reached",
    previousState: project.fundingState,
    newState: isGoalMet ? "succeeded_hold" : "failed_refund_pending",
    metadata: JSON.stringify({ currentAmount, goalAmount, isGoalMet }),
  });
  
  if (isGoalMet) {
    await handleSuccessfulCampaign(project);
  } else {
    await handleFailedCampaign(project);
  }
}

async function handleSuccessfulCampaign(project: Project): Promise<void> {
  console.log(`[Escrow] Campaign ${project.id} succeeded - entering hold period`);
  
  // Idempotency check - ensure payout doesn't already exist
  const existingPayout = await storage.getCreatorPayout(project.id);
  if (existingPayout) {
    console.log(`[Escrow] Payout already exists for project ${project.id}, skipping...`);
    return;
  }
  
  const holdReleaseAt = new Date();
  holdReleaseAt.setDate(holdReleaseAt.getDate() + HOLD_DAYS);
  
  await storage.updateProjectFundingState(project.id, "succeeded_hold", holdReleaseAt);
  await storage.updateProjectStatus(project.id, "completed");
  
  await storage.createFundingEvent({
    projectId: project.id,
    eventType: "goal_met",
    previousState: "funding",
    newState: "succeeded_hold",
    metadata: JSON.stringify({ holdReleaseAt: holdReleaseAt.toISOString(), holdDays: HOLD_DAYS }),
  });
  
  await storage.createFundingEvent({
    projectId: project.id,
    eventType: "hold_started",
    previousState: "succeeded_hold",
    newState: "succeeded_hold",
    metadata: JSON.stringify({ releaseDate: holdReleaseAt.toISOString() }),
  });
  
  const grossAmount = Number(project.currentAmount);
  const platformFee = grossAmount * (PLATFORM_FEE_PERCENT / 100);
  const gstAmount = platformFee * (GST_PERCENT / 100);
  const netAmount = grossAmount - platformFee - gstAmount;
  
  await storage.createCreatorPayout({
    projectId: project.id,
    creatorId: project.creatorId,
    grossAmount: grossAmount.toFixed(2),
    platformFee: platformFee.toFixed(2),
    gstAmount: gstAmount.toFixed(2),
    netAmount: netAmount.toFixed(2),
    eligibleAt: holdReleaseAt,
  });
  
  console.log(`[Escrow] Created payout record for project ${project.id}: ₹${netAmount.toFixed(2)} eligible at ${holdReleaseAt}`);
}

async function handleFailedCampaign(project: Project): Promise<void> {
  console.log(`[Escrow] Campaign ${project.id} failed - initiating refunds`);
  
  await storage.updateProjectFundingState(project.id, "failed_refund_pending");
  await storage.updateProjectStatus(project.id, "cancelled");
  
  await storage.createFundingEvent({
    projectId: project.id,
    eventType: "goal_not_met",
    previousState: "funding",
    newState: "failed_refund_pending",
    metadata: JSON.stringify({ currentAmount: project.currentAmount, goalAmount: project.goalAmount }),
  });
  
  const transactions = await storage.getCapturedTransactionsForProject(project.id);
  console.log(`[Escrow] Found ${transactions.length} transactions to refund for project ${project.id}`);
  
  let refundedCount = 0;
  let failedCount = 0;
  
  for (const transaction of transactions) {
    if (transaction.refundStatus !== "none") {
      console.log(`[Escrow] Skipping transaction ${transaction.id} - already has refund status: ${transaction.refundStatus}`);
      continue;
    }
    
    try {
      await processRefund(transaction);
      refundedCount++;
    } catch (error) {
      failedCount++;
      console.error(`[Escrow] Failed to refund transaction ${transaction.id}:`, error);
    }
  }
  
  if (failedCount === 0) {
    await storage.updateProjectFundingState(project.id, "failed_refunded");
    await storage.createFundingEvent({
      projectId: project.id,
      eventType: "refund_completed",
      previousState: "failed_refund_pending",
      newState: "failed_refunded",
      metadata: JSON.stringify({ refundedCount, failedCount }),
    });
    console.log(`[Escrow] All refunds completed for project ${project.id}`);
  } else {
    await storage.createFundingEvent({
      projectId: project.id,
      eventType: "refund_failed",
      previousState: "failed_refund_pending",
      newState: "failed_refund_pending",
      metadata: JSON.stringify({ refundedCount, failedCount, reason: "Some refunds failed" }),
    });
    console.log(`[Escrow] Refund processing incomplete for project ${project.id}: ${refundedCount} succeeded, ${failedCount} failed`);
  }
}

async function processRefund(transaction: PaymentTransaction): Promise<void> {
  if (!transaction.razorpayPaymentId) {
    throw new Error("No Razorpay payment ID - cannot refund");
  }
  
  await storage.updateTransactionRefundStatus(transaction.id, "processing");
  
  await storage.createFundingEvent({
    projectId: transaction.projectId,
    eventType: "refund_initiated",
    previousState: "failed_refund_pending",
    newState: "failed_refund_pending",
    metadata: JSON.stringify({ transactionId: transaction.id, amount: transaction.amount }),
  });
  
  try {
    const rp = getRazorpay();
    const refund = await rp.payments.refund(transaction.razorpayPaymentId, {
      amount: Math.round(Number(transaction.amount) * 100),
      speed: "normal",
      notes: {
        reason: "Campaign did not reach funding goal",
        projectId: transaction.projectId.toString(),
        transactionId: transaction.id.toString(),
      },
    });
    
    await storage.updateTransactionRefundStatus(
      transaction.id,
      "refunded",
      refund.id
    );
    
    console.log(`[Escrow] Refund processed for transaction ${transaction.id}: ${refund.id}`);
  } catch (error: any) {
    await storage.updateTransactionRefundStatus(
      transaction.id,
      "failed",
      undefined,
      error.message || "Refund failed"
    );
    throw error;
  }
}

export async function processPayoutReleases(): Promise<void> {
  console.log("[Escrow] Processing payout releases...");
  
  try {
    const projectsReady = await storage.getProjectsReadyForPayout();
    console.log(`[Escrow] Found ${projectsReady.length} projects ready for payout release`);
    
    for (const project of projectsReady) {
      await releaseProjectPayout(project);
    }
    
    const payoutsReady = await storage.getPayoutsReadyForProcessing();
    console.log(`[Escrow] Found ${payoutsReady.length} payouts ready for processing`);
    
  } catch (error) {
    console.error("[Escrow] Error processing payout releases:", error);
  }
}

async function releaseProjectPayout(project: Project): Promise<void> {
  console.log(`[Escrow] Releasing hold for project ${project.id}`);
  
  await storage.updateProjectFundingState(project.id, "ready_for_payout");
  
  await storage.createFundingEvent({
    projectId: project.id,
    eventType: "hold_released",
    previousState: "succeeded_hold",
    newState: "ready_for_payout",
    metadata: JSON.stringify({ releasedAt: new Date().toISOString() }),
  });
  
  await storage.createFundingEvent({
    projectId: project.id,
    eventType: "payout_eligible",
    previousState: "ready_for_payout",
    newState: "ready_for_payout",
    metadata: JSON.stringify({ eligibleAt: new Date().toISOString() }),
  });
  
  console.log(`[Escrow] Project ${project.id} is now eligible for payout`);
}

export async function runEscrowJobs(): Promise<{ success: boolean; message: string }> {
  // Prevent concurrent execution
  if (isJobRunning) {
    console.log("[Escrow] Job already running, skipping...");
    return { success: false, message: "Job already running" };
  }
  
  isJobRunning = true;
  console.log("[Escrow] Running escrow jobs...");
  
  try {
    await processProjectDeadlines();
    await processPayoutReleases();
    console.log("[Escrow] Escrow jobs completed");
    return { success: true, message: "Jobs completed successfully" };
  } catch (error) {
    console.error("[Escrow] Job failed:", error);
    return { success: false, message: String(error) };
  } finally {
    isJobRunning = false;
  }
}

let escrowInterval: ReturnType<typeof setInterval> | null = null;

export function startEscrowScheduler(intervalMinutes: number = 60): void {
  if (escrowInterval) {
    console.log("[Escrow] Scheduler already running");
    return;
  }
  
  console.log(`[Escrow] Starting scheduler - will run every ${intervalMinutes} minutes`);
  
  runEscrowJobs();
  
  escrowInterval = setInterval(() => {
    runEscrowJobs();
  }, intervalMinutes * 60 * 1000);
}

export function stopEscrowScheduler(): void {
  if (escrowInterval) {
    clearInterval(escrowInterval);
    escrowInterval = null;
    console.log("[Escrow] Scheduler stopped");
  }
}
