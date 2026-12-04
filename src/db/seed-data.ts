import type { Utility } from "./schema";

type SeedMeter = { utility: Utility; label?: string; unit?: string };
type SeedPlace = { name: string; meters: SeedMeter[] };

const electricity: SeedMeter = { utility: "electricity" };
const water: SeedMeter = { utility: "water" };

/**
 * The places, in the order you walk them and the order of the Excel sheet.
 * To add a place or a reading, edit this list and run `npm run db:seed`.
 * A place you remove from the list is hidden (its history stays in the database).
 */
export const seedPlaces: SeedPlace[] = [
  { name: "AB ubytovňa pôvodná", meters: [electricity, water] },
  { name: "dielne Agro-trans", meters: [electricity] },
  { name: "šatne Agro-trans-kúp.ubyt.", meters: [electricity] },
  { name: "osvetlenie Agro-trans", meters: [electricity] },
  { name: "kancelária Agro-trans", meters: [electricity] },
  { name: "Sklad PSV č. 1 - GLS", meters: [{ utility: "electricity", label: "merač 1" }, { utility: "electricity", label: "merač 2" }] },
  { name: "Sklad PSV č. 2 - p. Horský", meters: [electricity] },
  { name: "Dielňa PSV AGS hl. el-mer", meters: [electricity] },
  { name: "Výroba okien", meters: [electricity] },
  {
    name: "Raj bývania",
    meters: [
      { utility: "electricity", label: "deň" },
      { utility: "electricity", label: "noc" },
    ],
  },
  { name: "AGS kotolňa - nový", meters: [electricity] },
  { name: "AGS dielne - nový", meters: [electricity] },
  { name: "AB nová suterén AGS", meters: [electricity, water] },
  { name: "AB prízemie AGS", meters: [electricity] },
  { name: "AB 1. posch. Cencora", meters: [electricity] },
  { name: "AB 2. posch. Cencora", meters: [electricity] },
  { name: "AB 3. posch. Cencora", meters: [electricity] },
  { name: "Sklad COOP - Kalnická cesta", meters: [electricity] },
  {
    name: "STK - DLK - Kalnická cesta",
    // TODO: replace with the real names (e.g. meter numbers or what each one measures).
    // If some register isn't kWh, add a unit: { utility: "electricity", label: "jalová", unit: "kvarh" }
    meters: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ utility: "electricity" as const, label: `merač ${n}` })),
  },
  { name: "T. Ďatko - Pieskovanie", meters: [electricity] },
];
