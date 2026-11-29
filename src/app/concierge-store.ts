// Everything the concierge remembers about a visitor lives in their own browser (localStorage).
// No names, emails or phone numbers are ever stored here: only plans, demo request
// references and consent choices.

export type Household = "solo" | "couple" | "family";
export type CarPlan = "rent" | "buy" | "none";
export type MovingAnswers = { emirate: string; intent: "rent" | "buy"; bedrooms: string; household: Household; carPlan: CarPlan };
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
  decision?: { accepted: string[]; decidedAt: string };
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
export const carPlanLabels: Record<CarPlan, string> = { rent: "Rent while I settle", buy: "Buy a car", none: "No car needed" };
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
