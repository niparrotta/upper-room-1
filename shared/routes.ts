import { z } from 'zod';
import { 
  insertProfileSchema, 
  insertReadingSchema, 
  insertMeditationSchema, 
  insertMessageSchema,
  profiles,
  dailyReadings,
  generatedMeditations,
  communityMessages,
  courses
} from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
  unauthorized: z.object({
    message: z.string(),
  }),
};

export const api = {
  profiles: {
    me: {
      method: 'GET' as const,
      path: '/api/profiles/me',
      responses: {
        200: z.custom<typeof profiles.$inferSelect>(),
        404: errorSchemas.notFound,
        401: errorSchemas.unauthorized,
      },
    },
    update: {
      method: 'PATCH' as const,
      path: '/api/profiles/me',
      input: insertProfileSchema.partial(),
      responses: {
        200: z.custom<typeof profiles.$inferSelect>(),
        401: errorSchemas.unauthorized,
      },
    },
  },
  readings: {
    today: {
      method: 'GET' as const,
      path: '/api/readings/today',
      responses: {
        200: z.custom<typeof dailyReadings.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    list: {
      method: 'GET' as const,
      path: '/api/readings',
      responses: {
        200: z.array(z.custom<typeof dailyReadings.$inferSelect>()),
      },
    },
  },
  meditations: {
    list: {
      method: 'GET' as const,
      path: '/api/meditations',
      responses: {
        200: z.array(z.custom<typeof generatedMeditations.$inferSelect>()),
        401: errorSchemas.unauthorized,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/meditations',
      input: z.object({ topic: z.string().min(1) }),
      responses: {
        201: z.custom<typeof generatedMeditations.$inferSelect>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/meditations/:id',
      responses: {
        200: z.custom<typeof generatedMeditations.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
  },
  messages: {
    list: {
      method: 'GET' as const,
      path: '/api/community/messages',
      responses: {
        200: z.array(z.custom<typeof communityMessages.$inferSelect>()),
      },
    },
    send: {
      method: 'POST' as const,
      path: '/api/community/messages',
      input: z.object({ content: z.string().min(1) }),
      responses: {
        201: z.custom<typeof communityMessages.$inferSelect>(),
        401: errorSchemas.unauthorized,
      },
    },
  },
  courses: {
    list: {
      method: 'GET' as const,
      path: '/api/courses',
      responses: {
        200: z.array(z.custom<typeof courses.$inferSelect>()),
      },
    },
  }
};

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

export type ProfileResponse = z.infer<typeof api.profiles.me.responses[200]>;
export type ReadingResponse = z.infer<typeof api.readings.today.responses[200]>;
export type MeditationResponse = z.infer<typeof api.meditations.create.responses[201]>;
export type MessageResponse = z.infer<typeof api.messages.send.responses[201]>;
