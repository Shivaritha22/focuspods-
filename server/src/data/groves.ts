// Real UMD College Park coordinates for the campus map.
// Lat/lng tuples are roughly correct so the map looks recognizable.
export interface GroveDef {
  id: string;
  name: string;
  shortName: string;
  description: string;
  emoji: string;
  // [latitude, longitude]
  coords: [number, number];
  // theme color (tailwind palette friendly)
  hue: string;
}

export const GROVES: GroveDef[] = [
  {
    id: "iribe",
    name: "Iribe Center",
    shortName: "Iribe",
    description: "Computer Science. Glass walls, late nights, big screens.",
    emoji: "💻",
    coords: [38.9912, -76.9359],
    hue: "emerald",
  },
  {
    id: "mckeldin",
    name: "McKeldin Library",
    shortName: "McKeldin",
    description: "The classic. Quiet floors, mall view, deep focus.",
    emoji: "📚",
    coords: [38.9863, -76.9447],
    hue: "amber",
  },
  {
    id: "stem",
    name: "STEM Library (EPSL)",
    shortName: "STEM",
    description: "Engineering & physical sciences. Whiteboards everywhere.",
    emoji: "🔬",
    coords: [38.9908, -76.9377],
    hue: "sky",
  },
  {
    id: "stamp",
    name: "Stamp Student Union",
    shortName: "Stamp",
    description: "Cafés, couches, gentle hum. Casual study with snacks.",
    emoji: "☕",
    coords: [38.9882, -76.9437],
    hue: "rose",
  },
  {
    id: "esj",
    name: "Edward St. John Center",
    shortName: "ESJ",
    description: "Bright classrooms, group rooms, midday productivity.",
    emoji: "🏛️",
    coords: [38.9872, -76.9434],
    hue: "violet",
  },
  {
    id: "hornbake",
    name: "Hornbake Library",
    shortName: "Hornbake",
    description: "Cozy, often less crowded, hidden gem corners.",
    emoji: "🌿",
    coords: [38.9856, -76.9418],
    hue: "lime",
  },
  {
    id: "avw",
    name: "A.V. Williams (ECE)",
    shortName: "AVW",
    description: "Engineers, soldering ghosts, late-night problem sets.",
    emoji: "⚡",
    coords: [38.9905, -76.9367],
    hue: "cyan",
  },
  {
    id: "dorm",
    name: "Dorm Lounge",
    shortName: "Dorm",
    description: "Wherever you are. Bring the grove with you.",
    emoji: "🛋️",
    coords: [38.9839, -76.9461],
    hue: "fuchsia",
  },
];

export function findGrove(id: string): GroveDef | undefined {
  return GROVES.find((g) => g.id === id);
}
