export type BotStateName =
  | "idle"
  | "working"
  | "thinking"
  | "searching"
  | "approval"
  | "question"
  | "error"
  | "finished"
  | "ratelimit"
  | "sleeping"
  | "dizzy";

export type OloStateName = BotStateName;

export type BotEmoteName =
  | "love"
  | "surprised"
  | "proud"
  | "wink"
  | "yawn"
  | "happy"
  | "annoyed";

export type OloEmoteName = BotEmoteName;

export type EyeShape =
  | "olo"
  | "pill"
  | "wide"
  | "dot"
  | "line"
  | "flat"
  | "happy"
  | "closed"
  | "spiral"
  | "heart"
  | "star"
  | "tired"
  | "wink"
  | "cup";

export type BadgeKind = "dots" | "cloud" | "bang" | "question" | "dot" | "arrow";

export interface Badge {
  kind: BadgeKind;
  color: RGB;
}

export type RGB = readonly [number, number, number]; // components 0…1

export const OUTFIT_SELECTIONS = [
  "auto",
  "none",
  "partyHat",
  "beanie",
  "crown",
  "sunglasses",
  "roundGlasses",
  "bow",
  "scarf",
  "witchHat",
  "pumpkin",
  "santaHat",
  "bunnyEars",
] as const;

export type OutfitSelection = (typeof OUTFIT_SELECTIONS)[number];
export type Outfit = Exclude<OutfitSelection, "auto">;

export interface SoundPlayer {
  play(name: string): void;
}

export interface AvatarProps {
  /** Current state of the Olo avatar */
  state?: BotStateName;
  /** Transient or forced emote */
  emote?: BotEmoteName | null;
  /** Custom eye shape override */
  eye?: EyeShape | null;
  /** Outfit accessory (hat, glasses, etc.) */
  outfit?: OutfitSelection;
  /** Display size in pixels (both width and height, defaults to 180) */
  size?: number;
  /**
   * Extra canvas on every side, as a fraction of `size` (defaults to 0.3). Hands, hats,
   * the glow, dance moves and particles reach past the `size` box; the bleed keeps them
   * from being cut off without changing the layout box or the click area.
   */
  bleed?: number;
  /** Whether Olo's gaze follows the cursor (defaults to true) */
  followCursor?: boolean;
  /** Manual look direction: x: -1..1, y: -1..1 (positive y is up) */
  look?: { x: number; y: number } | null;
  /** Custom body color tint: hex string (e.g. "#3b82f6") or RGB tuple */
  bodyColor?: string | RGB | null;
  /** Whether Olo should execute a rhythmic bounce dance */
  dancing?: boolean;
  /** Whether left eye (O) is larger than right eye (o) for O_o / Olo look (defaults to true) */
  asymmetricEyes?: boolean;
  /** Whether to draw the 'l' nose between the eyes to form O-l-o (defaults to true) */
  showNose?: boolean;
  /** Whether to draw the Lovi-style smile below the O-l-o face (defaults to true) */
  showSmile?: boolean;
  /** Allow clicking/poking Olo with interactive squash/physics */
  interactive?: boolean;
  /** Sound player implementation */
  sound?: SoundPlayer | null;
  /** Click event handler */
  onClick?: (event: React.MouseEvent<HTMLElement>) => void;
  /** Double click event handler */
  onDoubleClick?: (event: React.MouseEvent<HTMLElement>) => void;
  /** Triggered when Olo gets poked too many times in a row */
  onDizzy?: () => void;
  /** CSS class name */
  className?: string;
  /** Inline styles */
  style?: React.CSSProperties;
}

export type OloProps = AvatarProps;

export interface AvatarHandle {
  /** Trigger an emote animation (e.g. 'love', 'happy', 'wink') */
  triggerEmote: (emote: BotEmoteName, durationMs?: number) => void;
  /** Poke / slap Olo */
  slap: () => void;
  /** Wave / greeting gesture */
  greet: () => void;
  /** Perform a full barrel roll spin */
  roll: (durationMs?: number, turns?: number) => void;
  /** Emit custom floating particles */
  emitParticles: (type: "heart" | "star" | "spark" | "sweat" | "z", count?: number) => void;
  /** Direct access to the internal OloEngine / BotEngine instance */
  getEngine: () => any;
}

export type OloHandle = AvatarHandle;
