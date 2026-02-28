import type { Express } from "express";
import { authStorage } from "./storage";
import { isAuthenticated } from "./replitAuth";

export function registerAuthRoutes(app: Express): void {
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await authStorage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.post("/api/auth/touch", (req, res) => {
    if (req.isAuthenticated()) {
      req.session.touch();
      req.session.save((err) => {
        if (err) {
          console.error("[AUTH] Session touch save failed:", err);
        }
        res.json({ ok: true });
      });
    } else {
      res.json({ ok: false });
    }
  });
}
