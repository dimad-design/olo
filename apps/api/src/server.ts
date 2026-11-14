import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import { AccessToken, RoomConfiguration } from 'livekit-server-sdk';
import {
  DEFAULT_LESSON_MODE,
  MODE_ATTRIBUTE,
  REJOIN_GRACE_SECONDS,
  type TokenRequest,
  type TokenResponse,
  isLessonMode,
} from '@tutor/shared';

dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });

const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = process.env;
const port = Number(process.env.API_PORT ?? 3001);

if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
  console.error('Missing LIVEKIT_URL, LIVEKIT_API_KEY or LIVEKIT_API_SECRET in .env');
  process.exit(1);
}

const app = express();
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/token', async (req, res) => {
  const requested = (req.body as TokenRequest | undefined)?.mode;
  const mode = isLessonMode(requested) ? requested : DEFAULT_LESSON_MODE;
  const roomName = `tutor-${randomUUID().slice(0, 8)}`;
  const identity = `child-${randomUUID().slice(0, 8)}`;

  const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity,
    ttl: '1h',
    // The agent reads the mode from the child's attributes when the child joins.
    attributes: { [MODE_ATTRIBUTE]: mode },
  });
  token.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canPublishData: true,
    canSubscribe: true,
  });
  // Keep the room open while the child reloads, even if the server doesn't count the agent.
  token.roomConfig = new RoomConfiguration({ departureTimeout: REJOIN_GRACE_SECONDS });

  const body: TokenResponse = {
    serverUrl: LIVEKIT_URL,
    roomName,
    participantToken: await token.toJwt(),
    mode,
  };
  res.json(body);
});

app.listen(port, () => {
  console.log(`Token API listening on http://localhost:${port}`);
});
