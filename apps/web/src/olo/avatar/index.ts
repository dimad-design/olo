export { Avatar, Olo, OloAvatar, default } from "./Avatar";
export { BotEngine, BotEngine as OloEngine, hexToRGB, BOT_STATES } from "./engine";
export {
  resolveOutfit,
  seasonalOutfit,
  easterDate,
} from "./outfits";
export { Ease, lerp, clamp, Spring } from "./anim";

export { OUTFIT_SELECTIONS } from "./types";

export type {
  AvatarProps,
  AvatarHandle,
  OloProps,
  OloHandle,
  BotStateName,
  OloStateName,
  BotEmoteName,
  OloEmoteName,
  EyeShape,
  BadgeKind,
  Badge,
  RGB,
  Outfit,
  OutfitSelection,
  SoundPlayer,
} from "./types";
