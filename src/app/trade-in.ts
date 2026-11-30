// Indicative trade-in valuation, asking the same things as Al-Futtaim Automall's free online valuation
// (brand, model, year, mileage, regional specs, condition). Automall only shows its own figure after you
// share contact details, so this prototype estimates a range from public UAE depreciation data instead:
// - dubizzle (2021–23 model years): Toyota keeps ~87% after 1 year, ~75% after 2, ~65% after 3.
// - YallaMotor resale tool: average car ~20% lost in year 1, then ~15%, 14%, 13%, 12% a year.
// Dealer trade-in offers usually sit below private-sale value (reconditioning and resale margin).
// The real offer comes from Automall after inspection.

import { flatRateRange } from "./car-journey-data";

export type TradeInCondition = "excellent" | "good" | "fair";
export type TradeInAccident = "none" | "minor" | "major";
export type TradeInService = "full" | "partial" | "none";

export type TradeInDetails = {
  make: string;
  model: string; // "Other" = not in the list; newPrice is then typed in
  newPrice?: number;
  year: number;
  km: number;
  specs: "GCC" | "non-GCC";
  condition: TradeInCondition;
  accident: TradeInAccident;
  service: TradeInService;
  loan: number; // outstanding car loan to settle, AED
};

type ValueClass = "strong" | "average" | "luxury" | "newer";

// Approximate price of the same model new today (AED), from UAE brand and listing sites (2025–26).
// Today's new price is the base; the depreciation curve then brings it down to the car's age.
export const tradeInBrands: { make: string; cls: ValueClass; models: Record<string, number> }[] = [
  { make: "Toyota", cls: "strong", models: { Yaris: 64_900, Corolla: 76_900, Camry: 122_900, RAV4: 105_900, Fortuner: 125_000, Hilux: 95_000, "Land Cruiser Prado": 199_900, "Land Cruiser": 240_000 } },
  { make: "Lexus", cls: "strong", models: { ES: 215_000, IS: 185_000, NX: 210_000, RX: 287_000, GX: 260_000, LX: 490_000 } },
  { make: "Honda", cls: "average", models: { City: 67_900, Civic: 99_900, Accord: 114_900, "HR-V": 89_900, "CR-V": 129_900, Pilot: 176_000 } },
  { make: "Nissan", cls: "average", models: { Sunny: 60_000, Kicks: 75_000, Altima: 95_000, "X-Trail": 110_000, Pathfinder: 165_000, Patrol: 230_000 } },
  { make: "Mitsubishi", cls: "average", models: { Attrage: 50_000, ASX: 80_000, Outlander: 105_000, Pajero: 130_000 } },
  { make: "Hyundai", cls: "average", models: { Accent: 60_000, Elantra: 75_000, Tucson: 100_000, "Santa Fe": 130_000 } },
  { make: "Kia", cls: "average", models: { Pegas: 50_000, K5: 90_000, Sportage: 95_000, Sorento: 125_000 } },
  { make: "Mazda", cls: "average", models: { "Mazda 6": 100_000, "CX-5": 105_000, "CX-9": 150_000 } },
  { make: "Ford", cls: "average", models: { Edge: 140_000, Explorer: 180_000, "F-150": 200_000 } },
  { make: "Chevrolet", cls: "average", models: { Malibu: 90_000, Tahoe: 280_000 } },
  { make: "GMC", cls: "average", models: { Yukon: 300_000 } },
  { make: "Jeep", cls: "average", models: { Wrangler: 190_000, "Grand Cherokee": 230_000 } },
  { make: "Volvo", cls: "average", models: { XC40: 177_900, XC60: 224_900, XC90: 289_900 } },
  { make: "BMW", cls: "luxury", models: { "3 Series": 200_000, "5 Series": 280_000, X5: 380_000 } },
  { make: "Mercedes-Benz", cls: "luxury", models: { "C-Class": 220_000, "E-Class": 300_000, GLE: 400_000 } },
  { make: "Audi", cls: "luxury", models: { A4: 180_000, Q5: 230_000 } },
  { make: "Land Rover", cls: "luxury", models: { Defender: 330_000, "Range Rover Sport": 450_000 } },
  { make: "BYD", cls: "newer", models: { "QIN PLUS": 74_900, "ATTO 3": 109_900, "SONG PLUS": 119_900 } },
  { make: "MG", cls: "newer", models: { MG5: 55_000, ZS: 65_000, RX5: 85_000 } },
  { make: "Geely", cls: "newer", models: { Coolray: 75_000, Tugella: 130_000 } },
];

// Share of the new price kept after 0, 1, 2… years; after the last point the yearly factor applies.
const retention: Record<ValueClass, { points: number[]; yearly: number }> = {
  strong: { points: [1, 0.87, 0.75, 0.65], yearly: 0.92 },
  average: { points: [1, 0.8, 0.68, 0.585, 0.509, 0.448], yearly: 0.88 },
  luxury: { points: [1, 0.78, 0.65, 0.55, 0.47, 0.41], yearly: 0.87 },
  newer: { points: [1, 0.75, 0.62, 0.52, 0.44, 0.38], yearly: 0.86 },
};

export const conditionLabels: Record<TradeInCondition, string> = { excellent: "Excellent", good: "Good", fair: "Needs some work" };
export const accidentLabels: Record<TradeInAccident, string> = { none: "No accidents", minor: "Minor repair", major: "Major accident" };
export const serviceLabels: Record<TradeInService, string> = { full: "Full dealer history", partial: "Partial history", none: "No records" };

export const valuationYear = () => new Date().getFullYear();

export function defaultTradeIn(): TradeInDetails {
  return { make: "Nissan", model: "Altima", year: valuationYear() - 5, km: 90_000, specs: "GCC", condition: "good", accident: "none", service: "full", loan: 0 };
}

// "trade in my 2019 Nissan Altima with 85,000 km" → those details on top of the defaults.
// Only the words after "trade in" / "my old car" are read, so the car being bought is not mistaken for it.
export function parseTradeInText(text: string): TradeInDetails {
  const details = defaultTradeIn();
  const start = text.search(/trade[\s-]?in|part[\s-]?exchange|my (?:old|current)/);
  const part = start >= 0 ? text.slice(start) : text;
  const brand = tradeInBrands.find((item) => part.includes(item.make.toLowerCase()));
  if (brand) {
    details.make = brand.make;
    const model = Object.keys(brand.models).sort((a, b) => b.length - a.length).find((name) => part.includes(name.toLowerCase()));
    details.model = model ?? Object.keys(brand.models)[0];
  }
  const year = Number(part.match(/\b(20[0-3]\d)\b/)?.[1]);
  if (year && year <= valuationYear() && year >= valuationYear() - 15) details.year = year;
  const km = part.match(/([\d,]+(?:\.\d+)?)\s*(k)?\s*(?:km|kms|kilomet)/);
  if (km) details.km = Math.round(Number(km[1].replace(/,/g, "")) * (km[2] ? 1_000 : 1));
  return details;
}

export function newPriceFor(details: TradeInDetails) {
  const brand = tradeInBrands.find((item) => item.make === details.make);
  return brand?.models[details.model] ?? details.newPrice ?? 0;
}

export function describeTradeIn(details: TradeInDetails) {
  const model = details.model === "Other" ? "" : ` ${details.model}`;
  return `${details.make}${model} ${details.year}, ${details.km.toLocaleString("en-AE")} km`;
}

const round500 = (value: number) => Math.max(0, Math.round(value / 500) * 500);

export function valueTradeIn(details: TradeInDetails) {
  const newPrice = newPriceFor(details);
  const cls = tradeInBrands.find((item) => item.make === details.make)?.cls ?? "average";
  const age = Math.max(0, valuationYear() - details.year);
  const curve = retention[cls];
  const kept = age < curve.points.length
    ? curve.points[age]
    : curve.points[curve.points.length - 1] * curve.yearly ** (age - curve.points.length + 1);

  // UAE drivers average ~20,000 km a year: -2% per 10,000 km above that, +1% per 10,000 km below (capped).
  const expectedKm = 20_000 * Math.max(age, 0.5);
  const kmFactor = 1 + Math.max(-0.2, Math.min(0.05, ((expectedKm - details.km) / 10_000) * (details.km > expectedKm ? 0.02 : 0.01)));
  const specsFactor = details.specs === "GCC" ? 1 : 0.85; // non-GCC imports sell for less in the UAE
  const conditionFactor = { excellent: 1.03, good: 1, fair: 0.9 }[details.condition];
  const accidentFactor = { none: 1, minor: 0.92, major: 0.75 }[details.accident];
  const serviceFactor = { full: 1.03, partial: 1, none: 0.95 }[details.service];

  const market = Math.max(newPrice * 0.1, newPrice * kept) * kmFactor * specsFactor * conditionFactor * accidentFactor * serviceFactor;
  const privateSale = { low: round500(market * 0.94), high: round500(market * 1.06) };
  // A dealer pays less than a private buyer would: reconditioning, warranty and resale margin.
  const offer = { low: round500(market * 0.82), high: round500(market * 0.9) };
  const equity = { low: offer.low - details.loan, high: offer.high - details.loan };
  return { newPrice, age, keptPct: Math.round(kept * 100), privateSale, offer, equity };
}

// What changes on the new car once the trade-in is used: cash buyers pay the difference; with finance the
// trade-in covers the down payment first and anything above it lowers the loan.
export function offerWithTradeIn(price: number, equity: number, payment: "cash" | "finance", downPct: number, termMonths: number) {
  if (payment === "cash") return { toPay: Math.max(0, price - equity), cashToday: Math.max(0, price - equity), loan: 0, monthly: { low: 0, high: 0 }, down: 0 };
  const down = Math.round((price * downPct) / 100);
  const cashToday = Math.max(0, down - equity);
  const loan = Math.max(0, price - Math.max(down, equity));
  const monthlyAt = (rate: number) => Math.round((loan * (1 + (rate / 100) * (termMonths / 12))) / termMonths);
  return { toPay: price - equity, cashToday, loan, monthly: { low: monthlyAt(flatRateRange.low), high: monthlyAt(flatRateRange.high) }, down };
}

export const tradeInSources = [
  { label: "Al-Futtaim Automall — free online valuation", href: "https://www.automall.ae/en/valuation-sell/" },
  { label: "dubizzle — Toyota holds value best in the UAE (Gulf News)", href: "https://gulfnews.com/business/corporate-news/toyota-cars-hold-value-best-in-uae-used-car-market-says-dubizzle-1.500690790" },
  { label: "YallaMotor — UAE resale value tool", href: "https://uae.yallamotor.com/tools/resale-value" },
  { label: "dubizzle — car depreciation in the UAE", href: "https://www.dubizzle.com/blog/cars/car-depreciation-uae/" },
];
