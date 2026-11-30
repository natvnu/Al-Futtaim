// The parts of a new-car offer beyond the car itself: what banks would approve, the drive-away costs,
// maintenance packages and bookings. Figures are indicative public numbers (2025–26), each marked with its source.

import type { CarMake } from "./car-journey-data";

// --- Affordability -------------------------------------------------------------------------------
// UAE Central Bank (Circular 29/2011, u.ae): all loan repayments together may not exceed 50% of salary.
// Banks usually also count about 5% of your credit-card limits as a monthly debt.
export type Affordability = { salary: number; otherLoans: number; cardLimits: number };

export function maxCarPayment(a: Affordability) {
  return Math.max(0, Math.floor(a.salary * 0.5 - a.otherLoans - a.cardLimits * 0.05));
}

export function affordabilityCheck(monthly: number, a: Affordability) {
  const limit = maxCarPayment(a);
  const share = a.salary > 0 ? Math.round(((monthly + a.otherLoans + a.cardLimits * 0.05) / a.salary) * 100) : 0;
  return { limit, share, ok: monthly <= limit, gap: Math.max(0, monthly - limit) };
}

// --- Drive-away costs ----------------------------------------------------------------------------
// Dubai RTA, as reported by UAE guides for 2026: registration AED 400 + short plates AED 35 +
// knowledge & innovation fee AED 20. First-time owners also open a traffic file (about AED 200).
// Salik tag: AED 100 at petrol stations (AED 50 tag + AED 50 toll credit).
export const driveAwayFees = { registration: 455, salikTag: 100, trafficFile: 200 };

// --- Maintenance packages ------------------------------------------------------------------------
export const maintenanceYearOptions = [0, 1, 2, 3] as const;
export type MaintenanceYears = (typeof maintenanceYearOptions)[number];

type Plan = { name: string; perYear: { low: number; high: number }; basis: string; href: string };

const maintenancePlans: Record<CarMake, Plan> = {
  Toyota: { name: "Toyota Care", perYear: { low: 1_125, high: 1_125 }, basis: "Toyota Care is listed from AED 4,499 for 4 years / 80,000 km (about AED 1,125 a year)", href: "https://www.toyota.ae/en/aftersales-products" },
  Lexus: { name: "Lexus service plan", perYear: { low: 705, high: 705 }, basis: "Lexus lists a 3-year / 60,000 km plan from AED 2,114 (about AED 705 a year)", href: "https://www.lexus.ae/en/owners/service-plan-and-products" },
  Honda: { name: "Honda service package", perYear: { low: 900, high: 1_500 }, basis: "No public package price found — estimate from typical dealer servicing of AED 900–1,500 a year", href: "https://honda-mideast.com/en-ae/" },
  Volvo: { name: "Volvo service plan", perYear: { low: 1_200, high: 2_000 }, basis: "No public package price found — estimate from typical premium-brand servicing of AED 1,200–2,000 a year", href: "https://www.volvocarsuae.ae/en/" },
  BYD: { name: "BYD service package", perYear: { low: 600, high: 1_000 }, basis: "No public package price found — estimate; electric cars need less routine servicing (AED 600–1,000 a year)", href: "https://www.alfuttaim.com/en/our-brands/byd/" },
};

export function maintenancePlan(make: CarMake) {
  return maintenancePlans[make];
}

export function maintenanceCost(make: CarMake, years: number) {
  const plan = maintenancePlans[make];
  return { low: plan.perYear.low * years, high: plan.perYear.high * years };
}

// --- Bookings ------------------------------------------------------------------------------------
// Example locations for the prototype; the real list comes from each brand's site.
export const showroomsFor = (make: CarMake) => [`${make} showroom, Dubai Festival City`, `${make} showroom, Sheikh Zayed Road, Dubai`, `${make} showroom, Abu Dhabi`, `${make} showroom, Sharjah`];
export const automallBranches = ["Automall Al Quoz, Dubai", "Automall Sharjah", "Automall Mussafah, Abu Dhabi"];
export const timeSlots = ["10:00", "12:00", "14:00", "16:00", "18:00", "20:00"];

export type Appointment = { place: string; date: string; time: string };
export type CarBookings = {
  testDrive?: Appointment & { car: string };
  inspection?: Appointment;
  reservation?: { car: string };
};

export const isoDay = (offsetDays: number) => {
  const day = new Date();
  day.setDate(day.getDate() + offsetDays);
  // Local date (not UTC), so late-evening visitors in the UAE don't get yesterday's date.
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
};

export const formatDay = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

export const carOfferSources = [
  { label: "UAE Central Bank — debt burden ratio 50% (The National)", href: "https://www.thenationalnews.com/business/money/2024/11/02/how-a-high-debt-burden-ratio-in-the-uae-can-land-you-in-financial-trouble" },
  { label: "Emirates 24|7 — Dubai car registration fees 2026", href: "https://www.emirates247.com/uae-guide/dubai-car-registration-2026-complete-guide-to-fees-documents-and-rta-requirements/2430" },
  { label: "Bayut — Salik tag cost", href: "https://www.bayut.com/mybayut/salik-dubai/" },
  { label: "Toyota UAE — Toyota Care service packages", href: "https://www.toyota.ae/en/aftersales-products" },
  { label: "Lexus UAE — service plans", href: "https://www.lexus.ae/en/owners/service-plan-and-products" },
];
