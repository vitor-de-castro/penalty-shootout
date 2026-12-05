import { live } from "./live";

export const buzz = (p: number | number[]): boolean => {
  if (!live.vibOn) return false;
  // Android Chrome ignores very short pulses, so patterns above are 60 ms or longer
  try { return navigator.vibrate?.(p) ?? false; } catch { return false; }
};
