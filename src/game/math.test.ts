import { describe, expect, it } from "vitest";
import { clamp, ease, lerp, shuffle } from "./math";

describe("math helpers", () => {
  it("clamps into a range", () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(0.4)).toBe(0.4);
  });
  it("interpolates", () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 1)).toBe(20);
    expect(lerp(10, 20, 0.5)).toBe(15);
  });
  it("eases smoothly from 0 to 1", () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.5)).toBeCloseTo(0.5);
  });
  it("shuffles without losing or changing the original", () => {
    const original = [1, 2, 3, 4, 5, 6];
    const out = shuffle(original);
    expect(original).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort()).toEqual(original);
  });
});
