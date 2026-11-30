<script lang="ts">
  import { onDestroy } from "svelte";
  import {
    createWebMCPProvider,
    experimental_useWebMCPSync,
    useWebMCPTool,
  } from "@thegreataxios/webmcp-svelte";
  import { SynthRackEngine } from "./audio/engine.ts";
  import { nextBassNote } from "./audio/notes.ts";
  import {
    cloneRackState,
    getPresetState,
    PRESET_LIST,
    type DrumTrackName,
    type PresetId,
    type RackState,
    type Waveform,
  } from "./audio/presets.ts";
  import {
    createRackSyncTools,
    RACK_SNAPSHOT_SCHEMA,
    TRANSPORT_OUTPUT_SCHEMA,
  } from "./lib/rack-tools.ts";
  import Oscilloscope from "./components/Oscilloscope.svelte";
  import StepMatrix from "./components/StepMatrix.svelte";

  const WAVEFORM_OPTIONS: { id: Waveform; label: string }[] = [
    { id: "sawtooth", label: "SAW" },
    { id: "square", label: "SQR" },
    { id: "triangle", label: "TRI" },
    { id: "sine", label: "SIN" },
  ];

  // 1. Initialize WebMCP context (installs polyfill if native document.modelContext is absent)
  const webmcp = createWebMCPProvider({
    name: "klangwerk-kr16",
    version: "1.0.0",
  });

  // 2. Reactive WebMCP-synced sequencer & synth state (5 tools)
  const syncTools = createRackSyncTools();
  const sync = experimental_useWebMCPSync<RackState>({
    initial: getPresetState("berlin-acid"),
    tools: syncTools,
  });
  const rackState = sync.state;

  // 3. Transport & hardware runtime state (Svelte 5 runes)
  let playing = $state(false);
  let activeStep = $state(-1);
  let analyser = $state<AnalyserNode | null>(null);
  let mcpStatus = $state<{ label: string; kind: "idle" | "active" | "cancel" }>({
    label: "WEBMCP READY",
    kind: "idle",
  });

  const engine = new SynthRackEngine(getPresetState("berlin-acid"), (step) => {
    activeStep = step;
  });

  async function startPlayback(): Promise<void> {
    await engine.start();
    analyser = engine.getAnalyser();
    playing = engine.isPlaying;
  }

  function stopPlayback(): void {
    engine.stop();
    playing = false;
    activeStep = -1;
  }

  async function toggleTransport(): Promise<void> {
    if (playing) {
      stopPlayback();
    } else {
      await startPlayback();
    }
  }

  // 4. Direct WebMCP tools (3 tools -> 8 total)
  useWebMCPTool({
    name: "get_rack_state",
    title: "Read KR-16 Rack State",
    description:
      "Return the current KR-16 synthesizer parameters, 16-step pattern matrix, transport status, and active playhead step.",
    annotations: {
      readOnlyHint: true,
    },
    outputSchema: RACK_SNAPSHOT_SCHEMA,
    handler: () => ({
      playing,
      activeStep,
      state: cloneRackState($rackState),
    }),
  });

  useWebMCPTool({
    name: "play_transport",
    title: "Start Sequencer Playback",
    description:
      "Start the KR-16 sequencer transport. Optionally pass bars (1-16) to play for a fixed number of bars and stop automatically; supports AbortSignal cancellation.",
    inputSchema: {
      type: "object",
      properties: {
        bars: {
          type: "integer",
          minimum: 1,
          maximum: 16,
          description: "Optional number of 16-step bars to play before stopping automatically",
        },
      },
    },
    outputSchema: TRANSPORT_OUTPUT_SCHEMA,
    handler: async (args, options) => {
      const signal = options?.signal;
      if (signal?.aborted) {
        throw new DOMException("Playback aborted", "AbortError");
      }

      await startPlayback();
      const rawBars = args.bars !== undefined ? Math.trunc(Number(args.bars)) : undefined;

      if (rawBars !== undefined && Number.isInteger(rawBars) && rawBars >= 1 && rawBars <= 16) {
        const barDurationMs = (60 / $rackState.bpm) * 4 * 1000;
        const totalMs = Math.round(barDurationMs * rawBars);

        const aborted = await new Promise<boolean>((resolve) => {
          const onAbort = () => {
            window.clearTimeout(timer);
            stopPlayback();
            resolve(true);
          };
          const timer = window.setTimeout(() => {
            signal?.removeEventListener("abort", onAbort);
            stopPlayback();
            resolve(false);
          }, totalMs);
          signal?.addEventListener("abort", onAbort, { once: true });
        });

        return {
          playing: false,
          bpm: $rackState.bpm,
          completedBars: aborted ? 0 : rawBars,
          aborted,
        };
      }

      if (signal) {
        signal.addEventListener(
          "abort",
          () => {
            stopPlayback();
          },
          { once: true },
        );
      }

      return {
        playing,
        bpm: $rackState.bpm,
        aborted: false,
      };
    },
  });

  useWebMCPTool({
    name: "stop_transport",
    title: "Stop Sequencer Playback",
    description: "Stop the KR-16 sequencer transport immediately and reset the playhead.",
    outputSchema: TRANSPORT_OUTPUT_SCHEMA,
    handler: (_args, options) => {
      if (options?.signal?.aborted) {
        throw new DOMException("Stop transport aborted", "AbortError");
      }
      stopPlayback();
      return {
        playing: false,
        bpm: $rackState.bpm,
        aborted: false,
      };
    },
  });

  const TOTAL_TOOL_COUNT = Object.keys(syncTools).length + 3;

  // Keep Web Audio engine synchronized with reactive state from both UI and WebMCP tool calls
  $effect(() => {
    engine.updateState($rackState);
  });

  // Reflect W3C WebMCP toolactivated / toolcancel events subtly on the OLED status line
  $effect(() => {
    const mc = typeof document !== "undefined" ? document.modelContext : undefined;
    if (!mc || typeof mc.addEventListener !== "function") return;

    let resetTimer: number | null = null;
    const flash = (label: string, kind: "active" | "cancel") => {
      mcpStatus = { label, kind };
      if (resetTimer !== null) window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        mcpStatus = { label: "WEBMCP READY", kind: "idle" };
        resetTimer = null;
      }, 2200);
    };

    const onActivated = (ev: Event) => {
      const name = (ev as Event & { toolName?: string }).toolName ?? "TOOL";
      flash(`TX · ${name.toUpperCase()}`, "active");
    };

    const onCancel = (ev: Event) => {
      const name = (ev as Event & { toolName?: string }).toolName ?? "TOOL";
      flash(`ABORT · ${name.toUpperCase()}`, "cancel");
    };

    mc.addEventListener("toolactivated", onActivated);
    mc.addEventListener("toolcancel", onCancel);

    return () => {
      if (resetTimer !== null) window.clearTimeout(resetTimer);
      mc.removeEventListener("toolactivated", onActivated);
      mc.removeEventListener("toolcancel", onCancel);
    };
  });

  onDestroy(() => {
    engine.dispose();
  });

  // Local tactile UI handlers
  function selectPreset(id: PresetId): void {
    sync.set(getPresetState(id));
  }

  function updateBpm(val: number): void {
    sync.update((prev) => {
      const next = cloneRackState(prev);
      next.bpm = Math.round(val);
      return next;
    });
  }

  function updateSwing(val: number): void {
    sync.update((prev) => {
      const next = cloneRackState(prev);
      next.swing = Math.round(val);
      return next;
    });
  }

  function setWaveform(waveform: Waveform): void {
    sync.update((prev) => {
      const next = cloneRackState(prev);
      next.synth.waveform = waveform;
      return next;
    });
  }

  function updateCutoff(val: number): void {
    sync.update((prev) => {
      const next = cloneRackState(prev);
      next.synth.cutoff = Math.round(val);
      return next;
    });
  }

  function updateResonance(val: number): void {
    sync.update((prev) => {
      const next = cloneRackState(prev);
      next.synth.resonance = Number(val.toFixed(1));
      return next;
    });
  }

  function updateDelayMix(val: number): void {
    sync.update((prev) => {
      const next = cloneRackState(prev);
      next.synth.delayMix = Number(val.toFixed(2));
      return next;
    });
  }

  function handleToggleDrum(track: DrumTrackName, step: number): void {
    sync.update((prev) => {
      const next = cloneRackState(prev);
      next.preset = "custom";
      next.steps[track][step] = !next.steps[track][step];
      return next;
    });
  }

  function handleCycleBass(step: number, clear = false): void {
    sync.update((prev) => {
      const next = cloneRackState(prev);
      next.preset = "custom";
      next.steps.bass[step] = clear ? null : nextBassNote(next.steps.bass[step]);
      return next;
    });
  }
</script>

<main class="studio-desk">
  <article class="chassis" aria-label="Klangwerk KR-16 Synthesizer and Sequencer">
    <!-- Top faceplate header -->
    <header class="faceplate-top">
      <div class="brand-block">
        <div class="speaker-grille" aria-hidden="true">
          {#each Array.from({ length: 18 }) as _, i (i)}
            <span class="grille-hole"></span>
          {/each}
        </div>
        <div class="brand-text">
          <span class="brand-name">KLANGWERK</span>
          <span class="model-badge">KR-16</span>
        </div>
      </div>

      <div class="preset-bank" role="group" aria-label="Pattern presets">
        <span class="section-micro">MEMORY</span>
        <div class="preset-buttons">
          {#each PRESET_LIST as preset (preset.id)}
            <button
              type="button"
              class="hw-btn"
              class:hw-btn--selected={$rackState.preset === preset.id}
              data-testid="preset-{preset.id}"
              onclick={() => selectPreset(preset.id)}
            >
              <span class="hw-btn-led"></span>
              <span>{preset.shortLabel}</span>
            </button>
          {/each}
        </div>
      </div>
    </header>

    <div class="groove"></div>

    <!-- Display + Transport & Clock -->
    <section class="upper-deck">
      <Oscilloscope
        {analyser}
        {playing}
        {activeStep}
        rack={$rackState}
        {mcpStatus}
      />

      <div class="transport-panel">
        <button
          type="button"
          class="transport-btn"
          class:transport-btn--playing={playing}
          data-testid="transport-toggle"
          onclick={toggleTransport}
        >
          <span class="transport-glyph" aria-hidden="true">
            {#if playing}
              <span class="stop-square"></span>
            {:else}
              <span class="play-triangle"></span>
            {/if}
          </span>
          <span class="transport-label">{playing ? "STOP" : "PLAY"}</span>
        </button>

        <div class="clock-sliders">
          <label class="fader-control">
            <div class="fader-head">
              <span class="fader-name">TEMPO</span>
              <span class="fader-readout" data-testid="bpm-readout">{$rackState.bpm}</span>
            </div>
            <input
              type="range"
              class="hw-range"
              min="60"
              max="180"
              step="1"
              value={$rackState.bpm}
              aria-label="Tempo BPM"
              oninput={(e) => updateBpm(Number(e.currentTarget.value))}
            />
          </label>

          <label class="fader-control">
            <div class="fader-head">
              <span class="fader-name">SWING</span>
              <span class="fader-readout" data-testid="swing-readout">{$rackState.swing}%</span>
            </div>
            <input
              type="range"
              class="hw-range"
              min="0"
              max="50"
              step="1"
              value={$rackState.swing}
              aria-label="Swing percentage"
              oninput={(e) => updateSwing(Number(e.currentTarget.value))}
            />
          </label>
        </div>
      </div>
    </section>

    <div class="groove"></div>

    <!-- Bass Synthesizer Parameter Strip -->
    <section class="synth-strip" aria-label="Bass synthesizer controls">
      <div class="wave-bank">
        <span class="fader-name">OSC WAVE</span>
        <div class="wave-buttons" role="group" aria-label="Oscillator waveform">
          {#each WAVEFORM_OPTIONS as opt (opt.id)}
            <button
              type="button"
              class="hw-btn hw-btn--compact"
              class:hw-btn--selected={$rackState.synth.waveform === opt.id}
              data-testid="wave-{opt.id}"
              onclick={() => setWaveform(opt.id)}
            >
              <span class="hw-btn-led"></span>
              <span>{opt.label}</span>
            </button>
          {/each}
        </div>
      </div>

      <label class="fader-control">
        <div class="fader-head">
          <span class="fader-name">CUTOFF</span>
          <span class="fader-readout" data-testid="cutoff-readout">{$rackState.synth.cutoff} Hz</span>
        </div>
        <input
          type="range"
          class="hw-range"
          min="120"
          max="6000"
          step="10"
          value={$rackState.synth.cutoff}
          aria-label="Filter cutoff frequency"
          oninput={(e) => updateCutoff(Number(e.currentTarget.value))}
        />
      </label>

      <label class="fader-control">
        <div class="fader-head">
          <span class="fader-name">RESONANCE</span>
          <span class="fader-readout" data-testid="resonance-readout">Q {$rackState.synth.resonance.toFixed(1)}</span>
        </div>
        <input
          type="range"
          class="hw-range"
          min="0.5"
          max="20"
          step="0.1"
          value={$rackState.synth.resonance}
          aria-label="Filter resonance"
          oninput={(e) => updateResonance(Number(e.currentTarget.value))}
        />
      </label>

      <label class="fader-control">
        <div class="fader-head">
          <span class="fader-name">DELAY</span>
          <span class="fader-readout" data-testid="delay-readout">{Math.round($rackState.synth.delayMix * 100)}%</span>
        </div>
        <input
          type="range"
          class="hw-range"
          min="0"
          max="0.6"
          step="0.01"
          value={$rackState.synth.delayMix}
          aria-label="Stereo delay mix"
          oninput={(e) => updateDelayMix(Number(e.currentTarget.value))}
        />
      </label>
    </section>

    <div class="groove"></div>

    <!-- 4x16 Tactile Step Sequencer -->
    <StepMatrix
      steps={$rackState.steps}
      {activeStep}
      {playing}
      onToggleDrum={handleToggleDrum}
      onCycleBass={handleCycleBass}
    />

    <!-- Minimal Hardware Chassis Footer -->
    <footer class="chassis-footer">
      <div class="footer-left">
        <span class="screw" aria-hidden="true"></span>
        <span>KLANGWERK AUDIO · MODEL KR-16</span>
      </div>
      <div class="footer-right" data-testid="webmcp-footer">
        <span class="status-led" class:status-led--on={webmcp.available}></span>
        <span>WEBMCP · {TOTAL_TOOL_COUNT} TOOLS</span>
        <span class="screw" aria-hidden="true"></span>
      </div>
    </footer>
  </article>
</main>

<style>
  .studio-desk {
    width: 100%;
    max-width: 1060px;
    margin: 0 auto;
  }

  .chassis {
    position: relative;
    background:
      repeating-linear-gradient(
        90deg,
        rgba(255, 255, 255, 0.03) 0px,
        rgba(255, 255, 255, 0.03) 1px,
        transparent 1px,
        transparent 3px
      ),
      linear-gradient(180deg, #eceae4 0%, #e7e5df 48%, #dfdcd5 100%);
    border-radius: 12px;
    border: 1px solid #f4f2ec;
    padding: 20px 24px 16px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    box-shadow:
      0 26px 60px rgba(0, 0, 0, 0.56),
      0 6px 18px rgba(0, 0, 0, 0.36),
      inset 0 1px 0 rgba(255, 255, 255, 0.85),
      inset 0 -2px 0 rgba(0, 0, 0, 0.12);
  }

  .groove {
    height: 1px;
    background: #cbc8bf;
    box-shadow: 0 1px 0 rgba(255, 255, 255, 0.65);
  }

  .faceplate-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }

  .brand-block {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .speaker-grille {
    display: grid;
    grid-template-columns: repeat(6, 4px);
    grid-template-rows: repeat(3, 4px);
    gap: 3px;
  }

  .grille-hole {
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: #404145;
    box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.7), 0 0.5px 0 rgba(255, 255, 255, 0.6);
  }

  .brand-text {
    display: flex;
    align-items: baseline;
    gap: 9px;
  }

  .brand-name {
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.18em;
    color: #1f2022;
  }

  .model-badge {
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.08em;
    padding: 2px 6px;
    border-radius: 3px;
    background: #232426;
    color: #e7e5df;
  }

  .preset-bank {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .section-micro {
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.1em;
    color: #706e68;
  }

  .preset-buttons,
  .wave-buttons {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .hw-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 30px;
    padding: 0 10px;
    border-radius: 4px;
    border: 1px solid #bfbcb3;
    background: linear-gradient(180deg, #f3f1eb 0%, #e3e0d8 100%);
    box-shadow:
      0 2px 0 #b1aea5,
      inset 0 1px 0 rgba(255, 255, 255, 0.8);
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.06em;
    color: #2c2d30;
    cursor: pointer;
    transition: transform 55ms ease, box-shadow 55ms ease, border-color 90ms ease;
  }

  .hw-btn--compact {
    height: 28px;
    padding: 0 9px;
  }

  .hw-btn:hover {
    border-color: #8f8c84;
  }

  .hw-btn:active {
    transform: translateY(1.5px);
    box-shadow: 0 0.5px 0 #b1aea5;
  }

  .hw-btn-led {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: #b5b2a9;
    box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.35);
  }

  .hw-btn--selected {
    border-color: #9e9a91;
    background: linear-gradient(180deg, #eae7df 0%, #dcd8cf 100%);
    color: #161719;
  }

  .hw-btn--selected .hw-btn-led {
    background: #d94126;
    box-shadow: 0 0 6px rgba(217, 65, 38, 0.75);
  }

  .upper-deck {
    display: grid;
    grid-template-columns: minmax(0, 1.65fr) minmax(250px, 1fr);
    gap: 18px;
    align-items: stretch;
  }

  .transport-panel {
    display: grid;
    grid-template-columns: 96px 1fr;
    gap: 14px;
    align-items: center;
    background: rgba(0, 0, 0, 0.035);
    border: 1px solid #d1cec6;
    border-radius: 6px;
    padding: 12px 14px;
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.05);
  }

  .transport-btn {
    height: 92px;
    border-radius: 6px;
    border: 1px solid #b8331c;
    background: linear-gradient(180deg, #e24c32 0%, #d94126 60%, #c6371e 100%);
    box-shadow:
      0 3px 0 #8d2412,
      inset 0 1px 0 rgba(255, 255, 255, 0.32);
    color: #fdfbf7;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    cursor: pointer;
    transition: transform 60ms ease, box-shadow 60ms ease, filter 100ms ease;
  }

  .transport-btn:hover {
    filter: brightness(1.04);
  }

  .transport-btn:active {
    transform: translateY(2px);
    box-shadow: 0 1px 0 #8d2412;
  }

  .transport-btn--playing {
    background: linear-gradient(180deg, #2d2f33 0%, #1f2124 100%);
    border-color: #151618;
    box-shadow:
      0 3px 0 #0e0f10,
      inset 0 1px 0 rgba(255, 255, 255, 0.14);
  }

  .transport-glyph {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
  }

  .play-triangle {
    width: 0;
    height: 0;
    border-left: 13px solid #fdfbf7;
    border-top: 8px solid transparent;
    border-bottom: 8px solid transparent;
    margin-left: 3px;
  }

  .stop-square {
    width: 12px;
    height: 12px;
    border-radius: 1.5px;
    background: #d94126;
    box-shadow: 0 0 8px rgba(217, 65, 38, 0.7);
  }

  .transport-label {
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.12em;
  }

  .clock-sliders {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .synth-strip {
    display: grid;
    grid-template-columns: auto repeat(3, minmax(0, 1fr));
    gap: 18px;
    align-items: center;
  }

  .wave-bank {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .fader-control {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .fader-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }

  .fader-name {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: #555450;
  }

  .fader-readout {
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 11px;
    font-weight: 600;
    color: #1f2022;
  }

  .hw-range {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 6px;
    border-radius: 3px;
    background: #2b2c2f;
    box-shadow:
      inset 0 1px 2px rgba(0, 0, 0, 0.65),
      0 1px 0 rgba(255, 255, 255, 0.7);
    cursor: pointer;
    margin: 6px 0;
  }

  .hw-range::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 16px;
    height: 22px;
    border-radius: 3px;
    background: linear-gradient(180deg, #f8f6f0 0%, #dad7ce 100%);
    border: 1px solid #96938b;
    box-shadow:
      0 2px 3px rgba(0, 0, 0, 0.35),
      inset 0 1px 0 rgba(255, 255, 255, 0.9);
    background-image:
      linear-gradient(
        90deg,
        transparent 44%,
        #d94126 44%,
        #d94126 56%,
        transparent 56%
      ),
      linear-gradient(180deg, #f8f6f0 0%, #dad7ce 100%);
  }

  .hw-range::-moz-range-thumb {
    width: 16px;
    height: 22px;
    border-radius: 3px;
    background: #eae7df;
    border: 1px solid #96938b;
    box-shadow: 0 2px 3px rgba(0, 0, 0, 0.35);
  }

  .chassis-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 6px;
    border-top: 1px solid #cbc8bf;
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 10px;
    letter-spacing: 0.1em;
    color: #6b6963;
  }

  .footer-left,
  .footer-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .status-led {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #9f9c94;
  }

  .status-led--on {
    background: #d94126;
    box-shadow: 0 0 6px rgba(217, 65, 38, 0.65);
  }

  .screw {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 35%, #d6d3cb 0%, #a5a299 100%);
    border: 1px solid #8c8980;
    box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.65);
    position: relative;
  }

  .screw::after {
    content: "";
    position: absolute;
    left: 2px;
    right: 2px;
    top: 3.5px;
    height: 1px;
    background: #67655e;
    transform: rotate(-30deg);
  }

  @media (max-width: 860px) {
    .upper-deck {
      grid-template-columns: 1fr;
    }

    .synth-strip {
      grid-template-columns: 1fr;
    }
  }
</style>
