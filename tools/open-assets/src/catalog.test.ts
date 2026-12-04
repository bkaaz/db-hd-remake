import { describe, expect, it } from "vitest";
import { buildCatalog, parseSource } from "./catalog";

const ROOT = "/raw/open-assets";

describe("buildCatalog", () => {
  it("groups files by their pack directory, sounds apart from images", () => {
    const packs = buildCatalog(
      ROOT,
      {
        "/raw/open-assets/b/zap.wav": "u1",
        "/raw/open-assets/a/sub/whoosh.OGG": "u2",
        "/raw/open-assets/a/spark.png": "u3",
        "/raw/open-assets/a/readme.pdf": "u4",
        "/raw/open-assets/loose.wav": "u5",
      },
      { "/raw/open-assets/a/SOURCE.txt": "title: A\nlicence: CC0 1.0\nsource: https://x/y" },
    );

    expect(packs.map((p) => p.id)).toEqual(["a", "b"]);
    const [a, b] = packs;
    expect(a.sounds).toEqual([{ pack: "a", path: "sub/whoosh.OGG", url: "u2", kind: "sound" }]);
    expect(a.images.map((i) => i.path)).toEqual(["spark.png"]);
    expect(a.source).toEqual({ title: "A", licence: "CC0 1.0", source: "https://x/y" });
    expect(b.source).toEqual({});
    expect(b.sounds.map((s) => s.path)).toEqual(["zap.wav"]);
  });

  it("ignores a SOURCE.txt below a pack's top level", () => {
    const packs = buildCatalog(
      ROOT,
      { "/raw/open-assets/a/x.wav": "u" },
      { "/raw/open-assets/a/deep/SOURCE.txt": "licence: CC-BY" },
    );
    expect(packs[0].source).toEqual({});
  });
});

describe("parseSource", () => {
  it("keeps everything after the first colon, URLs included", () => {
    expect(parseSource("source: https://a.b/c\r\nnot a field\n")).toEqual({ source: "https://a.b/c" });
  });
});
