#!/usr/bin/env node
// Syntax gate for every inline <script> block in the standalone radio.html (#15, #24).
//
// radio.html is a no-build single-file radio that must work from file://, so
// it never goes through typecheck, tests, or the vite build. This extracts
// EVERY inline <script> block (skipping external scripts with a `src=`
// attribute), classifies each as classic (.js) or ES module (.mjs) from its
// `type` attribute, and runs `node --check` on each — a parse-only check, so
// browser globals (document, localStorage, Audio, requestAnimationFrame) are
// fine and no script is executed. A typo, stray token, or unterminated
// template literal in any inline block fails CI here even though nothing else
// in the repo touches the file.
//
// The deeper assertion — that radio.html's hand-maintained VU PRNG stays in
// lockstep with src/lib/vu.ts — needs the real TS module and lives in
// src/radio-volna-parity.test.ts (run by vitest).

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Extract all inline <script> blocks from HTML source.
 * External scripts (those carrying a `src=` attribute) are skipped.
 * Each block is classified as `"module"` when `type="module"` (whitespace- and
 * quote-tolerant, case-insensitive) and `"classic"` otherwise.
 *
 * @param {string} html
 * @returns {Array<{ index: number, kind: "classic" | "module", ext: ".js" | ".mjs", code: string, lines: number }>}
 */
export function extractInlineScripts(html) {
  const blocks = [];
  const pattern = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;

  for (const match of html.matchAll(pattern)) {
    const attrs = match[1] ?? "";
    const code = match[2] ?? "";

    // Skip external scripts (`src=...`), without confusing `data-src=...`.
    if (/(?:^|\s)src\s*=/i.test(attrs)) {
      continue;
    }

    const typeMatch = attrs.match(
      /(?:^|\s)type\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i,
    );
    const rawType = (
      typeMatch?.[1] ??
      typeMatch?.[2] ??
      typeMatch?.[3] ??
      ""
    )
      .trim()
      .toLowerCase();

    const kind = rawType === "module" ? "module" : "classic";
    const ext = kind === "module" ? ".mjs" : ".js";

    blocks.push({
      index: blocks.length + 1,
      kind,
      ext,
      code,
      lines: code.split("\n").length,
    });
  }

  return blocks;
}

/**
 * Syntax-check every inline <script> block in the given HTML string using
 * `node --check` (classic mode for .js, ESM mode for .mjs).
 *
 * @param {string} html
 * @returns {Array<{ index: number, kind: "classic" | "module", lines: number, ok: boolean, error?: string }>}
 */
export function checkInlineScripts(html) {
  const blocks = extractInlineScripts(html);
  const results = [];

  for (const block of blocks) {
    const tmp = join(
      tmpdir(),
      `radio-html-check-${process.pid}-${Date.now()}-${block.index}${block.ext}`,
    );
    writeFileSync(tmp, block.code, "utf8");
    try {
      execFileSync(process.execPath, ["--check", tmp], { stdio: "pipe" });
      results.push({
        index: block.index,
        kind: block.kind,
        lines: block.lines,
        ok: true,
      });
    } catch (err) {
      const detail = err?.stderr
        ? err.stderr.toString().trimEnd()
        : err instanceof Error
          ? err.message
          : String(err);
      results.push({
        index: block.index,
        kind: block.kind,
        lines: block.lines,
        ok: false,
        error: detail,
      });
    } finally {
      try {
        unlinkSync(tmp);
      } catch {
        /* ignore */
      }
    }
  }

  return results;
}

function main() {
  const targetArg = process.argv[2];
  const htmlPath = targetArg ? resolve(targetArg) : join(root, "radio.html");
  const displayName = targetArg ?? "radio.html";

  let html;
  try {
    html = readFileSync(htmlPath, "utf8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`✗ could not read ${htmlPath}: ${message}`);
    process.exit(1);
  }

  const results = checkInlineScripts(html);
  if (results.length === 0) {
    console.error(`✗ no inline <script> block found in ${displayName}`);
    process.exit(1);
  }

  let failed = 0;
  for (const r of results) {
    if (r.ok) {
      console.log(
        `✓ block ${r.index} (${r.kind}): valid JS (${r.lines} lines, node --check passed)`,
      );
    } else {
      failed++;
      console.error(
        `✗ block ${r.index} (${r.kind}): failed \`node --check\` (syntax error):`,
      );
      if (r.error) console.error(r.error);
    }
  }

  if (failed > 0) {
    console.error(
      `✗ ${displayName}: ${failed} of ${results.length} inline <script> block(s) failed`,
    );
    process.exit(1);
  }

  const noun = results.length === 1 ? "block" : "blocks";
  console.log(
    `✓ ${displayName}: ${results.length} inline <script> ${noun} passed`,
  );
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  main();
}
