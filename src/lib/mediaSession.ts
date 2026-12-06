import type { Station } from "../data/stations";
import type { PlayerStatus } from "../store/player";

/**
 * Pure Media Session API helpers (#17). Kept free of direct `navigator`
 * access so metadata formatting, playback-state mapping, and error isolation
 * are unit-testable without a browser.
 */

export type MediaMetadataInit = {
  title: string;
  artist: string;
  album: string;
  artwork: { src: string; sizes: string; type: string }[];
};

// Structural subset of the Media Session API we rely on (#17). Method syntax
// keeps the real MediaSession assignable under strictFunctionTypes.
export type MediaSessionLike = {
  metadata: unknown;
  playbackState: "none" | "paused" | "playing";
  setActionHandler(action: MediaSessionAction, handler: (() => void) | null): void;
};

export type MediaSessionHandlers = Partial<Record<MediaSessionAction, () => void>>;

const SESSION_ACTIONS: readonly MediaSessionAction[] = ["play", "pause", "stop"];

export function resolveArtworkUrl(url: string, baseUrl?: string): string {
  const base = baseUrl ?? globalThis.location?.href;
  if (!base) return url;
  try {
    return new URL(url, base).href;
  } catch {
    return url;
  }
}

export function buildMetadata(
  station: Station,
  artworkUrl = "og-image.png",
): MediaMetadataInit {
  return {
    title: station.nameRu,
    artist: `${station.nameEn} · ${station.genre}`,
    album: "Радио Волна",
    artwork: [{ src: artworkUrl, sizes: "1200x630", type: "image/png" }],
  };
}

export function playbackStateFor(
  status: PlayerStatus,
): "none" | "paused" | "playing" {
  switch (status) {
    case "playing":
      return "playing";
    case "paused":
      return "paused";
    case "idle":
    case "tuning":
    case "buffering":
    case "error":
      return "none";
  }
}

export function syncMediaSession(
  session: MediaSessionLike | null | undefined,
  state: { station: Station; status: PlayerStatus; baseUrl?: string },
  handlers: MediaSessionHandlers,
  metadataFactory: (init: MediaMetadataInit) => unknown = (init) =>
    new MediaMetadata(init),
): void {
  if (!session) return;

  // Each step has its own try/catch (#17) so a partially-implemented
  // browser Media Session API cannot abort the remaining updates.
  try {
    const metadata = buildMetadata(state.station);
    const resolvedMetadata: MediaMetadataInit = {
      ...metadata,
      artwork: metadata.artwork.map((entry) => ({
        ...entry,
        src: resolveArtworkUrl(entry.src, state.baseUrl),
      })),
    };
    session.metadata = metadataFactory(resolvedMetadata);
  } catch {
    // Ignore missing MediaMetadata constructor or unsupported metadata assignment.
  }

  try {
    session.playbackState = playbackStateFor(state.status);
  } catch {
    // Ignore unsupported playbackState assignment.
  }

  for (const action of SESSION_ACTIONS) {
    try {
      session.setActionHandler(action, handlers[action] ?? null);
    } catch {
      // Ignore unsupported action names (e.g. "stop" on older browsers).
    }
  }
}
