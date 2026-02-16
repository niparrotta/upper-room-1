import { z } from 'zod';
import { 
  insertProfileSchema, 
  insertReadingSchema, 
  insertMeditationSchema, 
  insertMessageSchema,
  insertAdminMeditationSchema,
  insertVideoSchema,
  insertWalkEventSchema,
  profiles,
  dailyReadings,
  generatedMeditations,
  communityMessages,
  courses,
  adminMeditations,
  videos,
  adminMessages,
  users,
  walkEvents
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
  },
  progress: {
    log: {
      method: 'POST' as const,
      path: '/api/progress',
      input: z.object({
        type: z.enum(['meditation', 'scripture']),
        durationSeconds: z.number().min(1),
        meditationId: z.number().optional(),
        chapter: z.string().optional(),
      }),
      responses: {
        201: z.object({ success: z.boolean() }),
        401: errorSchemas.unauthorized,
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/progress',
      responses: {
        200: z.object({
          totalMeditationTime: z.number(),
          totalScriptureTime: z.number(),
          todayMeditationTime: z.number(),
          todayScriptureTime: z.number(),
          weeklyMeditationTime: z.number(),
          weeklyScriptureTime: z.number(),
        }),
        401: errorSchemas.unauthorized,
      },
    },
  },
  users: {
    me: {
      method: 'GET' as const,
      path: '/api/users/me',
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: errorSchemas.unauthorized,
      },
    },
    update: {
      method: 'PATCH' as const,
      path: '/api/users/me',
      input: z.object({
        phoneNumber: z.string().optional(),
        email: z.string().email().optional(),
      }),
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: errorSchemas.unauthorized,
      },
    },
  },
  admin: {
    users: {
      list: {
        method: 'GET' as const,
        path: '/api/admin/users',
        responses: {
          200: z.array(z.custom<typeof users.$inferSelect>()),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
        },
      },
      get: {
        method: 'GET' as const,
        path: '/api/admin/users/:id',
        responses: {
          200: z.custom<typeof users.$inferSelect>(),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
          404: errorSchemas.notFound,
        },
      },
      update: {
        method: 'PATCH' as const,
        path: '/api/admin/users/:id',
        input: z.object({
          isAdmin: z.boolean().optional(),
          phoneNumber: z.string().optional(),
        }),
        responses: {
          200: z.custom<typeof users.$inferSelect>(),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
        },
      },
    },
    meditations: {
      list: {
        method: 'GET' as const,
        path: '/api/admin/meditations',
        responses: {
          200: z.array(z.custom<typeof adminMeditations.$inferSelect>()),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
        },
      },
      create: {
        method: 'POST' as const,
        path: '/api/admin/meditations',
        input: insertAdminMeditationSchema,
        responses: {
          201: z.custom<typeof adminMeditations.$inferSelect>(),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
        },
      },
      update: {
        method: 'PATCH' as const,
        path: '/api/admin/meditations/:id',
        input: insertAdminMeditationSchema.partial(),
        responses: {
          200: z.custom<typeof adminMeditations.$inferSelect>(),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
        },
      },
      delete: {
        method: 'DELETE' as const,
        path: '/api/admin/meditations/:id',
        responses: {
          200: z.object({ success: z.boolean() }),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
        },
      },
    },
    videos: {
      list: {
        method: 'GET' as const,
        path: '/api/admin/videos',
        responses: {
          200: z.array(z.custom<typeof videos.$inferSelect>()),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
        },
      },
      create: {
        method: 'POST' as const,
        path: '/api/admin/videos',
        input: insertVideoSchema,
        responses: {
          201: z.custom<typeof videos.$inferSelect>(),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
        },
      },
      update: {
        method: 'PATCH' as const,
        path: '/api/admin/videos/:id',
        input: insertVideoSchema.partial(),
        responses: {
          200: z.custom<typeof videos.$inferSelect>(),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
        },
      },
      delete: {
        method: 'DELETE' as const,
        path: '/api/admin/videos/:id',
        responses: {
          200: z.object({ success: z.boolean() }),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
        },
      },
    },
    messages: {
      send: {
        method: 'POST' as const,
        path: '/api/admin/messages',
        input: z.object({
          toUserId: z.string(),
          subject: z.string().min(1),
          content: z.string().min(1),
        }),
        responses: {
          201: z.custom<typeof adminMessages.$inferSelect>(),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
        },
      },
    },
    events: {
      list: {
        method: 'GET' as const,
        path: '/api/admin/events',
        responses: {
          200: z.array(z.custom<typeof walkEvents.$inferSelect>()),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
        },
      },
      create: {
        method: 'POST' as const,
        path: '/api/admin/events',
        input: insertWalkEventSchema,
        responses: {
          201: z.custom<typeof walkEvents.$inferSelect>(),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
        },
      },
      update: {
        method: 'PATCH' as const,
        path: '/api/admin/events/:id',
        input: insertWalkEventSchema.partial(),
        responses: {
          200: z.custom<typeof walkEvents.$inferSelect>(),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
        },
      },
      delete: {
        method: 'DELETE' as const,
        path: '/api/admin/events/:id',
        responses: {
          200: z.object({ success: z.boolean() }),
          401: errorSchemas.unauthorized,
          403: z.object({ message: z.string() }),
        },
      },
    },
  },
  publicEvents: {
    list: {
      method: 'GET' as const,
      path: '/api/events',
      responses: {
        200: z.array(z.custom<typeof walkEvents.$inferSelect>()),
      },
    },
  },
  publicMeditations: {
    list: {
      method: 'GET' as const,
      path: '/api/library/meditations',
      responses: {
        200: z.array(z.custom<typeof adminMeditations.$inferSelect>()),
      },
    },
  },
  publicVideos: {
    list: {
      method: 'GET' as const,
      path: '/api/library/videos',
      responses: {
        200: z.array(z.custom<typeof videos.$inferSelect>()),
      },
    },
  },
  userMessages: {
    list: {
      method: 'GET' as const,
      path: '/api/messages/inbox',
      responses: {
        200: z.array(z.custom<typeof adminMessages.$inferSelect>()),
        401: errorSchemas.unauthorized,
      },
    },
    markRead: {
      method: 'PATCH' as const,
      path: '/api/messages/:id/read',
      responses: {
        200: z.object({ success: z.boolean() }),
        401: errorSchemas.unauthorized,
      },
    },
  },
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
