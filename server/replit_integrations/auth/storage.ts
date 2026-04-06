import { users, type User, type UpsertUser } from "@shared/models/auth";
import { recoveryTokens, type RecoveryToken } from "@shared/schema";
import { db } from "../../db";
import { eq, sql, and, gt } from "drizzle-orm";

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "niparrotta@gmail.com").split(",").map(e => e.trim().toLowerCase());

export interface IAuthStorage {
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getUserByEmail(email: string): Promise<User | undefined>;
  setPasswordHash(userId: string, hash: string): Promise<void>;
  createEmailUser(email: string, passwordHash: string, firstName?: string): Promise<User>;
  createRecoveryToken(email: string, token: string, expiresAt: Date): Promise<RecoveryToken>;
  getValidRecoveryToken(token: string): Promise<RecoveryToken | undefined>;
  markRecoveryTokenUsed(token: string): Promise<void>;
}

class AuthStorage implements IAuthStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const normalized = email.toLowerCase().trim();
    const [user] = await db
      .select()
      .from(users)
      .where(sql`LOWER(${users.email}) = ${normalized}`);
    return user;
  }

  async setPasswordHash(userId: string, hash: string): Promise<void> {
    await db
      .update(users)
      .set({ passwordHash: hash, updatedAt: new Date() })
      .where(eq(users.id, userId));
  }

  async createEmailUser(email: string, passwordHash: string, firstName?: string): Promise<User> {
    const normalizedEmail = email.toLowerCase().trim();
    const isAdminEmail = ADMIN_EMAILS.includes(normalizedEmail);
    const [user] = await db
      .insert(users)
      .values({
        email: normalizedEmail,
        passwordHash,
        firstName: firstName || null,
        isAdmin: isAdminEmail,
      })
      .returning();
    console.log(`[AUTH] New email user created: ${user.id} (${user.email})`);
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const normalizedEmail = userData.email ? userData.email.toLowerCase() : null;
    const isAdminEmail = normalizedEmail && ADMIN_EMAILS.includes(normalizedEmail);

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

  async createRecoveryToken(email: string, token: string, expiresAt: Date): Promise<RecoveryToken> {
    const [record] = await db
      .insert(recoveryTokens)
      .values({ email: email.toLowerCase().trim(), token, expiresAt })
      .returning();
    return record;
  }

  async getValidRecoveryToken(token: string): Promise<RecoveryToken | undefined> {
    const now = new Date();
    const [record] = await db
      .select()
      .from(recoveryTokens)
      .where(
        and(
          eq(recoveryTokens.token, token),
          gt(recoveryTokens.expiresAt, now),
          sql`${recoveryTokens.usedAt} IS NULL`
        )
      );
    return record;
  }

  async markRecoveryTokenUsed(token: string): Promise<void> {
    await db
      .update(recoveryTokens)
      .set({ usedAt: new Date() })
      .where(eq(recoveryTokens.token, token));
  }
}

export const authStorage = new AuthStorage();
