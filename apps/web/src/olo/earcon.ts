// A short, soft two-note "I'm listening" played on the phone itself the moment the child presses
// "Ask Olo". Olo's own voice would come a second later, after a round trip to the agent.
let context: AudioContext | undefined;

const NOTES = [
  { frequency: 660, at: 0 },
  { frequency: 990, at: 0.09 },
];
const NOTE_SECONDS = 0.14;
const VOLUME = 0.12;

/** Plays the sound; must be called from the press itself, which lets the browser start audio. */
export function playAskSound(): void {
  try {
    context ??= new AudioContext();
    void context.resume();
    const start = context.currentTime;
    for (const { frequency, at } of NOTES) {
      const tone = context.createOscillator();
      const gain = context.createGain();
      tone.type = 'sine';
      tone.frequency.value = frequency;
      // Quick fade in and out: no click at either end.
      gain.gain.setValueAtTime(0, start + at);
      gain.gain.linearRampToValueAtTime(VOLUME, start + at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + at + NOTE_SECONDS);
      tone.connect(gain).connect(context.destination);
      tone.start(start + at);
      tone.stop(start + at + NOTE_SECONDS + 0.02);
    }
  } catch {
    // No Web Audio: the button still works, only without the sound.
  }
}
