import { describe, expect, it } from "vitest";
import { awayKit, colourDist, GK_IDX, keeperKit, NUMBERS, TEAMS } from "./teams";

describe("teams", () => {
  it("has 16 teams with unique names", () => {
    expect(TEAMS).toHaveLength(16);
    expect(new Set(TEAMS.map((t) => t.name)).size).toBe(16);
  });

  it("gives every team a full squad with the goalkeeper last", () => {
    for (const t of TEAMS) {
      expect(t.squad).toHaveLength(NUMBERS.length);
    }
    expect(NUMBERS[GK_IDX]).toBe(1);
  });

  it("puts the team with the most World Cup titles first", () => {
    expect(TEAMS[0].name).toBe("Brazil");
  });

  it("uses valid hex colours for every kit", () => {
    const hex = /^#[0-9a-f]{6}$/i;
    for (const t of TEAMS) {
      for (const c of [t.shirt, t.shorts, t.socks, t.num, t.keeper]) expect(c).toMatch(hex);
    }
  });
});

describe("kits never clash", () => {
  it("keeps the home kit when the shirts already look different", () => {
    const brazil = TEAMS.find((t) => t.name === "Brazil")!;
    const france = TEAMS.find((t) => t.name === "France")!;
    expect(awayKit(france, brazil).shirt).toBe(france.shirt);
  });

  it("switches to an away kit when two shirts look alike", () => {
    for (const a of TEAMS) {
      for (const b of TEAMS) {
        if (a === b) continue;
        const kit = awayKit(a, b);
        // whatever the pairing, the two outfield shirts end up clearly different
        expect(colourDist(kit.shirt, b.shirt)).toBeGreaterThanOrEqual(100);
      }
    }
  });

  it("dresses the keeper differently from the shooter", () => {
    for (const a of TEAMS) {
      for (const b of TEAMS) {
        if (a === b) continue;
        expect(colourDist(keeperKit(a, b), b.shirt)).toBeGreaterThan(60);
      }
    }
  });
});
