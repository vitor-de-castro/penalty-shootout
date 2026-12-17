export const W = 800;
export const H = 500;
export const TOP = 17; // extra stand (one more row of fans) above the world
export const BOT = 58; // extra grass below the shooter
export const CH = H + TOP + BOT; // height of the canvas
export const TOTAL_SHOTS = 5;
export const GOAL = { x: 200, y: 90, w: 400, h: 150 };
export const SPOT = { x: 400, y: 424 };

export const RUNUP_MS = 600;
export const KICK_MS = 160;
export const RESULT_MS = 1500;
export const DIVE_DELAY = 120;
export const DIVE_MS = 520;
export const POWER_PERIOD = 780; // ms for the meter to go 0 -> 1 (normal difficulty)
export const SAVE_MS = 3000; // time you get to pick a dive when you are the keeper
export const SLEEVE = 0.55; // 1 = long sleeves
export const CHIP_LAG = 220; // the keeper reacts later to a slow Panenka, so he is not hanging in the air waiting for the ball
