import { llm, toStream, voice } from '@livekit/agents';
import { type Label, LabelStripper, type LessonMode, TryCounter, tutorKeyState } from '@tutor/shared';
import type { Talk } from './talk.ts';

export interface TutorOptions {
  mode?: LessonMode;
  /** Nearby mode: whether the child is talking with Olo now; he answers only then. */
  talk?: Talk;
}

/** Olo: the tutor agent of a lesson. */
export class Tutor extends voice.Agent {
  // The model gave the answer too early when it had to count the child's tries itself, so code
  // counts them per item from a label the model puts on each reply (design doc 6.5).
  readonly tries: TryCounter;
  /** The tutor key of each task on the latest photo (tutor-key.ts); empty before the first photo. */
  readonly keys = new Map<string, 'pending' | 'ready' | 'failed'>();
  readonly #talk: Talk | undefined;
  // The reply the model wrote last; the one Olo speaks when he starts to speak.
  #latest: Reply | undefined;

  constructor(instructions: string, { mode = 'lesson', talk }: TutorOptions = {}) {
    super({ instructions });
    this.tries = new TryCounter({ askWait: mode === 'nearby' });
    this.#talk = talk;
  }

  // Olo starts to speak a reply: only then its label counts (see replyStarted).
  override async onEnter() {
    this.session.on(voice.AgentSessionEventTypes.AgentStateChanged, ({ oldState, newState }) => {
      if (newState === 'speaking' && oldState !== 'speaking') this.replyStarted();
    });
  }

  // A noise burst can close a turn with no words. Starting the language model
  // on that is the thinking state the page shows.
  override async onUserTurnCompleted(_chatCtx: llm.ChatContext, newMessage: llm.ChatMessage) {
    if (!newMessage.textContent?.trim()) throw new voice.StopResponse();
    // The page mutes the mic while the talk is closed; this catches what still slips through.
    // A stopped turn is not added to the chat history, so the model never sees it.
    if (this.#talk && !this.#talk.isOpen) {
      console.log('talk closed: turn ignored');
      throw new voice.StopResponse();
    }
  }

  // Every reply passes here, spoken or typed. The model gets the lesson state, and the label it
  // starts its reply with is cut off before speech, the page's transcript and the chat history.
  override async llmNode(...[chatCtx, toolCtx, modelSettings]: Parameters<voice.Agent['llmNode']>) {
    const stream = await voice.Agent.default.llmNode(this, this.#withLessonState(chatCtx), toolCtx, modelSettings);
    return stream && toStream(this.#withoutLabel(stream));
  }

  // On a copy, right before the child's new message: the count is for this reply only.
  #withLessonState(chatCtx: llm.ChatContext) {
    const ctx = chatCtx.copy();
    const last = ctx.items.at(-1);
    const at = last?.type === 'message' && last.role === 'user' ? ctx.items.length - 1 : ctx.items.length;
    const notes = [tutorKeyState(this.keys), this.tries.note()].filter((note): note is string => Boolean(note));
    ctx.items.splice(at, 0, ...notes.map((content) => llm.ChatMessage.create({ role: 'system', content })));
    return ctx;
  }

  /**
   * Olo started to speak. The reply he speaks is the last one generated: a reply drafted early
   * (preemptive generation) and then dropped never reaches this point, so it counts nothing.
   */
  replyStarted(): void {
    const reply = this.#latest;
    if (!reply || reply.heard) return;
    reply.heard = true;
    this.#apply(reply);
  }

  /** The next speech is not the model's last reply (an apology said as is): it counts nothing. */
  dropDraft(): void {
    this.#latest = undefined;
  }

  // Counts the label and plans the talk only for a reply the child hears. The language model
  // starts drafting before the child's turn is confirmed, so reading a label is not enough: a
  // dropped draft counted an extra try or closed the nearby talk.
  #apply(reply: Reply) {
    if (!reply.heard) return;
    const { label } = reply;
    // Olo stays silent on aside speech; the talk goes on as it was.
    if (label?.to === 'aside') return;
    if (label && !reply.recorded) {
      reply.recorded = true;
      this.tries.record(label);
      const { item, answer, wait } = label;
      console.log(`tries item="${item}" answer=${answer}${wait === undefined ? '' : ` wait=${wait}`} count=${this.tries.tries}`);
      if (wait !== undefined) {
        this.#talk?.planReply(wait);
        reply.planned = true;
      }
    }
    // The model sometimes leaves the label out: then the reply waits only if it asks something.
    if (reply.done && !reply.planned) {
      reply.planned = true;
      this.#talk?.planReply(reply.spoken.includes('?'));
    }
  }

  async *#withoutLabel(stream: ReadableStream<llm.ChatChunk | string>) {
    const labels = new LabelStripper();
    const reply: Reply = { spoken: '', done: false, heard: false, recorded: false, planned: false };
    this.#latest = reply;
    let aside = false;
    for await (const chunk of stream) {
      const text = typeof chunk === 'string' ? chunk : chunk.delta?.content;
      if (!text) {
        yield chunk;
        continue;
      }
      const out = labels.push(text);
      reply.label ??= labels.label;
      if (reply.label?.to === 'aside') {
        // Not meant for Olo: nothing reaches the voice, so he stays silent and keeps listening.
        // The child's words stay in the chat history as context.
        if (!aside) console.log('to=aside: reply dropped');
        aside = true;
        continue;
      }
      if (out) {
        reply.spoken += out;
        yield out;
      }
    }
    const out = aside ? '' : labels.end();
    if (out) {
      reply.spoken += out;
      yield out;
    }
    reply.label ??= labels.label;
    reply.done = true;
    this.#apply(reply);
  }
}

/** One reply the language model wrote, and what has been done with its label. */
interface Reply {
  label?: Label;
  spoken: string;
  /** The model finished writing it. */
  done: boolean;
  /** Olo started to speak it. */
  heard: boolean;
  recorded: boolean;
  planned: boolean;
}
