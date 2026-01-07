import { z } from 'zod';
import { insertProjectSchema, insertPledgeSchema, insertCreatorVerificationSchema, insertRewardTierSchema, insertProjectUpdateSchema, insertProjectCommentSchema, updateRewardStatusSchema, createPaymentOrderSchema, verifyPaymentSchema, projects, pledges, creatorVerifications, rewardTiers, projectUpdates, projectComments, paymentTransactions } from './schema';

// Validation constants
export const PROJECT_VALIDATION = {
  MIN_DESCRIPTION_LENGTH: 100,
  MAX_DEADLINE_DAYS: 60,
  MIN_REWARD_TIERS: 1,
} as const;

// Extended project schema with validation rules
const createProjectInputSchema = insertProjectSchema.extend({
  description: z.string().min(
    PROJECT_VALIDATION.MIN_DESCRIPTION_LENGTH, 
    `Description must be at least ${PROJECT_VALIDATION.MIN_DESCRIPTION_LENGTH} characters`
  ),
  deadline: z.preprocess(
    (val) => (typeof val === "string" ? new Date(val) : val),
    z.date().refine(
      (date) => {
        const maxDate = new Date();
        maxDate.setDate(maxDate.getDate() + PROJECT_VALIDATION.MAX_DEADLINE_DAYS);
        return date <= maxDate;
      },
      { message: `Deadline cannot exceed ${PROJECT_VALIDATION.MAX_DEADLINE_DAYS} days from today` }
    )
  ),
});

// Full project creation input with reward tiers
const createProjectWithTiersInputSchema = z.object({
  project: createProjectInputSchema,
  rewardTiers: z.array(insertRewardTierSchema).min(
    PROJECT_VALIDATION.MIN_REWARD_TIERS,
    `At least ${PROJECT_VALIDATION.MIN_REWARD_TIERS} reward tier is required`
  ),
});

// ============================================
// SHARED ERROR SCHEMAS
// ============================================
export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  unauthorized: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

// ============================================
// API CONTRACT
// ============================================
export const api = {
  projects: {
    list: {
      method: 'GET' as const,
      path: '/api/projects',
      input: z.object({
        category: z.string().optional(),
        search: z.string().optional(),
      }).optional(),
      responses: {
        200: z.array(z.custom<typeof projects.$inferSelect>()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/projects/:id',
      responses: {
        200: z.custom<typeof projects.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/projects',
      input: createProjectWithTiersInputSchema,
      responses: {
        201: z.custom<typeof projects.$inferSelect & { rewardTiers: typeof rewardTiers.$inferSelect[] }>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
      },
    },
    rewardTiers: {
      method: 'GET' as const,
      path: '/api/projects/:id/tiers',
      responses: {
        200: z.array(z.custom<typeof rewardTiers.$inferSelect>()),
        404: errorSchemas.notFound,
      },
    },
    pledge: {
      method: 'POST' as const,
      path: '/api/projects/:id/pledge',
      input: insertPledgeSchema.pick({ amount: true, rewardTierId: true }),
      responses: {
        201: z.custom<typeof pledges.$inferSelect>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
        404: errorSchemas.notFound,
      },
    },
  },
  verification: {
    get: {
      method: 'GET' as const,
      path: '/api/verification',
      responses: {
        200: z.custom<typeof creatorVerifications.$inferSelect>().nullable(),
        401: errorSchemas.unauthorized,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/verification',
      input: insertCreatorVerificationSchema,
      responses: {
        200: z.custom<typeof creatorVerifications.$inferSelect>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
      },
    },
    status: {
      method: 'GET' as const,
      path: '/api/verification/status',
      responses: {
        200: z.object({ isVerified: z.boolean() }),
        401: errorSchemas.unauthorized,
      },
    },
  },
  me: {
    pledges: {
      method: 'GET' as const,
      path: '/api/me/pledges',
      responses: {
        200: z.array(z.custom<typeof pledges.$inferSelect & { projectTitle: string; projectImage: string; tierTitle: string; tierDescription: string; estimatedDelivery: string }>()),
        401: errorSchemas.unauthorized,
      },
    },
  },
  creator: {
    pledges: {
      method: 'GET' as const,
      path: '/api/creator/pledges',
      responses: {
        200: z.array(z.custom<typeof pledges.$inferSelect & { projectTitle: string; tierTitle: string; backerName?: string | null }>()),
        401: errorSchemas.unauthorized,
      },
    },
    updatePledgeStatus: {
      method: 'PATCH' as const,
      path: '/api/creator/pledges/:pledgeId/status',
      input: updateRewardStatusSchema,
      responses: {
        200: z.custom<typeof pledges.$inferSelect>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
        404: errorSchemas.notFound,
      },
    },
  },
  // Project Updates (creator announcements)
  updates: {
    list: {
      method: 'GET' as const,
      path: '/api/projects/:projectId/updates',
      responses: {
        200: z.array(z.custom<typeof projectUpdates.$inferSelect & { creatorName?: string | null }>()),
        404: errorSchemas.notFound,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/projects/:projectId/updates',
      input: insertProjectUpdateSchema,
      responses: {
        201: z.custom<typeof projectUpdates.$inferSelect>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
        403: z.object({ message: z.string() }),
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/updates/:updateId',
      responses: {
        200: z.object({ success: z.boolean() }),
        401: errorSchemas.unauthorized,
        403: z.object({ message: z.string() }),
        404: errorSchemas.notFound,
      },
    },
  },
  // Project Comments (Q&A)
  comments: {
    list: {
      method: 'GET' as const,
      path: '/api/projects/:projectId/comments',
      responses: {
        200: z.array(z.custom<typeof projectComments.$inferSelect & { userName?: string | null; userImage?: string | null; isCreator?: boolean }>()),
        404: errorSchemas.notFound,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/projects/:projectId/comments',
      input: insertProjectCommentSchema,
      responses: {
        201: z.custom<typeof projectComments.$inferSelect>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
      },
    },
    pin: {
      method: 'PATCH' as const,
      path: '/api/comments/:commentId/pin',
      input: z.object({ isPinned: z.boolean() }),
      responses: {
        200: z.custom<typeof projectComments.$inferSelect>(),
        401: errorSchemas.unauthorized,
        403: z.object({ message: z.string() }),
        404: errorSchemas.notFound,
      },
    },
    hide: {
      method: 'PATCH' as const,
      path: '/api/comments/:commentId/hide',
      input: z.object({ isHidden: z.boolean() }),
      responses: {
        200: z.custom<typeof projectComments.$inferSelect>(),
        401: errorSchemas.unauthorized,
        403: z.object({ message: z.string() }),
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/comments/:commentId',
      responses: {
        200: z.object({ success: z.boolean() }),
        401: errorSchemas.unauthorized,
        403: z.object({ message: z.string() }),
        404: errorSchemas.notFound,
      },
    },
  },

  // Payment APIs
  payments: {
    createOrder: {
      method: 'POST' as const,
      path: '/api/payments/create-order',
      input: createPaymentOrderSchema,
      responses: {
        200: z.object({
          orderId: z.string(),
          amount: z.number(),
          currency: z.string(),
          keyId: z.string(),
        }),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
        404: errorSchemas.notFound,
      },
    },
    verify: {
      method: 'POST' as const,
      path: '/api/payments/verify',
      input: verifyPaymentSchema,
      responses: {
        200: z.object({
          success: z.boolean(),
          pledgeId: z.number().optional(),
          message: z.string().optional(),
        }),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
      },
    },
  },
};

// ============================================
// REQUIRED: buildUrl helper
// ============================================
export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}

// ============================================
// TYPE HELPERS
// ============================================
export type CreateProjectInput = z.infer<typeof api.projects.create.input>;
export type PledgeInput = z.infer<typeof api.projects.pledge.input>;
export type VerificationInput = z.infer<typeof api.verification.create.input>;
