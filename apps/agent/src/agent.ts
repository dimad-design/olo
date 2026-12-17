import { fileURLToPath } from 'node:url';
import {
  type JobContext,
  type JobProcess,
  type VAD,
  ServerOptions,
  cli,
  defineAgent,
  llm,
  voice,
} from '@livekit/agents';
import * as elevenlabs from '@livekit/agents-plugin-elevenlabs';
import * as google from '@livekit/agents-plugin-google';
import * as openai from '@livekit/agents-plugin-openai';
import * as silero from '@livekit/agents-plugin-silero';
import { NoiseCancellation } from '@livekit/noise-cancellation-node';
import { ThinkingLevel } from '@google/genai';
import { type ByteStreamReader, ParticipantKind, type RemoteParticipant, RoomEvent } from '@livekit/rtc-node';
import dotenv from 'dotenv';
import {
  ASK_RPC,
  CHILD_LANGUAGES,
  DEFAULT_LESSON_MODE,
  END_SESSION_RPC,
  type ChildLanguage,
  LANGUAGE_ATTRIBUTE,
  IMAGE_BYTE_STREAM_TOPIC,
  type LessonMode,
  MODE_ATTRIBUTE,
  REJOIN_GRACE_SECONDS,
  RESUME_SESSION_RPC,
  NEARBY_OPEN_MIC,
  TALK_ATTRIBUTE,
  type TalkState,
  isChildLanguage,
  isLessonMode,
  tutorPrompts,
} from '@tutor/shared';
import { Talk } from './talk.ts';
import { makeTutorKeys } from './tutor-key.ts';
import { Tutor } from './tutor.ts';

dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });

const env = process.env;

const LLM_PROVIDER = env.LLM_PROVIDER ?? 'deepseek';
const LLM_KEYS: Record<string, string> = { deepseek: 'DEEPSEEK_API_KEY', gemini: 'GOOGLE_API_KEY' };
if (!LLM_KEYS[LLM_PROVIDER]) {
  console.error(`Unknown LLM_PROVIDER "${LLM_PROVIDER}" (use deepseek or gemini)`);
  process.exit(1);
}

// The language Olo speaks with a child whose page sent none. With en or ru the homework stays
// German; de is German only, with English for English homework.
const CHILD_LANGUAGE = env.CHILD_LANGUAGE ?? 'en';
if (!isChildLanguage(CHILD_LANGUAGE)) {
  console.error(`Unknown CHILD_LANGUAGE "${CHILD_LANGUAGE}" (use ${CHILD_LANGUAGES.join(' or ')})`);
  process.exit(1);
}

// Required so the agent never falls back to LiveKit Inference, whose free-plan credit is tiny.
const missingKeys = [LLM_KEYS[LLM_PROVIDER], 'ELEVEN_API_KEY'].filter((key) => !env[key]);
if (missingKeys.length > 0) {
  console.error(`Missing ${missingKeys.join(' and ')} (see .env.example)`);
  process.exit(1);
}

// Only deepseek-flash reads images; deepseek-v4-pro rejects the homework photo.
const DEEPSEEK_MODEL = env.DEEPSEEK_MODEL ?? 'deepseek-flash';
const DEEPSEEK_THINKING = env.DEEPSEEK_THINKING ?? 'disabled';
// Each homework photo is also solved in the background by DeepSeek with thinking into a tutor key
// that only Olo sees (tutor-key.ts). TUTOR_KEY=off turns it off; without DEEPSEEK_API_KEY there is none.
const TUTOR_KEY_API_KEY = env.TUTOR_KEY === 'off' ? undefined : env.DEEPSEEK_API_KEY;
const TUTOR_KEY_EFFORT = env.TUTOR_KEY_EFFORT || 'low';
const GEMINI_MODEL = env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite';
// Thinking delays the first spoken word by seconds; supported levels vary per model
// (gemini-3.8-flash rejects MINIMAL).
const GEMINI_THINKING_LEVEL =
  ThinkingLevel[(env.GEMINI_THINKING_LEVEL ?? 'MINIMAL').toUpperCase() as keyof typeof ThinkingLevel];
const ELEVEN_VOICE_ID = env.ELEVEN_VOICE_ID || undefined;
// eleven_multilingual_v2 switches between Russian and German more cleanly than eleven_flash_v2_5
// (Flash read the Russian "артикль" as German "Artikel"); Flash starts ~150–250 ms sooner.
const ELEVEN_MODEL = env.ELEVEN_MODEL || 'eleven_multilingual_v2';
// Request settings, the same sliders as in the ElevenLabs app; the voice's saved settings are not
// used. The plugin voices each sentence as its own generation, so with the voice's own settings
// the pitch jumped from sentence to sentence and the pace felt rushed for a child.
const ELEVEN_STABILITY = Number(env.ELEVEN_STABILITY || 0.8);
const ELEVEN_SIMILARITY = Number(env.ELEVEN_SIMILARITY || 0.75);
const ELEVEN_STYLE = Number(env.ELEVEN_STYLE || 0);
const ELEVEN_SPEED = Number(env.ELEVEN_SPEED || 0.9);
// Uploads session audio and transcripts to LiveKit Cloud. Set to "false" before real children
// use the app (design doc, Non-Goals).
const RECORD_SESSIONS = env.RECORD_SESSIONS !== 'false';

// The page scales photos to 1280 px JPEG (a few hundred KB); anything far larger is not ours.
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

// Repeated STT errors would otherwise make Olo apologise over and over.
const APOLOGY_COOLDOWN_MS = 5000;

// Nearby mode without the turn detector: silence before the child's turn ends (the default is
// 500 ms). A child who asks in the middle of their own work pauses to think, and Olo must not
// answer half a question.
const NEARBY_END_OF_TURN_MS = 1500;

/**
 * How long the child's silence lasts before Olo answers. With the turn detector, minDelay is the
 * wait when the model hears a finished phrase and maxDelay when it hears a pause mid-thought;
 * children pause long, so both are above LiveKit's defaults (300 and 2500 ms). The model knows no
 * Russian and is skipped for it, so a Russian-speaking child gets the silence rule from before.
 */
function endpointingFor(language: ChildLanguage, nearby: boolean) {
  if (language === 'ru') return { minDelay: nearby ? NEARBY_END_OF_TURN_MS : 500 };
  return nearby ? { minDelay: 800, maxDelay: 3500 } : { minDelay: 500, maxDelay: 3000 };
}

type ProcessData = { vad: VAD };

// DeepSeek thinks before answering by default, which delays the first spoken word by seconds,
// and the plugin has no option for DeepSeek's switch.
class DeepSeekLLM extends openai.LLM {
  override chat(args: Parameters<openai.LLM['chat']>[0]) {
    return super.chat({
      ...args,
      extraKwargs: { thinking: { type: DEEPSEEK_THINKING }, ...args.extraKwargs },
    });
  }
}

const createLLM = () =>
  LLM_PROVIDER === 'deepseek'
    ? new DeepSeekLLM({
        model: DEEPSEEK_MODEL,
        apiKey: env.DEEPSEEK_API_KEY,
        baseURL: 'https://api.deepseek.com/v1',
      })
    : new google.LLM({
        model: GEMINI_MODEL,
        thinkingConfig: { thinkingLevel: GEMINI_THINKING_LEVEL },
      });

// The page puts the mode in the child's token; a token without one gets the default mode.
const lessonModeOf = (participant: RemoteParticipant): LessonMode => {
  const mode = participant.attributes[MODE_ATTRIBUTE];
  return isLessonMode(mode) ? mode : DEFAULT_LESSON_MODE;
};

// The page puts the language from its switch in the token; an older page sends none.
const childLanguageOf = (participant: RemoteParticipant): ChildLanguage => {
  const language = participant.attributes[LANGUAGE_ATTRIBUTE];
  return isChildLanguage(language) ? language : (CHILD_LANGUAGE as ChildLanguage);
};

export default defineAgent<ProcessData>({
  prewarm: async (proc: JobProcess<ProcessData>) => {
    proc.userData.vad = await silero.VAD.load();
  },
  entry: async (ctx: JobContext<ProcessData>) => {
    // Join first: the session is set up for the mode in the child's token.
    await ctx.connect();
    const child = await ctx.waitForParticipant();
    const mode = lessonModeOf(child);
    const language = childLanguageOf(child);
    // The TTS model and voice come from LiveKit secrets, whose values `lk agent secrets` does not
    // show; logging them per session is the only way to see what the cloud agent really uses.
    console.log(
      `mode=${mode} language=${language} tts_model=${ELEVEN_MODEL} ` +
        `tts_voice=${ELEVEN_VOICE_ID ?? 'plugin-default'} tts_stability=${ELEVEN_STABILITY}`,
    );
    const prompts = tutorPrompts(language, mode);
    const localParticipant = ctx.room.localParticipant!;

    // Nearby mode: Olo answers only while the child talks with him (design doc 6.10). The page
    // reads the state from his attribute and keeps the mic on only while it is open.
    const publishTalk = (state: TalkState) =>
      localParticipant.setAttributes({ [TALK_ATTRIBUTE]: state }).catch((e) => console.error('Could not publish the talk state', e));
    const talk =
      mode === 'nearby'
        ? new Talk((state, reason) => {
            console.log(`talk=${state} reason=${reason}`);
            void publishTalk(state);
          }, { stayOpen: NEARBY_OPEN_MIC })
        : undefined;
    // With the open mic the talk opens at once and stays open; the page turns the mic on.
    if (talk && NEARBY_OPEN_MIC) talk.open('open mic');
    else if (talk) void publishTalk('closed');

    const session = new voice.AgentSession({
      vad: ctx.proc.userData.vad,
      stt: new elevenlabs.STT({
        model: 'scribe_v2_realtime',
        // The child speaks their own language with German words from the homework mixed in; a
        // German-speaking child mixes in English words only in an English lesson.
        languageCode: language,
        secondaryLanguages: [language === 'de' ? 'en' : 'de'],
        // Without serverVad the plugin uses manual commits, which the framework never triggers:
        // transcripts would only finalize when the session closes and the agent would never reply.
        serverVad: { vadSilenceThresholdSecs: 0.8 },
      }),
      llm: createLLM(),
      // No language set: the model then reads the German words in a reply as German. In a
      // listening test, forcing the child's language mangled them ("Blume" came out as "Blüm").
      tts: new elevenlabs.TTS({
        model: ELEVEN_MODEL,
        voiceId: ELEVEN_VOICE_ID,
        voiceSettings: {
          stability: ELEVEN_STABILITY,
          similarity_boost: ELEVEN_SIMILARITY,
          style: ELEVEN_STYLE,
          use_speaker_boost: true,
          speed: ELEVEN_SPEED,
        },
      }),
      turnHandling: {
        // Left unset, the session runs LiveKit's turn detector model, free on LiveKit Cloud: it
        // hears from the voice whether the child has finished or only pauses to think.
        endpointing: endpointingFor(language, Boolean(talk)),
        interruption: {
          // The barge-in model (free on LiveKit Cloud) tells a child who really cuts in from a
          // bump, a rustle or an "mhm", from the sound alone. It replaced minWords: 1, which
          // made Olo wait for the first recognised word before he stopped.
          mode: 'adaptive',
          minWords: 0,
          // Stopped by a noise after all: with no words within 2 s, Olo goes on where he stopped.
          resumeFalseInterruption: true,
          falseInterruptionTimeout: 2000,
        },
        // The model starts its reply while the child may still be speaking. Only the reply Olo
        // starts to speak counts its label (Tutor.replyStarted). TTS still waits for the end
        // of the turn, so a dropped draft costs no ElevenLabs characters.
        preemptiveGeneration: { enabled: true, preemptiveTts: false },
      },
    });

    const tutor = new Tutor(prompts.instructions, { mode, talk });

    session.on(voice.AgentSessionEventTypes.OverlappingSpeech, (event) => {
      if (event.agentEnded) return;
      console.log(`overlap ${event.isInterruption ? 'interruption' : 'backchannel'} delay=${Math.round(event.detectionDelayInS * 1000)}ms`);
    });
    session.on(voice.AgentSessionEventTypes.AgentFalseInterruption, ({ resumed }) => {
      console.log(`false interruption resumed=${resumed}`);
    });

    if (talk) {
      session.on(voice.AgentSessionEventTypes.AgentStateChanged, ({ newState }) => {
        talk.oloBusy(newState === 'thinking' || newState === 'speaking');
      });
      session.on(voice.AgentSessionEventTypes.UserStateChanged, ({ newState }) => {
        talk.childSpeaking(newState === 'speaking');
      });
    }

    // "End of the child's phrase → start of the reply" (design doc, section 9) is the sum of
    // eou + llm_ttft + tts_ttfb for one turn.
    session.on(voice.AgentSessionEventTypes.MetricsCollected, ({ metrics }) => {
      if (metrics.type === 'eou_metrics') {
        console.log(`latency eou=${Math.round(metrics.endOfUtteranceDelayMs)}ms`);
      } else if (metrics.type === 'llm_metrics') {
        console.log(`latency llm_ttft=${Math.round(metrics.ttftMs)}ms`);
      } else if (metrics.type === 'tts_metrics') {
        console.log(`latency tts_ttfb=${Math.round(metrics.ttfbMs)}ms`);
      }
    });

    // Without this the tutor just goes silent when the LLM or the STT fails (for example a 429
    // once Gemini's free daily quota runs out, or a 402 once the DeepSeek balance is empty).
    // A TTS failure can't be spoken, so it is only logged.
    // Recoverable errors are being retried by the framework; after a few unrecoverable ones per
    // provider the session closes on its own.
    let lastApology = 0;
    session.on(voice.AgentSessionEventTypes.Error, ({ error }) => {
      console.error(`Tutor ${error.type}`, error);
      if (error.type !== 'llm_error' && error.type !== 'stt_error') return;
      if (error.recoverable) return;
      if (Date.now() - lastApology < APOLOGY_COOLDOWN_MS) return;
      lastApology = Date.now();
      try {
        // The apology is said without the model: it must not count the failed reply's label.
        tutor.dropDraft();
        session.say(prompts.apology);
      } catch {
        // The session is already closing.
      }
    });

    let rejoinTimer: NodeJS.Timeout | undefined;
    let ending = false;

    const endSession = async (reason: string) => {
      if (ending) return;
      ending = true;
      clearTimeout(rejoinTimer);
      // Deleting the room disconnects any page still connected with ROOM_DELETED,
      // which tells it to drop its saved session.
      await ctx.deleteRoom().catch(() => {});
      ctx.shutdown(reason);
    };

    // The framework closes the session itself after repeated provider errors, but leaves the
    // room open; delete it so the page goes back to the start screen.
    session.on(voice.AgentSessionEventTypes.Close, ({ reason }) => {
      void endSession(`session closed: ${reason}`);
    });

    const isChild = (participant: RemoteParticipant) =>
      participant.kind === ParticipantKind.STANDARD && participant.identity.startsWith('child-');

    ctx.room.on(RoomEvent.ParticipantDisconnected, (participant) => {
      if (!isChild(participant)) return;
      // With an unclean reload the old connection's disconnect can arrive after the new
      // connection joined; the child is still here, so don't cut off the tutor.
      if (ctx.room.remoteParticipants.has(participant.identity)) return;
      // Throws if nothing interruptible is playing; there is nothing to stop then.
      try {
        session.interrupt().await.catch(() => {});
      } catch {}
      clearTimeout(rejoinTimer);
      rejoinTimer = setTimeout(() => {
        if (ctx.room.remoteParticipants.has(participant.identity)) return;
        void endSession('child did not return');
      }, REJOIN_GRACE_SECONDS * 1000);
    });

    ctx.room.on(RoomEvent.ParticipantConnected, (participant) => {
      if (isChild(participant)) clearTimeout(rejoinTimer);
    });

    await session.start({
      agent: tutor,
      room: ctx.room,
      record: RECORD_SESSIONS,
      // A page reload disconnects with CLIENT_INITIATED; keep the conversation for a rejoin.
      // Krisp NC (included with LiveKit Cloud) runs before VAD. A phone drops the
      // browser voiceIsolation constraint, so room noise would otherwise open a turn.
      inputOptions: { closeOnDisconnect: false, noiseCancellation: NoiseCancellation() },
      // Flash sends PCM faster than realtime. The default 200 ms ring buffer
      // drops the overflow, which is a hole in the same sentence.
      outputOptions: { queueSizeMs: 1000 },
    });

    localParticipant.registerRpcMethod(END_SESSION_RPC, async () => {
      // Reply first; deleting the room right away would fail the caller's RPC.
      setTimeout(() => void endSession('child left'), 100);
      return 'ok';
    });
    localParticipant.registerRpcMethod(RESUME_SESSION_RPC, async () => {
      clearTimeout(rejoinTimer);
      session.generateReply({ instructions: prompts.welcomeBack });
      return 'ok';
    });
    // Nearby mode: pressing "Ask Olo" is never wrong. It opens the talk, and if Olo is speaking,
    // he stops and listens.
    localParticipant.registerRpcMethod(ASK_RPC, async () => {
      if (!talk) return 'not in nearby mode';
      talk.open('button');
      try {
        session.interrupt().await.catch(() => {});
      } catch {}
      return 'ok';
    });
    // The page sends the homework photo as a byte stream (design doc 6.3). It goes into the
    // chat context as an image, so it stays visible to the LLM for the rest of the session.
    // Edits of the chat context one after another: tutor keys arrive while others are being added.
    let contextEdits = Promise.resolve();
    const editContext = (edit: (chatCtx: llm.ChatContext) => void) =>
      (contextEdits = contextEdits
        .then(async () => {
          const chatCtx = tutor.chatCtx.copy();
          edit(chatCtx);
          await tutor.updateChatCtx(chatCtx);
        })
        .catch((e) => console.error('Could not update the chat context', e)));

    // The tutor key of the latest photo: its requests, and its messages in the chat context.
    let keyRequests: AbortController | undefined;
    let keyMessages = new Set<string>();

    const startTutorKeys = (image: string) => {
      keyRequests?.abort();
      tutor.keys.clear();
      if (!TUTOR_KEY_API_KEY) return;
      const requests = (keyRequests = new AbortController());
      const started = Date.now();
      void makeTutorKeys(image, {
        apiKey: TUTOR_KEY_API_KEY,
        effort: TUTOR_KEY_EFFORT,
        signal: requests.signal,
        log: (line) => console.log(line),
        onTasks: (tasks) => {
          for (const task of tasks) tutor.keys.set(task, 'pending');
          console.log(`tutor key: tasks ${tasks.join(', ')} after ${Date.now() - started}ms`);
        },
        onKey: ({ task, key, checked }) => {
          void editContext((chatCtx) => {
            if (requests.signal.aborted || ending) return;
            const message = chatCtx.addMessage({ role: 'system', content: prompts.tutorKey(task, key, checked) });
            keyMessages.add(message.id);
            tutor.keys.set(task, 'ready');
          });
          console.log(`tutor key: task ${task} ready after ${Date.now() - started}ms checked=${checked} unsure=${key.split('UNSURE').length - 1}`);
        },
        onFailed: (task) => tutor.keys.set(task, 'failed'),
      });
    };

    const receivePhoto = async (reader: ByteStreamReader) => {
      const { mimeType, totalSize } = reader.info;
      if (totalSize !== undefined && totalSize > MAX_PHOTO_BYTES) {
        throw new Error(`photo too large: ${totalSize} bytes`);
      }
      const bytes = Buffer.concat(await reader.readAll());
      const image = `data:${mimeType || 'image/jpeg'};base64,${bytes.toString('base64')}`;
      // The keys start before anything else: every second counts until the child asks.
      startTutorKeys(image);
      const oldKeys = keyMessages;
      keyMessages = new Set();
      await editContext((chatCtx) => {
        // The keys of an older photo would mislead Olo about the new one.
        chatCtx.items = chatCtx.items.filter((item) => !oldKeys.has(item.id));
        chatCtx.addMessage({ role: 'user', content: [llm.createImageContent({ image })] });
      });
      // Sending a photo is asking Olo, so it opens the talk.
      talk?.open('photo');
      // A new photo takes over from whatever Olo was saying.
      try {
        session.interrupt().await.catch(() => {});
      } catch {}
      session.generateReply({ instructions: prompts.photo });
    };
    ctx.room.registerByteStreamHandler(IMAGE_BYTE_STREAM_TOPIC, (reader, { identity }) => {
      const sender = ctx.room.remoteParticipants.get(identity);
      if (!sender || !isChild(sender)) return;
      receivePhoto(reader).catch((e) => console.error('Could not read the homework photo', e));
    });

    ctx.addShutdownCallback(async () => {
      clearTimeout(rejoinTimer);
      keyRequests?.abort();
      talk?.dispose();
    });

    session.generateReply({ instructions: prompts.greeting });
  },
});

cli.runApp(
  new ServerOptions({
    agent: fileURLToPath(import.meta.url),
    // Each idle process preloads the VAD (~250 MB); the default of 4 overflows small instances.
    numIdleProcesses: Number(env.AGENT_IDLE_PROCESSES ?? 1),
  }),
);
