import { fileURLToPath } from 'node:url';
import {
  type JobContext,
  type JobProcess,
  type VAD,
  ServerOptions,
  cli,
  defineAgent,
  voice,
} from '@livekit/agents';
import * as silero from '@livekit/agents-plugin-silero';
import dotenv from 'dotenv';
import { GREETING_INSTRUCTIONS, TUTOR_INSTRUCTIONS } from '@tutor/shared';

dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });

const STT_MODEL = process.env.STT_MODEL ?? 'deepgram/nova-3:en';
const LLM_MODEL = process.env.LLM_MODEL ?? 'openai/gpt-4.1-mini';
const TTS_MODEL = process.env.TTS_MODEL ?? 'cartesia/sonic-3';
// Uploads session audio and transcripts to LiveKit Cloud. Set to "false" before real children
// use the app (design doc, Non-Goals).
const RECORD_SESSIONS = process.env.RECORD_SESSIONS !== 'false';

type ProcessData = { vad: VAD };

class Tutor extends voice.Agent {
  constructor() {
    super({ instructions: TUTOR_INSTRUCTIONS });
  }
}

export default defineAgent<ProcessData>({
  prewarm: async (proc: JobProcess<ProcessData>) => {
    proc.userData.vad = await silero.VAD.load();
  },
  entry: async (ctx: JobContext<ProcessData>) => {
    const session = new voice.AgentSession({
      vad: ctx.proc.userData.vad,
      stt: STT_MODEL,
      llm: LLM_MODEL,
      tts: TTS_MODEL,
    });

    // TODO(photo): register a byte stream handler for IMAGE_BYTE_STREAM_TOPIC, base64 the
    // bytes and append llm.createImageContent(...) to the agent chat context (design doc 6.3).

    await session.start({ agent: new Tutor(), room: ctx.room, record: RECORD_SESSIONS });
    await ctx.connect();

    session.generateReply({ instructions: GREETING_INSTRUCTIONS });
  },
});

cli.runApp(
  new ServerOptions({
    agent: fileURLToPath(import.meta.url),
    // Each idle process preloads the VAD (~250 MB); the default of 4 overflows small instances.
    numIdleProcesses: Number(process.env.AGENT_IDLE_PROCESSES ?? 1),
  }),
);
