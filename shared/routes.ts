import { z } from 'zod';
import { insertProjectSchema, insertPledgeSchema, insertCreatorVerificationSchema, projects, pledges, creatorVerifications } from './schema';

// Extended project schema that accepts date strings from JSON
const createProjectInputSchema = insertProjectSchema.extend({
  deadline: z.preprocess(
    (val) => (typeof val === "string" ? new Date(val) : val),
    z.date()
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
      input: createProjectInputSchema,
      responses: {
        201: z.custom<typeof projects.$inferSelect>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
      },
    },
    pledge: {
      method: 'POST' as const,
      path: '/api/projects/:id/pledge',
      input: insertPledgeSchema.pick({ amount: true }),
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
