import { useEffect, useState } from 'react';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  StartAudio,
  useConnectionState,
  useLocalParticipant,
  useRoomContext,
  useVoiceAssistant,
  type AgentState,
} from '@livekit/components-react';
import { ConnectionState, DisconnectReason } from 'livekit-client';
import {
  END_SESSION_RPC,
  IMAGE_BYTE_STREAM_TOPIC,
  RESUME_SESSION_RPC,
  type LessonMode,
  type TokenRequest,
  type TokenResponse,
  isLessonMode,
} from '@tutor/shared';
import {
  LanguageProvider,
  LoadingScreen,
  SessionScreen,
  StartScreen,
  useCopy,
  type PhotoStatus,
  type Turn,
} from './olo/index.ts';
import { GameTiles } from './games/GameTiles.tsx';
import { GAME_SCREENS, type SubjectGameId } from './games/index.ts';

// The game cards are hidden from the start screen for now; the games stay in the code.
const SHOW_GAMES = false;

// sessionStorage survives a reload and is cleared when the tab closes.
const SESSION_KEY = 'tutor.session';

interface ActiveSession {
  connection: TokenResponse;
  /** Restored from storage after a reload, as opposed to started with the Start button. */
  resumed: boolean;
}

// ?mode=nearby starts the "Olo nearby" lesson (design doc 6.10); without it, the usual one.
function requestedMode(): LessonMode {
  const mode = new URLSearchParams(window.location.search).get('mode');
  return isLessonMode(mode) ? mode : 'lesson';
}

function loadSavedSession(): ActiveSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const connection = JSON.parse(raw) as TokenResponse;
    const payload = connection.participantToken.split('.')[1] ?? '';
    const { exp } = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as {
      exp?: number;
    };
    if (!exp || exp * 1000 <= Date.now()) throw new Error('token expired');
    return { connection, resumed: true };
  } catch {
    sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function App() {
  return (
    <LanguageProvider>
      <Tutor />
    </LanguageProvider>
  );
}

function Tutor() {
  const copy = useCopy();
  const [session, setSession] = useState<ActiveSession | null>(loadSavedSession);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [game, setGame] = useState<SubjectGameId | null>(null);
  // The intro plays once per page load, on the way to the start screen; a resumed session skips it.
  const [intro, setIntro] = useState<'hidden' | 'revealing' | null>(() => (session ? null : 'hidden'));

  async function start() {
    setLoading(true);
    setError(null);
    try {
      const request: TokenRequest = { mode: requestedMode() };
      const res = await fetch('/api/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      if (!res.ok) throw new Error(`Token request failed (${res.status})`);
      const connection = (await res.json()) as TokenResponse;
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(connection));
      setSession({ connection, resumed: false });
    } catch (e) {
      // The child sees a gentle line on the start screen; the details stay in the console.
      console.error('Could not start a session', e);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  function endSession() {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
  }

  if (!session && game) {
    const Game = GAME_SCREENS[game];
    return <Game onWin={() => {}} onExit={() => setGame(null)} />;
  }

  if (!session) {
    return (
      <>
        <StartScreen
          onTalk={start}
          connecting={loading}
          failed={error !== null}
          extras={SHOW_GAMES ? <GameTiles onPlay={setGame} /> : undefined}
          intro={intro ?? undefined}
        />
        {intro && <LoadingScreen onLeave={() => setIntro('revealing')} onDone={() => setIntro(null)} />}
      </>
    );
  }

  return (
    <LiveKitRoom
      className="olo-room"
      serverUrl={session.connection.serverUrl}
      token={session.connection.participantToken}
      connect
      audio
      video={false}
      options={{
        audioCaptureDefaults: {
          echoCancellation: true,
          noiseSuppression: true,
          // Chromium-only. A phone ignores it, and stacking it with the agent's
          // Krisp filter processes the same audio twice.
          voiceIsolation: false,
        },
      }}
      onDisconnected={(reason) => {
        // A reload (and the Leave button) disconnect with CLIENT_INITIATED; keep the saved
        // session for the reload, Leave clears it itself.
        if (reason !== DisconnectReason.CLIENT_INITIATED) endSession();
      }}
      onError={(e) => setError(e.message)}
    >
      <Session resumed={session.resumed} onEnd={endSession} />
      <RoomAudioRenderer />
      <StartAudio label={copy.tapToHear} className="olo-btn olo-btn-primary olo-btn-md olo-start-audio" />
    </LiveKitRoom>
  );
}

function Session({ resumed, onEnd }: { resumed: boolean; onEnd: () => void }) {
  const room = useRoomContext();
  const connectionState = useConnectionState();
  const { state: agentState, agent } = useVoiceAssistant();
  const { isMicrophoneEnabled } = useLocalParticipant();
  // A reload resets the browser's user activation, so audio stays blocked until a tap.
  // Ask for that tap before the agent says welcome back, otherwise it plays into a muted page.
  const [awaitingContinue, setAwaitingContinue] = useState(resumed);
  const [leaving, setLeaving] = useState(false);
  const [photo, setPhoto] = useState<string>();
  // Free the previous thumbnail when a new photo replaces it, and the last one on unmount.
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo);
  }, [photo]);
  const [photoStatus, setPhotoStatus] = useState<PhotoStatus>('ready');
  const [photoFailed, setPhotoFailed] = useState(false);

  // Olo may still be finishing an earlier sentence when a photo arrives, so only the start of
  // his next one means he has looked at it.
  const [lastAgentState, setLastAgentState] = useState(agentState);
  if (agentState !== lastAgentState) {
    setLastAgentState(agentState);
    if (agentState === 'speaking') {
      if (photoStatus === 'looking') setPhotoStatus('ready');
      setPhotoFailed(false);
    }
  }
  // If Olo never answers (a provider failed), don't leave him looking forever.
  useEffect(() => {
    if (photoStatus !== 'looking') return;
    const timer = setTimeout(() => setPhotoStatus('ready'), PHOTO_LOOKING_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [photoStatus]);

  const connectionTurn = toTurn(connectionState, agentState);
  const turn: Turn =
    connectionTurn !== 'reconnecting' && photoStatus !== 'ready' ? 'looking' : connectionTurn;
  // Until Olo has joined once, a missing connection is the first call, not a dropped one.
  const [metOlo, setMetOlo] = useState(false);
  if (!metOlo && connectionTurn !== 'reconnecting') setMetOlo(true);

  async function continueSession() {
    if (!agent) return;
    setAwaitingContinue(false);
    await room.startAudio();
    room.localParticipant
      .performRpc({ destinationIdentity: agent.identity, method: RESUME_SESSION_RPC, payload: '' })
      .catch(() => {});
  }

  async function leave() {
    setLeaving(true);
    if (agent) {
      try {
        await room.localParticipant.performRpc({
          destinationIdentity: agent.identity,
          method: END_SESSION_RPC,
          payload: '',
          responseTimeout: 3000,
        });
      } catch {
        // The agent's rejoin timer ends the session if it never got the request.
      }
    }
    await room.disconnect();
    onEnd();
  }

  function toggleMic() {
    room.localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled).catch((e) => {
      console.error('Could not switch the microphone', e);
    });
  }

  async function sendPhoto(file: File) {
    setPhoto(URL.createObjectURL(file));
    setPhotoFailed(false);
    setPhotoStatus('sending');
    try {
      const small = await shrinkPhoto(file);
      await room.localParticipant.sendFile(small, { topic: IMAGE_BYTE_STREAM_TOPIC });
      setPhotoStatus('looking');
    } catch (e) {
      console.error('Could not send the photo to Olo', e);
      setPhoto(undefined);
      setPhotoStatus('ready');
      setPhotoFailed(true);
    }
  }

  return (
    <SessionScreen
      turn={turn}
      calling={!metOlo}
      micOn={isMicrophoneEnabled}
      onMic={toggleMic}
      photo={photo}
      photoStatus={photoStatus}
      photoFailed={photoFailed}
      onPhoto={sendPhoto}
      onBye={leave}
      leaving={leaving}
      awaitingContinue={awaitingContinue}
      onContinue={agent ? continueSession : undefined}
    />
  );
}

// Long side of the photo sent to the agent: enough to read homework, small enough to send fast.
const PHOTO_MAX_SIDE = 1280;
const PHOTO_LOOKING_TIMEOUT_MS = 20_000;

/** Scales a phone photo down to PHOTO_MAX_SIDE and re-encodes it as JPEG. */
async function shrinkPhoto(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  if (!blob) throw new Error('Could not encode the photo');
  return new File([blob], 'homework.jpg', { type: 'image/jpeg' });
}

function toTurn(connection: ConnectionState, agent: AgentState): Turn {
  if (connection !== ConnectionState.Connected) return 'reconnecting';
  switch (agent) {
    case 'listening':
    case 'thinking':
    case 'speaking':
      return agent;
    case 'idle':
      return 'listening';
    default:
      // connecting, initializing, pre-connect-buffering, disconnected, failed
      return 'reconnecting';
  }
}
