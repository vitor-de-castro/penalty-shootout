import { describe, expect, it } from "vitest";

import { en } from "./en";
import { fr } from "./fr";
import { pt } from "./pt";

const tokens = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");

describe.each([["fr", fr], ["pt", pt]] as const)("%s translation", (_name, table) => {
  it("has exactly the same keys as English", () => {
    expect(Object.keys(table).sort()).toEqual(Object.keys(en).sort());
  });
  it("is never empty and keeps every {placeholder}", () => {
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      expect(table[k].trim(), k).not.toBe("");
      expect(tokens(table[k]), k).toBe(tokens(en[k]));
    }
  });
});
