import { DIFFS, KEEPERS } from "./config";
import { POWER_PERIOD } from "./constants";

export type KeeperStyle = (typeof KEEPERS)[number];

// Settings and effects that change while the game runs (difficulty, keeper style, mute...).
// They live on one object so any module can read them and the game can update them.
export const live = {
  cfg: DIFFS.normal,
  powerPeriod: POWER_PERIOD,
  keeperStyle: KEEPERS[2] as KeeperStyle,
  netRipple: null as { x: number; y: number; t0: number } | null,
  vibOn: true,
  muted: false,
};
