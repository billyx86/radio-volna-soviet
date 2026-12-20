# Радио Волна — Radio Volna

Soviet-style **working internet radio** web app. Crimson steel chassis, gold brass, CRT green dial, bakelite knobs — streams real live stations.

[![CI](https://github.com/billyx86/radio-volna-soviet/actions/workflows/ci.yml/badge.svg)](https://github.com/billyx86/radio-volna-soviet/actions/workflows/ci.yml)

## Quick play (no install)

Open the standalone console:

**[radio.html](./radio.html)** — single file, open in any browser.

Or serve the Vite app:

```bash
npm install
npm run dev
```

Runs on `0.0.0.0:8080`.

## Stations (live HTTPS streams)

| Channel | Stream |
|---------|--------|
| **ВОЛНА-1 · Классика** | Radio Paradise |
| **ВОЛНА-2 · Джаз** | SomaFM Groove Salad |
| **КОСМОС** | SomaFM Drone Zone |
| **ТРУД** | SomaFM DEF CON |
| **ОРБИТА** | SomaFM Space Station |
| **МАЯК · FIP** | Radio France FIP |
| **НЕЖНОСТЬ** | SomaFM Lush |
| **ГЛУБИНА** | SomaFM Deep Space One |

## Controls

- **ВКЛ / ВЫКЛ** — power
- **ПУСК / СТОП** — play / pause
- **Channel buttons** — retune
- **Volume dial** — volume (saved)
- **★** — favorites (localStorage); **★ ИЗБРАННОЕ** — show favorites only

Status messages bilingual RU/EN. On stream failure: **СВЯЗЬ ПРЕРВАНА**.

**Media keys / lock screen** — the player integrates with the Media Session
API: OS media keys, headset buttons and the lock screen / now-playing panel
show the tuned station (with artwork resolved to an absolute URL against the
document) and control play, pause and stop. The tab title
tracks the dial (`▶ КОСМОС · Радио Волна` while on air), and volume and
favourites survive a reload.

Channel list is keyboard-operable: focus a channel (or the tuned one) and
use **↑ / ↓ / Home / End** to scan the dial — selection retunes on the fly.
Animations and transitions respect the OS `prefers-reduced-motion: reduce`
preference (indicators stay visible without pulsing).

## Development

```bash
npm install
npm run lint        # eslint (flat config, TS + react-hooks)
npm run typecheck   # tsc --noEmit
npm test            # vitest
npm run build       # typecheck + vite build
```

Lint, typecheck, tests, the stations sync check, and the production build
all run in CI and gate every pull request.

### Testing

`npm test` runs the full Vitest suite. `vite.config.ts` keeps the default
`environment: "node"` for fast pure unit tests (store, station data, VU PRNG,
keyboard navigation, Media Session, tab title, OG metadata, and the
`radio.html` gates).

React component smoke tests live in `src/components/components.test.tsx` and
opt into a DOM per-file via the `// @vitest-environment jsdom` pragma (using
`@testing-library/react` and `jsdom`). They cover every UI component:
`RedStar`, `TuningDial`, `VolumeKnob`, `VUMeter`, `StatusPanel`,
`StationList`, and `RadioConsole`.

**Known test gap (follow-up):** `src/hooks/useAudioPlayer.ts` (213 lines)
still has no dedicated unit tests today. Exercising its playback lifecycle
(HTML5 `Audio` buffering/events, retune race cancellation, and Web Audio
`AudioContext` / `AnalyserNode` setup + rAF VU loop) requires dedicated
browser `Audio` / Web Audio mocks and is tracked separately as a follow-up.

### Station data

`src/data/stations.ts` is the single source of truth. The standalone
`radio.html` embeds its own copy (it has no build step and must work from
`file://`), so regenerate it after editing stations:

```bash
npm run sync:stations
```

CI fails if the two ever drift (`npm run sync:stations:check`).

The standalone file's other hand-maintained code is gated too:

```bash
npm run check:radio:html   # node --check on every inline <script> in radio.html (classic + module)
```

and the vitest suite (`npm test`) includes a parity test that extracts
radio.html's VU PRNG source and asserts it still matches `src/lib/vu.ts`
exactly. Together with the sync check this keeps the no-build file from
silently rotting.
