import { z } from 'zod';
import { 
  insertProfileSchema, 
  insertReadingSchema, 
  insertMessageSchema,
  insertVideoSchema,
  insertWalkEventSchema,
  profiles,
  dailyReadings,
  communityMessages,
  courses,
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
        type: z.enum(['scripture']),
        durationSeconds: z.number().min(1),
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
          totalScriptureTime: z.number(),
          todayScriptureTime: z.number(),
          weeklyScriptureTime: z.number(),
        }),
        401: errorSchemas.unauthorized,
      },
    },
    chapterComplete: {
      method: 'POST' as const,
      path: '/api/progress/chapter-complete',
      input: z.object({
        bookName: z.string(),
        chapter: z.number().int().min(1),
      }),
      responses: {
        201: z.object({ success: z.boolean() }),
        401: errorSchemas.unauthorized,
      },
    },
    getChapters: {
      method: 'GET' as const,
      path: '/api/progress/chapters',
      responses: {
        200: z.array(z.object({
          bookName: z.string(),
          chapter: z.number(),
        })),
        401: errorSchemas.unauthorized,
      },
    },
    getBooks: {
      method: 'GET' as const,
      path: '/api/progress/books',
      responses: {
        200: z.array(z.object({
          bookName: z.string(),
          completedChapters: z.array(z.number()),
          totalChapters: z.number(),
          percentComplete: z.number(),
        })),
        401: errorSchemas.unauthorized,
      },
    },
    savePlaybackState: {
      method: 'POST' as const,
      path: '/api/progress/playback-state',
      input: z.object({
        bookName: z.string(),
        chapter: z.number().int().min(1),
        timeSeconds: z.number().min(0),
      }),
      responses: {
        200: z.object({ success: z.boolean() }),
        401: errorSchemas.unauthorized,
      },
    },
    getPlaybackState: {
      method: 'GET' as const,
      path: '/api/progress/playback-state',
      responses: {
        200: z.object({
          bookName: z.string(),
          chapter: z.number(),
          timeSeconds: z.number(),
        }).nullable(),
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
export type MessageResponse = z.infer<typeof api.messages.send.responses[201]>;
