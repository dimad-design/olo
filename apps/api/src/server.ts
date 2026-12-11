import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import { AccessToken, RoomAgentDispatch, RoomConfiguration } from 'livekit-server-sdk';
import {
  DEFAULT_LESSON_MODE,
  LANGUAGE_ATTRIBUTE,
  MODE_ATTRIBUTE,
  REJOIN_GRACE_SECONDS,
  type TokenRequest,
  type TokenResponse,
  isChildLanguage,
  isLessonMode,
} from '@tutor/shared';

dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });

const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = process.env;
const port = Number(process.env.API_PORT ?? 3001);
// Set to run a local agent under its own name (`LIVEKIT_AGENT_NAME=olo-dev pnpm dev`): every room
// then asks for that agent by name. The cloud agent has no name and joins only rooms that ask for
// no agent, so it stays out and the local one gets the session.
const AGENT_NAME = process.env.LIVEKIT_AGENT_NAME;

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
  const request = req.body as TokenRequest | undefined;
  const mode = isLessonMode(request?.mode) ? request.mode : DEFAULT_LESSON_MODE;
  const language = isChildLanguage(request?.language) ? request.language : undefined;
  const roomName = `tutor-${randomUUID().slice(0, 8)}`;
  const identity = `child-${randomUUID().slice(0, 8)}`;

  const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity,
    ttl: '1h',
    // The agent reads the mode and the language from the child's attributes when the child joins.
    attributes: { [MODE_ATTRIBUTE]: mode, ...(language ? { [LANGUAGE_ATTRIBUTE]: language } : {}) },
  });
  token.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canPublishData: true,
    canSubscribe: true,
  });
  // Keep the room open while the child reloads, even if the server doesn't count the agent.
  token.roomConfig = new RoomConfiguration({
    departureTimeout: REJOIN_GRACE_SECONDS,
    ...(AGENT_NAME ? { agents: [new RoomAgentDispatch({ agentName: AGENT_NAME })] } : {}),
  });

  const body: TokenResponse = {
    serverUrl: LIVEKIT_URL,
    roomName,
    participantToken: await token.toJwt(),
    mode,
    language,
  };
  res.json(body);
});

app.listen(port, () => {
  console.log(`Token API listening on http://localhost:${port}${AGENT_NAME ? `, rooms call agent "${AGENT_NAME}"` : ''}`);
});
