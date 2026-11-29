import type { Station } from "../data/stations";
import type { PlayerStatus } from "../store/player";

/**
 * Pure document.title formatter (#18). Kept free of direct DOM access so
 * every status and power-state branch is unit-testable.
 */

export const BASE_TITLE = "Радио Волна · Soviet Internet Radio";

export function formatTitle(
  station: Station,
  status: PlayerStatus,
  powered: boolean,
): string {
  if (!powered) return `${BASE_TITLE} · ВЫКЛ`;

  switch (status) {
    case "playing":
      return `▶ ${station.nameRu} · Радио Волна`;
    case "paused":
      return `⏸ ${station.nameRu} · Радио Волна`;
    case "tuning":
    case "buffering":
      return `… ${station.nameRu} · Радио Волна`;
    case "error":
      return `✕ ${station.nameRu} · Радио Волна`;
    case "idle":
      return BASE_TITLE;
  }
}
