import { describe, expect, it, vi } from "vitest";
import { STATIONS } from "../data/stations";
import type { PlayerStatus } from "../store/player";
import {
  buildMetadata,
  playbackStateFor,
  resolveArtworkUrl,
  syncMediaSession,
  type MediaMetadataInit,
  type MediaSessionLike,
} from "./mediaSession";

describe("resolveArtworkUrl", () => {
  it("resolves a relative artwork filename against an explicit sub-path base URL", () => {
    expect(
      resolveArtworkUrl("og-image.png", "https://radio.example.com/app/"),
    ).toBe("https://radio.example.com/app/og-image.png");
  });

  it("returns an already-absolute URL unchanged", () => {
    expect(
      resolveArtworkUrl(
        "https://cdn.example.com/art/cover.png",
        "https://radio.example.com/app/",
      ),
    ).toBe("https://cdn.example.com/art/cover.png");
  });

  it("returns the relative URL unchanged when baseUrl and location are absent", () => {
    expect(globalThis.location).toBeUndefined();
    expect(resolveArtworkUrl("og-image.png")).toBe("og-image.png");
  });
});

describe("buildMetadata", () => {
  it("formats title, artist, album, and default artwork for a station", () => {
    const volna1 = STATIONS[0]!;
    expect(buildMetadata(volna1)).toEqual({
      title: "ВОЛНА-1 · Классика",
      artist: "VOLNA-1 · Classics · Classical",
      album: "Радио Волна",
      artwork: [{ src: "og-image.png", sizes: "1200x630", type: "image/png" }],
    });
  });

  it("formats metadata accurately for a second station", () => {
    const kosmos = STATIONS[2]!;
    expect(buildMetadata(kosmos)).toEqual({
      title: "КОСМОС",
      artist: "KOSMOS · Ambient",
      album: "Радио Волна",
      artwork: [{ src: "og-image.png", sizes: "1200x630", type: "image/png" }],
    });
  });

  it("honours a custom artworkUrl", () => {
    const station = STATIONS[0]!;
    const meta = buildMetadata(station, "/custom/cover.png");
    expect(meta.artwork).toEqual([
      { src: "/custom/cover.png", sizes: "1200x630", type: "image/png" },
    ]);
  });
});

describe("playbackStateFor", () => {
  const cases: [PlayerStatus, "none" | "paused" | "playing"][] = [
    ["playing", "playing"],
    ["paused", "paused"],
    ["idle", "none"],
    ["tuning", "none"],
    ["buffering", "none"],
    ["error", "none"],
  ];

  for (const [status, expected] of cases) {
    it(`maps ${status} → ${expected}`, () => {
      expect(playbackStateFor(status)).toBe(expected);
    });
  }
});

describe("syncMediaSession", () => {
  it("no-ops without throwing when session is null or undefined", () => {
    const station = STATIONS[0]!;
    expect(() =>
      syncMediaSession(null, { station, status: "playing" }, {}),
    ).not.toThrow();
    expect(() =>
      syncMediaSession(undefined, { station, status: "playing" }, {}),
    ).not.toThrow();
  });

  it("sets metadata, playbackState, and play/pause/stop handlers", () => {
    const station = STATIONS[1]!;
    const setActionHandler = vi.fn();
    const session: MediaSessionLike = {
      metadata: null,
      playbackState: "none",
      setActionHandler,
    };
    const factory = vi.fn((init: MediaMetadataInit) => ({ wrapped: init }));
    const onPlay = vi.fn();
    const onPause = vi.fn();
    const onStop = vi.fn();

    syncMediaSession(
      session,
      { station, status: "playing" },
      { play: onPlay, pause: onPause, stop: onStop },
      factory,
    );

    expect(factory).toHaveBeenCalledTimes(1);
    expect(factory).toHaveBeenCalledWith(buildMetadata(station));
    expect(session.metadata).toEqual({ wrapped: buildMetadata(station) });
    expect(session.playbackState).toBe("playing");
    expect(setActionHandler).toHaveBeenCalledTimes(3);
    expect(setActionHandler).toHaveBeenNthCalledWith(1, "play", onPlay);
    expect(setActionHandler).toHaveBeenNthCalledWith(2, "pause", onPause);
    expect(setActionHandler).toHaveBeenNthCalledWith(3, "stop", onStop);
  });

  it("clears handlers to null when handlers map is empty", () => {
    const station = STATIONS[0]!;
    const setActionHandler = vi.fn();
    const session: MediaSessionLike = {
      metadata: null,
      playbackState: "playing",
      setActionHandler,
    };
    const factory = vi.fn((init: MediaMetadataInit) => init);

    syncMediaSession(session, { station, status: "idle" }, {}, factory);

    expect(session.playbackState).toBe("none");
    expect(setActionHandler).toHaveBeenCalledTimes(3);
    expect(setActionHandler).toHaveBeenCalledWith("play", null);
    expect(setActionHandler).toHaveBeenCalledWith("pause", null);
    expect(setActionHandler).toHaveBeenCalledWith("stop", null);
  });

  it("does not abort metadata, playbackState, or other handlers when setActionHandler throws on stop", () => {
    const station = STATIONS[0]!;
    const setActionHandler = vi.fn((action: MediaSessionAction) => {
      if (action === "stop") {
        throw new TypeError("stop action unsupported");
      }
    });
    const session: MediaSessionLike = {
      metadata: null,
      playbackState: "none",
      setActionHandler,
    };
    const factory = vi.fn((init: MediaMetadataInit) => init);
    const onPlay = vi.fn();
    const onPause = vi.fn();
    const onStop = vi.fn();

    expect(() =>
      syncMediaSession(
        session,
        { station, status: "paused" },
        { play: onPlay, pause: onPause, stop: onStop },
        factory,
      ),
    ).not.toThrow();

    expect(session.metadata).toEqual(buildMetadata(station));
    expect(session.playbackState).toBe("paused");
    expect(setActionHandler).toHaveBeenCalledWith("play", onPlay);
    expect(setActionHandler).toHaveBeenCalledWith("pause", onPause);
    expect(setActionHandler).toHaveBeenCalledWith("stop", onStop);
  });

  it("still sets playbackState and handlers when metadataFactory throws", () => {
    const station = STATIONS[3]!;
    const setActionHandler = vi.fn();
    const session: MediaSessionLike = {
      metadata: null,
      playbackState: "none",
      setActionHandler,
    };
    const throwingFactory = vi.fn(() => {
      throw new ReferenceError("MediaMetadata is not defined");
    });
    const onPlay = vi.fn();
    const onPause = vi.fn();

    expect(() =>
      syncMediaSession(
        session,
        { station, status: "playing" },
        { play: onPlay, pause: onPause, stop: onPause },
        throwingFactory,
      ),
    ).not.toThrow();

    expect(session.metadata).toBeNull();
    expect(session.playbackState).toBe("playing");
    expect(setActionHandler).toHaveBeenCalledTimes(3);
    expect(setActionHandler).toHaveBeenCalledWith("play", onPlay);
    expect(setActionHandler).toHaveBeenCalledWith("pause", onPause);
    expect(setActionHandler).toHaveBeenCalledWith("stop", onPause);
  });

  it("resolves artwork src to an absolute URL when state.baseUrl is provided", () => {
    const station = STATIONS[0]!;
    const session: MediaSessionLike = {
      metadata: null,
      playbackState: "none",
      setActionHandler: vi.fn(),
    };
    const factory = vi.fn((init: MediaMetadataInit) => init);

    syncMediaSession(
      session,
      {
        station,
        status: "playing",
        baseUrl: "https://radio.example.com/app/",
      },
      {},
      factory,
    );

    expect(factory).toHaveBeenCalledTimes(1);
    const passed = factory.mock.calls[0]?.[0];
    expect(passed?.artwork).toEqual([
      {
        src: "https://radio.example.com/app/og-image.png",
        sizes: "1200x630",
        type: "image/png",
      },
    ]);
  });

  it("leaves artwork src relative when neither state.baseUrl nor location is available", () => {
    expect(globalThis.location).toBeUndefined();
    const station = STATIONS[0]!;
    const session: MediaSessionLike = {
      metadata: null,
      playbackState: "none",
      setActionHandler: vi.fn(),
    };
    const factory = vi.fn((init: MediaMetadataInit) => init);

    syncMediaSession(session, { station, status: "playing" }, {}, factory);

    expect(factory).toHaveBeenCalledTimes(1);
    const passed = factory.mock.calls[0]?.[0];
    expect(passed?.artwork).toEqual([
      {
        src: "og-image.png",
        sizes: "1200x630",
        type: "image/png",
      },
    ]);
  });
});
