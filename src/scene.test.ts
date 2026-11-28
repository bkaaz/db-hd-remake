import { describe, expect, it } from "vitest";
import { queryFor, requestFromUrl, sameBut, type DebugRequest } from "./scene";

const read = (query: string) => requestFromUrl(new URL(`http://localhost/${query}`));

describe("scene requests", () => {
  it("runs the debug scene on the grid unless an arena is named", () => {
    expect(read("?scene=debug")).toEqual({ scene: "debug", p1: "goku", p2: "goku" });
  });

  it("takes an arena and its lighting from the address", () => {
    expect(read("?scene=debug&arena=tournament&time=night")).toMatchObject({ arena: "tournament", time: "night" });
  });

  it("starts player one at the health asked for, and refuses one that is not a whole number", () => {
    expect(read("?scene=debug&hp1=100&hp2=50")).toMatchObject({ hp1: 100, hp2: 50 });
    expect(read("?scene=debug&hp2=lots")).toBe('hp2 "lots" is not a whole number of health, 1 or more');
    expect(read("?scene=debug&hp1=0")).toMatch(/not a whole number/);
    expect(read("?scene=debug&ki1=0&ki2=60")).toMatchObject({ ki1: 0, ki2: 60 });
    expect(read("?scene=debug&ki1=1.5")).toMatch(/not a whole number of ki/);
  });

  it("takes either player's colours, 1, 2 or a set's name, and refuses any other", () => {
    expect(read("?scene=debug&pal1=2&pal2=gold")).toMatchObject({ pal1: "2", pal2: "gold" });
    expect(read("?scene=debug&pal2=3")).toBe('pal2 "3" is not a set of colours — 1, 2 or a set\'s name');
  });

  it("takes player one's rush as slots and their blows, and refuses what is not", () => {
    expect(read("?scene=debug&rush1=A1=m90,A1c=b_knee,A2=m92,S1=m93:knockback")).toMatchObject({ rush1: "A1=m90,A1c=b_knee,A2=m92,S1=m93:knockback" });
    expect(read("?scene=debug&rush1=m90,m92")).toMatch(/is not slots/);
  });

  it("tells a request that differs only by one parameter from one that asks for another scene", () => {
    const base = read("?scene=debug&p1=goku&p2=vegeta") as DebugRequest;
    expect(sameBut({ ...base, rush1: "A1=m90" }, base, "rush1")).toBe(true);
    expect(sameBut({ ...base, rush1: "A1=m90", p1: "cell" }, base, "rush1")).toBe(false);
    expect(sameBut({ ...base, hp1: 80 }, base, "rush1")).toBe(false);
    expect(sameBut({ ...base, rush1: "A1=m90", tempo1: 1.2 }, base, "rush1", "tempo1")).toBe(true);
  });

  it("takes player one's rush tempo, and refuses one out of reason", () => {
    expect(read("?scene=debug&tempo1=1.2")).toMatchObject({ tempo1: 1.2 });
    expect(read("?scene=debug&tempo1=9")).toMatch(/not a tempo/);
  });

  it("takes the counter's numbers, none too, and refuses one out of reason", () => {
    expect(read("?scene=debug&cwin=12&ctimed=0&creact=6")).toMatchObject({ cwin: 12, ctimed: 0, creact: 6 });
    expect(read("?scene=debug&cwin=-1")).toMatch(/not a whole number/);
    expect(read("?scene=debug&ctimed=2.5")).toMatch(/not a whole number/);
  });

  it("takes the ki a second, and refuses none or less", () => {
    expect(read("?scene=debug&kiregen=5")).toMatchObject({ kiregen: 5 });
    expect(read("?scene=debug&kiregen=0")).toMatchObject({ kiregen: 0 });
    expect(read("?scene=debug&kiregen=-1")).toMatch(/not ki a second/);
    expect(read("?scene=debug&kirush=5")).toMatchObject({ kirush: 5 });
    expect(read("?scene=debug&kirush=1.5")).toMatch(/not a whole number of ki/);
  });

  it("takes the hitstop's share, and refuses one out of reason", () => {
    expect(read("?scene=debug&hitstop=0.5")).toMatchObject({ hitstop: 0.5 });
    expect(read("?scene=debug&hitstop=-1")).toMatch(/not a share/);
  });

  it("takes the AI's numbers, and who plays each side with what and from where, and refuses them out of reason", () => {
    expect(read("?scene=debug&aiseed=4711&aidef=80&aireact=4")).toMatchObject({ aiseed: 4711, aidef: 80, aireact: 4 });
    expect(read("?scene=debug&aiseed=x")).toMatch(/not a whole number/);
    expect(read("?scene=debug&aidef=101")).toMatch(/0 to 100/);
    expect(read("?scene=debug&c1=ai&s1=rush%2C%20S1%2C%20chase&c2=dummy&at1=0.8&at2=0.9")).toMatchObject({ c1: "ai", s1: "rush, S1, chase", c2: "dummy", at1: 0.8, at2: 0.9 });
    expect(read("?scene=debug&c1=robot")).toMatch(/not who plays/);
    expect(read("?scene=debug&at2=1.5")).toMatch(/not a place/);
  });

  it("refuses a lighting without an arena to have it", () => {
    expect(read("?scene=debug&time=night")).toBe('time "night" needs an arena');
  });

  it("writes a request back to the same address", () => {
    for (const query of ["?scene=debug&p1=goku&p2=goku", "?scene=debug&p1=goku&p2=goku&arena=tournament&time=evening", "?scene=debug&p1=goku&p2=goku&hp1=100&hp2=50&ki1=0&ki2=60", "?scene=debug&p1=goku&p2=vegeta&pal1=2&pal2=gold", "?scene=debug&p1=goku&p2=goku&rush1=A1%3Dm90%2CA2%3Dm91&tempo1=1.2&hitstop=0.5&kiregen=2&cwin=12&ctimed=0", "?scene=debug&p1=goku&p2=goku&c1=ai&c2=dummy&s1=A1%2C+again&at1=0.8&aiseed=7&aireact=4&aisp=0"]) {
      const request = read(query);
      if (typeof request === "string") throw new Error(request);
      expect(queryFor(request)).toBe(query);
    }
  });
});
