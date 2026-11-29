"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { CarMake, dealerFor, financeSummary, insuranceEstimate } from "./car-journey-data";
import { BusinessOrder, CarQuote, ConsentRecord, MovingAnswers, PackageRequest, SavedMovingPlan, SearchRecord, ageGroupLabels, businessUnitPrices, carPlanLabels, carPlanOf, childAgesOf, householdLabels, movingNewCars, requestStatuses, schoolFeeFor, schoolLabels, timingLabels } from "./concierge-store";

type Props = {
  savedPlan: SavedMovingPlan | null;
  requests: PackageRequest[];
  consents: ConsentRecord[];
  onContinuePlan: () => void;
  onStartPlan: () => void;
  onAdvanceRequest: (ref: string) => void;
  onDecideRequest: (ref: string, accepted: string[]) => void;
  onToggleConsent: (business: string) => void;
  searches: SearchRecord[];
  onSearchAgain: (query: string) => void;
  onRemoveSearch: (id: string) => void;
  onClearAll: () => void;
  onBack: () => void;
};

function formatDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// Indicative UAE market ranges gathered from public listing and comparison sites (2025–2026).
// They are NOT Al-Futtaim prices or quotes: they only give the demo a realistic sense of scale.
type Period = "one-off" | "year" | "month";
type Estimate = { low: number; high: number; period: Period; basis: string };
// group: lines in the same group are alternatives (two homes, two schools); the total counts the first accepted one.
type OfferLine = { title: string; covers: string[]; estimate?: Estimate; noEstimate?: string; group?: string; alternativeNote?: string };
type OfferPart = { business: string; lines: OfferLine[] };

const periodLabels: Record<Period, string> = { "one-off": "one-off", year: "per year", month: "per month" };

const marketSources = [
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
];

function rentEstimate(bedrooms?: string): Estimate {
  switch (bedrooms) {
    case "1": return { low: 100_000, high: 120_000, period: "year", basis: "Dubai Festival City 1-bedroom asking rents and area average" };
    case "2": return { low: 155_000, high: 170_000, period: "year", basis: "Dubai Festival City 2-bedroom asking rents and area average" };
    case "3": return { low: 230_000, high: 240_000, period: "year", basis: "Dubai Festival City 3-bedroom area averages" };
    case "4": return { low: 240_000, high: 318_000, period: "year", basis: "Upper end of listed Al Badia Living rents" };
    default: return { low: 92_000, high: 318_000, period: "year", basis: "Full range of listed Al Badia Living rents, all sizes" };
  }
}

function furnitureEstimate(bedrooms?: string): Estimate {
  if (bedrooms === "1") return { low: 15_000, high: 25_000, period: "one-off", basis: "Budget furnishing guides for small Dubai apartments" };
  if (bedrooms === "2") return { low: 25_000, high: 35_000, period: "one-off", basis: "Budget furnishing guides for a 2-bedroom Dubai apartment" };
  return { low: 25_000, high: 65_000, period: "one-off", basis: "Budget to premium furniture packages for larger apartments" };
}

function medicalEstimate(household?: string): Estimate {
  if (household === "family") return { low: 7_000, high: 14_900, period: "year", basis: "Typical private family plans for a family of four" };
  if (household === "couple") return { low: 6_000, high: 14_000, period: "year", basis: "Two typical mid-tier individual plans" };
  return { low: 3_000, high: 7_000, period: "year", basis: "Typical mid-tier individual plans" };
}

function formatAed(value: number) {
  return value >= 1_000_000 ? `${(value / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}M` : value.toLocaleString("en-AE");
}

function formatEstimate(estimate: Pick<Estimate, "low" | "high" | "period">) {
  const amount = estimate.low === estimate.high ? formatAed(estimate.low) : `${formatAed(estimate.low)}–${formatAed(estimate.high)}`;
  return `AED ${amount} ${periodLabels[estimate.period]}`;
}

function estimateTotals(parts: OfferPart[]) {
  const totals: Partial<Record<Period, { low: number; high: number }>> = {};
  const countedGroups = new Set<string>();
  for (const part of parts) for (const line of part.lines) {
    if (!line.estimate) continue;
    if (line.group) {
      if (countedGroups.has(line.group)) continue;
      countedGroups.add(line.group);
    }
    const total = totals[line.estimate.period] ?? { low: 0, high: 0 };
    total.low += line.estimate.low;
    total.high += line.estimate.high;
    totals[line.estimate.period] = total;
  }
  return (["one-off", "year", "month"] as Period[]).filter((period) => totals[period]).map((period) => ({ period, ...totals[period]! }));
}

// Which Al-Futtaim business prepares the offer for a plan item.
function businessForItem(item: { brand: string; section: string }) {
  if (item.section === "Choose your car") return dealerFor(item.brand.split(" ")[0] as CarMake);
  if (item.section === "Find a home") return "Dubai Festival City";
  if (item.brand.startsWith("Toyota ")) return "Toyota (Al-Futtaim Motors)";
  if (item.brand.startsWith("Orient")) return "Orient Insurance";
  return item.brand;
}

// Describes what each business's part of the offer would cover. No prices are invented:
// each business quotes its own.
function describeOfferLine(item: { brand: string; section: string }, answers?: MovingAnswers, order?: BusinessOrder, car?: CarQuote): OfferLine {
  if (car && item.section === "Choose your car") {
    const model = car.models.find((entry) => `${entry.make} ${entry.name}` === item.brand);
    const plan = car.answers;
    const finance = model ? financeSummary(model.price, plan.downPct, plan.termMonths) : null;
    const insurance = model ? insuranceEstimate(model.price) : null;
    return {
      title: `${item.brand} — on-the-road price`,
      covers: [
        "Grade, colour, registration and delivery date",
        ...(car.testDrive ? ["Test drive booked by the dealer"] : []),
        ...(plan.payment === "finance" && finance ? [`Finance: AED ${formatAed(finance.down)} down (${plan.downPct}%), about AED ${formatAed(finance.low)}–${formatAed(finance.high)} a month over ${plan.termMonths} months`] : ["Cash price and current promotions"]),
        ...(insurance ? [`Insurance: about AED ${formatAed(insurance.low)}–${formatAed(insurance.high)} a year (1.5–3% of value)`] : []),
      ],
      ...(model ? { estimate: { low: model.price, high: model.price, period: "one-off" as const, basis: "Indicative starting price; higher grades and options cost more" } } : {}),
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
      : { title: `Trade-in valuation${car.tradeInCar ? ` for your ${car.tradeInCar}` : ""}`, covers: ["Online valuation, then inspection at a showroom", "Value deducted from your new car’s price"], noEstimate: "Valued by Automall after inspection — deducted from the price" };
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
  const newCar = [...movingNewCars.family, ...movingNewCars.other].find((car) => car.brand === item.brand);
  if (newCar) {
    return {
      title: `A new ${newCar.brand}`,
      covers: [`${newCar.body} from the Toyota UAE range`, "Grade, colour and delivery date", "Trade-in and finance options"],
      estimate: { low: newCar.price, high: newCar.price, period: "one-off", basis: "Published UAE starting price; higher grades and options cost more" },
    };
  }
  switch (item.brand) {
    case "IKEA": return { title: `Furniture for your ${bedrooms}home`, covers: ["Room-by-room furniture selection", family ? "Children’s rooms and storage" : "Storage and kitchen basics", "Delivery and assembly options"], estimate: furnitureEstimate(answers?.bedrooms) };
    case "ACE": return { title: "Move-in essentials kit", covers: ["Tools and hardware for assembling and hanging", "Cleaning and everyday essentials"], estimate: { low: 1_000, high: 2_500, period: "one-off", basis: "Typical small household essentials when setting up a Dubai home" } };
    case "Toys\"R\"Us UAE": return { title: "Toys and school essentials", covers: ["Toys and baby items", "School essentials for the new term"], noEstimate: "No reliable public market range — depends entirely on what you choose" };
    case "Hertz UAE": {
      const months = answers?.rentalMonths ?? 3;
      const monthly = family ? { low: 2_400, high: 3_500, kind: "a compact SUV" } : { low: 1_500, high: 2_800, kind: "an economy or compact sedan" };
      return {
        title: `Car rental for ${months} month${months === 1 ? "" : "s"}`,
        covers: [months >= 6 ? "Long-term rental contract" : "Short-term rental", family ? "A vehicle with room for the family" : "A vehicle class to suit you", ...(months === 12 ? ["Annual contracts are often cheaper per month"] : [])],
        estimate: { low: monthly.low, high: monthly.high, period: "month", basis: `Typical monthly rental for ${monthly.kind} in Dubai · about AED ${formatAed(monthly.low * months)}–${formatAed(monthly.high * months)} over ${months} month${months === 1 ? "" : "s"}` },
      };
    }
    case "Al-Futtaim Automall": return { title: "Used car selection", covers: ["Inspected used cars matching your needs", "Warranty terms"], estimate: { low: 30_000, high: 62_000, period: "one-off", basis: "Popular used sedans in the UAE (e.g. 2021–2025 Corolla, budget family cars)" } };
    case "Orient Motor Insurance": return { title: "Motor insurance for your car", covers: ["Cover options, excess and add-ons"], estimate: { low: 1_200, high: 2_500, period: "year", basis: "Typical comprehensive cover for a family sedan in the UAE" } };
    case "Orient Insurance": return { title: family ? "Family medical cover" : answers?.household === "couple" ? "Medical cover for two" : "Individual medical cover", covers: ["Plan benefits and hospital network", "Eligibility for your visa"], estimate: medicalEstimate(answers?.household) };
    default: return { title: item.brand, covers: [] };
  }
}

function offerParts(request: PackageRequest): OfferPart[] {
  const parts = new Map<string, OfferPart>();
  // Homes are alternatives to each other, and so are schools: count each kind's market range once.
  const estimatedAlternatives = new Set<string>();
  for (const item of request.items) {
    const business = businessForItem(item);
    if (!request.businesses.includes(business)) continue;
    const part = parts.get(business) ?? { business, lines: [] };
    const line = describeOfferLine(item, request.answers, request.order, request.car);
    // Alternatives: two homes, two schools, two new cars, or several stores quoting the same business order.
    const group = item.section === "Find a home" ? "home" : item.section === "Find a school" ? "school" : item.section === "Business order" ? "store" : item.section === "Choose your car" || item.brand.startsWith("Toyota ") ? "car" : null;
    if (group && line.estimate) {
      line.group = group;
      if (estimatedAlternatives.has(group)) line.alternativeNote = `Alternative ${group} — only one is counted in the total`;
      estimatedAlternatives.add(group);
    }
    part.lines.push(line);
    parts.set(business, part);
  }
  return [...parts.values()];
}

export default function MyAlFuttaim({ savedPlan, requests, consents, onContinuePlan, onStartPlan, onAdvanceRequest, onDecideRequest, onToggleConsent, searches, onSearchAgain, onRemoveSearch, onClearAll, onBack }: Props) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [reviewRef, setReviewRef] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [decisionSent, setDecisionSent] = useState(false);
  const [viewOnly, setViewOnly] = useState(false);
  const reviewRequest = requests.find((item) => item.ref === reviewRef) ?? null;
  const reviewParts = reviewRequest ? offerParts(reviewRequest) : [];
  const acceptedParts = reviewParts.filter((part) => !skipped.includes(part.business));
  const acceptedTotals = estimateTotals(acceptedParts);

  function openReview(ref: string) {
    const request = requests.find((item) => item.ref === ref);
    setReviewRef(ref);
    // A decided offer opens read-only with the saved choices; an undecided one opens for review.
    setSkipped(request?.decision ? request.businesses.filter((business) => !request.decision?.accepted.includes(business)) : []);
    setViewOnly(Boolean(request?.decision));
    setDecisionSent(false);
  }

  function closeReview() {
    setReviewRef(null);
    setDecisionSent(false);
  }

  function confirmDecision() {
    if (!reviewRequest) return;
    onDecideRequest(reviewRequest.ref, acceptedParts.map((part) => part.business));
    setDecisionSent(true);
  }
  const activeConsents = consents.filter((item) => item.granted).length;
  const lastContact = requests[0]?.contactMethod;
  const hasAnything = Boolean(savedPlan) || requests.length > 0 || consents.length > 0 || searches.length > 0;

  return (
    <section className="my-af" aria-labelledby="my-af-title">
      <button type="button" className="text-button my-af-back" onClick={onBack}><span aria-hidden="true">←</span> Back to the concierge</button>
      <p className="eyebrow"><span>02</span> ONE AL-FUTTAIM · DEMO</p>
      <h1 id="my-af-title">My Al-Futtaim</h1>
      <p className="intro-text">Your plans, offers, searches and consents across every Al-Futtaim business, in one place. Saved only in this browser — the contact details you enter in requests are never kept.</p>

      <div className="my-af-stats" aria-label="Summary">
        <div><strong>{savedPlan ? 1 : 0}</strong><span>active plan</span></div>
        <div><strong>{requests.length}</strong><span>{requests.length === 1 ? "package request" : "package requests"}</span></div>
        <div><strong>{searches.length}</strong><span>{searches.length === 1 ? "saved search" : "saved searches"}</span></div>
        <div><strong>{activeConsents}</strong><span>{activeConsents === 1 ? "business can contact you" : "businesses can contact you"}</span></div>
      </div>

      <div className="my-af-grid">
        <div className="my-af-main">
          <section className="my-af-panel" aria-labelledby="my-plans">
            <h2 id="my-plans">My plans</h2>
            {savedPlan ? <div className="my-af-row">
              <div>
                <p className="recommendation-label">Moving home · {savedPlan.answers.emirate}</p>
                <h3>Your move to {savedPlan.answers.emirate}</h3>
                <p className="my-af-meta">{savedPlan.answers.intent === "buy" ? "Buy" : "Rent"} · {savedPlan.answers.bedrooms === "Any" ? "Any bedrooms" : `${savedPlan.answers.bedrooms} bedroom${savedPlan.answers.bedrooms === "1" ? "" : "s"}`} · {householdLabels[savedPlan.answers.household]}{savedPlan.answers.household === "family" && savedPlan.answers.school && savedPlan.answers.school !== "none" ? ` · ${schoolLabels[savedPlan.answers.school] === "Not sure yet" ? "British or American school" : schoolLabels[savedPlan.answers.school]}` : ""} · {carPlanOf(savedPlan.answers) === "rent" ? `Rent a car for ${savedPlan.answers.rentalMonths ?? 3} months` : carPlanLabels[carPlanOf(savedPlan.answers)]}{savedPlan.answers.timing && savedPlan.answers.timing !== "unsure" ? ` · Moving ${timingLabels[savedPlan.answers.timing].toLowerCase()}` : ""}</p>
                <p className="my-af-meta">{savedPlan.done.length} {savedPlan.done.length === 1 ? "step" : "steps"} done{savedPlan.done.length > 0 ? `: ${savedPlan.done.join(", ")}` : ""}</p>
              </div>
              <button type="button" className="secondary-button" onClick={onContinuePlan}>Continue plan <span aria-hidden="true">↗</span></button>
            </div> : <div className="my-af-empty">
              <p>No plans yet. Plans keep every Al-Futtaim step for a life moment together.</p>
              <button type="button" className="secondary-button" onClick={onStartPlan}>Start a moving plan <span aria-hidden="true">↗</span></button>
            </div>}
          </section>

          <section className="my-af-panel" aria-labelledby="my-requests">
            <h2 id="my-requests">My requests</h2>
            {requests.length === 0 ? <div className="my-af-empty"><p>No package requests yet. Request a move-in package from your plan and it will be tracked here.</p></div>
              : requests.map((request) => <article className="my-af-request" key={request.ref}>
                <div className="my-af-request-top">
                  <div>
                    <p className="recommendation-label">{request.kind === "business" && request.order ? `Business order · ${request.order.quantity} ${request.order.item}` : request.kind === "car" && request.car ? `Car quotation · ${request.car.models.map((model) => `${model.make} ${model.name}`).join(", ")}` : `Move-in package · ${request.emirate}`}</p>
                    <h3>Ref {request.ref}</h3>
                    <p className="my-af-meta">Requested {formatDate(request.createdAt)} · {request.businesses.length} {request.kind === "business" ? request.businesses.length === 1 ? "store" : "stores" : request.businesses.length === 1 ? "business" : "businesses"}{request.order?.neededBy ? ` · needed by ${formatDate(request.order.neededBy)}` : ""} · contact by {request.contactMethod === "WhatsApp" ? "WhatsApp" : request.contactMethod.toLowerCase()}</p>
                  </div>
                  <span className={`concept-tag${request.decision ? " is-accepted" : ""}`}>{request.decision ? "Decision sent" : requestStatuses[request.status] ?? requestStatuses[0]}</span>
                </div>
                <ol className="status-timeline" aria-label={`Status of request ${request.ref}`}>
                  {requestStatuses.map((status, index) => <li key={status} className={index < request.status || request.decision ? "is-complete" : index === request.status ? "is-current" : ""} aria-current={index === request.status && !request.decision ? "step" : undefined}><span />{status}</li>)}
                </ol>
                {request.decision ? <div className="my-af-decision">
                  <p><strong>You accepted {request.decision.accepted.length} of {request.businesses.length}</strong> · {formatDate(request.decision.decidedAt)}</p>
                  {request.decision.accepted.length > 0 && <p className="my-af-meta">Accepted: {request.decision.accepted.join(" · ")}</p>}
                  {request.businesses.length > request.decision.accepted.length && <p className="my-af-meta">Skipped: {request.businesses.filter((business) => !request.decision?.accepted.includes(business)).join(" · ")}</p>}
                  <p className="availability-note">In a live service, your concierge would now arrange each accepted part with the business. Bookings and payments stay with each business.</p>
                  <button type="button" className="secondary-button" onClick={() => openReview(request.ref)}>View my offer <span aria-hidden="true">↗</span></button>
                </div> : <>
                  <p className="my-af-meta">{request.businesses.join(" · ")}</p>
                  {request.status < requestStatuses.length - 1
                    ? <><p className="availability-note">Your combined offer can be reviewed once every business has prepared its part.</p><button type="button" className="text-button" onClick={() => onAdvanceRequest(request.ref)}>Simulate next update (demo) <span aria-hidden="true">↗</span></button></>
                    : <button type="button" className="primary-button my-af-review" onClick={() => openReview(request.ref)}>Review your combined offer <span aria-hidden="true">↗</span></button>}
                </>}
              </article>)}
          </section>

          <section className="my-af-panel" aria-labelledby="my-searches">
            <h2 id="my-searches">My searches</h2>
            {searches.length === 0 ? <div className="my-af-empty"><p>Everything you ask the concierge — a car, a gift, servicing, a home — is saved here so you can come back to it.</p></div>
              : <ul className="search-list">{searches.map((search) => <li key={search.id} className="search-item">
                <details>
                  <summary>
                    <span className="search-query">“{search.query}”</span>
                    <span className="my-af-meta">{search.heading} · {search.results.length} {search.results.length === 1 ? "result" : "results"} · {formatDate(search.createdAt)}</span>
                  </summary>
                  <p className="my-af-meta">{search.summary}</p>
                  {search.results.length > 0
                    ? <ul className="search-results">{search.results.map((result) => <li key={result.brand}>
                      <span><strong>{result.brand}</strong>{result.brand.includes(result.title) ? "" : ` · ${result.title}`}</span>
                      {result.href ? <a href={result.href} target="_blank" rel="noreferrer">Open ↗</a> : <em>Demo handoff</em>}
                    </li>)}</ul>
                    : <p className="availability-note">No verified match was found for this search.</p>}
                  <div className="search-actions">
                    <button type="button" className="secondary-button" onClick={() => onSearchAgain(search.query)}>Search again <span aria-hidden="true">↗</span></button>
                    <button type="button" className="text-button" onClick={() => onRemoveSearch(search.id)}>Remove</button>
                  </div>
                </details>
              </li>)}</ul>}
          </section>
        </div>

        <aside className="my-af-side">
          <section className="my-af-panel my-af-concierge" aria-labelledby="my-concierge">
            <span className="brand-mark" aria-hidden="true">af</span>
            <h2 id="my-concierge">Your concierge</h2>
            <p>One contact for every Al-Futtaim business in your plans, instead of a separate contact per brand.</p>
            <p className="my-af-meta">{lastContact ? `Preferred contact: ${lastContact}` : "Assigned when you send your first package request."}</p>
            <p className="availability-note">Demo placeholder — in a live service a named concierge would be assigned here.</p>
          </section>

          <section className="my-af-panel" aria-labelledby="my-consents">
            <h2 id="my-consents">My consents</h2>
            {consents.length === 0 ? <div className="my-af-empty"><p>You haven’t given any business permission to contact you. Consents you give in a package request appear here, and you can withdraw them at any time.</p></div>
              : <ul className="consent-list">{consents.map((consent) => <li key={consent.business}>
                <div><strong>{consent.business}</strong><span>{consent.granted ? `Allowed since ${formatDate(consent.updatedAt)}` : `Withdrawn ${formatDate(consent.updatedAt)}`}</span></div>
                <button type="button" role="switch" aria-checked={consent.granted} aria-label={`Allow ${consent.business} to contact me`} className={`consent-switch${consent.granted ? " is-on" : ""}`} onClick={() => onToggleConsent(consent.business)}><span /></button>
              </li>)}</ul>}
            {consents.length > 0 && <p className="availability-note">Withdrawn businesses will ask for your consent again in your next package request.</p>}
          </section>

          {hasAnything && <section className="my-af-panel my-af-privacy" aria-labelledby="my-privacy">
            <h2 id="my-privacy">My data</h2>
            <p>Remove your plan, requests, searches and consents from this browser.</p>
            {confirmClear
              ? <div className="my-af-confirm"><span>This cannot be undone.</span><button type="button" className="primary-button" onClick={() => { setConfirmClear(false); onClearAll(); }}>Yes, clear everything</button><button type="button" className="text-button" onClick={() => setConfirmClear(false)}>Cancel</button></div>
              : <button type="button" className="secondary-button" onClick={() => setConfirmClear(true)}>Clear all my data</button>}
          </section>}
        </aside>
      </div>

      {/* Rendered into <body> so the page's entrance animation can't trap the fixed-position overlay. */}
      {reviewRequest && createPortal(<div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeReview(); }}>
        <section className="handoff-modal package-modal offer-modal" role="dialog" aria-modal="true" aria-labelledby="offer-title">
          <button className="modal-close" type="button" aria-label="Close" onClick={closeReview}>×</button>
          {!decisionSent ? <>
            <p className="eyebrow">DEMO · ONE AL-FUTTAIM OFFER · REF {reviewRequest.ref}</p>
            <h2 id="offer-title">{viewOnly ? "Your combined offer" : "Review your combined offer"}</h2>
            <p className="modal-copy">{reviewRequest.kind === "car"
              ? viewOnly
                ? `Your car quotation, as you decided on ${reviewRequest.decision ? formatDate(reviewRequest.decision.decidedAt) : ""}. Come back to it any time, or change your choice.`
                : `Your concierge gathered the dealer price${reviewRequest.car?.answers.payment === "finance" ? ", finance offer" : ""}${reviewRequest.car?.answers.tradeIn ? " and trade-in valuation" : ""} in one place. Accept the car you want and the services that go with it.`
              : reviewRequest.kind === "business"
              ? viewOnly
                ? `Your business quote for ${reviewRequest.order?.quantity} ${reviewRequest.order?.item}, as you decided on ${reviewRequest.decision ? formatDate(reviewRequest.decision.decidedAt) : ""}. Come back to it any time, or change your choice.`
                : `Your concierge asked each store for a bulk quote on ${reviewRequest.order?.quantity} ${reviewRequest.order?.item}. Compare them and accept the one that suits your company — usually just one.`
              : viewOnly
                ? `Your offer for your move to ${reviewRequest.emirate}, as you decided on ${reviewRequest.decision ? formatDate(reviewRequest.decision.decidedAt) : ""}. Come back to it any time, or change your choices.`
                : `Your concierge has gathered one offer from each business for your move to ${reviewRequest.emirate}. Keep what suits you and skip the rest — you decide once, for everything.`}</p>

            <div className="offer-parts">
              {reviewParts.map((part) => {
                const isSkipped = skipped.includes(part.business);
                return <article className={`offer-part${isSkipped ? " is-skipped" : ""}`} key={part.business}>
                  <div className="offer-part-top">
                    <h3>{part.business}</h3>
                    {viewOnly ? <span className={`concept-tag${isSkipped ? "" : " is-accepted"}`}>{isSkipped ? "Skipped" : "Accepted"}</span> : <div className="choice-row" role="group" aria-label={`Include ${part.business}`}>
                      <button type="button" className={`choice${!isSkipped ? " is-selected" : ""}`} aria-pressed={!isSkipped} onClick={() => setSkipped((current) => current.filter((item) => item !== part.business))}>Accept</button>
                      <button type="button" className={`choice${isSkipped ? " is-selected" : ""}`} aria-pressed={isSkipped} onClick={() => setSkipped((current) => current.includes(part.business) ? current : [...current, part.business])}>Skip</button>
                    </div>}
                  </div>
                  {part.lines.map((line) => <div className="offer-line" key={line.title}>
                    <p className="offer-line-title">{line.title}</p>
                    {line.covers.length > 0 && <ul>{line.covers.map((cover) => <li key={cover}>{cover}</li>)}</ul>}
                    {line.estimate
                      ? <p className="offer-estimate"><span className="offer-estimate-label">Market estimate</span><strong>{formatEstimate(line.estimate)}</strong><em>{line.estimate.basis}{line.alternativeNote ? ` · ${line.alternativeNote}` : ""}</em></p>
                      : line.noEstimate && <p className="offer-estimate is-empty"><span className="offer-estimate-label">Market estimate</span><em>{line.noEstimate}</em></p>}
                  </div>)}
                  <dl className="offer-terms">
                    <div><dt>Final price</dt><dd>Quoted by {part.business}</dd></div>
                    <div><dt>Valid until</dt><dd>Set by {part.business}</dd></div>
                  </dl>
                </article>;
              })}
            </div>

            <details className="offer-sources">
              <summary>Where do the market estimates come from?</summary>
              <p>Indicative ranges from public UAE listing, price-comparison and market-report sites (2025–2026). They are not Al-Futtaim prices, quotes or offers, and real prices depend on the unit, product, plan and your profile.</p>
              <ul>{marketSources.map((source) => <li key={source.href}><a href={source.href} target="_blank" rel="noreferrer">{source.label}</a></li>)}</ul>
            </details>

            <div className="offer-footer">
              <div>
                <p><strong>{viewOnly ? "You accepted" : "Accepting"} {acceptedParts.length} of {reviewParts.length}</strong>{acceptedParts.length > 0 ? ` · ${acceptedParts.map((part) => part.business).join(", ")}` : " · choose at least one"}</p>
                {acceptedTotals.length > 0 && <p className="offer-total">Market estimate: {acceptedTotals.map((total) => <span key={total.period}>{formatEstimate(total)}</span>)}</p>}
              </div>
              {viewOnly
                ? <button type="button" className="secondary-button" onClick={() => setViewOnly(false)}>Change my choices <span aria-hidden="true">↗</span></button>
                : <button type="button" className="primary-button" disabled={acceptedParts.length === 0} onClick={confirmDecision}>{reviewRequest.decision ? "Update my decision" : "Confirm with my concierge"} <span aria-hidden="true">↗</span></button>}
            </div>
            <p className="prototype-disclaimer">Demo only. Market estimates are indicative public ranges, not Al-Futtaim prices — each business would quote its own part in a live service. Nothing is sent, booked or charged.</p>
          </> : <div className="success-state package-success">
            <span className="success-mark">✓</span>
            <p className="eyebrow">DEMO ONLY · REF {reviewRequest.ref}</p>
            <h2 id="offer-title">Decision sent to your concierge.</h2>
            <p>In a live service, your concierge would now arrange each accepted part with the business. Nothing was sent, booked or charged.</p>
            <div className="package-summary">
              <p className="package-step-name">You accepted</p>
              <ul>{acceptedParts.map((part) => <li key={part.business}><strong>{part.business}</strong> · {part.lines.map((line) => line.title).join(", ")}</li>)}</ul>
              {acceptedTotals.length > 0 && <><p className="package-step-name">Market estimate for what you accepted</p><ul>{acceptedTotals.map((total) => <li key={total.period}>{formatEstimate(total)}</li>)}</ul></>}
              {acceptedParts.length < reviewParts.length && <><p className="package-step-name">You skipped</p><ul>{reviewParts.filter((part) => skipped.includes(part.business)).map((part) => <li key={part.business}>{part.business}</li>)}</ul></>}
              <p className="package-step-name">What would happen next</p>
              <ol>
                <li>Your concierge confirms each accepted part with the business.</li>
                <li>Each business sends its own contract or booking for you to sign or pay.</li>
                <li>Progress stays visible here in My Al-Futtaim.</li>
              </ol>
            </div>
            <button type="button" className="secondary-button" onClick={closeReview}>Back to My Al-Futtaim</button>
          </div>}
        </section>
      </div>, document.body)}
    </section>
  );
}
