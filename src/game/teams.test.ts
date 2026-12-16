import { describe, expect, it } from "vitest";
import { awayKit, colourDist, GK_IDX, keeperKit, NUMBERS, numberOn, pickKeeperKit, TEAMS } from "./teams";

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

  it("uses the classic second kits", () => {
    const get = (n: string) => TEAMS.find((x) => x.name === n)!;
    expect(awayKit(get("Brazil"), get("Colombia")).shirt).toBe("#1d4ed8");   // the blue and white
    expect(awayKit(get("Germany"), get("England")).shirt).toBe("#15803d");    // green
    expect(awayKit(get("Portugal"), get("Spain")).shirt).toBe("#f8fafc");     // white, blue shorts
    expect(awayKit(get("Portugal"), get("Spain")).shorts).toBe("#1e3a8a");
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

describe("pickKeeperKit and numberOn", () => {
  it("never wears a colour close to the shooter's kit", () => {
    for (const a of TEAMS) for (const b of TEAMS) {
      if (a === b) continue;
      for (let i = 0; i < 20; i++) {
        const c = pickKeeperKit(a, b);
        expect(colourDist(c, b.shirt), `${a.name} v ${b.name}`).toBeGreaterThan(60);
      }
    }
  });
  it("skips the colours it is told to avoid when there is a choice", () => {
    const [a, b] = [TEAMS[0], TEAMS[1]];
    for (let i = 0; i < 50; i++) expect(pickKeeperKit(a, b, ["#7c3aed", "#f97316"])).not.toMatch(/^#(7c3aed|f97316)$/);
  });
  it("uses a variety of colours, black included", () => {
    const seen = new Set<string>();
    const perPair: number[] = [];
    for (const a of TEAMS) for (const b of TEAMS) {
      if (a === b) continue;
      const pair = new Set<string>();
      for (let i = 0; i < 60; i++) { const c = pickKeeperKit(a, b); seen.add(c); pair.add(c); }
      perPair.push(pair.size);
    }
    expect(seen.has("#111827")).toBe(true);
    expect(Math.min(...perPair)).toBeGreaterThanOrEqual(2); // there is always a choice
  });
  it("gives dark kits a white number and light kits a dark one", () => {
    expect(numberOn("#111827")).toBe("#f8fafc");
    expect(numberOn("#7c3aed")).toBe("#f8fafc");
    expect(numberOn("#eab308")).toBe("#111827");
    expect(numberOn("#f97316")).toBe("#111827");
  });
});
