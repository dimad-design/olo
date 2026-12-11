// Vercel function serving POST /api/token in production; locally apps/api handles this route.
// Plain JS because Vercel compiles .ts functions with the project's TypeScript, and
// TypeScript 7 no longer exposes the compiler API it relies on.
import { randomUUID } from 'node:crypto';
import { AccessToken, RoomAgentDispatch, RoomConfiguration } from 'livekit-server-sdk';

// Keep in sync with @tutor/shared; this file must not import runtime values from that
// TypeScript-only package.
const REJOIN_GRACE_SECONDS = 60;
const LESSON_MODES = ['lesson', 'nearby'];
const DEFAULT_LESSON_MODE = 'nearby';
const MODE_ATTRIBUTE = 'olo.mode';
const CHILD_LANGUAGES = ['en', 'ru', 'de'];
const LANGUAGE_ATTRIBUTE = 'olo.language';

// Preview deployments (any branch but main) call an agent by name, by default the one run on a
// laptop with `LIVEKIT_AGENT_NAME=olo-dev pnpm dev:agent`. The cloud agent has no name and
// stays out of such rooms, so a branch is tried by voice without shipping its agent to prod.
// Production asks for no agent and gets the cloud one.
const AGENT_NAME = process.env.VERCEL_ENV === 'preview' ? (process.env.PREVIEW_AGENT_NAME ?? 'olo-dev') : undefined;

/**
 * @param {Request} request
 * @returns {Promise<{ mode: import('@tutor/shared').LessonMode, language?: import('@tutor/shared').ChildLanguage }>}
 */
async function readRequest(request) {
  /** @type {import('@tutor/shared').TokenRequest} */
  let body = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    // No body or not JSON: an older page.
  }
  return {
    mode: body.mode && LESSON_MODES.includes(body.mode) ? body.mode : DEFAULT_LESSON_MODE,
    language: body.language && CHILD_LANGUAGES.includes(body.language) ? body.language : undefined,
  };
}

/**
 * @param {Request} request
 * @returns {Promise<Response>}
 */
export async function POST(request) {
  const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = process.env;
  if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
    return Response.json({ error: 'LiveKit credentials are not configured' }, { status: 500 });
  }

  const { mode, language } = await readRequest(request);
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

  /** @type {import('@tutor/shared').TokenResponse} */
  const body = {
    serverUrl: LIVEKIT_URL,
    roomName,
    participantToken: await token.toJwt(),
    mode,
    language,
  };
  return Response.json(body);
}
