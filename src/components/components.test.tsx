// @vitest-environment jsdom
/**
 * Render smoke tests for the React UI components (#25).
 *
 * Uses vitest's per-file jsdom environment pragma so vite.config.ts stays on
 * `environment: "node"` for all pure unit tests.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STATIONS } from "../data/stations";
import { BASE_TITLE } from "../lib/title";
import { usePlayerStore } from "../store/player";
import { RadioConsole } from "./RadioConsole";
import { RedStar } from "./RedStar";
import { StationList } from "./StationList";
import { StatusPanel } from "./StatusPanel";
import { TuningDial } from "./TuningDial";
import { VUMeter } from "./VUMeter";
import { VolumeKnob } from "./VolumeKnob";

function resetStore() {
  window.localStorage.clear();
  usePlayerStore.setState({
    station: STATIONS[0]!,
    status: "idle",
    volume: 0.7,
    favorites: [],
    favOnly: false,
    errorMessage: null,
    dialFreq: STATIONS[0]!.freq,
    vuLevel: 0,
    powered: true,
  });
}

beforeEach(() => {
  resetStore();
});

afterEach(() => {
  cleanup();
});

describe("RedStar", () => {
  it("renders a decorative svg with aria-hidden=\"true\"", () => {
    const { container } = render(<RedStar />);
    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.querySelector("polygon")).not.toBeNull();
  });
});

describe("TuningDial", () => {
  it("renders 88..108 MHz ticks and formatted dialFreq when powered", () => {
    usePlayerStore.getState().setPowered(true);
    usePlayerStore.getState().setDialFreq(94.2);

    render(<TuningDial />);

    for (let f = 88; f <= 108; f += 2) {
      expect(screen.getByText(String(f))).not.toBeNull();
    }
    expect(screen.getByText("94.2")).not.toBeNull();
  });

  it("shows --.- when unpowered", () => {
    usePlayerStore.getState().setPowered(false);

    render(<TuningDial />);

    expect(screen.getByText("--.-")).not.toBeNull();
  });
});

describe("VolumeKnob", () => {
  it("renders the slider with aria-label=\"Громкость\" and percentage readout", () => {
    usePlayerStore.getState().setPowered(true);
    usePlayerStore.getState().setVolume(0.7);

    render(<VolumeKnob />);

    const slider = screen.getByLabelText("Громкость") as HTMLInputElement;
    expect(slider.type).toBe("range");
    expect(slider.disabled).toBe(false);
    expect(screen.getByText("70")).not.toBeNull();
  });

  it("disables the range input when powered is false", () => {
    usePlayerStore.getState().setPowered(false);
    usePlayerStore.getState().setVolume(0.45);

    render(<VolumeKnob />);

    const slider = screen.getByLabelText("Громкость") as HTMLInputElement;
    expect(slider.disabled).toBe(true);
    expect(screen.getByText("45")).not.toBeNull();
  });
});

describe("VUMeter", () => {
  it("renders the label and 12 bars whose lit count follows vuLevel while playing", () => {
    usePlayerStore.getState().setPowered(true);
    usePlayerStore.getState().setStatus("playing");
    usePlayerStore.getState().setVuLevel(0.5);

    const { container } = render(<VUMeter label="УР. · L" />);

    expect(screen.getByText("УР. · L")).not.toBeNull();

    const barContainer = container.querySelector(".metal-dark");
    expect(barContainer).not.toBeNull();
    const bars = Array.from(barContainer!.children) as HTMLElement[];
    expect(bars).toHaveLength(12);

    // Unlit bars use #1a1c1f (rgb(26, 28, 31)); lit bars use green/gold/red.
    const litBars = bars.filter(
      (b) => b.style.background !== "rgb(26, 28, 31)" && b.style.background !== "#1a1c1f",
    );
    expect(litBars).toHaveLength(6);
  });

  it("lights zero bars when not playing", () => {
    usePlayerStore.getState().setPowered(true);
    usePlayerStore.getState().setStatus("paused");
    usePlayerStore.getState().setVuLevel(0.9);

    const { container } = render(<VUMeter label="УР. · L" />);

    const bars = Array.from(
      container.querySelector(".metal-dark")!.children,
    ) as HTMLElement[];
    expect(bars).toHaveLength(12);

    const litBars = bars.filter(
      (b) => b.style.background !== "rgb(26, 28, 31)" && b.style.background !== "#1a1c1f",
    );
    expect(litBars).toHaveLength(0);
  });
});

describe("StatusPanel", () => {
  it("renders role=\"status\" with ON AIR copy when powered and playing", () => {
    usePlayerStore.getState().setPowered(true);
    usePlayerStore.getState().setStatus("playing");

    render(<StatusPanel />);

    const statusEl = screen.getByRole("status");
    expect(statusEl.textContent).toContain("В ЭФИРЕ");
    expect(statusEl.textContent).toContain("ON AIR");
  });

  it("shows OFF copy when unpowered", () => {
    usePlayerStore.getState().setPowered(false);

    render(<StatusPanel />);

    const statusEl = screen.getByRole("status");
    expect(statusEl.textContent).toContain("ВЫКЛ");
    expect(statusEl.textContent).toContain("OFF");
  });
});

describe("StationList", () => {
  it("renders known stations, retunes on click, and toggles favourites", () => {
    usePlayerStore.getState().setPowered(true);

    render(<StationList />);

    const kosmos = STATIONS.find((s) => s.id === "kosmos")!;
    const kosmosLabel = screen.getByText(kosmos.nameRu);
    expect(kosmosLabel).not.toBeNull();

    // Clicking a channel updates the active station in the store.
    fireEvent.click(kosmosLabel.closest("button")!);
    expect(usePlayerStore.getState().station.id).toBe("kosmos");
    expect(usePlayerStore.getState().dialFreq).toBe(kosmos.freq);

    // Toggling the favourite star adds and removes the station from favorites.
    const favButtons = screen.getAllByRole("button", { name: "В избранное" });
    expect(favButtons.length).toBeGreaterThan(0);
    fireEvent.click(favButtons[0]!);
    expect(usePlayerStore.getState().favorites).toContain(STATIONS[0]!.id);
  });
});

describe("RadioConsole", () => {
  it("renders without throwing under jsdom, syncs document.title, and toggles power", () => {
    const pauseSpy = vi
      .spyOn(HTMLMediaElement.prototype, "pause")
      .mockImplementation(() => {});
    try {
      usePlayerStore.getState().setPowered(true);
      usePlayerStore.getState().setStatus("idle");

      const { unmount } = render(<RadioConsole />);

      expect(screen.getByRole("heading", { name: "Радио Волна" })).not.toBeNull();
      expect(screen.getByRole("status")).not.toBeNull();
      expect(document.title).toContain(BASE_TITLE);

      // Clicking the power button toggles powered state cleanly without crashing.
      const powerBtn = screen.getByRole("button", { name: "Выключить" });
      fireEvent.click(powerBtn);
      expect(usePlayerStore.getState().powered).toBe(false);
      expect(screen.getByRole("button", { name: "Включить" })).not.toBeNull();

      unmount();
      expect(document.title).toBe(BASE_TITLE);
    } finally {
      pauseSpy.mockRestore();
    }
  });
});
