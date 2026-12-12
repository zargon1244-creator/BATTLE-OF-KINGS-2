import express from 'express';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import { ArenaRoom } from './server/arenaEngine.ts';
import {
  LoadoutPayload,
  ServerProfileStore,
  validateLoadoutAgainstProfile,
} from './server/customizationCatalog.ts';

interface ClientSession {
  id: string;
  profilePlayerId: string | null;
  ws: WebSocket;
  roomCode: string | null;
}

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const rooms = new Map<string, ArenaRoom>();
const sessions = new Map<string, ClientSession>();
const profileStore = new ServerProfileStore();
let nextClientNum = 1;

function getOrCreateRoom(rawCode: string, fillBots: boolean): ArenaRoom {
  const cleanCode = (rawCode || 'PUBLIC').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) || 'PUBLIC';
  let room = rooms.get(cleanCode);
  if (!room) {
    room = new ArenaRoom(cleanCode, fillBots);
    rooms.set(cleanCode, room);
  }
  return room;
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastToRoom(roomCode: string, payload: unknown): void {
  const encoded = JSON.stringify(payload);
  for (const sess of sessions.values()) {
    if (sess.roomCode === roomCode && sess.ws.readyState === WebSocket.OPEN) {
      sess.ws.send(encoded);
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  const server = http.createServer(app);

  // Serve BATTLE_OF_KINGS static assets directly on /BATTLE_OF_KINGS,
  // while letting Vite handle ?raw / ?import / ?url module queries from src/App.tsx
  const bokStatic = express.static(path.resolve(process.cwd(), 'BATTLE_OF_KINGS'));
  app.use('/BATTLE_OF_KINGS', (req, res, next) => {
    const q = req.query;
    if ('raw' in q || 'import' in q || 'url' in q || 'inline' in q || 'direct' in q) {
      return next();
    }
    return bokStatic(req, res, next);
  });

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/profile/:playerId', (req, res) => {
    const profile = profileStore.getOrCreate(String(req.params.playerId || 'anon'));
    res.json({ ok: true, profile });
  });

  app.post('/api/profile/:playerId/action', (req, res) => {
    const playerId = String(req.params.playerId || 'anon');
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const result = profileStore.performAction(playerId, body);
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.get('/api/rooms', (_req, res) => {
    const list: Array<{ code: string; players: number; totalFighters: number; fillBots: boolean }> = [];
    for (const room of rooms.values()) {
      const humans = room.getHumanCount();
      if (humans > 0 || room.code === 'PUBLIC') {
        list.push({
          code: room.code,
          players: humans,
          totalFighters: room.fighters.length,
          fillBots: room.fillBots,
        });
      }
    }
    res.json({ rooms: list });
  });

  if (isProduction) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientId = `p_${nextClientNum++}`;
    const session: ClientSession = { id: clientId, profilePlayerId: null, ws, roomCode: null };
    sessions.set(clientId, session);

    sendJson(ws, { type: 'welcome', playerId: clientId });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = msg.type;
      if (type === 'room:join') {
        if (session.roomCode) {
          const prevRoom = rooms.get(session.roomCode);
          if (prevRoom) {
            prevRoom.removeHuman(clientId);
            if (prevRoom.getHumanCount() === 0 && prevRoom.code !== 'PUBLIC') {
              rooms.delete(prevRoom.code);
            }
          }
        }

        const requestedCode = typeof msg.roomCode === 'string' ? msg.roomCode : 'PUBLIC';
        const fillBots = typeof msg.fillBots === 'boolean' ? msg.fillBots : true;
        const playerName = typeof msg.playerName === 'string' ? msg.playerName : 'Fighter';
        const profilePlayerId =
          typeof msg.profilePlayerId === 'string' && msg.profilePlayerId.trim()
            ? msg.profilePlayerId.trim()
            : clientId;
        session.profilePlayerId = profilePlayerId;
        const serverProfile = profileStore.getOrCreate(profilePlayerId);

        const requestedHeroId = typeof msg.heroId === 'string' ? msg.heroId : 'sovereign';
        const heroId = serverProfile.unlockedHeroes.includes(requestedHeroId) ? requestedHeroId : 'sovereign';
        const requestedLoadout =
          msg.loadout && typeof msg.loadout === 'object' ? (msg.loadout as Partial<LoadoutPayload>) : null;
        const validated = validateLoadoutAgainstProfile(serverProfile, heroId, requestedLoadout);

        const room = getOrCreateRoom(requestedCode, fillBots);
        if (room.getHumanCount() === 0) {
          room.setFillBots(fillBots);
        }
        room.addHuman(clientId, playerName, heroId, {
          cosmetics: validated.cosmetics,
          stats: validated.stats,
        });
        session.roomCode = room.code;

        sendJson(ws, {
          type: 'room:joined',
          playerId: clientId,
          roomCode: room.code,
          validatedLoadout: validated.sanitizedLoadout,
          validatedStats: validated.stats,
          snapshot: room.getSnapshot(),
        });
      } else if (type === 'room:leave') {
        if (session.roomCode) {
          const room = rooms.get(session.roomCode);
          if (room) {
            room.removeHuman(clientId);
            if (room.getHumanCount() === 0 && room.code !== 'PUBLIC') {
              rooms.delete(room.code);
            }
          }
          session.roomCode = null;
        }
      } else if (type === 'input' && session.roomCode) {
        const room = rooms.get(session.roomCode);
        if (room) {
          room.setHumanInput(
            clientId,
            Number(msg.moveX || 0),
            Number(msg.moveY || 0),
            Number(msg.angle || 0),
          );
        }
      } else if (type === 'cast' && session.roomCode) {
        const room = rooms.get(session.roomCode);
        if (room && typeof msg.slot === 'string') {
          room.castAbility(clientId, msg.slot, typeof msg.angle === 'number' ? msg.angle : undefined);
        }
      } else if (type === 'upgrade' && session.roomCode) {
        const room = rooms.get(session.roomCode);
        if (room && typeof msg.slot === 'string') {
          room.upgradeSkill(clientId, msg.slot);
        }
      } else if (type === 'room:restart' && session.roomCode) {
        const room = rooms.get(session.roomCode);
        if (room) {
          room.restartMatch();
          broadcastToRoom(room.code, { type: 'room:restarted', snapshot: room.getSnapshot() });
        }
      } else if (type === 'room:toggleBots' && session.roomCode) {
        const room = rooms.get(session.roomCode);
        if (room && typeof msg.fillBots === 'boolean') {
          room.setFillBots(msg.fillBots);
        }
      }
    });

    ws.on('close', () => {
      if (session.roomCode) {
        const room = rooms.get(session.roomCode);
        if (room) {
          room.removeHuman(clientId);
          if (room.getHumanCount() === 0 && room.code !== 'PUBLIC') {
            rooms.delete(room.code);
          }
        }
      }
      sessions.delete(clientId);
    });
  });

  // Authoritative 30 Hz physics tick, 20 Hz snapshot broadcast
  let tickCount = 0;
  setInterval(() => {
    tickCount += 1;
    const dt = 1 / 30;
    for (const room of rooms.values()) {
      if (room.getHumanCount() === 0) continue;
      room.step(dt);

      if (room.pendingEvents.length > 0) {
        const events = room.pendingEvents.splice(0, room.pendingEvents.length);
        for (const ev of events) {
          if (ev.kind === 'reward') {
            const targetSession = sessions.get(String(ev.payload.targetId || ''));
            const coinsAmt = Number(ev.payload.coins || 0);
            if (targetSession && targetSession.profilePlayerId && coinsAmt > 0) {
              profileStore.grantReward(targetSession.profilePlayerId, coinsAmt);
            }
          }
        }
        broadcastToRoom(room.code, { type: 'combat:events', events });
      }

      if (tickCount % 2 === 0 || tickCount % 3 === 0) {
        broadcastToRoom(room.code, { type: 'world:snapshot', snapshot: room.getSnapshot() });
      }
    }
  }, 33);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`BATTLE OF KINGS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
