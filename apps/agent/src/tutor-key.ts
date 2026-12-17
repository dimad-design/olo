/**
 * The tutor key: as soon as a homework photo arrives, DeepSeek with thinking solves every task on
 * it, twice and independently, and prepares for Olo what each task asks, the school rule behind
 * it, the small steps towards each answer and the likely mistake. The voice model (DeepSeek flash
 * without thinking, for speed) misreads worksheets: on page 27 it took the neighbour-number table
 * V/Z/N for place values. With thinking it read it right, but a whole page takes 1.5 to 2.5
 * minutes, so each task is a request of its own and its key reaches Olo as soon as it is ready.
 * A misread digit or fraction is the other risk: where the two solutions disagree, the merged key
 * says UNSURE, and Olo asks the child instead of judging. A wrong key is worse than none.
 */

const API_URL = 'https://api.deepseek.com/v1/chat/completions';
const MODEL = 'deepseek-flash';
// More tasks than this on one photo are solved together, in one request for the whole page.
const MAX_TASKS = 8;
const MAP_TIMEOUT_MS = 20_000;
// Task 2 of page 27 (a number line) took two minutes at low effort.
const SOLVE_TIMEOUT_MS = 240_000;
const MERGE_TIMEOUT_MS = 60_000;

export interface TaskKey {
  /** The task number as printed, or "all" for the whole page. */
  task: string;
  key: string;
  /** Both solutions arrived and were merged; false: only one could be used. */
  checked: boolean;
  ms: number;
}

export interface TutorKeyOptions {
  apiKey: string;
  /** DeepSeek reasoning effort: low or high. */
  effort?: string;
  /** Aborts every request: a newer photo came, or the lesson ended. */
  signal?: AbortSignal;
  /** The task numbers found on the photo, before any key is ready. */
  onTasks?: (tasks: string[]) => void;
  onKey: (key: TaskKey) => void;
  /** No key could be made for this task. */
  onFailed?: (task: string) => void;
  log?: (line: string) => void;
}

const SCHOOL = `a child at a German primary school (Grundschule, grades 1 to 4)`;

const MAP_REQUEST = `List the tasks on this homework photo by the numbers printed at them, in order.
Answer only with JSON: {"tasks": ["1", "2", ...]}. If the tasks have no printed numbers, or you
cannot tell them apart, answer {"tasks": []}.`;

const solveRequest = (scope: string) => `You prepare a private tutor key for a voice tutor who helps ${SCHOOL}
with the homework on this photo. The tutor never reads the key aloud. It uses the key to check the
child's answers, to explain the rule behind the task, and to lead the child to each answer step by
step, so everything in it must be correct.

Work only on ${scope}.

First find out what the task asks from the page itself, not from what it looks like: the task
line, the column and row headers, the examples already filled in, and the small print for teachers
or parents (often at the bottom of the page, naming each task's topic). A header letter or a short
word can mean something else than you first think; the small print and the filled-in examples
decide.

Then write, in English, with the German school terms in brackets:
- TASK: the task number as printed.
- MEANS: what the task asks, and the clue on the page you used.
- PRINTED: the task line in German exactly as printed.
- RULE: the rule or method this task practises, the way German primary schools teach it (the
  common standards of all German states, not one textbook), in one to three short sentences a
  child of seven to ten understands, with one example that is NOT an item of this worksheet.
- For every item: ITEM (exactly as printed, with anything filled in; a line only started is copied
  as far as the print goes), ANSWER (only the answer, as it would be written on the worksheet; where
  more than one answer is right, such as a word that fits a gap or a sentence of the child's own,
  list every right one, or say what any right answer must have), STEPS (the small steps a child
  takes with the rule to get there, each one a question the tutor can ask, none of them saying the
  answer), MISTAKE (the most likely wrong answer and what it shows the child misunderstood).
- READ CHECK under an item with a fraction, a decimal comma, a small or handwritten digit or a word
  cut off at the edge of the photo: the value you read there, the other values it could be (a
  fraction such as ½ may be ¼ or ¾, a 1 may be a 7, a comma may be missing), and the ANSWER for
  each of those readings, worked out like the main one. These are the easiest to misread, so the
  tutor asks the child to read them aloud and then uses the answer for what the child read.
- CHECK: solve every item a second time another way (the inverse operation, counting on, another
  rule) and compare. Where the two disagree, or something on the photo is hard to read, write
  UNSURE under that item with what is unclear, instead of guessing.

Plain text, short lines, digits allowed. No greeting and nothing for the child.`;

const MERGE_REQUEST = `Below are two tutor keys for the same homework task, written independently from the same photo.
Write one key in the same format, for a tutor who must never call a correct answer wrong.
- Match the items of the two keys by what is printed in them (the number, word or sentence), not
  by their position, numbering or label.
- Compare only what each item reads and its ANSWER. Different wording, order, STEPS, MISTAKE or
  CHECK are not disagreements: take those from key A.
- Where both keys give the same answer (the same value, however worded), keep it.
- Where an item has several right answers, keep those both keys accept, and add the ones only one
  key accepts as: ONLY ONE KEY ACCEPTS: ... .
- Where they give different answers, or read the item differently, write instead of the answer:
  UNSURE: key A reads or solves it as ..., key B as ... . Do not decide which one is right and do
  not solve anything yourself.
- Keep every UNSURE and READ CHECK note from either key, with the answers for each reading.
- If the two keys disagree on what the task asks (MEANS), begin the key with
  UNSURE TASK: key A thinks it asks ..., key B thinks ... .
Plain text only, no greeting.`;

interface Message {
  role: 'system' | 'user';
  content: string | Array<{ type: 'image_url'; image_url: { url: string } } | { type: 'text'; text: string }>;
}

async function deepseek(
  { apiKey, signal }: TutorKeyOptions,
  messages: Message[],
  { thinking, effort, json, timeoutMs }: { thinking: boolean; effort?: string; json?: boolean; timeoutMs: number },
): Promise<string> {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      thinking: { type: thinking ? 'enabled' : 'disabled' },
      ...(thinking && effort ? { reasoning_effort: effort } : {}),
      ...(json ? { response_format: { type: 'json_object' } } : {}),
      messages,
    }),
    signal: AbortSignal.any([AbortSignal.timeout(timeoutMs), ...(signal ? [signal] : [])]),
  });
  if (!res.ok) throw new Error(`deepseek ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const body = (await res.json()) as { choices: Array<{ message: { content: string } }> };
  return body.choices[0]?.message.content.trim() ?? '';
}

const photoMessage = (image: string): Message => ({ role: 'user', content: [{ type: 'image_url', image_url: { url: image } }] });

/** The printed task numbers, or none when the page has no numbered tasks (then one key for all). */
async function mapTasks(options: TutorKeyOptions, image: string): Promise<string[]> {
  try {
    const text = await deepseek(options, [{ role: 'system', content: MAP_REQUEST }, photoMessage(image)], {
      thinking: false,
      json: true,
      timeoutMs: MAP_TIMEOUT_MS,
    });
    const tasks = (JSON.parse(text) as { tasks?: unknown }).tasks;
    if (!Array.isArray(tasks)) return [];
    const numbers = [...new Set(tasks.map((t) => String(t).trim()).filter(Boolean))];
    return numbers.length <= MAX_TASKS ? numbers : [];
  } catch (e) {
    if (options.signal?.aborted) throw e;
    options.log?.(`tutor key: could not list the tasks (${(e as Error).message}); solving the whole page`);
    return [];
  }
}

/** Two independent solutions of one task, merged so that where they disagree the key says UNSURE. */
async function solveTask(options: TutorKeyOptions, image: string, task: string): Promise<TaskKey> {
  const started = Date.now();
  const scope = task === 'all' ? 'every task on the page, in order' : `task ${task} of the page`;
  const solve = () =>
    deepseek(options, [{ role: 'system', content: solveRequest(scope) }, photoMessage(image)], {
      thinking: true,
      effort: options.effort ?? 'low',
      timeoutMs: SOLVE_TIMEOUT_MS,
    });
  const [a, b] = await Promise.allSettled([solve(), solve()]);
  if (options.signal?.aborted) throw options.signal.reason;
  const solutions = [a, b].flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []));
  if (solutions.length === 0) {
    throw new Error(`no solution for task ${task}: ${[a, b].map((r) => (r.status === 'rejected' ? String(r.reason) : 'empty')).join('; ')}`);
  }
  if (solutions.length === 1) return { task, key: solutions[0]!, checked: false, ms: Date.now() - started };
  const merged = await deepseek(
    options,
    [
      { role: 'system', content: MERGE_REQUEST },
      { role: 'user', content: `KEY A\n${solutions[0]}\n\nKEY B\n${solutions[1]}` },
    ],
    { thinking: false, timeoutMs: MERGE_TIMEOUT_MS },
  ).catch((e) => {
    if (options.signal?.aborted) throw e;
    options.log?.(`tutor key: could not merge task ${task} (${(e as Error).message}); using one solution`);
    return '';
  });
  return merged
    ? { task, key: merged, checked: true, ms: Date.now() - started }
    : { task, key: solutions[0]!, checked: false, ms: Date.now() - started };
}

/**
 * Starts the tutor key for a photo: every task is solved at once, and each key is handed to onKey
 * the moment it is ready. Resolves when all tasks are done or failed; failures are only logged.
 */
export async function makeTutorKeys(image: string, options: TutorKeyOptions): Promise<void> {
  const numbers = await mapTasks(options, image);
  const tasks = numbers.length > 0 ? numbers : ['all'];
  options.onTasks?.(tasks);
  await Promise.all(
    tasks.map(async (task) => {
      try {
        const key = await solveTask(options, image, task);
        if (!options.signal?.aborted) options.onKey(key);
      } catch (e) {
        if (options.signal?.aborted) return;
        options.log?.(`tutor key: task ${task} failed: ${(e as Error).message}`);
        options.onFailed?.(task);
      }
    }),
  );
}
