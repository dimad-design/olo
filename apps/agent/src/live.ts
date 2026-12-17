import { llm, voice } from '@livekit/agents';
import * as openai from '@livekit/agents-plugin-openai';
import { type Label, TryCounter, splitLabel } from '@tutor/shared';

export interface LiveTutorOptions {
  /** The lesson brain: the cascade's LLM (DeepSeek or Gemini), the one that reads the photo. */
  brain: llm.LLM;
  /** The cascade's lesson prompt, the brain's system instructions. */
  brainInstructions: string;
  /** What Olo says when the brain fails, in the child's language. */
  apology: string;
}

// The brain labelled the child's words as not meant for Olo.
const ASIDE_NOTE = 'That was not meant for you. Say nothing and keep listening.';

/**
 * Olo on OpenAI GPT-Live (VOICE_MODE=gpt-live, lesson mode only): GPT-Live listens and speaks,
 * and delegates every homework turn to the lesson brain, which keeps the cascade's prompt, sees
 * the photo and starts each reply with the app label. Code counts the tries from that label, as
 * in the cascade, and sends GPT-Live the lesson state as silent context.
 *
 * Differences from the cascade's Tutor: the label counts when the brain answers, not when Olo
 * starts to speak (GPT-Live paraphrases the answer, and nothing ties its speech to one answer);
 * GPT-Live never sees the photo, only the brain does.
 */
export class LiveTutor extends voice.Agent {
  readonly tries = new TryCounter();
  readonly #brain: llm.LLM;
  readonly #brainInstructions: string;
  readonly #apology: string;
  // Kept out of the agent's chat context: GPT-Live takes no images.
  readonly #photos: llm.ChatMessage[] = [];
  #live: openai.realtime.GPTLiveSession | undefined;
  #delegations = 0;
  #childSpeaking = false;
  #childStoppedAt: number | undefined;
  #answerSentAt: number | undefined;

  constructor(instructions: string, options: LiveTutorOptions) {
    super({ instructions });
    this.#brain = options.brain;
    this.#brainInstructions = options.brainInstructions;
    this.#apology = options.apology;
  }

  override async onEnter() {
    const live = this.duplexSession;
    if (!(live instanceof openai.realtime.GPTLiveSession)) throw new Error('LiveTutor needs a GPT-Live session');
    this.#live = live;
    live.on('delegation_created', (delegation) => void this.#answer(delegation));
    live.on('session_reconnected', () => console.log('gpt-live reconnected'));
    // The model's own transcript events: the user state of the session may lag behind them.
    live.on('input_speech_started', () => {
      this.#childSpeaking = true;
      if (this.session.agentState === 'speaking') console.log('overlap child started while Olo speaks');
    });
    live.on('input_speech_stopped', () => {
      this.#childSpeaking = false;
      this.#childStoppedAt = Date.now();
    });
    this.session.on(voice.AgentSessionEventTypes.AgentStateChanged, ({ oldState, newState }) => {
      if (newState === 'speaking' && oldState !== 'speaking') this.#oloStarted();
      else if (oldState === 'speaking' && this.#childSpeaking) console.log('olo stopped while the child speaks');
    });
    // What was said, to judge by ear afterwards: backchannels, paraphrased German words.
    this.session.on(voice.AgentSessionEventTypes.ConversationItemAdded, ({ item }) => {
      if (item.type !== 'message' || (item.role !== 'user' && item.role !== 'assistant')) return;
      console.log(`${item.role === 'user' ? 'child' : 'olo'} said: "${item.textContent ?? ''}"`);
    });
    this.session.on(voice.AgentSessionEventTypes.MetricsCollected, ({ metrics }) => {
      if (metrics.type !== 'realtime_model_metrics') return;
      if (metrics.acquireTimeMs !== undefined) console.log(`gpt-live connected in ${Math.round(metrics.acquireTimeMs)}ms`);
      if (metrics.sessionDurationMs) console.log(`gpt-live billed +${Math.round(metrics.sessionDurationMs / 1000)}s`);
    });
    live.appendThinking(this.tries.state());
  }

  /** The child sent a homework photo: the brain reads it, and Olo says what it found. */
  async addPhoto(image: string, instruction: string): Promise<void> {
    this.#photos.push(llm.ChatMessage.create({ role: 'user', content: [llm.createImageContent({ image })] }));
    const n = ++this.#delegations;
    console.log(`photo#${n} received, asking the brain`);
    try {
      const reply = await this.#think({ instruction });
      if (n === this.#delegations && reply.label) this.#record(reply.label);
      this.#send(n, reply, undefined);
    } catch (e) {
      console.error(`photo#${n} brain failed`, e);
      this.#require().appendCommentary(`Say to the child: "${this.#apology}"`);
    }
  }

  // GPT-Live handed a turn to the app. The delegation has no question of its own: the brain
  // reads it from the conversation and the child's open turn.
  async #answer({ id, pendingTranscript }: openai.realtime.GPTLiveDelegation) {
    const live = this.#require();
    const n = ++this.#delegations;
    const sinceStop = this.#childStoppedAt === undefined ? '' : ` after_child_stop=${Date.now() - this.#childStoppedAt}ms`;
    console.log(`delegation#${n} heard="${pendingTranscript}"${sinceStop}`);
    try {
      const reply = await this.#think({ pending: pendingTranscript });
      if (reply.label?.to === 'aside') {
        live.appendThinking(ASIDE_NOTE, { delegationId: id });
        console.log(`delegation#${n} to=aside: Olo told to stay silent brain=${reply.totalMs}ms`);
        return;
      }
      // A newer delegation came while the brain worked: answer this one, but count only the newer.
      if (n !== this.#delegations) console.log(`delegation#${n} superseded: label not counted`);
      else if (reply.label) this.#record(reply.label);
      this.#send(n, reply, id);
    } catch (e) {
      console.error(`delegation#${n} brain failed`, e);
      live.appendCommentary(`Say to the child: "${this.#apology}"`, { delegationId: id });
    }
  }

  #send(n: number, { label, text, ttftMs, totalMs }: BrainReply, delegationId: string | undefined) {
    const live = this.#require();
    // The state first, so the "no answer before step 6" rule holds when GPT-Live words the reply.
    live.appendThinking(this.tries.state());
    if (!text) {
      console.log(`delegation#${n} brain gave no words`);
      live.appendThinking('The tutor has nothing to add. Keep listening.', { delegationId });
      return;
    }
    live.appendCommentary(text, delegationId === undefined ? {} : { delegationId });
    this.#answerSentAt = Date.now();
    const tag = label ? ` item="${label.item}" answer=${label.answer}` : ' no-label';
    console.log(`delegation#${n} answered brain_ttft=${ttftMs}ms brain=${totalMs}ms${tag} text="${text}"`);
  }

  #record(label: Label) {
    this.tries.record(label);
    console.log(`tries item="${label.item}" answer=${label.answer} count=${this.tries.tries}`);
  }

  // Latency as the child hears it: from the end of their speech (as the model's transcript marks
  // it) and from the brain's answer to Olo's first sound.
  #oloStarted() {
    const parts: string[] = [];
    if (this.#childSpeaking) parts.push('over_child=yes');
    if (this.#childStoppedAt !== undefined) parts.push(`after_child_stop=${Date.now() - this.#childStoppedAt}ms`);
    if (this.#answerSentAt !== undefined) {
      parts.push(`after_brain_answer=${Date.now() - this.#answerSentAt}ms`);
      this.#answerSentAt = undefined;
    }
    console.log(`olo speaking ${parts.join(' ')}`.trimEnd());
  }

  // The brain sees what the cascade's LLM sees: its prompt, the photos and the conversation in
  // order, the lesson state, then the child's open turn or the app's request.
  async #think({ pending, instruction }: { pending?: string; instruction?: string }): Promise<BrainReply> {
    const history: llm.ChatMessage[] = [...this.#photos];
    for (const item of this.chatCtx.items) {
      if (item.type !== 'message' || (item.role !== 'user' && item.role !== 'assistant')) continue;
      const text = item.textContent?.trim();
      if (text) history.push(llm.ChatMessage.create({ role: item.role, content: text, createdAt: item.createdAt }));
    }
    history.sort((a, b) => a.createdAt - b.createdAt);

    const ctx = llm.ChatContext.empty();
    ctx.addMessage({ role: 'system', content: this.#brainInstructions });
    ctx.insert(history);
    // The child's open turn is not in the chat context yet, unless it just closed.
    const open = pending?.trim();
    const last = history.at(-1);
    const lastText = last?.role === 'user' ? last.textContent?.trim() : undefined;
    const note = llm.ChatMessage.create({ role: 'system', content: this.tries.note() });
    if (open && open !== lastText) {
      ctx.insert(note);
      ctx.addMessage({ role: 'user', content: open });
    } else if (lastText && !instruction) {
      ctx.items.splice(ctx.items.length - 1, 0, note);
    } else {
      ctx.insert(note);
    }
    if (instruction) ctx.addMessage({ role: 'system', content: instruction });

    const start = Date.now();
    let ttftMs: number | undefined;
    let raw = '';
    for await (const chunk of this.#brain.chat({ chatCtx: ctx })) {
      const delta = chunk.delta?.content;
      if (!delta) continue;
      ttftMs ??= Date.now() - start;
      raw += delta;
    }
    const { label, rest } = splitLabel(raw);
    return { label, text: rest.trim(), ttftMs: ttftMs ?? -1, totalMs: Date.now() - start };
  }

  #require(): openai.realtime.GPTLiveSession {
    if (!this.#live) throw new Error('GPT-Live session not started');
    return this.#live;
  }
}

interface BrainReply {
  label?: Label;
  text: string;
  ttftMs: number;
  totalMs: number;
}
