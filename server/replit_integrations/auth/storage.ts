import { users, type User, type UpsertUser } from "@shared/models/auth";
import { db } from "../../db";
import { eq } from "drizzle-orm";

// Admin emails that should automatically get admin access
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "niparrotta@gmail.com").split(",").map(e => e.trim().toLowerCase());

// Interface for auth storage operations
// (IMPORTANT) These user operations are mandatory for Replit Auth.
export interface IAuthStorage {
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
}

class AuthStorage implements IAuthStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const isAdminEmail = userData.email && ADMIN_EMAILS.includes(userData.email.toLowerCase());
    
    const existingUser = await this.getUser(userData.id);
    
    try {
      const [user] = await db
        .insert(users)
        .values({
          ...userData,
          isAdmin: isAdminEmail || userData.isAdmin,
        })
        .onConflictDoUpdate({
          target: users.id,
          set: {
            ...userData,
            isAdmin: isAdminEmail || undefined,
            updatedAt: new Date(),
          },
        })
        .returning();
      
      if (!existingUser) {
        console.log(`[AUTH] New user registered: ${user.id} (${user.email || 'no email'})`);
      } else {
        console.log(`[AUTH] Returning user signed in: ${user.id} (${user.email || 'no email'})`);
      }
      
      return user;
    } catch (err) {
      console.error(`[AUTH] Database error during upsert for user ${userData.id} (${userData.email || 'no email'}):`, err);
      throw err;
    }
  }
}

export const authStorage = new AuthStorage();
