<script lang="ts">
  import type { RackState } from "../audio/presets.ts";

  interface Props {
    analyser: AnalyserNode | null;
    playing: boolean;
    activeStep: number;
    rack: RackState;
    mcpStatus: { label: string; kind: "idle" | "active" | "cancel" };
  }

  let { analyser, playing, activeStep, rack, mcpStatus }: Props = $props();
  let canvasEl: HTMLCanvasElement | undefined = $state();

  const WAVE_SHORT: Record<RackState["synth"]["waveform"], string> = {
    sawtooth: "SAW",
    square: "SQR",
    triangle: "TRI",
    sine: "SIN",
  };

  const presetLabel = $derived(
    rack.preset === "custom"
      ? "CUSTOM"
      : rack.preset.replace("-", " ").toUpperCase(),
  );

  const stepReadout = $derived(
    playing && activeStep >= 0
      ? `${String(activeStep + 1).padStart(2, "0")}/16`
      : "--/16",
  );

  $effect(() => {
    const canvas = canvasEl;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const data = new Uint8Array(analyser?.fftSize ?? 1024);

    const draw = (now: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width));
      const height = Math.max(1, Math.round(rect.height));

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep OLED background
      ctx.fillStyle = "#111314";
      ctx.fillRect(0, 0, width, height);

      // Graticule grid
      ctx.strokeStyle = "rgba(242, 169, 59, 0.09)";
      ctx.lineWidth = 1;
      const cols = 8;
      const rows = 4;
      for (let c = 1; c < cols; c++) {
        const x = Math.round((width / cols) * c) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let r = 1; r < rows; r++) {
        const y = Math.round((height / rows) * r) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Center axis crosshair ticks
      const midY = height / 2;
      ctx.strokeStyle = "rgba(242, 169, 59, 0.18)";
      ctx.beginPath();
      ctx.moveTo(0, midY + 0.5);
      ctx.lineTo(width, midY + 0.5);
      ctx.stroke();

      // Waveform trace
      let hasSignal = false;
      if (playing && analyser) {
        analyser.getByteTimeDomainData(data);
        for (let i = 0; i < data.length; i += 8) {
          if (Math.abs(data[i] - 128) > 1) {
            hasSignal = true;
            break;
          }
        }
      }

      // Phosphor glow pass
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const renderTrace = (strokeStyle: string, lineWidth: number) => {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
        ctx.beginPath();

        if (hasSignal && analyser) {
          const sliceWidth = width / data.length;
          for (let i = 0; i < data.length; i++) {
            const norm = (data[i] - 128) / 128;
            const x = i * sliceWidth;
            const y = midY + norm * (height * 0.42);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
        } else {
          // Quiescent standby carrier line (subtle micro-ripple when playing without audio unlock)
          const amp = playing ? 2.2 : 0.6;
          const phase = now * 0.004;
          const points = 96;
          for (let i = 0; i <= points; i++) {
            const t = i / points;
            const x = t * width;
            const env = Math.sin(t * Math.PI);
            const y = midY + Math.sin(t * Math.PI * 6 + phase) * amp * env;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      };

      renderTrace("rgba(242, 169, 59, 0.28)", 4.5);
      renderTrace("#f2a93b", 1.75);

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  });
</script>

<section class="oled-bezel" aria-label="Oscilloscope display">
  <div class="oled-screen">
    <div class="oled-bar oled-bar--top">
      <div class="oled-group">
        <span class="oled-tag">{presetLabel}</span>
        <span class="oled-sep">·</span>
        <span class="oled-val">{WAVE_SHORT[rack.synth.waveform]}</span>
        <span class="oled-sep">·</span>
        <span class="oled-val">{rack.synth.cutoff}Hz</span>
        <span class="oled-sep">/</span>
        <span class="oled-val">Q{rack.synth.resonance.toFixed(1)}</span>
      </div>
      <div
        class="oled-status"
        class:oled-status--active={mcpStatus.kind === "active"}
        class:oled-status--cancel={mcpStatus.kind === "cancel"}
        data-testid="oled-status"
      >
        <span class="oled-dot"></span>
        <span>{mcpStatus.label}</span>
      </div>
    </div>

    <canvas bind:this={canvasEl} class="oled-canvas"></canvas>

    <div class="oled-bar oled-bar--bottom">
      <div class="oled-group">
        <span class="oled-metric" data-testid="oled-bpm">{rack.bpm} BPM</span>
        <span class="oled-sep">·</span>
        <span class="oled-dim">SWG {rack.swing}%</span>
        <span class="oled-sep">·</span>
        <span class="oled-dim">DLY {Math.round(rack.synth.delayMix * 100)}%</span>
      </div>
      <div class="oled-step" data-testid="oled-step">
        {playing ? "RUN" : "STOP"} · {stepReadout}
      </div>
    </div>
  </div>
</section>

<style>
  .oled-bezel {
    background: #1a1b1d;
    border-radius: 6px;
    padding: 5px;
    box-shadow:
      inset 0 2px 5px rgba(0, 0, 0, 0.7),
      0 1px 0 rgba(255, 255, 255, 0.65);
  }

  .oled-screen {
    position: relative;
    background: #111314;
    border-radius: 3px;
    border: 1px solid #26292c;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace;
    color: #f2a93b;
  }

  .oled-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 10px;
    font-size: 11px;
    line-height: 1;
    letter-spacing: 0.06em;
    z-index: 1;
  }

  .oled-bar--top {
    border-bottom: 1px solid rgba(242, 169, 59, 0.14);
  }

  .oled-bar--bottom {
    border-top: 1px solid rgba(242, 169, 59, 0.14);
  }

  .oled-group {
    display: flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
  }

  .oled-tag {
    font-weight: 600;
    color: #f7c36a;
  }

  .oled-val {
    color: rgba(242, 169, 59, 0.88);
  }

  .oled-metric {
    font-weight: 600;
    color: #f2a93b;
  }

  .oled-dim {
    color: rgba(242, 169, 59, 0.62);
  }

  .oled-sep {
    color: rgba(242, 169, 59, 0.34);
  }

  .oled-status {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: rgba(242, 169, 59, 0.64);
    font-weight: 500;
    transition: color 140ms ease;
  }

  .oled-status--active {
    color: #ffd07a;
  }

  .oled-status--cancel {
    color: #ff6b52;
  }

  .oled-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
    opacity: 0.85;
  }

  .oled-step {
    color: rgba(242, 169, 59, 0.85);
    font-weight: 500;
  }

  .oled-canvas {
    width: 100%;
    height: 92px;
    display: block;
  }
</style>
