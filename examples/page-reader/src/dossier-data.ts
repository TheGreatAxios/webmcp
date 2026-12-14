export type DossierTab = "overview" | "casts" | "acoustics" | "notes";

export type DepthZone = "all" | "epipelagic" | "mesopelagic" | "bathypelagic";

export type AcousticClass = "all" | "cetacean" | "scattering-layer" | "benthic";

export interface CtdCastRow {
  depthM: number;
  zone: Exclude<DepthZone, "all">;
  tempC: number;
  salinityPsu: number;
  sigmaT: number;
  oxygenMlL: number;
  chlorophyllUgL: number;
  waterMass: string;
}

export interface InstrumentStatus {
  instrument: string;
  model: string;
  channel: string;
  lastCalibrated: string;
  status: "Nominal" | "Drift Check" | "Standby";
}

export interface AcousticDetection {
  id: string;
  utcTime: string;
  signalClass: Exclude<AcousticClass, "all">;
  source: string;
  frequencyBand: string;
  depthM: string;
  bearingDeg: string;
  snrDb: number;
  confidence: "Verified" | "Provisional";
  notes: string;
}

export interface FieldNoteEntry {
  id: string;
  utcTime: string;
  author: string;
  category: "Hydrography" | "Acoustics" | "Deck Ops" | "Sampling";
  text: string;
}

export const STATION_META = [
  { label: "Vessel", value: "R/V Point Sur (UNOLS)" },
  { label: "Cruise ID", value: "PS-2611 · Leg II" },
  { label: "Coordinates", value: "36°46.8'N, 122°01.4'W" },
  { label: "Bottom Depth", value: "1,420 m (Canyon Axis)" },
  { label: "Sea State", value: "Beaufort 3 · 1.4 m NW Swell" },
  { label: "Thermocline", value: "38–74 m (-0.09 °C/m)" },
  { label: "O₂ Minimum Zone", value: "610–890 m (< 0.45 mL/L)" },
  { label: "Chief Scientist", value: "Dr. M. Alvarez, SIO" },
] as const;

export const INSTRUMENTS: readonly InstrumentStatus[] = [
  {
    instrument: "Primary CTD Rosette",
    model: "Sea-Bird SBE 911plus (24-bottle)",
    channel: "Conductivity / Temp / Pressure / SBE 43 O₂",
    lastCalibrated: "2026-10-14",
    status: "Nominal",
  },
  {
    instrument: "Fluorometer & Turbidity",
    model: "WET Labs ECO-FLNTU",
    channel: "Chl-a 470/695 nm · NTU 700 nm",
    lastCalibrated: "2026-10-18",
    status: "Nominal",
  },
  {
    instrument: "Hull-Mounted ADCP",
    model: "Teledyne RDI Ocean Surveyor 75 kHz",
    channel: "Broadband 0–680 m velocity profile",
    lastCalibrated: "2026-09-29",
    status: "Nominal",
  },
  {
    instrument: "Deep-Tow Hydrophone Array",
    model: "Cetacean Research C57 + 4-ch Tether",
    channel: "10 Hz – 48 kHz · 24-bit @ 96 kS/s",
    lastCalibrated: "2026-11-02",
    status: "Drift Check",
  },
];

export const CTD_CASTS: readonly CtdCastRow[] = [
  {
    depthM: 5,
    zone: "epipelagic",
    tempC: 14.82,
    salinityPsu: 33.41,
    sigmaT: 24.78,
    oxygenMlL: 5.94,
    chlorophyllUgL: 1.86,
    waterMass: "California Current Surface",
  },
  {
    depthM: 25,
    zone: "epipelagic",
    tempC: 14.15,
    salinityPsu: 33.44,
    sigmaT: 24.95,
    oxygenMlL: 5.62,
    chlorophyllUgL: 3.42,
    waterMass: "Subsurface Chl-a Maximum",
  },
  {
    depthM: 60,
    zone: "epipelagic",
    tempC: 11.04,
    salinityPsu: 33.62,
    sigmaT: 25.69,
    oxygenMlL: 4.18,
    chlorophyllUgL: 0.74,
    waterMass: "Seasonal Thermocline",
  },
  {
    depthM: 120,
    zone: "epipelagic",
    tempC: 9.61,
    salinityPsu: 33.86,
    sigmaT: 26.12,
    oxygenMlL: 2.91,
    chlorophyllUgL: 0.12,
    waterMass: "Upwelled Shelf Transition",
  },
  {
    depthM: 250,
    zone: "mesopelagic",
    tempC: 8.12,
    salinityPsu: 34.09,
    sigmaT: 26.54,
    oxygenMlL: 1.46,
    chlorophyllUgL: 0.03,
    waterMass: "California Undercurrent",
  },
  {
    depthM: 420,
    zone: "mesopelagic",
    tempC: 6.74,
    salinityPsu: 34.21,
    sigmaT: 26.83,
    oxygenMlL: 0.72,
    chlorophyllUgL: 0.01,
    waterMass: "Equatorial Pacific Mix",
  },
  {
    depthM: 650,
    zone: "mesopelagic",
    tempC: 5.21,
    salinityPsu: 34.36,
    sigmaT: 27.14,
    oxygenMlL: 0.31,
    chlorophyllUgL: 0.0,
    waterMass: "Oxygen Minimum Core",
  },
  {
    depthM: 880,
    zone: "mesopelagic",
    tempC: 4.29,
    salinityPsu: 34.44,
    sigmaT: 27.31,
    oxygenMlL: 0.42,
    chlorophyllUgL: 0.0,
    waterMass: "Lower OMZ Boundary",
  },
  {
    depthM: 1150,
    zone: "bathypelagic",
    tempC: 3.52,
    salinityPsu: 34.51,
    sigmaT: 27.45,
    oxygenMlL: 0.78,
    chlorophyllUgL: 0.0,
    waterMass: "North Pacific Deep Water",
  },
  {
    depthM: 1380,
    zone: "bathypelagic",
    tempC: 2.94,
    salinityPsu: 34.56,
    sigmaT: 27.54,
    oxygenMlL: 1.09,
    chlorophyllUgL: 0.0,
    waterMass: "Canyon Floor Nepheloid Layer",
  },
];

export const ACOUSTIC_DETECTIONS: readonly AcousticDetection[] = [
  {
    id: "AC-041",
    utcTime: "04:18 UTC",
    signalClass: "cetacean",
    source: "Balaenoptera musculus (Blue Whale D-call)",
    frequencyBand: "38–72 Hz",
    depthM: "40–80 m",
    bearingDeg: "248° T",
    snrDb: 18.4,
    confidence: "Verified",
    notes: "Three downswept calls over 9 minutes along western canyon wall.",
  },
  {
    id: "AC-042",
    utcTime: "04:52 UTC",
    signalClass: "scattering-layer",
    source: "Diel Vertical Migration Ascent Layer",
    frequencyBand: "12–38 kHz",
    depthM: "360 → 145 m",
    bearingDeg: "Omnidirectional",
    snrDb: 24.1,
    confidence: "Verified",
    notes: "Dense myctophid and euphausiid backscatter stabilizing above thermocline.",
  },
  {
    id: "AC-043",
    utcTime: "05:31 UTC",
    signalClass: "cetacean",
    source: "Physeter macrocephalus (Regular Click Train)",
    frequencyBand: "2.4–14 kHz",
    depthM: "680–820 m",
    bearingDeg: "212° T",
    confidence: "Verified",
    snrDb: 14.7,
    notes: "Inter-click interval 0.68 s consistent with deep foraging dive in OMZ.",
  },
  {
    id: "AC-044",
    utcTime: "06:09 UTC",
    signalClass: "benthic",
    source: "Internal Tide Bore & Sediment Transport",
    frequencyBand: "15–110 Hz",
    depthM: "1,350–1,420 m",
    bearingDeg: "064° T",
    snrDb: 11.2,
    confidence: "Provisional",
    notes: "Up-canyon surge coinciding with +0.28 m/s ADCP shear spike.",
  },
  {
    id: "AC-045",
    utcTime: "06:44 UTC",
    signalClass: "scattering-layer",
    source: "Secondary Mesopelagic Siphonophore Band",
    frequencyBand: "18–42 kHz",
    depthM: "510–560 m",
    bearingDeg: "Omnidirectional",
    snrDb: 16.0,
    confidence: "Provisional",
    notes: "Non-migrating resonant scatterers persisting through dawn twilight.",
  },
];

export const INITIAL_FIELD_NOTES: FieldNoteEntry[] = [
  {
    id: "FN-01",
    utcTime: "04:05 UTC",
    author: "Dr. M. Alvarez",
    category: "Hydrography",
    text: "Cast 04-A completed cleanly to 1,380 m (40 m off bottom). Distinct salinity intrusion at 250 m confirms poleward California Undercurrent core.",
  },
  {
    id: "FN-02",
    utcTime: "05:14 UTC",
    author: "L. Chen (Acoustic Watch)",
    category: "Acoustics",
    text: "Hydrophone channel 3 showed 1.2 dB baseline drift after 05:00 UTC; flagged for gain calibration prior to Station 05 deployment.",
  },
  {
    id: "FN-03",
    utcTime: "06:22 UTC",
    author: "R. Okafor (Sampling)",
    category: "Sampling",
    text: "Niskin bottles 4, 8, and 14 tripped at 25 m, 250 m, and 650 m for Winkler O₂ titration and dissolved inorganic carbon aliquots.",
  },
];

export const INITIAL_WATCH_SUMMARY =
  "Station 04 exhibits a sharp 38 m thermocline, a pronounced chlorophyll-a maximum at 25 m (3.42 µg/L), and an intense oxygen minimum core at 650 m (0.31 mL/L). Up-canyon internal tide activity increased after 06:00 UTC.";
