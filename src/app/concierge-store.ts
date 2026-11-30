import type { CarAnswers } from "./car-journey-data";

// Everything the concierge remembers about a visitor lives in their own browser (localStorage).
// No names, emails or phone numbers are ever stored here: only plans, demo request
// references and consent choices.

export type Household = "solo" | "couple" | "family";
// "buy" is the old value from before new/used were split; it meant a used car from Automall.
export type CarPlan = "rent" | "new" | "used" | "none" | "buy";
export type AgeGroup = "3-4" | "5-10" | "11-15" | "16-18";
export type MoveTiming = "soon" | "1-3" | "3-6" | "unsure";
export type SchoolChoice = "british" | "american" | "either" | "none";
// school and children only apply to families; optional so plans saved before schooling existed still load.
export type MovingAnswers = {
  emirate: string;
  intent: "rent" | "buy";
  bedrooms: string;
  household: Household;
  carPlan: CarPlan;
  school?: SchoolChoice;
  children?: number;
  childAges?: AgeGroup[];
  rentalMonths?: number;
  timing?: MoveTiming;
  rentBudget?: number; // annual rent budget in AED; 0 or missing = not sure
  furnished?: Furnishing;
};

export type Furnishing = "furnished" | "unfurnished" | "unsure";
export const furnishingLabels: Record<Furnishing, string> = { unfurnished: "Unfurnished", furnished: "Furnished", unsure: "Not sure yet" };
export const rentBudgetOptions = [100_000, 150_000, 200_000, 300_000, 0]; // 0 = not sure

// Typical one-off and yearly costs of renting in Dubai on top of the rent (Property Finder, Gulf News,
// Khaleej Times 2025–26): security deposit 5% (10% furnished), agency fee up to 5% + VAT (often not charged
// when renting directly from a developer), Ejari ~AED 220, DEWA deposit AED 2,000 (apartment) + ~AED 130
// activation, and a 5% housing fee a year collected through DEWA.
// Typical one-off costs of buying a home in Dubai (Property Finder, Bayut, Sotheby's 2026): DLD transfer fee 4%,
// trustee/registration ~AED 4,200 incl. VAT, agency fee 2% + VAT, and with a mortgage: registration 0.25% of the
// loan + AED 290 and a valuation of ~AED 2,500–3,500. Banks usually lend 75–80% of the price to expat first-time buyers.
export const buyingCosts = { dldPct: 4, trustee: 4_200, agencyPct: 2.1, mortgageRegPct: 0.25, mortgageAdmin: 290, valuation: 3_000, loanShare: 0.75 };

// Dubai private schools with a September start (KHDA 2026–27 calendar).
export const schoolTerms = [
  { start: "2026-08-31", label: "Term 1 (31 Aug 2026)" },
  { start: "2027-01-04", label: "Term 2 (4 Jan 2027)" },
  { start: "2027-04-12", label: "Term 3 (12 Apr 2027, after spring break)" },
  { start: "2027-08-30", label: "the new school year (late Aug 2027, to be confirmed)" },
];

export const rentingCosts = { depositPct: 5, depositFurnishedPct: 10, agencyPct: 5.25, ejari: 220, dewaDeposit: 2_000, dewaActivation: 130, housingFeePct: 5 };

// Older saved plans may hold "buy" (used car) and no new fields; normalise them in one place.
export function carPlanOf(answers?: Pick<MovingAnswers, "carPlan">): Exclude<CarPlan, "buy"> {
  return !answers ? "rent" : answers.carPlan === "buy" ? "used" : answers.carPlan;
}

export function childAgesOf(answers?: Pick<MovingAnswers, "children" | "childAges">): AgeGroup[] {
  const count = answers?.children ?? 1;
  return Array.from({ length: count }, (_, index) => answers?.childAges?.[index] ?? "5-10");
}
export type SavedMovingPlan = { answers: MovingAnswers; done: string[] };

export type PackageRequest = {
  ref: string;
  createdAt: string;
  emirate: string;
  items: { brand: string; section: string }[];
  businesses: string[];
  contactMethod: string;
  status: number;
  // The move answers at the time of the request, used to describe what each offer would cover.
  answers?: MovingAnswers;
  // Set once the customer has reviewed the combined offer.
  // accepted: businesses; acceptedItems: the individual options (e.g. one home of two). Older decisions only have accepted.
  decision?: { accepted: string[]; acceptedItems?: string[]; decidedAt: string };
  // "business" requests are bulk retail orders (e.g. 34 suits for a company); missing means a move-in package.
  kind?: "moving" | "business" | "car";
  // Next steps the customer has ticked off after deciding (ids from nextStepsFor()).
  afterDone?: string[];
  order?: BusinessOrder;
  car?: CarQuote;
};

// A car quotation request: the answers, the chosen models and whether a test drive / trade-in is wanted.
export type CarQuote = {
  answers: CarAnswers;
  models: { make: string; name: string; price: number }[];
  testDrive: boolean;
  tradeInCar?: string;
  // Years of maintenance package added to the offer (0 = none) and any appointments booked.
  maintenanceYears?: number;
  bookings?: import("./car-offer").CarBookings;
};

export type BusinessOrder = { quantity: number; item: string; neededBy?: string };

// Indicative UAE store prices per unit for business orders, from the brands' UAE sites (2025–26).
// Only filled where a reliable figure was found; other brands quote their own price.
export const businessUnitPrices: Record<string, Partial<Record<string, { low: number; high: number; unit: string }>>> = {
  "Marks & Spencer": { suits: { low: 678, high: 1_598, unit: "suit (jacket + trousers)" } },
  Zara: { suits: { low: 768, high: 1_398, unit: "suit (blazer + trousers)" } },
};

export type ConsentRecord = { business: string; granted: boolean; updatedAt: string };

// Every concierge search (cars, gifts, homes, servicing…) is kept so My Al-Futtaim can show it again.
export type SearchRecord = {
  id: string;
  createdAt: string;
  query: string;
  heading: string;
  summary: string;
  results: { brand: string; title: string; label: string; href?: string }[];
};

const maxSearches = 30;

export const householdLabels: Record<Household, string> = { solo: "Just me", couple: "Two of us", family: "Family with children" };
// One label per choice. The old "buy" value has no label of its own: carPlanOf() turns it into "used".
export const carPlanLabels: Record<Exclude<CarPlan, "buy">, string> = { rent: "Rent a car", new: "Buy a new car", used: "Buy a used car", none: "No car needed" };
export const ageGroupLabels: Record<AgeGroup, string> = { "3-4": "3–4 yrs", "5-10": "5–10 yrs", "11-15": "11–15 yrs", "16-18": "16–18 yrs" };
export const timingLabels: Record<MoveTiming, string> = { soon: "Within a month", "1-3": "In 1–3 months", "3-6": "In 3–6 months", unsure: "Not sure yet" };
export const rentalMonthOptions = [1, 3, 6, 12];

// Tuition per child by age group, from each school's published 2025–26 fees.
// DIS publishes per-year-group fees (KHDA). UAS publishes Pre-KG and a whole-school range only,
// so its middle ages use the whole-school range and say so.
export function schoolFeeFor(brand: string, age: AgeGroup): { low: number; high: number; stage: string } {
  if (brand === "Deira International School") {
    return {
      "3-4": { low: 44_616, high: 44_616, stage: "FS1–FS2" },
      "5-10": { low: 58_034, high: 63_057, stage: "Years 1–6" },
      "11-15": { low: 63_057, high: 81_501, stage: "Years 7–11" },
      "16-18": { low: 89_889, high: 89_889, stage: "Years 12–13 (IB Diploma)" },
    }[age];
  }
  return {
    "3-4": { low: 40_377, high: 40_377, stage: "Pre-KG" },
    "5-10": { low: 40_377, high: 82_925, stage: "whole-school range (no per-grade figure published)" },
    "11-15": { low: 40_377, high: 82_925, stage: "whole-school range (no per-grade figure published)" },
    "16-18": { low: 81_021, high: 82_925, stage: "Grades 9–12" },
  }[age];
}
export const schoolLabels: Record<SchoolChoice, string> = { british: "British curriculum", american: "American curriculum", either: "Not sure yet", none: "No school needed" };

// Al-Futtaim Education Foundation schools, both in Dubai Festival City.
// Fee ranges are the published 2025–26 tuition per child (youngest to oldest year group).
export const alFuttaimSchools = [
  {
    brand: "Deira International School",
    curriculum: "british" as const,
    label: "British curriculum & IB · Dubai Festival City",
    description: "Not-for-profit British-curriculum school and IB World School run by the Al-Futtaim Education Foundation, rated “Very Good” by KHDA.",
    href: "https://www.disdubai.ae/fees-and-payments-dis",
    feeLow: 44_616,
    feeHigh: 89_889,
  },
  {
    brand: "Universal American School",
    curriculum: "american" as const,
    label: "American curriculum & IB · Dubai Festival City",
    description: "Not-for-profit American-curriculum school and IB World School run by the Al-Futtaim Education Foundation, rated “Very Good” by KHDA.",
    href: "https://www.dubaifestivalcity.com/learn/",
    feeLow: 40_377,
    feeHigh: 82_925,
  },
];
export const requestStatuses = ["Received", "Concierge assigned", "Offers being prepared", "Ready to review"];

const keys = {
  movingPlan: "af-concierge-moving-plan-v1",
  requests: "af-concierge-requests-v1",
  consents: "af-concierge-consents-v1",
  searches: "af-concierge-searches-v1",
};

function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable (private mode, blocked site data); everything still works for this visit.
  }
}

export function readSavedMovingPlan(): SavedMovingPlan | null {
  const parsed = readJson<SavedMovingPlan>(keys.movingPlan);
  return parsed?.answers?.emirate ? { answers: parsed.answers, done: Array.isArray(parsed.done) ? parsed.done : [] } : null;
}

export function writeSavedMovingPlan(plan: SavedMovingPlan | null) {
  writeJson(keys.movingPlan, plan);
}

export function readRequests(): PackageRequest[] {
  const parsed = readJson<PackageRequest[]>(keys.requests);
  return Array.isArray(parsed) ? parsed.filter((item) => item?.ref) : [];
}

export function writeRequests(requests: PackageRequest[]) {
  writeJson(keys.requests, requests);
}

export function readConsents(): ConsentRecord[] {
  const parsed = readJson<ConsentRecord[]>(keys.consents);
  return Array.isArray(parsed) ? parsed.filter((item) => item?.business) : [];
}

export function writeConsents(consents: ConsentRecord[]) {
  writeJson(keys.consents, consents);
}

export function readSearches(): SearchRecord[] {
  const parsed = readJson<SearchRecord[]>(keys.searches);
  return Array.isArray(parsed) ? parsed.filter((item) => item?.id && item?.query) : [];
}

export function writeSearches(searches: SearchRecord[]) {
  writeJson(keys.searches, searches.slice(0, maxSearches));
}

export function clearAllConciergeData() {
  for (const key of Object.values(keys)) writeJson(key, null);
}
