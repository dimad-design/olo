import { Icon, ReplyChip } from '../olo/index.ts';

export interface VoiceSimBarProps {
  voicePhraseDe: string;
  onSpeak: () => void;
  listening?: boolean;
}

/**
 * Minimal voice-first bar at the bottom of a lesson:
 * one short ReplyChip + the 64px round mic button floating directly on the Aura.
 */
export function VoiceSimBar({
  voicePhraseDe,
  onSpeak,
  listening = true,
}: VoiceSimBarProps) {
  return (
    <div className={`olo-composer ${listening ? 'is-listening' : ''}`}>
      <ReplyChip icon="mic" onClick={onSpeak}>
        <span lang="de">„{voicePhraseDe}“</span>
      </ReplyChip>
      <button
        type="button"
        className="olo-composer-mic"
        aria-label={`Speak: ${voicePhraseDe}`}
        onClick={onSpeak}
      >
        <Icon name="mic" size={26} />
      </button>
    </div>
  );
}
