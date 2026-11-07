import { useState } from 'react';
import {
  BarVisualizer,
  LiveKitRoom,
  RoomAudioRenderer,
  StartAudio,
  useConnectionState,
  useRoomContext,
  useVoiceAssistant,
} from '@livekit/components-react';
import { DisconnectReason } from 'livekit-client';
import { END_SESSION_RPC, RESUME_SESSION_RPC, type TokenResponse } from '@tutor/shared';

// sessionStorage survives a reload and is cleared when the tab closes.
const SESSION_KEY = 'tutor.session';

interface ActiveSession {
  connection: TokenResponse;
  /** Restored from storage after a reload, as opposed to started with the Start button. */
  resumed: boolean;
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
  const [session, setSession] = useState<ActiveSession | null>(loadSavedSession);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function start() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/token', { method: 'POST' });
      if (!res.ok) throw new Error(`Token request failed (${res.status})`);
      const connection = (await res.json()) as TokenResponse;
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(connection));
      setSession({ connection, resumed: false });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  function endSession() {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
  }

  if (!session) {
    return (
      <main className="screen">
        <h1>Homework Buddy</h1>
        <p className="subtitle">Show me your homework and let's solve it together.</p>
        <button className="primary" onClick={start} disabled={loading}>
          {loading ? 'Connecting…' : 'Start'}
        </button>
        {error && <p className="error">{error}</p>}
      </main>
    );
  }

  return (
    <LiveKitRoom
      className="screen"
      serverUrl={session.connection.serverUrl}
      token={session.connection.participantToken}
      connect
      audio
      video={false}
      onDisconnected={(reason) => {
        // A reload (and the Leave button) disconnect with CLIENT_INITIATED; keep the saved
        // session for the reload, Leave clears it itself.
        if (reason !== DisconnectReason.CLIENT_INITIATED) endSession();
      }}
      onError={(e) => setError(e.message)}
    >
      <Session resumed={session.resumed} onEnd={endSession} />
      <RoomAudioRenderer />
      <StartAudio label="Tap to enable sound" />
    </LiveKitRoom>
  );
}

function Session({ resumed, onEnd }: { resumed: boolean; onEnd: () => void }) {
  const room = useRoomContext();
  const connectionState = useConnectionState();
  const { state: agentState, audioTrack, agent } = useVoiceAssistant();
  // A reload resets the browser's user activation, so audio stays blocked until a tap.
  // Ask for that tap before the agent says welcome back, otherwise it plays into a muted page.
  const [awaitingContinue, setAwaitingContinue] = useState(resumed);
  const [leaving, setLeaving] = useState(false);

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

  return (
    <>
      <p className="status">
        {connectionState === 'connected' ? `Tutor: ${agentState}` : `${connectionState}…`}
      </p>
      <BarVisualizer className="visualizer" state={agentState} track={audioTrack} barCount={5} />
      {awaitingContinue && (
        <button className="primary" onClick={continueSession} disabled={!agent}>
          {agent ? 'Tap to continue' : 'Reconnecting…'}
        </button>
      )}
      <button className="secondary" onClick={leave} disabled={leaving}>
        {leaving ? 'Leaving…' : 'Leave'}
      </button>
    </>
  );
}
