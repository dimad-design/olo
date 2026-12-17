/**
 * How the child's last message relates to the current homework item, as Olo labels it:
 * a try that did not solve it (a wrong answer, "I don't know", asking for the answer),
 * a correct answer, or anything else.
 */
export type Answer = 'try' | 'correct' | 'other';

/**
 * Who the child's last message was meant for: Olo, or anyone else ("aside"), such as a parent,
 * a sibling, the child thinking aloud, or a TV in the room. Olo stays silent on aside speech.
 */
export type Addressee = 'olo' | 'aside';

export interface Label {
  /** Missing when the label has no "to" or it is not olo or aside; the reply then counts as for Olo. */
  to?: Addressee;
  item: string;
  answer: Answer;
  /**
   * Nearby mode: Olo asked the child something and waits for the answer (true), or he handed the
   * work back (false). Missing when the label has no "wait" or it is not yes or no.
   */
  wait?: boolean;
}

/** Tries on one item before Olo may solve it together with the child (step 6 of the hint ladder). */
export const TRIES_BEFORE_SOLVING = 4;

/** The longest text held back while it may still turn out to be a label. */
export const MAX_LABEL_LENGTH = 200;

const ANSWERS: readonly string[] = ['try', 'correct', 'other'] satisfies Answer[];

/**
 * Reads "to: olo|aside; item: NAME; answer: KIND", and "; wait: yes|no" in the nearby mode.
 * A KIND other than the three words counts as "other". "to: aside" needs nothing else.
 */
function parseLabel(inner: string): Label | undefined {
  const to = /to:\s*([^;]*)/i.exec(inner)?.[1]?.trim().toLowerCase();
  if (to === 'aside') return { to, item: '', answer: 'other' };
  const item = /item:\s*([^;]*)/i.exec(inner)?.[1]?.trim() ?? '';
  if (!item) return undefined;
  const kind = /answer:\s*([^;]*)/i.exec(inner)?.[1]?.trim().toLowerCase() ?? '';
  const label: Label = { item, answer: (ANSWERS.includes(kind) ? kind : 'other') as Answer };
  if (to === 'olo') label.to = to;
  const wait = /wait:\s*([^;]*)/i.exec(inner)?.[1]?.trim().toLowerCase();
  if (wait === 'yes' || wait === 'no') label.wait = wait === 'yes';
  return label;
}

/**
 * Cuts every [[...]] out of a reply streamed in pieces, so a label is never spoken, and keeps
 * the first label in it. The model is told to start with the label but sometimes puts it at the
 * end or gets its form wrong.
 */
export class LabelStripper {
  /** The first label found so far. */
  label: Label | undefined;
  #held = '';

  /** Takes the next piece of the reply; returns the text that is safe to pass on now. */
  push(piece: string): string {
    let text = this.#held + piece;
    let out = '';
    this.#held = '';
    for (;;) {
      const open = text.indexOf('[[');
      if (open === -1) {
        // A single "[" at the end may be the start of a label.
        const keep = text.endsWith('[') ? 1 : 0;
        this.#held = text.slice(text.length - keep);
        return out + text.slice(0, text.length - keep);
      }
      out += text.slice(0, open);
      const close = text.indexOf(']]', open);
      if (close === -1) {
        if (text.length - open > MAX_LABEL_LENGTH) {
          // Too long for a label: pass the brackets on as text.
          out += '[[';
          text = text.slice(open + 2);
          continue;
        }
        this.#held = text.slice(open);
        return out;
      }
      this.label ??= parseLabel(text.slice(open + 2, close));
      text = text.slice(close + 2);
      // No double space where the label was.
      if (out === '' || /\s$/.test(out)) text = text.replace(/^\s+/, '');
    }
  }

  /** Ends the reply; returns what was held back, unless it is an unclosed label. */
  end(): string {
    const held = this.#held;
    this.#held = '';
    return held.startsWith('[[') ? '' : held;
  }
}

/** The label and the text of a whole reply. */
export function splitLabel(text: string): { label?: Label; rest: string } {
  const stripper = new LabelStripper();
  const rest = stripper.push(text) + stripper.end();
  return { label: stripper.label, rest };
}

// The same item may be named with other spacing or punctuation from turn to turn.
const itemKey = (item: string) => item.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/**
 * Counts the child's tries per homework item. The language model only labels each reply;
 * this code keeps the count and tells the model, before every reply, whether step 6 is allowed.
 */
export class TryCounter {
  #tries = new Map<string, number>();
  #item: string | undefined;
  // Nearby mode: the label also says whether Olo waits for the child.
  readonly #askWait: boolean;

  constructor({ askWait = false }: { askWait?: boolean } = {}) {
    this.#askWait = askWait;
  }

  /** Takes the label of a reply Olo just gave. */
  record({ to, item, answer }: Label): void {
    // Speech meant for someone else is no try, and Olo said nothing to it.
    if (to === 'aside') return;
    const key = itemKey(item);
    if (!key) return;
    this.#item = item;
    if (answer === 'try') this.#tries.set(key, (this.#tries.get(key) ?? 0) + 1);
  }

  /** Tries counted so far on the current item. */
  get tries(): number {
    return this.#item ? (this.#tries.get(itemKey(this.#item)) ?? 0) : 0;
  }

  /** The lesson state Olo gets right before the child's new message. */
  note(): string {
    // Read last before the reply, so the model keeps to the label and to spoken words.
    const wait = this.#askWait ? '; wait: yes or no' : '';
    const reminder =
      ` Start your reply with [[to: olo; item: NAME; answer: try, correct or other${wait}]], then plain spoken words` +
      ` with numbers as words. If the new message was not meant for you, reply only [[to: aside]].`;
    return this.state() + reminder;
  }

  /** The current item, its tries and whether step 6 is allowed, without the label reminder. */
  state(): string {
    if (!this.#item) return 'Lesson state from the app: no item started yet, no tries counted.';
    const tries = this.tries;
    const step6 =
      tries >= TRIES_BEFORE_SOLVING
        ? 'Step 6 is allowed now.'
        : tries === TRIES_BEFORE_SOLVING - 1
          ? `Step 6 is allowed only if the new message is another try on this item; otherwise stay at steps 1 to 5.`
          : 'Step 6 is not allowed: stay at steps 1 to 5 and do not give the answer or any missing part of it.';
    return `Lesson state from the app: current item "${this.#item}", tries counted on it: ${tries}. ${step6}`;
  }
}
