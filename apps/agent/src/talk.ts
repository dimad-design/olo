import type { TalkState } from '@tutor/shared';

/** After Olo asked something, how long both may stay silent before he stops listening. */
export const TALK_SILENCE_MS = 15_000;

/**
 * Nearby mode (design doc 6.10): whether the child is talking with Olo right now. The "Ask Olo"
 * button and a photo open the talk. It closes when Olo finishes a reply that hands the work
 * back, or when, after a reply that asked something, neither speaks for `silenceMs`.
 */
export class Talk {
  #open = false;
  #timer: NodeJS.Timeout | undefined;
  // Whether the reply in progress waits for the child's answer; unknown until the reply says.
  #wait: boolean | undefined;
  #oloBusy = false;
  #childSpeaking = false;
  readonly #onChange: (state: TalkState, reason: string) => void;
  readonly #silenceMs: number;
  // Open microphone (NEARBY_OPEN_MIC): once open, neither a hand-back nor silence closes it.
  readonly #stayOpen: boolean;

  constructor(
    onChange: (state: TalkState, reason: string) => void,
    { silenceMs = TALK_SILENCE_MS, stayOpen = false } = {},
  ) {
    this.#onChange = onChange;
    this.#silenceMs = silenceMs;
    this.#stayOpen = stayOpen;
  }

  get isOpen(): boolean {
    return this.#open;
  }

  /** The child pressed the button or sent a photo. */
  open(reason: string): void {
    // A call overrides the reply it cuts off: that reply's end must not close the talk.
    this.#wait = undefined;
    this.#set(true, reason);
    this.#restartTimer();
  }

  close(reason: string): void {
    clearTimeout(this.#timer);
    this.#set(false, reason);
  }

  /** What Olo's reply in progress does: asks the child something (true) or hands the work back. */
  planReply(wait: boolean): void {
    this.#wait = wait;
  }

  /** Olo is thinking or speaking (true), or back to listening (false). */
  oloBusy(busy: boolean): void {
    const ended = this.#oloBusy && !busy;
    this.#oloBusy = busy;
    if (busy) {
      clearTimeout(this.#timer);
      return;
    }
    if (!ended) return;
    const wait = this.#wait;
    this.#wait = undefined;
    if (!this.#open) return;
    // The child cut in: their turn goes on, whatever the reply was about to do.
    if (this.#childSpeaking) return;
    if (wait === false && !this.#stayOpen) this.close('handed back');
    else this.#restartTimer();
  }

  /** The child started (true) or stopped (false) speaking. */
  childSpeaking(speaking: boolean): void {
    // The session also reports "away" after a silence; that is not the child going quiet again
    // and must not restart the timer.
    if (speaking === this.#childSpeaking) return;
    this.#childSpeaking = speaking;
    if (speaking) clearTimeout(this.#timer);
    else this.#restartTimer();
  }

  dispose(): void {
    clearTimeout(this.#timer);
  }

  #set(open: boolean, reason: string) {
    if (open === this.#open) return;
    this.#open = open;
    this.#onChange(open ? 'open' : 'closed', reason);
  }

  // Counts only while both are silent.
  #restartTimer() {
    clearTimeout(this.#timer);
    if (!this.#open || this.#stayOpen || this.#oloBusy || this.#childSpeaking) return;
    this.#timer = setTimeout(() => this.close('silence'), this.#silenceMs);
  }
}
