import { describe, expect, it } from "vitest";
import { heatOf } from "./counter";

describe("the hit counter's numbers", () => {
  it("go from white to yellow at 5 hits, orange at 10, red at 20", () => {
    expect([2, 4, 5, 9, 10, 19, 20, 99].map(heatOf)).toEqual([
      "#ffffff", "#ffffff", "#ffff6b", "#ffff6b", "#ffad10", "#ffad10", "#e73100", "#e73100",
    ]);
  });
});
