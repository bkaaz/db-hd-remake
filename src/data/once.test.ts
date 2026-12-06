import { describe, expect, it } from "vitest";
import { onceByName } from "./once";

describe("onceByName", () => {
  it("loads a name once, and gives every later ask the same result", async () => {
    let loads = 0;
    const load = onceByName(async (name) => ({ name, n: ++loads }));
    const first = await load("goku");
    expect(await load("goku")).toBe(first);
    await load("vegeta");
    expect(loads).toBe(2);
  });

  it("forgets a load that failed, so the next ask tries again", async () => {
    let tries = 0;
    const load = onceByName(async () => {
      if (++tries === 1) throw new Error("not yet");
      return "drawn";
    });
    await expect(load("goku")).rejects.toThrow("not yet");
    expect(await load("goku")).toBe("drawn");
  });
});
