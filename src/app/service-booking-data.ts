// Booking a service at Al-Futtaim Auto Centers for cars that are not an Al-Futtaim brand
// (Toyota, Lexus, Honda, Volvo and BYD have their own Al-Futtaim service centres).
// Branches: Al-Futtaim lists 18+ Auto Centers across the UAE; the largest is at Dubai Festival City
// (open 7 days, 8am–10pm) and a newer one is near Dalma Mall, Mussafah. The other entries are
// example locations for the prototype — the real list comes from the Auto Centers site.
import { tradeInBrands } from "./trade-in";

export const alFuttaimMakes = ["Toyota", "Lexus", "Honda", "Volvo", "BYD"];

const extraMakes = ["Volkswagen", "Porsche", "Tesla", "Infiniti", "Peugeot", "Renault", "Suzuki", "Dodge", "Cadillac", "Chery", "Jetour", "Changan", "Haval", "Subaru", "Lincoln", "Jaguar", "Mini"];

// Other makes we recognise in a request, with known model names to pick up ("my Nissan Patrol").
export const otherMakes: { make: string; models: string[] }[] = [
  ...tradeInBrands.filter((brand) => !alFuttaimMakes.includes(brand.make)).map((brand) => ({ make: brand.make, models: Object.keys(brand.models) })),
  ...extraMakes.map((make) => ({ make, models: [] })),
].sort((a, b) => a.make.localeCompare(b.make));

export type ServiceCar = { make: string; model: string; year?: number };

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// "service my 2019 Nissan Patrol" → { make: "Nissan", model: "Patrol", year: 2019 }. Only non-Al-Futtaim makes.
export function parseServiceCar(text: string): ServiceCar | undefined {
  const normalized = text.toLowerCase();
  const brand = otherMakes.find((item) => new RegExp(`\\b${escape(item.make.toLowerCase())}\\b`).test(normalized))
    ?? (/\bmercedes\b|\bbenz\b/.test(normalized) ? otherMakes.find((item) => item.make === "Mercedes-Benz") : undefined)
    ?? (/\bvw\b/.test(normalized) ? otherMakes.find((item) => item.make === "Volkswagen") : undefined)
    ?? (/\brange rover\b/.test(normalized) ? otherMakes.find((item) => item.make === "Land Rover") : undefined);
  if (!brand) return undefined;
  const model = [...brand.models].sort((a, b) => b.length - a.length).find((name) => new RegExp(`\\b${escape(name.toLowerCase())}\\b`).test(normalized)) ?? "";
  const yearMatch = normalized.match(/\b(19[89]\d|20[0-3]\d)\b/);
  const year = yearMatch ? Number(yearMatch[1]) : undefined;
  return { make: brand.make, model, ...(year && year <= new Date().getFullYear() + 1 ? { year } : {}) };
}

export const serviceTypes = [
  { id: "routine", label: "Routine service & oil change" },
  { id: "tyres", label: "Tyres & alignment" },
  { id: "battery", label: "Battery" },
  { id: "brakes", label: "Brakes" },
  { id: "ac", label: "Air conditioning" },
  { id: "diagnosis", label: "Warning light / diagnosis" },
  { id: "repair", label: "Repair or bodywork" },
  { id: "inspection", label: "Pre-registration inspection" },
] as const;
export type ServiceType = (typeof serviceTypes)[number]["id"];

// Picks the services a request mentions, e.g. "oil change and new tyres" → routine + tyres.
export function parseServiceTypes(text: string): ServiceType[] {
  const normalized = text.toLowerCase();
  const found: ServiceType[] = [];
  if (/\b(?:oil|routine|regular|annual|scheduled|maintenance)\b|\d\s*k?m\s+service/.test(normalized)) found.push("routine");
  if (/\btyres?\b|\btires?\b|\balignment\b|\bpuncture\b/.test(normalized)) found.push("tyres");
  if (/\bbatter(?:y|ies)\b/.test(normalized)) found.push("battery");
  if (/\bbrakes?\b/.test(normalized)) found.push("brakes");
  if (/\b(?:ac|a\/c|air ?con\w*)\b/.test(normalized)) found.push("ac");
  if (/\bwarning\b|\bcheck engine\b|\bdiagnos\w*|\bnoise\b/.test(normalized)) found.push("diagnosis");
  if (/\brepairs?\b|\bfix\b|\bdent\b|\bscratch\w*|\bbody ?work\b|\baccident\b/.test(normalized)) found.push("repair");
  if (/\binspection\b|\bpassing\b|\brenewal\b/.test(normalized)) found.push("inspection");
  // A plain "service my car" means a routine service.
  if (found.length === 0 && /\bservic\w*/.test(normalized)) found.push("routine");
  return found;
}

export const autoCenterBranches = [
  { name: "Dubai Festival City", emirate: "Dubai", note: "Largest centre · open daily 8am–10pm · shuttle to the mall" },
  { name: "Al Quoz, Dubai", emirate: "Dubai", note: "Example branch" },
  { name: "Jebel Ali, Dubai", emirate: "Dubai", note: "Example branch" },
  { name: "Mussafah (near Dalma Mall), Abu Dhabi", emirate: "Abu Dhabi", note: "Newer centre with Automall next door" },
  { name: "Al Ain", emirate: "Abu Dhabi", note: "Example branch" },
  { name: "Industrial Area, Sharjah", emirate: "Sharjah", note: "Example branch" },
  { name: "Mobile service · we come to you", emirate: "", note: "A service van comes to your home or office for light jobs (battery, tyres, oil)" },
];

// Nearest branches first: the visitor's emirate, then the rest, mobile service last.
export function branchesFor(emirate: string) {
  const inEmirate = autoCenterBranches.filter((branch) => branch.emirate === emirate);
  const others = autoCenterBranches.filter((branch) => branch.emirate && branch.emirate !== emirate);
  return [...inEmirate, ...others, ...autoCenterBranches.filter((branch) => !branch.emirate)];
}

export const serviceTimeSlots = ["08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"];

export const serviceBookingSources = [
  { label: "Al-Futtaim — Auto Centers (18+ branches, all makes)", href: "https://www.alfuttaim.com/automotive/al-futtaim-auto-centers/" },
  { label: "Zawya — new Auto Center near Dalma Mall, Mussafah", href: "https://www.zawya.com/en/press-release/companies-news/al-futtaim-automotive-strengthens-abu-dhabi-presence-with-new-automall-and-auto-center-exgi0gen" },
  { label: "Khaleej Times — FastFit renamed Al-Futtaim Auto Centres", href: "https://www.khaleejtimes.com/business/al-futtaim-automotive-rebrands-all-fastfit-centres-to-al-futtaim-auto-centres-and-expands-locations" },
];
