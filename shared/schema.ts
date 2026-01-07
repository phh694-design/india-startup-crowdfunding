import { pgTable, text, serial, integer, boolean, timestamp, numeric } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
// Import auth models
export * from "./models/auth";
import { users } from "./models/auth";

// === TABLE DEFINITIONS ===

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id),
  title: text("title").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url").notNull(),
  goalAmount: numeric("goal_amount").notNull(),
  currentAmount: numeric("current_amount").default("0").notNull(),
  category: text("category").notNull(), // e.g. "Tech", "Film", "Social"
  status: text("status").default("active").notNull(), // active, completed, cancelled
  deadline: timestamp("deadline").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const pledges = pgTable("pledges", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  backerId: text("backer_id").notNull().references(() => users.id),
  amount: numeric("amount").notNull(),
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
}));

export const creatorVerificationsRelations = relations(creatorVerifications, ({ one }) => ({
  user: one(users, {
    fields: [creatorVerifications.userId],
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

// === EXPLICIT API CONTRACT TYPES ===

export type Project = typeof projects.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Pledge = typeof pledges.$inferSelect;
export type InsertPledge = z.infer<typeof insertPledgeSchema>;

export type CreateProjectRequest = InsertProject;
export type CreatePledgeRequest = InsertPledge;

export type CreatorVerification = typeof creatorVerifications.$inferSelect;
export type InsertCreatorVerification = z.infer<typeof insertCreatorVerificationSchema>;

export type ProjectResponse = Project & { 
  creatorName?: string; 
  creatorImage?: string;
  creatorVerified?: boolean;
};

export type ProjectListResponse = ProjectResponse[];
