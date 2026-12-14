const SEMITONES: Record<string, number> = {
  C: 0,
  "C#": 1,
  DB: 1,
  D: 2,
  "D#": 3,
  EB: 3,
  E: 4,
  F: 5,
  "F#": 6,
  GB: 6,
  G: 7,
  "G#": 8,
  AB: 8,
  A: 9,
  "A#": 10,
  BB: 10,
  B: 11,
};

const CANONICAL_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;

export const BASS_PALETTE = [
  "C2",
  "D#2",
  "F2",
  "G2",
  "A#2",
  "C3",
  "D#3",
  "G3",
] as const;

/**
 * Normalize a note string like "c#2", "Eb2", or "G2" into canonical sharp notation (e.g. "C#2", "D#2", "G2").
 * Returns null if invalid or out of supported octave range (1..4).
 */
export function normalizeNote(input: string): string | null {
  const match = /^\s*([A-Ga-g])([#bB]?)\s*([1-4])\s*$/.exec(input);
  if (!match) return null;
  const letter = match[1].toUpperCase();
  const accidental = match[2] === "#" ? "#" : match[2].toUpperCase();
  const octave = Number(match[3]);
  const semitone = SEMITONES[`${letter}${accidental}`];
  if (semitone === undefined) return null;
  return `${CANONICAL_NAMES[semitone]}${octave}`;
}

/**
 * Convert a canonical note name (e.g. "C2", "A2") to frequency in Hz (A4 = 440 Hz).
 */
export function noteToFrequency(note: string): number {
  const normalized = normalizeNote(note);
  if (!normalized) return 65.41; // C2 fallback
  const match = /^([A-G]#?)([1-4])$/.exec(normalized);
  if (!match) return 65.41;
  const semitone = SEMITONES[match[1]] ?? 0;
  const octave = Number(match[2]);
  const midi = (octave + 1) * 12 + semitone;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Cycle to the next note in the bass palette for interactive pitch editing.
 */
export function nextBassNote(current: string | null): string {
  if (!current) return BASS_PALETTE[0];
  const idx = BASS_PALETTE.indexOf(current as (typeof BASS_PALETTE)[number]);
  if (idx === -1) return BASS_PALETTE[0];
  return BASS_PALETTE[(idx + 1) % BASS_PALETTE.length];
}
