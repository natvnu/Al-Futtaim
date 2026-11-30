// Data and maths for the "Buy a car" journey.
// Starting prices are indicative: Toyota from Toyota UAE model pages; Honda, Lexus, Volvo and BYD from
// UAE price-listing sites (YallaMotor, Drive Arabia, dubizzle, ZigWheels, 2025–26), which sometimes disagree.
// They are not Al-Futtaim quotes.

export type CarMake = "Toyota" | "Lexus" | "Honda" | "Volvo" | "BYD";
export type CarBody = "Sedan" | "SUV" | "Minivan" | "Pickup";
export type CarFuel = "Petrol" | "Hybrid" | "Electric";
export type CarCondition = "new" | "used" | "unsure";
export type Payment = "cash" | "finance";

export type CarModel = { make: CarMake; name: string; body: CarBody; fuel: CarFuel; price: number; href: string };

const honda = (path: string) => `https://honda-mideast.com/en-ae/automobiles/${path}`;

export const carCatalog: CarModel[] = [
  { make: "Toyota", name: "Yaris", body: "Sedan", fuel: "Petrol", price: 64_900, href: "https://www.toyota.ae/en/new-cars/yaris/" },
  { make: "Toyota", name: "Corolla", body: "Sedan", fuel: "Petrol", price: 76_900, href: "https://www.toyota.ae/en/new-cars/corolla/" },
  { make: "Toyota", name: "RAV4", body: "SUV", fuel: "Petrol", price: 105_900, href: "https://www.toyota.ae/en/new-cars/rav4/" },
  { make: "Toyota", name: "Camry", body: "Sedan", fuel: "Hybrid", price: 122_900, href: "https://www.toyota.ae/en/new-cars/camry/" },
  { make: "Toyota", name: "Land Cruiser Prado", body: "SUV", fuel: "Petrol", price: 199_900, href: "https://www.toyota.ae/en/new-cars/land-cruiser-prado/" },
  { make: "Honda", name: "City", body: "Sedan", fuel: "Petrol", price: 67_900, href: honda("cars/new-city") },
  { make: "Honda", name: "HR-V", body: "SUV", fuel: "Petrol", price: 89_900, href: honda("crossover-suv/Hrv-new") },
  { make: "Honda", name: "Civic", body: "Sedan", fuel: "Petrol", price: 99_900, href: honda("cars/Civic-MMC") },
  { make: "Honda", name: "Accord 1.5L", body: "Sedan", fuel: "Petrol", price: 114_900, href: honda("cars/New-Accord-1-5L") },
  { make: "Honda", name: "ZR-V", body: "SUV", fuel: "Petrol", price: 119_900, href: honda("crossover-suv/ZR-V") },
  { make: "Honda", name: "CR-V", body: "SUV", fuel: "Petrol", price: 129_900, href: honda("crossover-suv/All-New-CR-V") },
  { make: "Honda", name: "Accord e:HEV", body: "Sedan", fuel: "Hybrid", price: 165_900, href: honda("cars/New-Accord-eHEV") },
  { make: "Honda", name: "Odyssey", body: "Minivan", fuel: "Petrol", price: 170_900, href: honda("minivan/Odyssey-New") },
  { make: "Honda", name: "Pilot", body: "SUV", fuel: "Petrol", price: 176_000, href: honda("crossover-suv/New-Pilot") },
  { make: "Lexus", name: "UX", body: "SUV", fuel: "Petrol", price: 165_000, href: "https://www.alfuttaim.com/en/our-brands/lexus/" },
  { make: "Lexus", name: "IS", body: "Sedan", fuel: "Petrol", price: 185_000, href: "https://www.alfuttaim.com/en/our-brands/lexus/" },
  { make: "Lexus", name: "NX", body: "SUV", fuel: "Petrol", price: 210_000, href: "https://www.alfuttaim.com/en/our-brands/lexus/" },
  { make: "Lexus", name: "ES", body: "Sedan", fuel: "Petrol", price: 215_000, href: "https://www.alfuttaim.com/en/our-brands/lexus/" },
  { make: "Lexus", name: "GX", body: "SUV", fuel: "Petrol", price: 260_000, href: "https://www.alfuttaim.com/en/our-brands/lexus/" },
  { make: "Lexus", name: "RX", body: "SUV", fuel: "Petrol", price: 287_000, href: "https://www.alfuttaim.com/en/our-brands/lexus/" },
  { make: "Lexus", name: "LX", body: "SUV", fuel: "Petrol", price: 490_000, href: "https://www.alfuttaim.com/en/our-brands/lexus/" },
  { make: "Volvo", name: "EX30", body: "SUV", fuel: "Electric", price: 149_900, href: "https://www.volvocarsuae.ae/en/" },
  { make: "Volvo", name: "XC40", body: "SUV", fuel: "Petrol", price: 177_900, href: "https://www.volvocarsuae.ae/en/" },
  { make: "Volvo", name: "S90", body: "Sedan", fuel: "Petrol", price: 204_900, href: "https://www.volvocarsuae.ae/en/" },
  { make: "Volvo", name: "XC60", body: "SUV", fuel: "Petrol", price: 224_900, href: "https://www.volvocarsuae.ae/en/" },
  { make: "Volvo", name: "XC90", body: "SUV", fuel: "Petrol", price: 289_900, href: "https://www.volvocarsuae.ae/en/" },
  { make: "BYD", name: "QIN PLUS", body: "Sedan", fuel: "Hybrid", price: 74_900, href: "https://www.alfuttaim.com/en/our-brands/byd/" },
  { make: "BYD", name: "ATTO 3", body: "SUV", fuel: "Electric", price: 109_900, href: "https://www.alfuttaim.com/en/our-brands/byd/" },
  { make: "BYD", name: "SONG PLUS", body: "SUV", fuel: "Hybrid", price: 119_900, href: "https://www.alfuttaim.com/en/our-brands/byd/" },
  { make: "BYD", name: "SEAL", body: "Sedan", fuel: "Electric", price: 149_900, href: "https://www.alfuttaim.com/en/our-brands/byd/" },
  { make: "BYD", name: "SHARK 6", body: "Pickup", fuel: "Hybrid", price: 158_900, href: "https://www.alfuttaim.com/en/our-brands/byd/" },
  { make: "BYD", name: "SEALION 7", body: "SUV", fuel: "Electric", price: 172_900, href: "https://www.alfuttaim.com/en/our-brands/byd/" },
  { make: "BYD", name: "HAN", body: "Sedan", fuel: "Electric", price: 199_900, href: "https://www.alfuttaim.com/en/our-brands/byd/" },
];

export const carMakes: CarMake[] = ["Toyota", "Lexus", "Honda", "Volvo", "BYD"];
export const carBodies: CarBody[] = ["Sedan", "SUV", "Minivan", "Pickup"];
export const carFuels: CarFuel[] = ["Petrol", "Hybrid", "Electric"];
export const budgetOptions = [80_000, 120_000, 180_000, 250_000, 400_000, 0]; // 0 = no limit
export const monthlyBudgetOptions = [1_000, 1_500, 2_000, 3_000, 5_000];
export const downPaymentOptions = [20, 30, 40, 50];
export const termOptions = [24, 36, 48, 60];

// UAE rules (CBUAE / u.ae): car loans cover at most 80% of the price (min. 20% down) and run up to 60 months.
// Banks usually ask ~30% down on used cars. Indicative flat rates in 2026 listings: ~1.99%–3.25% a year.
export const flatRateRange = { low: 1.99, high: 3.25 };
export const minDownPayment = { new: 20, used: 30 };

export type CarAnswers = {
  condition: CarCondition;
  make: CarMake | "any";
  body: CarBody | "any";
  fuel: CarFuel | "any";
  budget: number; // max price in AED, 0 = no limit
  // "monthly": the customer set a monthly payment instead of a total price (always with finance).
  budgetMode?: "price" | "monthly";
  monthlyBudget?: number;
  tradeIn: boolean;
  // The car being traded in, valued with the Automall-style questions (see trade-in.ts).
  tradeInCar?: import("./trade-in").TradeInDetails;
  payment: Payment;
  // Optional: salary and existing debts, to check the 50% debt-burden rule banks apply.
  affordability?: import("./car-offer").Affordability;
  downPct: number;
  termMonths: number;
};

export function dealerFor(make: CarMake) {
  return `${make} (Al-Futtaim Automotive)`;
}

// UAE car loans are usually quoted as a flat rate: interest = principal × rate × years, spread evenly.
export function monthlyPayment(price: number, downPct: number, termMonths: number, flatRate: number) {
  const principal = price * (1 - downPct / 100);
  const interest = principal * (flatRate / 100) * (termMonths / 12);
  return Math.round((principal + interest) / termMonths);
}

export function financeSummary(price: number, downPct: number, termMonths: number) {
  return {
    down: Math.round((price * downPct) / 100),
    low: monthlyPayment(price, downPct, termMonths, flatRateRange.low),
    high: monthlyPayment(price, downPct, termMonths, flatRateRange.high),
  };
}

// Typical comprehensive cover is ~1.5%–3% of the car's value a year (UAE insurance guides, 2026).
export function insuranceEstimate(price: number) {
  return { low: Math.round(price * 0.015), high: Math.round(price * 0.03) };
}

// Highest car price whose monthly payment stays within a monthly budget. Uses the top of the
// indicative rate range, so the payment fits even at the less favourable rate.
export function maxPriceForMonthly(monthly: number, downPct: number, termMonths: number) {
  const perAedMonthly = ((1 - downPct / 100) * (1 + (flatRateRange.high / 100) * (termMonths / 12))) / termMonths;
  return Math.floor(monthly / perAedMonthly / 100) * 100;
}

// The price ceiling to search with: the price budget, or the one implied by a monthly budget.
export function effectiveBudget(answers: CarAnswers) {
  return answers.budgetMode === "monthly" && answers.monthlyBudget
    ? maxPriceForMonthly(answers.monthlyBudget, answers.downPct, answers.termMonths)
    : answers.budget;
}

// What a car really costs in its first year: finance = down payment + 12 payments + insurance; cash = price + insurance.
export function firstYearCost(price: number, answers: CarAnswers) {
  const insurance = insuranceEstimate(price);
  if (answers.payment === "finance") {
    const finance = financeSummary(price, answers.downPct, answers.termMonths);
    return { low: finance.down + finance.low * 12 + insurance.low, high: finance.down + finance.high * 12 + insurance.high };
  }
  return { low: price + insurance.low, high: price + insurance.high };
}

export function matchingCars(answers: CarAnswers) {
  const fits = (car: CarModel) =>
    (answers.make === "any" || car.make === answers.make) &&
    (answers.body === "any" || car.body === answers.body) &&
    (answers.fuel === "any" || car.fuel === answers.fuel);
  const candidates = carCatalog.filter(fits).sort((a, b) => a.price - b.price);
  const ceiling = effectiveBudget(answers);
  const withinBudget = candidates.filter((car) => ceiling === 0 || car.price <= ceiling);
  // If nothing fits the budget, show the closest options above it instead of an empty page.
  return withinBudget.length > 0
    ? { cars: withinBudget, overBudget: false }
    : { cars: candidates.slice(0, 3), overBudget: candidates.length > 0 };
}

export const carSources = [
  { label: "u.ae — getting a car loan (80% max, 60 months)", href: "https://u.ae/en/information-and-services/finance-and-investment/loans-for-individuals/getting-a-car-loan" },
  { label: "Pitstop Arabia — UAE car loan rates (2026)", href: "https://www.pitstoparabia.com/en/news/things-to-consider-before-taking-car-loan" },
  { label: "Al-Futtaim Finance", href: "https://www.alfuttaim.com/en/our-brands/al-futtaim-finance/" },
  { label: "Al-Futtaim Automall — how to trade in your car", href: "https://www.automall.ae/en/news/how-to-trade-in-your-car" },
  { label: "YallaMotor — Honda, Lexus, Volvo and BYD UAE prices", href: "https://uae.yallamotor.com/new-cars/honda/prices" },
  { label: "Drive Arabia — Lexus UAE prices", href: "https://www.drivearabia.com/carprices/uae/lexus/lexus-es/2026/" },
  { label: "ArabWheels — UAE car insurance cost 2026", href: "https://www.arabwheels.ae/blog/uae-car-insurance-cost-2026/" },
];
