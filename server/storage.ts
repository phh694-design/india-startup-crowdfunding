import { db } from "./db";
import {
  users, projects, pledges,
  type User, type InsertUser,
  type Project, type InsertProject,
  type Pledge, type InsertPledge,
  type CreateProjectRequest
} from "@shared/schema";
import { eq, like, desc, sql } from "drizzle-orm";
// Re-export auth storage for the auth module
export { authStorage, type IAuthStorage } from "./replit_integrations/auth/storage";

export interface IStorage {
  // Projects
  getProjects(category?: string, search?: string): Promise<Project[]>;
  getProject(id: number): Promise<Project | undefined>;
  createProject(project: InsertProject & { creatorId: string }): Promise<Project>;
  
  // Pledges
  createPledge(pledge: InsertPledge & { backerId: string }): Promise<Pledge>;
  getPledgesForProject(projectId: number): Promise<Pledge[]>;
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

  async createProject(project: InsertProject & { creatorId: string }): Promise<Project> {
    const [newProject] = await db.insert(projects).values(project).returning();
    return newProject;
  }

  async createPledge(pledge: InsertPledge & { backerId: string }): Promise<Pledge> {
    // Transaction to insert pledge and update project total
    return await db.transaction(async (tx) => {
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
}

export const storage = new DatabaseStorage();
