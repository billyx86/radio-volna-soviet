import { create } from "zustand";
import { STATIONS, type Station } from "../data/stations";

export type PlayerStatus =
  | "idle"
  | "tuning"
  | "buffering"
  | "playing"
  | "paused"
  | "error";

const FAV_KEY = "radio-volna-favorites";
const VOL_KEY = "radio-volna-volume";

function loadFavorites(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(FAV_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function loadVolume(): number {
  if (typeof window === "undefined") return 0.7;
  try {
    const raw = window.localStorage.getItem(VOL_KEY);
    if (raw == null) return 0.7;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.7;
  } catch {
    return 0.7;
  }
}

// Writes are guarded too (#19): storage can be blocked (private mode,
// cookies off, quota, partitioned iframes) and setItem then throws.
// The in-memory store must still update, so failures are swallowed.
function writeStorage(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore quota / security / disabled-storage errors.
  }
}

type PlayerState = {
  station: Station;
  status: PlayerStatus;
  volume: number;
  favorites: string[];
  favOnly: boolean;
  errorMessage: string | null;
  dialFreq: number;
  vuLevel: number;
  powered: boolean;
  setStation: (station: Station) => void;
  setStatus: (status: PlayerStatus, errorMessage?: string | null) => void;
  setVolume: (volume: number) => void;
  toggleFavorite: (id: string) => void;
  toggleFavOnly: () => void;
  setDialFreq: (freq: number) => void;
  setVuLevel: (level: number) => void;
  setPowered: (on: boolean) => void;
};

export const usePlayerStore = create<PlayerState>((set, get) => ({
  station: STATIONS[0]!,
  status: "idle",
  volume: loadVolume(),
  favorites: loadFavorites(),
  favOnly: false,
  errorMessage: null,
  dialFreq: STATIONS[0]!.freq,
  vuLevel: 0,
  powered: true,
  setStation: (station) =>
    set({
      station,
      dialFreq: station.freq,
      status: "tuning",
      errorMessage: null,
    }),
  setStatus: (status, errorMessage = null) => set({ status, errorMessage }),
  setVolume: (volume) => {
    const v = Math.min(1, Math.max(0, volume));
    writeStorage(VOL_KEY, String(v));
    set({ volume: v });
  },
  toggleFavorite: (id) => {
    const current = get().favorites;
    const next = current.includes(id)
      ? current.filter((x) => x !== id)
      : [...current, id];
    writeStorage(FAV_KEY, JSON.stringify(next));
    set({ favorites: next });
  },
  toggleFavOnly: () => set((s) => ({ favOnly: !s.favOnly })),
  setDialFreq: (freq) => set({ dialFreq: freq }),
  setVuLevel: (level) => set({ vuLevel: level }),
  setPowered: (on) =>
    set({
      powered: on,
      status: on ? "idle" : "paused",
      vuLevel: on ? get().vuLevel : 0,
    }),
}));
