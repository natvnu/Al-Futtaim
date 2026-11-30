// Offer and plan estimates shared by the moving plan, the package request and My Al-Futtaim.
// Market figures are indicative public ranges (2025–26), never Al-Futtaim quotes.
import { CarMake, carCatalog, dealerFor, financeSummary, insuranceEstimate } from "./car-journey-data";
import { newPriceFor, valueTradeIn } from "./trade-in";
import { driveAwayFees, formatDay, maintenanceCost, maintenancePlan } from "./car-offer";
import { BusinessOrder, CarQuote, MoveTiming, MovingAnswers, PackageRequest, ageGroupLabels, businessUnitPrices, buyingCosts, childAgesOf, rentingCosts, schoolFeeFor, schoolTerms } from "./concierge-store";

// A new car from the Al-Futtaim catalogue, by its full name (e.g. "Honda HR-V").
export function catalogCar(name: string) {
  return carCatalog.find((car) => `${car.make} ${car.name}` === name);
}

// Lines added automatically with an accepted home (renting or buying costs); not chosen on their own.
export const homeCostKeys = ["renting-costs", "housing-fee", "buying-costs"];

// Approximate move-in date for a timing answer, counted from today.
export function moveDateFor(timing: MoveTiming | undefined, from = new Date()) {
  const monthsAhead = { soon: 1, "1-3": 2, "3-6": 4, unsure: 1 }[timing ?? "unsure"];
  return new Date(from.getFullYear(), from.getMonth() + monthsAhead, 1);
}

// Which school term a child would join after the move (KHDA 2026–27, September-start schools).
export function schoolTermNote(timing: MoveTiming | undefined, from = new Date()) {
  const move = moveDateFor(timing, from);
  const term = schoolTerms.find((item) => new Date(item.start) >= move) ?? schoolTerms[schoolTerms.length - 1];
  const moveText = move.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  return timing === "unsure"
    ? `The next start is ${term.label}. Mid-year places depend on availability, so apply as early as you can.`
    : `You move around ${moveText}; the next start is ${term.label}. Mid-year places depend on availability, so apply now.`;
}

export function formatDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// Indicative UAE market ranges gathered from public listing and comparison sites (2025–2026).
// They are NOT Al-Futtaim prices or quotes: they only give the demo a realistic sense of scale.
export type Period = "one-off" | "year" | "month";
// months: for monthly costs that only run for part of the year (e.g. a 6-month car rental).
// firstYear: what the line really costs in the first year when that differs from the headline amount,
// e.g. a financed car: down payment + 12 monthly payments + insurance, not the full price.
export type Estimate = { low: number; high: number; period: Period; basis: string; months?: number; firstYear?: { low: number; high: number; note: string } };
// key: identifies the line so it can be accepted or skipped on its own.
// group: lines in the same group are alternatives (two homes, two schools); the total counts the first accepted one.
export type OfferLine = { key?: string; title: string; covers: string[]; estimate?: Estimate; noEstimate?: string; group?: string; alternativeNote?: string };
export type OfferPart = { business: string; lines: OfferLine[] };

const periodLabels: Record<Period, string> = { "one-off": "one-off", year: "per year", month: "per month" };

export const marketSources = [
  { label: "Property Finder — Dubai Festival City rent averages (2026)", href: "https://propertyfinder.ae/en/rent/dubai/apartments-for-rent-dubai-festival-city.html?page=4" },
  { label: "Property Finder — Dubai Festival City sale transactions", href: "https://www.propertyfinder.ae/en/transactions/buy/dubai/dubai-festival-city" },
  { label: "Real Estate Club Dubai — furniture package costs 2026", href: "https://realestateclubdubai.com/blog/property-management/furniture-packages-new-dubai-apartments-2026-cost-airbnb-vs-long-let" },
  { label: "Lalamove — furnishing a Dubai apartment on a budget", href: "https://www.lalamove.com/en-ae/blog/how-to-furnish-your-apartment-in-dubai-on-a-budget" },
  { label: "Auto to Rental — monthly car rental prices in Dubai (2026)", href: "https://autotorental.com/blog/monthly-car-rental-dubai-guide" },
  { label: "dubizzle — pre-owned car market report 2025", href: "https://www.dubizzle.com/blog/cars/annual-pre-owned-non-luxury-car-market-report-2025/" },
  { label: "YallaMotor — best used cars under AED 50,000 (2026)", href: "https://www.yallamotor.com/news/best-used-cars-for-sale-uae-2026-30-reliable-under-50000-aed-55308" },
  { label: "ArabWheels — UAE car insurance cost 2026", href: "https://www.arabwheels.ae/blog/uae-car-insurance-cost-2026/" },
  { label: "Pacific Prime — UAE family health insurance 2026", href: "https://www.pacificprime.com/blog/dubai-insurance-uae-family-health-insurance.html" },
  { label: "Shory — UAE medical insurance prices", href: "https://www.shory.com/individual-health-insurance/blog/uae-medical-insurance-prices-real-costs-that-most-expats-dont-know" },
  { label: "Deira International School — fees and payments (2025–26)", href: "https://www.disdubai.ae/fees-and-payments-dis" },
  { label: "KHDA — Deira International School fees by year group", href: "https://web.khda.gov.ae/en/Education-Directory/Schools/School-Details?CenterID=124&Id=280" },
  { label: "Toyota UAE — model pages with published starting prices", href: "https://www.toyota.ae/en/new-cars/rav4/" },
  { label: "Marks & Spencer UAE — men’s suits listing", href: "https://marksandspencerme.tp1.euw1.kibocommerce.com/en-ae/l/men/formalwear/suits" },
  { label: "Zara UAE — men’s suits (e.g. slim fit comfort suit)", href: "https://www.zara.com/ae/en/slim-fit-comfort-suit-pT9445355364.html" },
  { label: "Universal American School — fees (via doris.school)", href: "https://www.doris.school/schools/united-arab-emirates/universal-american-school" },
  { label: "Gulf News — 11 extra costs when renting in Dubai", href: "https://gulfnews.com/living-in-uae/housing/dubai-rental-costs-ejari-dewa-deposits-moving-fees-1.500296020" },
  { label: "Property Finder — hidden costs of renting in Dubai", href: "https://www.propertyfinder.ae/blog/look-out-for-the-6-hidden-costs-of-renting-in-dubai" },
  { label: "Khaleej Times — renting in Dubai: fees and documents", href: "https://www.khaleejtimes.com/your-guide-to-renting-in-dubai" },
  { label: "Property Finder — DLD fees when buying in Dubai", href: "https://www.propertyfinder.ae/blog/dld-fees-dubai/" },
  { label: "Bayut — total cost of buying property in Dubai", href: "https://www.bayut.com/mybayut/cost-buying-property-dubai/" },
  { label: "KHDA — academic calendar for Dubai private schools", href: "https://web.khda.gov.ae/en/resources/academic-calendar-dubai-private-schools" },
  { label: "HSBC UAE — home insurance premiums", href: "https://www.hsbc.ae/insurance/general/home-insurance" },
  { label: "ExpatWoman — what to buy for your first Dubai home", href: "https://www.expatwoman.com/node/310863" },
];

// One-off costs of buying a home on top of the price, from a price range.
export function buyingCostLine(price: Estimate): OfferLine {
  const c = buyingCosts;
  const mortgageFees = (value: number) => (value * c.loanShare * c.mortgageRegPct) / 100 + c.mortgageAdmin + c.valuation;
  return {
    key: "buying-costs",
    title: "Buying costs",
    covers: [`Dubai Land Department transfer fee ${c.dldPct}% of the price`, `Trustee and registration about AED ${formatAed(c.trustee)}`, "Agency fee about 2% + VAT, if you use an agent", "With a mortgage: registration 0.25% of the loan + AED 290, and a valuation", "Most banks also need a 20–25% down payment from expat first-time buyers"],
    estimate: {
      low: Math.round((price.low * c.dldPct) / 100 + c.trustee),
      high: Math.round((price.high * (c.dldPct + c.agencyPct)) / 100 + c.trustee + mortgageFees(price.high)),
      period: "one-off",
      basis: "Transfer fee + trustee; agency and mortgage fees added at the top of the range (down payment not included)",
    },
  };
}

// One-off renting costs on top of the rent, and the yearly housing fee, from a rent range.
export function rentingCostLines(rent: Estimate, furnished: boolean): OfferLine[] {
  const c = rentingCosts;
  const depositPct = furnished ? c.depositFurnishedPct : c.depositPct;
  const fixed = c.ejari + c.dewaDeposit + c.dewaActivation;
  return [
    {
      key: "renting-costs",
      title: "Move-in costs for renting",
      covers: [`Security deposit ${depositPct}% of the rent (refundable)`, "Agency fee up to 5% + VAT — often not charged when renting directly from Dubai Festival City", `Ejari tenancy registration (about AED ${c.ejari})`, `DEWA deposit AED ${formatAed(c.dewaDeposit)} (refundable) and activation`],
      estimate: {
        low: Math.round((rent.low * depositPct) / 100 + fixed),
        high: Math.round((rent.high * (depositPct + c.agencyPct)) / 100 + fixed),
        period: "one-off",
        basis: "Deposit + Ejari + DEWA, plus the agency fee at the top of the range",
      },
    },
    {
      key: "housing-fee",
      title: "Dubai housing fee",
      covers: ["5% of the annual rent, collected monthly through your DEWA bill"],
      estimate: { low: Math.round((rent.low * c.housingFeePct) / 100), high: Math.round((rent.high * c.housingFeePct) / 100), period: "year", basis: "5% of the annual rent" },
    },
  ];
}

// Everything for the first year in one number: one-off costs + yearly costs + monthly costs × the months they run.
export function firstYearTotal(parts: OfferPart[]) {
  const counted = new Set<string>();
  let low = 0;
  let high = 0;
  for (const part of parts) for (const line of part.lines) {
    if (!line.estimate) continue;
    if (line.group) {
      if (counted.has(line.group)) continue;
      counted.add(line.group);
    }
    if (line.estimate.firstYear) {
      low += line.estimate.firstYear.low;
      high += line.estimate.firstYear.high;
      continue;
    }
    const factor = line.estimate.period === "month" ? Math.min(line.estimate.months ?? 12, 12) : 1;
    low += line.estimate.low * factor;
    high += line.estimate.high * factor;
  }
  return low > 0 ? { low, high } : null;
}

export function rentEstimate(bedrooms?: string): Estimate {
  switch (bedrooms) {
    case "1": return { low: 100_000, high: 120_000, period: "year", basis: "Dubai Festival City 1-bedroom asking rents and area average" };
    case "2": return { low: 155_000, high: 170_000, period: "year", basis: "Dubai Festival City 2-bedroom asking rents and area average" };
    case "3": return { low: 230_000, high: 240_000, period: "year", basis: "Dubai Festival City 3-bedroom area averages" };
    case "4": return { low: 240_000, high: 318_000, period: "year", basis: "Upper end of listed Al Badia Living rents" };
    default: return { low: 92_000, high: 318_000, period: "year", basis: "Full range of listed Al Badia Living rents, all sizes" };
  }
}

export function furnitureEstimate(bedrooms?: string): Estimate {
  if (bedrooms === "1") return { low: 15_000, high: 25_000, period: "one-off", basis: "Budget furnishing guides for small Dubai apartments" };
  if (bedrooms === "2") return { low: 25_000, high: 35_000, period: "one-off", basis: "Budget furnishing guides for a 2-bedroom Dubai apartment" };
  return { low: 25_000, high: 65_000, period: "one-off", basis: "Budget to premium furniture packages for larger apartments" };
}

export function medicalEstimate(household?: string): Estimate {
  if (household === "family") return { low: 7_000, high: 14_900, period: "year", basis: "Typical private family plans for a family of four" };
  if (household === "couple") return { low: 6_000, high: 14_000, period: "year", basis: "Two typical mid-tier individual plans" };
  return { low: 3_000, high: 7_000, period: "year", basis: "Typical mid-tier individual plans" };
}

export function formatAed(value: number) {
  return value >= 1_000_000 ? `${(value / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}M` : value.toLocaleString("en-AE");
}

// "AED 1,000–2,000", or a single amount when both ends are the same.
export function formatRange(range: { low: number; high: number }) {
  return range.low === range.high ? `AED ${formatAed(range.low)}` : `AED ${formatAed(range.low)}–${formatAed(range.high)}`;
}

export function formatEstimate(estimate: Pick<Estimate, "low" | "high" | "period">) {
  const amount = estimate.low === estimate.high ? formatAed(estimate.low) : `${formatAed(estimate.low)}–${formatAed(estimate.high)}`;
  return `AED ${amount} ${periodLabels[estimate.period]}`;
}

// The first-year breakdown text for lines whose first year differs from their headline price (e.g. a financed car).
export function firstYearNotes(parts: OfferPart[]) {
  const counted = new Set<string>();
  const notes: string[] = [];
  for (const part of parts) for (const line of part.lines) {
    if (!line.estimate) continue;
    if (line.group) {
      if (counted.has(line.group)) continue;
      counted.add(line.group);
    }
    if (line.estimate.firstYear) notes.push(`${formatRange(line.estimate.firstYear)} for the car (${line.estimate.firstYear.note})`);
  }
  return notes;
}

export function estimateTotals(parts: OfferPart[]) {
  const totals: Partial<Record<Period, { low: number; high: number }>> = {};
  const countedGroups = new Set<string>();
  for (const part of parts) for (const line of part.lines) {
    if (!line.estimate) continue;
    if (line.group) {
      if (countedGroups.has(line.group)) continue;
      countedGroups.add(line.group);
    }
    // Lines with their own first-year figure are explained separately (see firstYearNotes).
    if (line.estimate.firstYear) continue;
    const total = totals[line.estimate.period] ?? { low: 0, high: 0 };
    total.low += line.estimate.low;
    total.high += line.estimate.high;
    totals[line.estimate.period] = total;
  }
  return (["one-off", "year", "month"] as Period[]).filter((period) => totals[period]).map((period) => ({ period, ...totals[period]! }));
}

// Which Al-Futtaim business prepares the offer for a plan item.
export function businessForItem(item: { brand: string; section: string }) {
  if (item.section === "Choose your car" || item.section === "Maintenance package") return dealerFor(item.brand.split(" ")[0] as CarMake);
  if (item.section === "Find a home") return "Dubai Festival City";
  const car = item.section === "Get around" ? catalogCar(item.brand) : undefined;
  if (car) return dealerFor(car.make);
  if (item.brand.startsWith("Toyota ")) return "Toyota (Al-Futtaim Motors)";
  if (item.brand.startsWith("Orient")) return "Orient Insurance";
  return item.brand;
}

// Describes what each business's part of the offer would cover. No prices are invented:
// each business quotes its own.
export function describeOfferLine(item: { brand: string; section: string }, answers?: MovingAnswers, order?: BusinessOrder, car?: CarQuote): OfferLine {
  if (car && item.section === "Choose your car") {
    const model = car.models.find((entry) => `${entry.make} ${entry.name}` === item.brand);
    const plan = car.answers;
    const finance = model ? financeSummary(model.price, plan.downPct, plan.termMonths) : null;
    const insurance = model ? insuranceEstimate(model.price) : null;
    return {
      title: `${item.brand} — on-the-road price`,
      covers: [
        "Grade, colour, registration and delivery date",
        `Registration & plates about AED ${formatAed(driveAwayFees.registration)} and a Salik tag AED ${formatAed(driveAwayFees.salikTag)}`,
        ...(car.bookings?.testDrive?.car === item.brand
          ? [`Test drive: ${formatDay(car.bookings.testDrive.date)} at ${car.bookings.testDrive.time}, ${car.bookings.testDrive.place}`]
          : car.testDrive && !car.bookings ? ["Test drive booked by the dealer"] : []),
        ...(car.bookings?.reservation?.car === item.brand ? ["Reserved in stock — the dealer confirms the deposit and refund terms"] : []),
        ...(plan.payment === "finance" && finance ? [`Finance: AED ${formatAed(finance.down)} down (${plan.downPct}%), about AED ${formatAed(finance.low)}–${formatAed(finance.high)} a month over ${plan.termMonths} months`] : ["Cash price and current promotions"]),
        ...(insurance ? [`Insurance: about AED ${formatAed(insurance.low)}–${formatAed(insurance.high)} a year (1.5–3% of value)`] : []),
      ],
      ...(model ? {
        estimate: {
          low: model.price,
          high: model.price,
          period: "one-off" as const,
          basis: "Indicative starting price; higher grades and options cost more",
          firstYear: plan.payment === "finance" && finance && insurance
            ? { low: finance.down + finance.low * 12 + insurance.low, high: finance.down + finance.high * 12 + insurance.high, note: `down payment + 12 monthly payments + insurance` }
            : insurance ? { low: model.price + insurance.low, high: model.price + insurance.high, note: "cash price + first year of insurance" } : undefined,
        },
      } : {}),
    };
  }
  if (car && item.section === "Maintenance package") {
    const make = item.brand.split(" ")[0] as CarMake;
    const years = car.maintenanceYears ?? 0;
    const cost = maintenanceCost(make, years);
    const plan = maintenancePlan(make);
    return {
      title: `${years}-year ${plan.name}`,
      covers: ["Scheduled servicing at the brand’s Al-Futtaim service centre", "Paid with the car, so no service bills for the period"],
      estimate: { low: cost.low, high: cost.high, period: "one-off" as const, basis: plan.basis },
    };
  }
  if (car && item.section === "Finance it") {
    const makes = car.models.map((model) => model.make);
    return {
      title: `Car finance: ${car.answers.downPct}% down over ${car.answers.termMonths} months`,
      covers: ["Flat rate, total cost and approval conditions", ...(makes.some((make) => make === "Toyota" || make === "Lexus") ? ["Flex Drive option for Toyota and Lexus: lower payments in the first two years"] : [])],
      noEstimate: "Monthly payment per car is shown above; Al-Futtaim Finance confirms the rate",
    };
  }
  if (car && (item.section === "Trade in" || item.section === "Used car")) {
    return item.section === "Used car"
      ? { title: "Inspected used cars from Automall", covers: ["Stock within your budget", "Warranty and inspection report"], noEstimate: "Priced per car by Automall" }
      : (() => {
        const details = car.answers.tradeInCar;
        const value = details && newPriceFor(details) > 0 ? valueTradeIn(details) : null;
        return {
          title: `Trade-in valuation${car.tradeInCar ? ` for your ${car.tradeInCar}` : ""}`,
          covers: ["Online valuation, then inspection at a showroom", "Value deducted from your new car’s price", ...(details && details.loan > 0 ? [`Settles your AED ${formatAed(details.loan)} car loan`] : [])],
          noEstimate: value
            ? `Indicative Automall offer about AED ${formatAed(value.offer.low)}–${formatAed(value.offer.high)}, deducted from the price — confirmed after inspection`
            : "Valued by Automall after inspection — deducted from the price",
        };
      })();
  }
  if (item.section === "Business order" && order) {
    const unitPrice = businessUnitPrices[item.brand]?.[order.item];
    return {
      title: `${order.quantity} ${order.item} from ${item.brand}`,
      covers: ["Bulk / corporate pricing", "Size run, fittings and alterations", order.neededBy ? `Delivery by ${formatDate(order.neededBy)}` : "Delivery date", "VAT invoice for your company"],
      ...(unitPrice
        ? { estimate: { low: unitPrice.low * order.quantity, high: unitPrice.high * order.quantity, period: "one-off" as const, basis: `Store prices AED ${formatAed(unitPrice.low)}–${formatAed(unitPrice.high)} per ${unitPrice.unit} × ${order.quantity}, before any corporate discount` } }
        : { noEstimate: `No reliable public price found — ${item.brand} quotes its own bulk price` }),
    };
  }
  const bedrooms = !answers || answers.bedrooms === "Any" ? "" : `${answers.bedrooms === "4" ? "4+" : answers.bedrooms}-bedroom `;
  const family = answers?.household === "family";
  if (item.section === "Find a home") {
    if (answers?.intent === "buy") {
      return {
        title: `Purchase of a ${bedrooms}home at ${item.brand}`,
        covers: ["Available units and floor plans", "Price, payment plan and handover date"],
        ...(answers.bedrooms === "2"
          ? { estimate: { low: 2_250_000, high: 3_600_000, period: "one-off" as const, basis: "Dubai Festival City 2-bedroom sales (area median to Marsa Plaza asking prices)" } }
          : { noEstimate: "No reliable market range for this size — priced by Dubai Festival City" }),
      };
    }
    return { title: `Rental of a ${bedrooms}home at ${item.brand}`, covers: ["Available units and floor plans", "Annual rent, payment terms and move-in date"], estimate: rentEstimate(answers?.bedrooms) };
  }
  if (item.section === "Find a school") {
    const ages = childAgesOf(answers);
    const fees = ages.map((age) => ({ age, ...schoolFeeFor(item.brand, age) }));
    const childText = `${ages.length === 3 ? "3+" : ages.length} ${ages.length === 1 ? "child" : "children"}`;
    return {
      title: `School places for ${childText} at ${item.brand}`,
      covers: [...fees.map((fee, index) => `Child ${index + 1} (${ageGroupLabels[fee.age]}): ${fee.stage}`), "Transport, uniform and meals charged separately"],
      estimate: {
        low: fees.reduce((sum, fee) => sum + fee.low, 0),
        high: fees.reduce((sum, fee) => sum + fee.high, 0),
        period: "year",
        basis: `Published 2025–26 tuition by age: ${fees.map((fee) => `AED ${fee.low === fee.high ? formatAed(fee.low) : `${formatAed(fee.low)}–${formatAed(fee.high)}`}`).join(" + ")}`,
      },
    };
  }
  const newCar = catalogCar(item.brand);
  if (newCar) {
    return {
      title: `A new ${item.brand}`,
      covers: [`${newCar.body} · ${newCar.fuel} · ${dealerFor(newCar.make)}`, "Grade, colour and delivery date", "Trade-in and finance options"],
      estimate: { low: newCar.price, high: newCar.price, period: "one-off", basis: "Indicative UAE starting price; higher grades and options cost more" },
    };
  }
  switch (item.brand) {
    case "Orient Home Insurance": return { title: "Home contents insurance", covers: ["Furniture, electronics and belongings against fire, theft and water damage", "Personal liability", answers?.intent === "buy" ? "Building cover for owners" : "Contents-only cover for tenants"], estimate: { low: 300, high: 1_100, period: "year", basis: "Typical UAE contents cover for an apartment (published bank premiums AED 390–1,095)" } };
    case "Plug-Ins": return answers?.furnished === "furnished"
      ? { title: "Electronics for a furnished home", covers: ["TV, small kitchen appliances and IT", "White goods are often included — check your lease"], noEstimate: "Depends on what the furnished home already includes" }
      : { title: "Appliances and electronics for your home", covers: ["Fridge, washing machine and cooker if not included", "TV, small kitchen appliances and IT", "Delivery and installation"], estimate: { low: 5_000, high: 12_000, period: "one-off", basis: "Fridge, washer, TV and small appliances at new prices (Dubai moving guides)" } };
    case "HealthHub by Al-Futtaim": return { title: family ? "A family doctor and clinic" : "A doctor and clinic near you", covers: ["General practice and specialists", family ? "Paediatrics and vaccinations" : "Health checks and vaccinations", "Pharmacy and diagnostics"], noEstimate: "Consultation costs depend on your medical insurance" };
    case "Al-Futtaim Auto Centers": return { title: "Servicing for your car", covers: ["Scheduled servicing for any make", "Tyres, batteries and repairs"], noEstimate: "Quoted per car and service" };
    case "IKEA": return answers?.furnished === "furnished"
      ? { title: "Finishing touches for a furnished home", covers: ["Bedding, kitchenware and storage", family ? "Children’s room extras" : "Lighting and decor"], noEstimate: "Depends on what the furnished home already includes" }
      : { title: `Furniture for your ${bedrooms}home`, covers: ["Room-by-room furniture selection", family ? "Children’s rooms and storage" : "Storage and kitchen basics", "Delivery and assembly options"], estimate: furnitureEstimate(answers?.bedrooms) };
    case "ACE": return { title: "Move-in essentials kit", covers: ["Tools and hardware for assembling and hanging", "Cleaning and everyday essentials"], estimate: { low: 1_000, high: 2_500, period: "one-off", basis: "Typical small household essentials when setting up a Dubai home" } };
    case "Toys\"R\"Us UAE": return { title: "Toys and school essentials", covers: ["Toys and baby items", "School essentials for the new term"], noEstimate: "No reliable public market range — depends entirely on what you choose" };
    case "Hertz UAE": {
      const months = answers?.rentalMonths ?? 3;
      const monthly = family ? { low: 2_400, high: 3_500, kind: "a compact SUV" } : { low: 1_500, high: 2_800, kind: "an economy or compact sedan" };
      return {
        title: `Car rental for ${months} month${months === 1 ? "" : "s"}`,
        covers: [months >= 6 ? "Long-term rental contract" : "Short-term rental", family ? "A vehicle with room for the family" : "A vehicle class to suit you", ...(months === 12 ? ["Annual contracts are often cheaper per month"] : [])],
        estimate: { low: monthly.low, high: monthly.high, period: "month", months, basis: `Typical monthly rental for ${monthly.kind} in Dubai · about AED ${formatAed(monthly.low * months)}–${formatAed(monthly.high * months)} over ${months} month${months === 1 ? "" : "s"}` },
      };
    }
    case "Al-Futtaim Automall": return { title: "Used car selection", covers: ["Inspected used cars matching your needs", "Warranty terms"], estimate: { low: 30_000, high: 62_000, period: "one-off", basis: "Popular used sedans in the UAE (e.g. 2021–2025 Corolla, budget family cars)" } };
    case "Orient Motor Insurance": return { title: "Motor insurance for your car", covers: ["Cover options, excess and add-ons"], estimate: { low: 1_200, high: 2_500, period: "year", basis: "Typical comprehensive cover for a family sedan in the UAE" } };
    case "Orient Insurance": return { title: family ? "Family medical cover" : answers?.household === "couple" ? "Medical cover for two" : "Individual medical cover", covers: ["Plan benefits and hospital network", "Eligibility for your visa"], estimate: medicalEstimate(answers?.household) };
    default: return { title: item.brand, covers: [] };
  }
}

export function offerParts(request: PackageRequest): OfferPart[] {
  const parts = new Map<string, OfferPart>();
  // Homes are alternatives to each other, and so are schools: count each kind's market range once.
  const estimatedAlternatives = new Set<string>();
  for (const item of request.items) {
    const business = businessForItem(item);
    if (!request.businesses.includes(business)) continue;
    const part = parts.get(business) ?? { business, lines: [] };
    const line = describeOfferLine(item, request.answers, request.order, request.car);
    line.key = item.brand;
    // Alternatives: two homes, two schools, two new cars, or several stores quoting the same business order.
    const group = item.section === "Find a home" ? "home" : item.section === "Find a school" ? "school" : item.section === "Business order" ? "store" : item.section === "Maintenance package" ? null
      : item.section === "Choose your car" || catalogCar(item.brand) || item.brand.startsWith("Toyota ") ? "car" : null;
    // Grouped even without a price, so e.g. a store with no public price is still treated as an alternative.
    if (group) {
      line.group = group;
      if (estimatedAlternatives.has(group)) line.alternativeNote = `Alternative ${group} — only one is counted in the total`;
      estimatedAlternatives.add(group);
    }
    part.lines.push(line);
    parts.set(business, part);
  }
  // A rented home brings its own costs on top of the rent; add them once, to the home's business.
  const homePart = parts.get("Dubai Festival City");
  const firstRent = homePart?.lines.find((line) => line.estimate?.period === "year");
  if (homePart && firstRent?.estimate && (request.kind ?? "moving") === "moving" && request.answers?.intent !== "buy") {
    homePart.lines.push(...rentingCostLines(firstRent.estimate, request.answers?.furnished === "furnished"));
  }
  const firstPrice = homePart?.lines.find((line) => line.group === "home" && line.estimate?.period === "one-off");
  if (homePart && firstPrice?.estimate && request.answers?.intent === "buy") homePart.lines.push(buyingCostLine(firstPrice.estimate));
  return [...parts.values()];
}

