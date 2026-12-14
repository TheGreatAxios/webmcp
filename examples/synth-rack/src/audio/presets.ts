export type TrackName = "kick" | "snare" | "hat" | "bass";
export type DrumTrackName = "kick" | "snare" | "hat";
export type Waveform = "sawtooth" | "square" | "triangle" | "sine";
export type PresetId = "berlin-acid" | "detroit-minimal" | "ambient-pulse" | "clear";

export interface SynthParams {
  waveform: Waveform;
  cutoff: number; // Hz: 120..6000
  resonance: number; // Q: 0.5..20
  delayMix: number; // 0..0.6
}

export interface RackState {
  preset: PresetId | "custom";
  bpm: number; // 60..180
  swing: number; // 0..50 (%)
  synth: SynthParams;
  steps: {
    kick: boolean[];
    snare: boolean[];
    hat: boolean[];
    bass: (string | null)[];
  };
}

export interface PresetDefinition {
  id: PresetId;
  label: string;
  shortLabel: string;
  state: RackState;
}

const b = (pattern: string): boolean[] =>
  pattern
    .replace(/\s+/g, "")
    .split("")
    .map((ch) => ch === "x" || ch === "1");

export const PRESETS: Record<PresetId, PresetDefinition> = {
  "berlin-acid": {
    id: "berlin-acid",
    label: "Berlin Acid",
    shortLabel: "BERLIN ACID",
    state: {
      preset: "berlin-acid",
      bpm: 132,
      swing: 12,
      synth: {
        waveform: "sawtooth",
        cutoff: 1180,
        resonance: 9.5,
        delayMix: 0.24,
      },
      steps: {
        kick: b("x... x... x... x..."),
        snare: b(".... x... .... x..x"),
        hat: b("..x. ..x. ..x. ..xx"),
        bass: [
          "C2",
          null,
          "C2",
          "D#2",
          null,
          "F2",
          "C2",
          null,
          "G2",
          null,
          "F2",
          "D#2",
          "C2",
          null,
          "A#2",
          "G2",
        ],
      },
    },
  },
  "detroit-minimal": {
    id: "detroit-minimal",
    label: "Detroit Minimal",
    shortLabel: "DETROIT MIN",
    state: {
      preset: "detroit-minimal",
      bpm: 124,
      swing: 18,
      synth: {
        waveform: "square",
        cutoff: 740,
        resonance: 5.2,
        delayMix: 0.2,
      },
      steps: {
        kick: b("x... x... x..x x..."),
        snare: b(".... x... .... x..."),
        hat: b("x.x. x.x. x.xx x.x."),
        bass: [
          "C2",
          null,
          null,
          "C2",
          null,
          null,
          "G2",
          null,
          "F2",
          null,
          "D#2",
          null,
          null,
          "C2",
          null,
          "A#2",
        ],
      },
    },
  },
  "ambient-pulse": {
    id: "ambient-pulse",
    label: "Ambient Pulse",
    shortLabel: "AMBIENT PLS",
    state: {
      preset: "ambient-pulse",
      bpm: 96,
      swing: 8,
      synth: {
        waveform: "triangle",
        cutoff: 1650,
        resonance: 3.4,
        delayMix: 0.44,
      },
      steps: {
        kick: b("x... .... ..x. ...."),
        snare: b(".... .... x... ...."),
        hat: b("..x. .x.. ..x. .x.x"),
        bass: [
          "C3",
          null,
          null,
          "G2",
          null,
          null,
          "D#3",
          null,
          "F2",
          null,
          null,
          "C3",
          null,
          "A#2",
          null,
          "G2",
        ],
      },
    },
  },
  clear: {
    id: "clear",
    label: "Clear",
    shortLabel: "CLEAR",
    state: {
      preset: "clear",
      bpm: 120,
      swing: 0,
      synth: {
        waveform: "sawtooth",
        cutoff: 1200,
        resonance: 4.0,
        delayMix: 0.18,
      },
      steps: {
        kick: Array<boolean>(16).fill(false),
        snare: Array<boolean>(16).fill(false),
        hat: Array<boolean>(16).fill(false),
        bass: Array<string | null>(16).fill(null),
      },
    },
  },
};

export const PRESET_LIST: readonly PresetDefinition[] = [
  PRESETS["berlin-acid"],
  PRESETS["detroit-minimal"],
  PRESETS["ambient-pulse"],
  PRESETS.clear,
];

export function cloneRackState(state: RackState): RackState {
  return {
    preset: state.preset,
    bpm: state.bpm,
    swing: state.swing,
    synth: { ...state.synth },
    steps: {
      kick: [...state.steps.kick],
      snare: [...state.steps.snare],
      hat: [...state.steps.hat],
      bass: [...state.steps.bass],
    },
  };
}

export function getPresetState(id: PresetId): RackState {
  return cloneRackState(PRESETS[id].state);
}
