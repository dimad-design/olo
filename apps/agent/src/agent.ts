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
import * as elevenlabs from '@livekit/agents-plugin-elevenlabs';
import * as google from '@livekit/agents-plugin-google';
import * as silero from '@livekit/agents-plugin-silero';
import { ThinkingLevel } from '@google/genai';
import dotenv from 'dotenv';
import { GREETING_INSTRUCTIONS, TUTOR_INSTRUCTIONS } from '@tutor/shared';

dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });

const env = process.env;

// Read by the plugins directly. Required so the agent never falls back to LiveKit Inference,
// whose free-plan credit is tiny.
const missingKeys = ['GOOGLE_API_KEY', 'ELEVEN_API_KEY'].filter((key) => !env[key]);
if (missingKeys.length > 0) {
  console.error(`Missing ${missingKeys.join(' and ')} (see .env.example)`);
  process.exit(1);
}

const GEMINI_MODEL = env.GEMINI_MODEL ?? 'gemini-3.5-flash';
// Thinking delays the first spoken word by seconds; supported levels vary per model
// (gemini-3.8-flash rejects MINIMAL).
const GEMINI_THINKING_LEVEL =
  ThinkingLevel[(env.GEMINI_THINKING_LEVEL ?? 'MINIMAL').toUpperCase() as keyof typeof ThinkingLevel];
const ELEVEN_VOICE_ID = env.ELEVEN_VOICE_ID || undefined;
// Uploads session audio and transcripts to LiveKit Cloud. Set to "false" before real children
// use the app (design doc, Non-Goals).
const RECORD_SESSIONS = env.RECORD_SESSIONS !== 'false';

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
      stt: new elevenlabs.STT({
        model: 'scribe_v2_realtime',
        languageCode: 'en',
        // Without serverVad the plugin uses manual commits, which the framework never triggers:
        // transcripts would only finalize when the session closes and the agent would never reply.
        serverVad: { vadSilenceThresholdSecs: 0.8 },
      }),
      llm: new google.LLM({
        model: GEMINI_MODEL,
        thinkingConfig: { thinkingLevel: GEMINI_THINKING_LEVEL },
      }),
      tts: new elevenlabs.TTS({ model: 'eleven_flash_v2_5', voiceId: ELEVEN_VOICE_ID }),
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
    numIdleProcesses: Number(env.AGENT_IDLE_PROCESSES ?? 1),
  }),
);
