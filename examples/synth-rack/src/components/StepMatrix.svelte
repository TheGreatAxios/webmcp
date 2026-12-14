<script lang="ts">
  import type { DrumTrackName, RackState } from "../audio/presets.ts";

  interface Props {
    steps: RackState["steps"];
    activeStep: number;
    playing: boolean;
    onToggleDrum: (track: DrumTrackName, step: number) => void;
    onCycleBass: (step: number, clear?: boolean) => void;
  }

  let { steps, activeStep, playing, onToggleDrum, onCycleBass }: Props = $props();

  const DRUM_TRACKS: { id: DrumTrackName; label: string; code: string }[] = [
    { id: "kick", label: "KICK", code: "BD" },
    { id: "snare", label: "SNARE", code: "SD" },
    { id: "hat", label: "HAT", code: "CH" },
  ];

  const STEP_INDICES = Array.from({ length: 16 }, (_, i) => i);
</script>

<section class="matrix" aria-label="16-step sequencer">
  <div class="matrix-header">
    <div class="track-corner">SEQ 16</div>
    <div class="step-numbers">
      {#each STEP_INDICES as idx (idx)}
        <div
          class="step-num"
          class:step-num--beat={idx % 4 === 0}
          class:step-num--playhead={playing && activeStep === idx}
        >
          <span class="playhead-pip"></span>
          <span>{String(idx + 1).padStart(2, "0")}</span>
        </div>
      {/each}
    </div>
  </div>

  {#each DRUM_TRACKS as track (track.id)}
    <div class="matrix-row" data-track={track.id}>
      <div class="track-label">
        <span class="track-name">{track.label}</span>
        <span class="track-code">{track.code}</span>
      </div>
      <div class="step-row">
        {#each STEP_INDICES as idx (idx)}
          {@const active = steps[track.id][idx]}
          {@const isPlayhead = playing && activeStep === idx}
          <button
            type="button"
            class="keycap"
            class:keycap--alt={Math.floor(idx / 4) % 2 === 1}
            class:keycap--active={active}
            class:keycap--playhead={isPlayhead}
            aria-pressed={active}
            aria-label="{track.label} step {idx + 1}"
            data-testid="step-{track.id}-{idx}"
            onclick={() => onToggleDrum(track.id, idx)}
          >
            <span class="led-pip"></span>
          </button>
        {/each}
      </div>
    </div>
  {/each}

  <div class="matrix-row matrix-row--bass" data-track="bass">
    <div class="track-label">
      <span class="track-name">BASS</span>
      <span class="track-code">SYN</span>
    </div>
    <div class="step-row">
      {#each STEP_INDICES as idx (idx)}
        {@const note = steps.bass[idx]}
        {@const active = note !== null}
        {@const isPlayhead = playing && activeStep === idx}
        <button
          type="button"
          class="keycap keycap--bass"
          class:keycap--alt={Math.floor(idx / 4) % 2 === 1}
          class:keycap--active={active}
          class:keycap--playhead={isPlayhead}
          aria-pressed={active}
          aria-label="BASS step {idx + 1} {note ?? 'rest'}"
          title={active ? `${note} (click to pitch, right-click to clear)` : "Click to add note"}
          data-testid="step-bass-{idx}"
          onclick={(e) => onCycleBass(idx, e.shiftKey)}
          oncontextmenu={(e) => {
            e.preventDefault();
            onCycleBass(idx, true);
          }}
        >
          <span class="led-pip led-pip--amber"></span>
          <span class="note-label">{note ?? "—"}</span>
        </button>
      {/each}
    </div>
  </div>
</section>

<style>
  .matrix {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .matrix-header,
  .matrix-row {
    display: grid;
    grid-template-columns: 74px 1fr;
    align-items: center;
    gap: 12px;
  }

  .track-corner {
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.1em;
    color: #6b6a66;
    text-transform: uppercase;
  }

  .step-numbers,
  .step-row {
    display: grid;
    grid-template-columns: repeat(16, minmax(0, 1fr));
    gap: 5px;
  }

  .step-num {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 10px;
    color: #7c7a74;
    user-select: none;
  }

  .step-num--beat {
    color: #242527;
    font-weight: 600;
  }

  .playhead-pip {
    width: 6px;
    height: 3px;
    border-radius: 1px;
    background: #c7c4bc;
    transition: background-color 60ms ease, box-shadow 60ms ease;
  }

  .step-num--playhead .playhead-pip {
    background: #d94126;
    box-shadow: 0 0 6px rgba(217, 65, 38, 0.85);
  }

  .step-num--playhead {
    color: #d94126;
  }

  .track-label {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding-right: 4px;
  }

  .track-name {
    font-family: "Space Grotesk", system-ui, sans-serif;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: #232426;
  }

  .track-code {
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 9px;
    color: #7c7a74;
  }

  .keycap {
    position: relative;
    height: 36px;
    border-radius: 4px;
    border: 1px solid #c3c0b7;
    background: linear-gradient(180deg, #f4f2ec 0%, #e5e2da 100%);
    box-shadow:
      0 2px 0 #b4b1a8,
      inset 0 1px 0 rgba(255, 255, 255, 0.8);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 4px 2px;
    cursor: pointer;
    transition:
      transform 55ms ease,
      box-shadow 55ms ease,
      border-color 90ms ease,
      background 90ms ease;
  }

  .keycap--alt {
    background: linear-gradient(180deg, #e7e4dc 0%, #d9d6cd 100%);
    border-color: #bab7ae;
  }

  .keycap--bass {
    height: 46px;
  }

  .keycap:hover {
    border-color: #8c8a83;
  }

  .keycap:active {
    transform: translateY(1.5px);
    box-shadow:
      0 0.5px 0 #b4b1a8,
      inset 0 1px 2px rgba(0, 0, 0, 0.12);
  }

  .keycap--active {
    border-color: #a69f95;
  }

  .keycap--playhead {
    border-color: #d94126;
    box-shadow:
      0 2px 0 #b4b1a8,
      0 0 0 1px rgba(217, 65, 38, 0.35),
      inset 0 1px 0 rgba(255, 255, 255, 0.85);
  }

  .led-pip {
    width: 10px;
    height: 4px;
    border-radius: 2px;
    background: #b8b5ad;
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.32);
    transition: background-color 80ms ease, box-shadow 80ms ease;
  }

  .keycap--active .led-pip {
    background: #d94126;
    box-shadow:
      0 0 7px rgba(217, 65, 38, 0.72),
      inset 0 0.5px 1px rgba(255, 220, 210, 0.7);
  }

  .keycap--active .led-pip--amber {
    background: #f2a93b;
    box-shadow:
      0 0 7px rgba(242, 169, 59, 0.78),
      inset 0 0.5px 1px rgba(255, 245, 220, 0.8);
  }

  .note-label {
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 10px;
    font-weight: 500;
    line-height: 1;
    color: #9b9890;
    letter-spacing: -0.02em;
  }

  .keycap--active .note-label {
    color: #202124;
    font-weight: 600;
  }

  @media (max-width: 780px) {
    .matrix-header,
    .matrix-row {
      grid-template-columns: 52px 1fr;
      gap: 8px;
    }

    .track-code {
      display: none;
    }

    .step-numbers,
    .step-row {
      gap: 3px;
    }

    .note-label {
      font-size: 9px;
    }
  }
</style>
