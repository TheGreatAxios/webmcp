export type ProductCategory = "Vessel" | "Atmosphere" | "Lighting" | "Desk" | "Textile";

export interface Product {
  readonly slug: string;
  readonly sku: string;
  readonly name: string;
  readonly category: ProductCategory;
  readonly priceUsd: number;
  readonly edition: string;
  readonly material: string;
  readonly origin: string;
  readonly dimensions: string;
  readonly weight: string;
  readonly summary: string;
  readonly provenance: string;
  readonly care: string;
}

export const CATEGORIES: readonly ("All" | ProductCategory)[] = [
  "All",
  "Vessel",
  "Atmosphere",
  "Lighting",
  "Desk",
  "Textile",
];

export const CATALOG: readonly Product[] = [
  {
    slug: "cast-iron-kettle",
    sku: "KO-014",
    name: "Cast Iron Kettle",
    category: "Vessel",
    priceUsd: 240,
    edition: "No. 014 / Foundry Series",
    material: "Sand-cast Nambu iron, raw lacquer interior",
    origin: "Morioka, Iwate",
    dimensions: "185 × 158 × 192 mm · 1.1 L",
    weight: "1,640 g",
    summary:
      "Low-profile tetsubin poured in hand-packed clay molds, finished with a fine matte charcoal patina.",
    provenance:
      "Cast in small seasonal runs by a fourth-generation foundry in Morioka. The unglazed interior mineralizes boiling water over years of daily use, while the forged handle folds flat for storage.",
    care: "Rinse with warm water after use and dry over residual heat. Never use detergent or abrasive pads.",
  },
  {
    slug: "hinoki-incense-burner",
    sku: "KO-021",
    name: "Hinoki Incense Burner",
    category: "Atmosphere",
    priceUsd: 95,
    edition: "No. 021 / Quiet Room",
    material: "Turned Kiso cypress & milled C36000 brass",
    origin: "Nagiso, Nagano",
    dimensions: "110 × 110 × 28 mm",
    weight: "210 g",
    summary:
      "Shallow architectural ash dish turned from pale Kiso hinoki with a removable solid brass stick rest.",
    provenance:
      "Cut from sustainably thinned forestry timber and left untreated so the natural citrus-resinous grain remains subtly aromatic. Accepts both standard and short-format Japanese incense sticks.",
    care: "Empty ash after cooling. Wipe timber with a dry linen cloth; allow brass insert to oxidize naturally.",
  },
  {
    slug: "anodized-desk-lamp",
    sku: "KO-008",
    name: "Anodized Desk Lamp",
    category: "Lighting",
    priceUsd: 380,
    edition: "No. 008 / Study Light",
    material: "Bead-blasted aluminum, warm 2700K LED",
    origin: "Copenhagen / Osaka",
    dimensions: "260 × 140 × 345 mm",
    weight: "1,420 g",
    summary:
      "Cantilevered table luminaire with a weighted plinth, rotary brass dimmer, and glare-free downward throw.",
    provenance:
      "Machined from solid aluminum extrusion and bead-blasted prior to warm-silver anodizing. The recessed optical diffuser casts an even pool across drafting paper without harsh specular highlights.",
    care: "Dust with a soft dry cloth. Integrated 95+ CRI light engine rated for 40,000 hours.",
  },
  {
    slug: "stoneware-pour-over",
    sku: "KO-033",
    name: "Stoneware Pour-Over",
    category: "Vessel",
    priceUsd: 78,
    edition: "No. 033 / Morning Table",
    material: "Unbleached Shigaraki clay, matte ash glaze",
    origin: "Koka, Shiga",
    dimensions: "118 × 118 × 94 mm · 02 cone",
    weight: "340 g",
    summary:
      "Wheel-thrown conical dripper with internal spiral ribs for steady extraction and thermal stability.",
    provenance:
      "Fired in a reduction kiln at 1,240°C so iron flecks from the raw clay body surface lightly through the warm oatmeal glaze. Fits standard 02 paper filters and most studio carafes.",
    care: "Warm with hot water before brewing. Dishwasher safe, though hand washing preserves the matte rim.",
  },
  {
    slug: "solid-brass-ruler",
    sku: "KO-042",
    name: "Solid Brass Ruler",
    category: "Desk",
    priceUsd: 64,
    edition: "No. 042 / Drafting Instrument",
    material: "Milled C36000 solid brass, photo-etched scale",
    origin: "Tsubame, Niigata",
    dimensions: "310 × 24 × 3.2 mm",
    weight: "195 g",
    summary:
      "Heavyweight 300mm metric straightedge with a subtle chamfered underside for clean ink work.",
    provenance:
      "Milled from bar stock with zero clear coat so skin oils deepen its warm bronze tone over time. Engraved millimeter and half-millimeter graduations stay legible even under heavy studio use.",
    care: "No maintenance required. Polish with mineral oil and a chamois only if a bright finish is preferred.",
  },
  {
    slug: "heavy-linen-apron",
    sku: "KO-057",
    name: "Heavy Linen Apron",
    category: "Textile",
    priceUsd: 135,
    edition: "No. 057 / Atelier Cloth",
    material: "320 gsm unbleached Belgian flax linen",
    origin: "Kortrijk / Kyoto",
    dimensions: "920 × 840 mm · One size",
    weight: "410 g",
    summary:
      "Cross-back work apron woven from substantial raw flax with deep mitered pockets and zero neck strain.",
    provenance:
      "Loom-state Belgian flax washed in soft mountain water to relax the weave without stripping its dry architectural drape. Designed for ceramicists, florists, and home kitchens alike.",
    care: "Machine wash cold on gentle cycle with mild soap. Line dry in shade; iron damp if crispness is desired.",
  },
];

export function findProduct(identifier: string): Product | undefined {
  const normalized = identifier.trim().toLowerCase();
  return CATALOG.find(
    (item) =>
      item.slug.toLowerCase() === normalized ||
      item.sku.toLowerCase() === normalized ||
      item.name.toLowerCase() === normalized,
  );
}

export function filterCatalog(query?: string, category?: string): Product[] {
  const q = (query ?? "").trim().toLowerCase();
  const cat = (category ?? "").trim().toLowerCase();

  return CATALOG.filter((item) => {
    const matchesCategory = !cat || cat === "all" || item.category.toLowerCase() === cat;
    if (!matchesCategory) return false;
    if (!q) return true;
    const haystack = [
      item.name,
      item.sku,
      item.slug,
      item.category,
      item.material,
      item.origin,
      item.summary,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Simulates a brief catalog hydration promise used with `useWaitForToolsUntil`
 * so agents wait until catalog metadata and tools are settled.
 */
export function hydrateCatalog(): Promise<readonly Product[]> {
  return Promise.resolve(CATALOG);
}
