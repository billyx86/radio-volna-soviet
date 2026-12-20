/**
 * Tests for scripts/check-radio-html.mjs (#24).
 *
 * Ensures the standalone HTML syntax gate inspects EVERY inline <script>
 * block (not just the first), skips external src= scripts, classifies
 * type="module" as ESM (.mjs) vs classic (.js), and exits non-zero when any
 * block fails or when zero inline scripts exist.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { checkInlineScripts, extractInlineScripts } from "../scripts/check-radio-html.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const scriptPath = join(root, "scripts", "check-radio-html.mjs");

const tempDirs: string[] = [];

function makeTempHtml(content: string): string {
  const dir = mkdtempSync(join(tmpdir(), "radio-html-gate-test-"));
  tempDirs.push(dir);
  const file = join(dir, "sample.html");
  writeFileSync(file, content, "utf8");
  return file;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("extractInlineScripts (#24)", () => {
  it("extracts every inline script block and skips external src= scripts", () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <script src="https://example.com/lib.js"></script>
          <script defer SRC = '/local.js'>not executed</script>
          <script>const first = 1;</script>
        </head>
        <body>
          <script data-src="ignored-attr">const second = 2;</script>
          <script type="text/javascript">var third = 3;</script>
          <script type = " module ">export const fourth = 4;</script>
          <script type='MODULE'>import x from "./x.js";</script>
          <script type=module>await Promise.resolve();</script>
        </body>
      </html>
    `;

    const blocks = extractInlineScripts(html);
    expect(blocks).toHaveLength(6);
    expect(blocks.map((b) => [b.index, b.kind, b.ext])).toEqual([
      [1, "classic", ".js"],
      [2, "classic", ".js"],
      [3, "classic", ".js"],
      [4, "module", ".mjs"],
      [5, "module", ".mjs"],
      [6, "module", ".mjs"],
    ]);
  });

  it("returns an empty array when only external scripts or no scripts exist", () => {
    expect(extractInlineScripts("<html><body>no scripts</body></html>")).toEqual([]);
    expect(
      extractInlineScripts('<html><script src="app.js"></script></html>'),
    ).toEqual([]);
  });
});

describe("checkInlineScripts (#24)", () => {
  it("passes valid classic and module blocks and catches a syntax error in a second block", () => {
    const html = `
      <script>const ok = 1;</script>
      <script type="module">export const broken = ;</script>
    `;
    const results = checkInlineScripts(html);
    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({ index: 1, kind: "classic", ok: true });
    expect(results[1]).toMatchObject({ index: 2, kind: "module", ok: false });
    expect(results[1].error).toContain("SyntaxError");
  });

  it("checks module blocks in strict ESM mode (rejecting `with`)", () => {
    const html = `
      <script>with ({}) {}</script>
      <script type="module">with ({}) {}</script>
    `;
    const results = checkInlineScripts(html);
    expect(results[0]).toMatchObject({ index: 1, kind: "classic", ok: true });
    expect(results[1]).toMatchObject({ index: 2, kind: "module", ok: false });
  });
});

describe("check-radio-html CLI (#24)", () => {
  it("passes on the real radio.html with per-block output", () => {
    const out = execFileSync(process.execPath, [scriptPath], {
      encoding: "utf8",
    });
    expect(out).toMatch(/✓ block 1 \(classic\): valid JS \(\d+ lines, node --check passed\)/);
  });

  it("exits non-zero and reports block #2 when a second inline script has a syntax error", () => {
    const file = makeTempHtml(`
      <html>
        <script>const a = 1;</script>
        <script>const b = (;</script>
      </html>
    `);

    let stdout = "";
    let stderr = "";
    let status: number | null = 0;
    try {
      execFileSync(process.execPath, [scriptPath, file], {
        encoding: "utf8",
        stdio: "pipe",
      });
    } catch (err) {
      const e = err as { status: number | null; stdout?: string; stderr?: string };
      status = e.status;
      stdout = e.stdout ?? "";
      stderr = e.stderr ?? "";
    }

    expect(status).toBe(1);
    expect(stdout).toContain("✓ block 1 (classic)");
    expect(stderr).toContain("✗ block 2 (classic)");
  });

  it("exits non-zero when zero inline scripts are found", () => {
    const file = makeTempHtml('<html><script src="only-external.js"></script></html>');
    let status: number | null = 0;
    let stderr = "";
    try {
      execFileSync(process.execPath, [scriptPath, file], {
        encoding: "utf8",
        stdio: "pipe",
      });
    } catch (err) {
      const e = err as { status: number | null; stderr?: string };
      status = e.status;
      stderr = e.stderr ?? "";
    }
    expect(status).toBe(1);
    expect(stderr).toContain("no inline <script> block found");
  });
});
