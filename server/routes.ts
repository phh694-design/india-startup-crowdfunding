import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { api } from "@shared/routes";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup Replit Auth
  await setupAuth(app);
  registerAuthRoutes(app);

  // Projects API
  app.get(api.projects.list.path, async (req, res) => {
    const category = req.query.category as string | undefined;
    const search = req.query.search as string | undefined;
    const projects = await storage.getProjects(category, search);
    
    // Add creator verification status to each project
    const projectsWithVerification = await Promise.all(
      projects.map(async (project) => {
        const isVerified = await storage.isCreatorVerified(project.creatorId);
        return { ...project, creatorVerified: isVerified };
      })
    );
    
    res.json(projectsWithVerification);
  });

  app.get(api.projects.get.path, async (req, res) => {
    const project = await storage.getProject(Number(req.params.id));
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    // Add creator verification status
    const isVerified = await storage.isCreatorVerified(project.creatorId);
    res.json({ ...project, creatorVerified: isVerified });
  });

  app.post(api.projects.create.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.projects.create.input.parse(req.body);
      const user = req.user as any;
      const creatorId = user.claims.sub; // From Replit Auth
      
      // Check if creator is verified
      const isVerified = await storage.isCreatorVerified(creatorId);
      if (!isVerified) {
        return res.status(403).json({
          message: "You must complete creator verification before launching a project.",
          field: "verification",
        });
      }
      
      // Create project with status "pending_approval"
      const project = await storage.createProject({
        ...input.project,
        creatorId,
        status: "pending_approval",
      });
      
      // Coerce reward tier amounts to proper types for database
      const tiersWithNumbers = input.rewardTiers.map(tier => ({
        title: tier.title,
        description: tier.description,
        amount: String(tier.amount),
        estimatedDelivery: tier.estimatedDelivery,
        maxBackers: tier.maxBackers != null ? Number(tier.maxBackers) : null,
        currentBackers: 0,
      }));
      
      // Create reward tiers
      const tiers = await storage.createRewardTiers(project.id, tiersWithNumbers);
      
      res.status(201).json({ ...project, rewardTiers: tiers });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  // Get reward tiers for a project
  app.get(api.projects.rewardTiers.path, async (req, res) => {
    const projectId = Number(req.params.id);
    const project = await storage.getProject(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    const tiers = await storage.getRewardTiers(projectId);
    res.json(tiers);
  });

  app.post(api.projects.pledge.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.projects.pledge.input.parse(req.body);
      const projectId = Number(req.params.id);
      const user = req.user as any;
      const backerId = user.claims.sub; // From Replit Auth
      
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      // Block pledges for projects not yet approved
      if (project.status !== "active") {
        return res.status(400).json({
          message: "This project is not currently accepting contributions.",
          field: "status",
        });
      }
      
      // Validate reward tier exists and belongs to this project
      const rewardTier = await storage.getRewardTier(input.rewardTierId);
      if (!rewardTier) {
        return res.status(400).json({
          message: "Invalid reward tier selected.",
          field: "rewardTierId",
        });
      }
      if (rewardTier.projectId !== projectId) {
        return res.status(400).json({
          message: "Reward tier does not belong to this project.",
          field: "rewardTierId",
        });
      }
      
      // Check if reward tier has max backers limit
      if (rewardTier.maxBackers && rewardTier.currentBackers >= rewardTier.maxBackers) {
        return res.status(400).json({
          message: "This reward tier is sold out.",
          field: "rewardTierId",
        });
      }
      
      // Validate pledge amount meets minimum for tier
      const pledgeAmount = Number(input.amount);
      const tierMinAmount = Number(rewardTier.amount);
      if (pledgeAmount < tierMinAmount) {
        return res.status(400).json({
          message: `Minimum pledge for this reward is ₹${tierMinAmount.toLocaleString()}.`,
          field: "amount",
        });
      }

      const pledge = await storage.createPledge({
        ...input,
        amount: String(input.amount),
        projectId,
        backerId
      });

      res.status(201).json(pledge);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  // ============================================
  // CREATOR VERIFICATION API
  // ============================================
  
  app.get(api.verification.get.path, isAuthenticated, async (req, res) => {
    const user = req.user as any;
    const userId = user.claims.sub;
    const verification = await storage.getCreatorVerification(userId);
    res.json(verification || null);
  });

  app.post(api.verification.create.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.verification.create.input.parse(req.body);
      const user = req.user as any;
      const userId = user.claims.sub;
      
      const verification = await storage.createOrUpdateCreatorVerification({
        ...input,
        userId,
      });
      
      res.json(verification);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.get(api.verification.status.path, isAuthenticated, async (req, res) => {
    const user = req.user as any;
    const userId = user.claims.sub;
    const isVerified = await storage.isCreatorVerified(userId);
    res.json({ isVerified });
  });

  // ============================================
  // BACKER DASHBOARD API
  // ============================================
  
  app.get(api.me.pledges.path, isAuthenticated, async (req, res) => {
    const user = req.user as any;
    const backerId = user.claims.sub;
    const pledges = await storage.getPledgesForBacker(backerId);
    res.json(pledges);
  });

  // ============================================
  // CREATOR FULFILLMENT API
  // ============================================
  
  app.get(api.creator.pledges.path, isAuthenticated, async (req, res) => {
    const user = req.user as any;
    const creatorId = user.claims.sub;
    const pledges = await storage.getPledgesForCreator(creatorId);
    res.json(pledges);
  });

  app.patch(api.creator.updatePledgeStatus.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.creator.updatePledgeStatus.input.parse(req.body);
      const pledgeId = Number(req.params.pledgeId);
      const user = req.user as any;
      const creatorId = user.claims.sub;
      
      // Get pledge and verify ownership
      const pledge = await storage.getPledge(pledgeId);
      if (!pledge) {
        return res.status(404).json({ message: "Pledge not found" });
      }
      
      // Verify this pledge belongs to a project owned by the creator
      const project = await storage.getProject(pledge.projectId);
      if (!project || project.creatorId !== creatorId) {
        return res.status(403).json({ message: "You can only update pledges for your own projects" });
      }
      
      const updated = await storage.updatePledgeStatus(pledgeId, input.status, input.note);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  // ============================================
  // PROJECT UPDATES API
  // ============================================
  
  app.get(api.updates.list.path, async (req, res) => {
    const projectId = Number(req.params.projectId);
    const project = await storage.getProject(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    const updates = await storage.getProjectUpdates(projectId);
    res.json(updates);
  });

  app.post(api.updates.create.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.updates.create.input.parse(req.body);
      const projectId = Number(req.params.projectId);
      const user = req.user as any;
      const creatorId = user.claims.sub;
      
      // Verify project exists and user is the creator
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      if (project.creatorId !== creatorId) {
        return res.status(403).json({ message: "Only the project creator can post updates" });
      }
      
      const update = await storage.createProjectUpdate(projectId, creatorId, input);
      res.status(201).json(update);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.delete(api.updates.delete.path, isAuthenticated, async (req, res) => {
    const updateId = Number(req.params.updateId);
    const user = req.user as any;
    const userId = user.claims.sub;
    
    const update = await storage.getProjectUpdate(updateId);
    if (!update) {
      return res.status(404).json({ message: "Update not found" });
    }
    
    // Only the creator can delete their update
    if (update.creatorId !== userId) {
      return res.status(403).json({ message: "Only the creator can delete this update" });
    }
    
    await storage.deleteProjectUpdate(updateId);
    res.json({ success: true });
  });

  // ============================================
  // PROJECT COMMENTS API
  // ============================================
  
  app.get(api.comments.list.path, async (req, res) => {
    const projectId = Number(req.params.projectId);
    const project = await storage.getProject(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    const comments = await storage.getProjectComments(projectId);
    res.json(comments);
  });

  app.post(api.comments.create.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.comments.create.input.parse(req.body);
      const projectId = Number(req.params.projectId);
      const user = req.user as any;
      const userId = user.claims.sub;
      
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const comment = await storage.createProjectComment(projectId, userId, input);
      res.status(201).json(comment);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.patch(api.comments.pin.path, isAuthenticated, async (req, res) => {
    try {
      const { isPinned } = api.comments.pin.input.parse(req.body);
      const commentId = Number(req.params.commentId);
      const user = req.user as any;
      const userId = user.claims.sub;
      
      const comment = await storage.getProjectComment(commentId);
      if (!comment) {
        return res.status(404).json({ message: "Comment not found" });
      }
      
      // Only project creator can pin comments
      const project = await storage.getProject(comment.projectId);
      if (!project || project.creatorId !== userId) {
        return res.status(403).json({ message: "Only the project creator can pin comments" });
      }
      
      const updated = await storage.updateCommentPin(commentId, isPinned);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.patch(api.comments.hide.path, isAuthenticated, async (req, res) => {
    try {
      const { isHidden } = api.comments.hide.input.parse(req.body);
      const commentId = Number(req.params.commentId);
      const user = req.user as any;
      const userId = user.claims.sub;
      
      const comment = await storage.getProjectComment(commentId);
      if (!comment) {
        return res.status(404).json({ message: "Comment not found" });
      }
      
      // Project creator can hide any comment; user can hide their own
      const project = await storage.getProject(comment.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      if (project.creatorId !== userId && comment.userId !== userId) {
        return res.status(403).json({ message: "You can only hide your own comments or as project creator" });
      }
      
      const updated = await storage.updateCommentHide(commentId, isHidden);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.delete(api.comments.delete.path, isAuthenticated, async (req, res) => {
    const commentId = Number(req.params.commentId);
    const user = req.user as any;
    const userId = user.claims.sub;
    
    const comment = await storage.getProjectComment(commentId);
    if (!comment) {
      return res.status(404).json({ message: "Comment not found" });
    }
    
    // Project creator can delete any comment; user can delete their own
    const project = await storage.getProject(comment.projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    if (project.creatorId !== userId && comment.userId !== userId) {
      return res.status(403).json({ message: "You can only delete your own comments or as project creator" });
    }
    
    await storage.deleteProjectComment(commentId);
    res.json({ success: true });
  });

  return httpServer;
}

// Seed function to add some initial data
async function seedDatabase() {
  const existingProjects = await storage.getProjects();
  if (existingProjects.length === 0) {
    // Create a dummy user for seeding (if needed, but simpler to skip auth check for seed)
    // Actually, we can't easily seed users with Replit Auth IDs without logging in.
    // For MVP, we'll let the user create the first project, or I could hack a seed project 
    // with a random creator ID if I wanted to, but cleaner to start empty.
    // Or I'll just create one project with a placeholder ID if the schema allows it.
    // Schema enforces FK to users.id. 
    // Since users table is empty, I cannot seed projects easily without seeding a user first.
    // I will skip seeding for now or I would need to insert a fake user first.
    
    // Let's try to insert a fake "Admin" user for seeding purposes
    /*
    await authStorage.upsertUser({
      id: "seed-user-1",
      email: "demo@example.com",
      firstName: "Demo",
      lastName: "User",
      profileImageUrl: ""
    });

    await storage.createProject({
      creatorId: "seed-user-1",
      title: "Smart Solar Backpack",
      description: "A backpack with integrated solar panels to charge your devices on the go. Designed for Indian commuters.",
      imageUrl: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62",
      goalAmount: "500000",
      currentAmount: "125000",
      category: "Tech",
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
    });
    */
   // I'll keep it empty so I don't break FK constraints if the user table logic changes.
   // The user can create the first project.
  }
}
