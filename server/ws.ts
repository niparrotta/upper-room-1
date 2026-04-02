import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'http';
import { randomUUID } from 'crypto';

// userId -> Set of active WebSocket connections (multi-tab/device support)
const userConnections = new Map<string, Set<WebSocket>>();

// One-time token registry for WS auth (30-second TTL)
const wsTokenRegistry = new Map<string, { userId: string; expires: number }>();

// Clean expired tokens every minute
setInterval(() => {
  const now = Date.now();
  for (const [token, entry] of Array.from(wsTokenRegistry.entries())) {
    if (now > entry.expires) wsTokenRegistry.delete(token);
  }
}, 60_000);

export function createWsToken(userId: string): string {
  const token = randomUUID();
  wsTokenRegistry.set(token, { userId, expires: Date.now() + 30_000 });
  return token;
}

function consumeWsToken(token: string): string | null {
  const entry = wsTokenRegistry.get(token);
  if (!entry) return null;
  wsTokenRegistry.delete(token);
  if (Date.now() > entry.expires) return null;
  return entry.userId;
}

export function setupWebSocketServer(httpServer: Server): WebSocketServer {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws: WebSocket, req) => {
    const rawUrl = req.url || '/';
    let token: string | null = null;
    try {
      const url = new URL(rawUrl, `http://${req.headers.host || 'localhost'}`);
      token = url.searchParams.get('token');
    } catch {
      ws.close(4400, 'Bad request');
      return;
    }

    if (!token) {
      ws.close(4401, 'Missing token');
      return;
    }

    const userId = consumeWsToken(token);
    if (!userId) {
      ws.close(4401, 'Invalid or expired token');
      return;
    }

    if (!userConnections.has(userId)) userConnections.set(userId, new Set());
    userConnections.get(userId)!.add(ws);
    console.log(`[WS] User ${userId} connected (${userConnections.get(userId)!.size} tab(s))`);

    ws.send(JSON.stringify({ type: 'connected', userId }));

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong' }));
        }
      } catch {}
    });

    ws.on('close', () => {
      const set = userConnections.get(userId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) userConnections.delete(userId);
      }
      console.log(`[WS] User ${userId} disconnected`);
    });

    ws.on('error', (err) => {
      console.error(`[WS] Error for user ${userId}:`, err.message);
    });
  });

  wss.on('error', (err) => console.error('[WS] Server error:', err));
  console.log('[WS] WebSocket server ready on /ws');
  return wss;
}

export function sendToUser(userId: string, event: object): void {
  const conns = userConnections.get(userId);
  if (!conns || conns.size === 0) return;
  const payload = JSON.stringify(event);
  for (const ws of Array.from(conns)) {
    if (ws.readyState === WebSocket.OPEN) {
      try { ws.send(payload); } catch {}
    }
  }
}

export function sendToUsers(userIds: string[], event: object): void {
  if (userIds.length === 0) return;
  const payload = JSON.stringify(event);
  for (const userId of userIds) {
    const conns = userConnections.get(userId);
    if (!conns) continue;
    for (const ws of Array.from(conns)) {
      if (ws.readyState === WebSocket.OPEN) {
        try { ws.send(payload); } catch {}
      }
    }
  }
}

export function getConnectedUserIds(): string[] {
  return Array.from(userConnections.keys());
}
