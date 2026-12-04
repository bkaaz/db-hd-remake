import { describe, expect, it } from "vitest";
import { addressQuery, link, parseAddress } from "./address";

describe("address", () => {
  it("survives a round trip, spaces and slashes in a path included", () => {
    const a = {
      asset: "oga-x/Sound Pack/Teleport/OGG/Teleport 1.ogg",
      keys: ["oga-x/a b.wav", "oga-y/c.ogg"],
      text: "tele port",
    };
    expect(parseAddress(addressQuery(a))).toEqual(a);
  });

  it("is the bare page when nothing is picked", () => {
    expect(link({})).toBe("http://localhost:5173/tools/open-assets/");
    expect(parseAddress("")).toEqual({ asset: undefined, keys: [], text: "" });
  });
});
