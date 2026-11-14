// Vercel function serving POST /api/token in production; locally apps/api handles this route.
// Plain JS because Vercel compiles .ts functions with the project's TypeScript, and
// TypeScript 7 no longer exposes the compiler API it relies on.
import { randomUUID } from 'node:crypto';
import { AccessToken, RoomConfiguration } from 'livekit-server-sdk';

// Keep in sync with @tutor/shared; this file must not import runtime values from that
// TypeScript-only package.
const REJOIN_GRACE_SECONDS = 60;
const LESSON_MODES = ['lesson', 'nearby'];
const DEFAULT_LESSON_MODE = 'nearby';
const MODE_ATTRIBUTE = 'olo.mode';

/**
 * @param {Request} request
 * @returns {Promise<import('@tutor/shared').LessonMode>}
 */
async function requestedMode(request) {
  try {
    /** @type {import('@tutor/shared').TokenRequest} */
    const { mode } = await request.json();
    if (mode && LESSON_MODES.includes(mode)) return mode;
  } catch {
    // No body or not JSON: an older page.
  }
  return DEFAULT_LESSON_MODE;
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

  const mode = await requestedMode(request);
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

  /** @type {import('@tutor/shared').TokenResponse} */
  const body = {
    serverUrl: LIVEKIT_URL,
    roomName,
    participantToken: await token.toJwt(),
    mode,
  };
  return Response.json(body);
}
