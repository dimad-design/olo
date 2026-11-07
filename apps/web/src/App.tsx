import { useState } from 'react';
import {
  BarVisualizer,
  LiveKitRoom,
  RoomAudioRenderer,
  StartAudio,
  useConnectionState,
  useVoiceAssistant,
} from '@livekit/components-react';
import type { TokenResponse } from '@tutor/shared';

export function App() {
  const [connection, setConnection] = useState<TokenResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function start() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/token', { method: 'POST' });
      if (!res.ok) throw new Error(`Token request failed (${res.status})`);
      setConnection((await res.json()) as TokenResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  if (!connection) {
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
      serverUrl={connection.serverUrl}
      token={connection.participantToken}
      connect
      audio
      video={false}
      onDisconnected={() => setConnection(null)}
      onError={(e) => setError(e.message)}
    >
      <Session onLeave={() => setConnection(null)} />
      <RoomAudioRenderer />
      <StartAudio label="Tap to enable sound" />
    </LiveKitRoom>
  );
}

function Session({ onLeave }: { onLeave: () => void }) {
  const connectionState = useConnectionState();
  const { state: agentState, audioTrack } = useVoiceAssistant();

  return (
    <>
      <p className="status">
        {connectionState === 'connected' ? `Tutor: ${agentState}` : `${connectionState}…`}
      </p>
      <BarVisualizer className="visualizer" state={agentState} track={audioTrack} barCount={5} />
      <button className="secondary" onClick={onLeave}>
        Leave
      </button>
    </>
  );
}
