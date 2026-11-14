import { llm, toStream, voice } from '@livekit/agents';
import { LabelStripper, type LessonMode, TryCounter } from '@tutor/shared';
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
  readonly #talk: Talk | undefined;

  constructor(instructions: string, { mode = 'lesson', talk }: TutorOptions = {}) {
    super({ instructions });
    this.tries = new TryCounter({ askWait: mode === 'nearby' });
    this.#talk = talk;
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
    ctx.items.splice(at, 0, llm.ChatMessage.create({ role: 'system', content: this.tries.note() }));
    return ctx;
  }

  async *#withoutLabel(stream: ReadableStream<llm.ChatChunk | string>) {
    const labels = new LabelStripper();
    let recorded = false;
    let planned = false;
    let spoken = '';
    // Counted as soon as it is read: a reply the child interrupts never reaches its end.
    const record = () => {
      if (recorded || !labels.label) return;
      recorded = true;
      this.tries.record(labels.label);
      const { item, answer, wait } = labels.label;
      console.log(`tries item="${item}" answer=${answer}${wait === undefined ? '' : ` wait=${wait}`} count=${this.tries.tries}`);
      if (wait !== undefined) {
        this.#talk?.planReply(wait);
        planned = true;
      }
    };
    for await (const chunk of stream) {
      const text = typeof chunk === 'string' ? chunk : chunk.delta?.content;
      if (!text) {
        yield chunk;
        continue;
      }
      const out = labels.push(text);
      record();
      if (out) {
        spoken += out;
        yield out;
      }
    }
    const out = labels.end();
    if (out) {
      spoken += out;
      yield out;
    }
    // The model sometimes leaves the label out: then the reply waits only if it asks something.
    if (!planned) this.#talk?.planReply(spoken.includes('?'));
  }
}
