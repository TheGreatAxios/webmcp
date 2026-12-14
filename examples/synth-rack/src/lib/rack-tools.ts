import type { JsonSchema } from "@thegreataxios/webmcp-core";
import type { SvelteSyncTool } from "@thegreataxios/webmcp-svelte";
import { normalizeNote } from "../audio/notes.ts";
import {
  cloneRackState,
  getPresetState,
  PRESETS,
  type DrumTrackName,
  type PresetId,
  type RackState,
  type TrackName,
  type Waveform,
} from "../audio/presets.ts";

const WAVEFORMS: readonly Waveform[] = ["sawtooth", "square", "triangle", "sine"];
const TRACKS: readonly TrackName[] = ["kick", "snare", "hat", "bass"];
const PRESET_IDS = Object.keys(PRESETS) as PresetId[];

export const RACK_STATE_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    preset: { type: "string" },
    bpm: { type: "number", minimum: 60, maximum: 180 },
    swing: { type: "number", minimum: 0, maximum: 50 },
    synth: {
      type: "object",
      properties: {
        waveform: { type: "string", enum: [...WAVEFORMS] },
        cutoff: { type: "number", minimum: 120, maximum: 6000 },
        resonance: { type: "number", minimum: 0.5, maximum: 20 },
        delayMix: { type: "number", minimum: 0, maximum: 0.6 },
      },
      required: ["waveform", "cutoff", "resonance", "delayMix"],
    },
    steps: {
      type: "object",
      properties: {
        kick: { type: "array", items: { type: "boolean" }, minItems: 16, maxItems: 16 },
        snare: { type: "array", items: { type: "boolean" }, minItems: 16, maxItems: 16 },
        hat: { type: "array", items: { type: "boolean" }, minItems: 16, maxItems: 16 },
        bass: {
          type: "array",
          items: { anyOf: [{ type: "string" }, { type: "null" }] },
          minItems: 16,
          maxItems: 16,
        },
      },
      required: ["kick", "snare", "hat", "bass"],
    },
  },
  required: ["preset", "bpm", "swing", "synth", "steps"],
};

export const RACK_SNAPSHOT_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    playing: { type: "boolean" },
    activeStep: { type: "integer", minimum: -1, maximum: 15 },
    state: RACK_STATE_SCHEMA,
  },
  required: ["playing", "activeStep", "state"],
};

export const TRANSPORT_OUTPUT_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    playing: { type: "boolean" },
    bpm: { type: "number" },
    completedBars: { type: "number" },
    aborted: { type: "boolean" },
  },
  required: ["playing", "bpm"],
};

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException("Tool execution aborted", "AbortError");
  }
}

export function createRackSyncTools(): Record<string, SvelteSyncTool<RackState>> {
  return {
    set_bpm: {
      title: "Set Tempo & Swing",
      description:
        "Set the KR-16 sequencer tempo in BPM (60-180) and optional shuffle swing percentage (0-50).",
      inputSchema: {
        type: "object",
        properties: {
          bpm: { type: "number", minimum: 60, maximum: 180, description: "Tempo in beats per minute" },
          swing: {
            type: "number",
            minimum: 0,
            maximum: 50,
            description: "Optional swing amount (0-50%)",
          },
        },
        required: ["bpm"],
      },
      outputSchema: RACK_STATE_SCHEMA,
      reducer: (state, args, options) => {
        throwIfAborted(options?.signal);
        const rawBpm = Number(args.bpm);
        if (!Number.isFinite(rawBpm)) {
          throw new Error("bpm must be a finite number between 60 and 180");
        }
        const next = cloneRackState(state);
        next.bpm = Math.round(clamp(rawBpm, 60, 180));
        if (args.swing !== undefined) {
          const rawSwing = Number(args.swing);
          if (Number.isFinite(rawSwing)) {
            next.swing = Math.round(clamp(rawSwing, 0, 50));
          }
        }
        return next;
      },
    },

    tweak_synth: {
      title: "Tweak Bass Synthesizer",
      description:
        "Adjust the bass synthesizer oscillator waveform, lowpass filter cutoff (Hz), resonance (Q), and stereo delay wet mix.",
      inputSchema: {
        type: "object",
        properties: {
          waveform: {
            type: "string",
            enum: [...WAVEFORMS],
            description: "Oscillator waveform",
          },
          cutoff: {
            type: "number",
            minimum: 120,
            maximum: 6000,
            description: "Lowpass filter cutoff frequency in Hz",
          },
          resonance: {
            type: "number",
            minimum: 0.5,
            maximum: 20,
            description: "Filter resonance Q factor",
          },
          delayMix: {
            type: "number",
            minimum: 0,
            maximum: 0.6,
            description: "Stereo delay wet send level (0-0.6)",
          },
        },
      },
      outputSchema: RACK_STATE_SCHEMA,
      reducer: (state, args, options) => {
        throwIfAborted(options?.signal);
        const next = cloneRackState(state);
        if (typeof args.waveform === "string" && WAVEFORMS.includes(args.waveform as Waveform)) {
          next.synth.waveform = args.waveform as Waveform;
        }
        if (args.cutoff !== undefined) {
          const raw = Number(args.cutoff);
          if (Number.isFinite(raw)) {
            next.synth.cutoff = Math.round(clamp(raw, 120, 6000));
          }
        }
        if (args.resonance !== undefined) {
          const raw = Number(args.resonance);
          if (Number.isFinite(raw)) {
            next.synth.resonance = Number(clamp(raw, 0.5, 20).toFixed(1));
          }
        }
        if (args.delayMix !== undefined) {
          const raw = Number(args.delayMix);
          if (Number.isFinite(raw)) {
            next.synth.delayMix = Number(clamp(raw, 0, 0.6).toFixed(2));
          }
        }
        return next;
      },
    },

    set_step: {
      title: "Set Sequencer Step",
      description:
        "Activate, deactivate, or edit a single step (0-15) on a track (kick, snare, hat, or bass). For bass steps, pass note (e.g. 'C2', 'F2') or active: false.",
      inputSchema: {
        type: "object",
        properties: {
          track: { type: "string", enum: [...TRACKS], description: "Target track" },
          step: { type: "integer", minimum: 0, maximum: 15, description: "0-indexed step (0-15)" },
          active: { type: "boolean", description: "Whether the step is active" },
          note: {
            type: "string",
            description: "Pitch for bass track (e.g. 'C2', 'D#2', 'G2')",
          },
        },
        required: ["track", "step"],
      },
      outputSchema: RACK_STATE_SCHEMA,
      reducer: (state, args, options) => {
        throwIfAborted(options?.signal);
        const track = String(args.track) as TrackName;
        if (!TRACKS.includes(track)) {
          throw new Error(`Unsupported track "${track}". Expected one of: ${TRACKS.join(", ")}`);
        }
        const step = Math.trunc(Number(args.step));
        if (!Number.isInteger(step) || step < 0 || step > 15) {
          throw new Error("step must be an integer between 0 and 15");
        }

        const next = cloneRackState(state);
        next.preset = "custom";

        if (track === "bass") {
          if (args.active === false) {
            next.steps.bass[step] = null;
          } else if (typeof args.note === "string") {
            const normalized = normalizeNote(args.note);
            if (!normalized) {
              throw new Error(`Invalid note "${args.note}". Use scientific pitch like C2, D#2, G2.`);
            }
            next.steps.bass[step] = normalized;
          } else if (args.active === true) {
            next.steps.bass[step] = next.steps.bass[step] ?? "C2";
          } else {
            next.steps.bass[step] = next.steps.bass[step] ? null : "C2";
          }
        } else {
          const drumTrack = track as DrumTrackName;
          const current = next.steps[drumTrack][step];
          next.steps[drumTrack][step] =
            typeof args.active === "boolean" ? args.active : !current;
        }

        return next;
      },
    },

    load_preset: {
      title: "Load Factory Preset",
      description:
        "Replace the current pattern and synth patch with a factory preset (berlin-acid, detroit-minimal, ambient-pulse, or clear).",
      annotations: {
        consequentialHint: true,
      },
      inputSchema: {
        type: "object",
        properties: {
          preset: {
            type: "string",
            enum: PRESET_IDS,
            description: "Factory preset identifier",
          },
        },
        required: ["preset"],
      },
      outputSchema: RACK_STATE_SCHEMA,
      reducer: (_state, args, options) => {
        throwIfAborted(options?.signal);
        const id = String(args.preset) as PresetId;
        if (!PRESET_IDS.includes(id)) {
          throw new Error(`Unknown preset "${id}". Choose one of: ${PRESET_IDS.join(", ")}`);
        }
        return getPresetState(id);
      },
    },

    set_bassline: {
      title: "Program 16-Step Bassline",
      description:
        "Replace all 16 steps of the bass synthesizer track at once. Pass an array of 16 note names (e.g. 'C2', 'D#2', 'G2') or null for rests.",
      inputSchema: {
        type: "object",
        properties: {
          notes: {
            type: "array",
            minItems: 16,
            maxItems: 16,
            items: {
              anyOf: [{ type: "string" }, { type: "null" }],
            },
            description: "16-step sequence of note strings or null rests",
          },
        },
        required: ["notes"],
      },
      outputSchema: RACK_STATE_SCHEMA,
      reducer: (state, args, options) => {
        throwIfAborted(options?.signal);
        if (!Array.isArray(args.notes) || args.notes.length !== 16) {
          throw new Error("notes must be an array of exactly 16 items (note string or null)");
        }
        const parsed: (string | null)[] = args.notes.map((entry, index) => {
          if (entry === null || entry === "" || entry === "-") return null;
          const normalized = normalizeNote(String(entry));
          if (!normalized) {
            throw new Error(`Invalid note at step ${index}: "${String(entry)}"`);
          }
          return normalized;
        });

        const next = cloneRackState(state);
        next.preset = "custom";
        next.steps.bass = parsed;
        return next;
      },
    },
  };
}
