import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const stylesCss = readFileSync(new URL("./styles.css", import.meta.url), "utf8");

describe("reduced-motion stylesheet guard", () => {
  it("contains a prefers-reduced-motion: reduce media query block", () => {
    const query = "@media (prefers-reduced-motion: reduce)";
    expect(stylesCss).toContain(query);
    expect(stylesCss.match(/prefers-reduced-motion/g)?.length ?? 0).toBeGreaterThanOrEqual(1);

    const blockStart = stylesCss.indexOf(query);
    const block = stylesCss.slice(blockStart);
    expect(block).toContain("prefers-reduced-motion");
    expect(block).toContain("animation-duration: 0.01ms !important;");
    expect(block).toContain("animation-iteration-count: 1 !important;");
    expect(block).toContain("transition-duration: 0.01ms !important;");
    expect(block).toContain(".animate-ping { display: none !important; }");
  });
});
