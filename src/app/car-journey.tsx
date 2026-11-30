"use client";

import { FormEvent, ReactNode, useState } from "react";
import { createPortal } from "react-dom";
import {
  CarAnswers, CarBody, CarCondition, CarFuel, CarMake, CarModel, Payment,
  budgetOptions, carBodies, carFuels, carMakes, carSources, dealerFor, downPaymentOptions, effectiveBudget,
  financeSummary, firstYearCost, insuranceEstimate, matchingCars, maxPriceForMonthly, minDownPayment, monthlyBudgetOptions, termOptions,
} from "./car-journey-data";
import { ConsentRecord, PackageRequest } from "./concierge-store";
import {
  TradeInDetails, accidentLabels, conditionLabels as tradeInConditionLabels, defaultTradeIn, describeTradeIn, newPriceFor,
  offerWithTradeIn, serviceLabels, tradeInBrands, tradeInSources, valuationYear, valueTradeIn,
} from "./trade-in";
import {
  Affordability, Appointment, CarBookings, MaintenanceYears, affordabilityCheck, automallBranches, carOfferSources, driveAwayFees,
  formatDay, isoDay, maintenanceCost, maintenancePlan, maintenanceYearOptions, maxCarPayment, showroomsFor, timeSlots,
} from "./car-offer";

type Props = {
  initial: CarAnswers;
  emirate: string;
  consents: ConsentRecord[];
  onSubmitQuote: (request: PackageRequest) => void;
  onOpenMyAlFuttaim: () => void;
};

const aed = (value: number) => `AED ${value.toLocaleString("en-AE")}`;
const carKey = (car: CarModel) => `${car.make} ${car.name}`;
const conditionLabels: Record<CarCondition, string> = { new: "New car", used: "Used car", unsure: "Not sure yet" };

// "A", "A and B", "A, B and C".
const listText = (items: string[]) => items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

function budgetLabel(budget: number) {
  return budget === 0 ? "No limit" : `Up to ${aed(budget)}`;
}

// "Up to AED 2,000 a month (cars up to about AED 130,000)" or "Up to AED 150,000".
function budgetSummary(answers: CarAnswers) {
  if (answers.budgetMode === "monthly" && answers.monthlyBudget) {
    return `Up to ${aed(answers.monthlyBudget)} a month (cars up to about ${aed(effectiveBudget(answers))})`;
  }
  return budgetLabel(answers.budget);
}

export default function CarJourney({ initial, emirate, consents, onSubmitQuote, onOpenMyAlFuttaim }: Props) {
  const [stage, setStage] = useState<"questions" | "results">("questions");
  // A request that mentions a trade-in starts with example trade-in details the customer then corrects.
  const start = initial.tradeIn && !initial.tradeInCar ? { ...initial, tradeInCar: defaultTradeIn() } : initial;
  const [draft, setDraft] = useState<CarAnswers>(start);
  const [answers, setAnswers] = useState<CarAnswers>(start);
  const [selected, setSelected] = useState<string[]>([]);
  const [quoteStage, setQuoteStage] = useState<"closed" | "form" | "done">("closed");
  const [quoteConsents, setQuoteConsents] = useState<string[]>([]);
  const [maintenanceYears, setMaintenanceYears] = useState<MaintenanceYears>(0);
  const [testDriveOn, setTestDriveOn] = useState(true);
  const [testDrive, setTestDrive] = useState<Appointment & { car: string }>({ car: "", place: "", date: isoDay(1), time: "18:00" });
  const [inspectionOn, setInspectionOn] = useState(true);
  const [inspection, setInspection] = useState<Appointment>({ place: automallBranches[0], date: isoDay(1), time: "18:00" });
  const [reserveOn, setReserveOn] = useState(false);
  const [reserveCar, setReserveCar] = useState("");
  const [contact, setContact] = useState<"Email" | "Phone" | "WhatsApp">("Email");
  const [reference, setReference] = useState("");
  const [showAll, setShowAll] = useState(false);
  const visibleLimit = 9;

  const { cars, overBudget } = matchingCars(answers);
  const ceiling = effectiveBudget(answers);
  const selectedCars = cars.filter((car) => selected.includes(carKey(car)));
  const quoteCars = selectedCars.length > 0 ? selectedCars : cars.slice(0, 1);
  const minDown = answers.condition === "used" ? minDownPayment.used : minDownPayment.new;
  const tradeInValue = answers.tradeIn && answers.tradeInCar && newPriceFor(answers.tradeInCar) > 0 ? valueTradeIn(answers.tradeInCar) : null;
  // Insurance for the cars the customer is actually considering (the ticked ones, or the top match).
  const insurance = quoteCars.length > 0
    ? { low: Math.min(...quoteCars.map((car) => insuranceEstimate(car.price).low)), high: Math.max(...quoteCars.map((car) => insuranceEstimate(car.price).high)) }
    : null;
  const insuranceFor = quoteCars.map(carKey).join(" or ");
  const flexDrive = quoteCars.some((car) => car.make === "Toyota" || car.make === "Lexus");
  // Bookings follow the cars in the quotation: default to the first one and its first showroom.
  const testDriveCar = quoteCars.find((car) => carKey(car) === testDrive.car) ?? quoteCars[0];
  const testDriveShowrooms = testDriveCar ? showroomsFor(testDriveCar.make) : [];
  const testDrivePlace = testDriveShowrooms.includes(testDrive.place) ? testDrive.place : testDriveShowrooms[0] ?? "";
  const reservedCar = quoteCars.find((car) => carKey(car) === reserveCar) ?? quoteCars[0];
  const bookings: CarBookings = {
    ...(testDriveOn && testDriveCar ? { testDrive: { car: carKey(testDriveCar), place: testDrivePlace, date: testDrive.date, time: testDrive.time } } : {}),
    ...(answers.tradeIn && inspectionOn ? { inspection } : {}),
    ...(reserveOn && reservedCar ? { reservation: { car: carKey(reservedCar) } } : {}),
  };
  const maintenanceMakes = [...new Set(quoteCars.map((car) => car.make))];
  const quoteBusinesses = [
    ...new Set(quoteCars.map((car) => dealerFor(car.make))),
    ...(answers.payment === "finance" ? ["Al-Futtaim Finance"] : []),
    ...(answers.tradeIn || answers.condition === "used" ? ["Al-Futtaim Automall"] : []),
  ];

  function update<K extends keyof CarAnswers>(key: K, value: CarAnswers[K]) {
    setDraft((current) => {
      const next = { ...current, [key]: value };
      // Keep the down payment at or above the legal / usual minimum for the chosen condition.
      const floor = next.condition === "used" ? minDownPayment.used : minDownPayment.new;
      if (next.downPct < floor) next.downPct = floor;
      return next;
    });
  }

  function showOptions(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAnswers(draft);
    setSelected([]);
    setShowAll(false);
    setStage("results");
  }

  function toggleCar(key: string) {
    setSelected((current) => current.includes(key) ? current.filter((item) => item !== key) : current.length >= 3 ? current : [...current, key]);
  }

  function openQuote() {
    setQuoteConsents(consents.filter((item) => item.granted).map((item) => item.business));
    setQuoteStage("form");
  }

  function submitQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const tradeInCar = answers.tradeIn && answers.tradeInCar ? describeTradeIn(answers.tradeInCar) : String(form.get("tradeInCar") ?? "").trim();
    const ref = `AF-CAR-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    // Contact details stay on this screen only; the request keeps the car choices and answers.
    onSubmitQuote({
      ref,
      createdAt: new Date().toISOString(),
      emirate,
      kind: "car",
      status: 0,
      contactMethod: contact,
      businesses: quoteBusinesses,
      items: [
        ...quoteCars.map((car) => ({ brand: carKey(car), section: "Choose your car" })),
        ...(answers.payment === "finance" ? [{ brand: "Al-Futtaim Finance", section: "Finance it" }] : []),
        ...(answers.tradeIn || answers.condition === "used" ? [{ brand: "Al-Futtaim Automall", section: answers.condition === "used" ? "Used car" : "Trade in" }] : []),
        ...(maintenanceYears > 0 ? maintenanceMakes.map((make) => ({ brand: maintenancePlan(make).name, section: "Maintenance package" })) : []),
      ],
      car: {
        answers,
        models: quoteCars.map((car) => ({ make: car.make, name: car.name, price: car.price })),
        testDrive: Boolean(bookings.testDrive),
        ...(tradeInCar ? { tradeInCar } : {}),
        maintenanceYears,
        bookings,
      },
    });
    setReference(ref);
    setQuoteStage("done");
  }

  if (stage === "questions") {
    return <form className="moving-questions" onSubmit={showOptions}>
      <p className="car-intro">Answer a few questions and we’ll show the Al-Futtaim cars that fit your budget, with cash or finance costs. Anything you mentioned is already filled in.</p>
      <fieldset className="question-group">
        <legend><span>1</span> New or used?</legend>
        <div className="choice-row">{(Object.keys(conditionLabels) as CarCondition[]).map((condition) => <button type="button" key={condition} className={`choice${draft.condition === condition ? " is-selected" : ""}`} aria-pressed={draft.condition === condition} onClick={() => update("condition", condition)}>{conditionLabels[condition]}</button>)}</div>
      </fieldset>
      <fieldset className="question-group">
        <legend><span>2</span> Which brand?</legend>
        <div className="choice-row">{(["any", ...carMakes] as (CarMake | "any")[]).map((make) => <button type="button" key={make} className={`choice${draft.make === make ? " is-selected" : ""}`} aria-pressed={draft.make === make} onClick={() => update("make", make)}>{make === "any" ? "Any brand" : make}</button>)}</div>
      </fieldset>
      <fieldset className="question-group">
        <legend><span>3</span> What type of car?</legend>
        <div className="choice-row">{(["any", ...carBodies] as (CarBody | "any")[]).map((body) => <button type="button" key={body} className={`choice${draft.body === body ? " is-selected" : ""}`} aria-pressed={draft.body === body} onClick={() => update("body", body)}>{body === "any" ? "Any type" : body}</button>)}</div>
        <p className="question-sub">Engine</p>
        <div className="choice-row">{(["any", ...carFuels] as (CarFuel | "any")[]).map((fuel) => <button type="button" key={fuel} className={`choice${draft.fuel === fuel ? " is-selected" : ""}`} aria-pressed={draft.fuel === fuel} onClick={() => update("fuel", fuel)}>{fuel === "any" ? "Any" : fuel}</button>)}</div>
      </fieldset>
      <fieldset className="question-group">
        <legend><span>4</span> What’s your budget?</legend>
        <div className="choice-row budget-mode" role="group" aria-label="Budget type">
          <button type="button" className={`choice${draft.budgetMode !== "monthly" ? " is-selected" : ""}`} aria-pressed={draft.budgetMode !== "monthly"} onClick={() => setDraft({ ...draft, budgetMode: "price" })}>Total price</button>
          <button type="button" className={`choice${draft.budgetMode === "monthly" ? " is-selected" : ""}`} aria-pressed={draft.budgetMode === "monthly"} onClick={() => setDraft({ ...draft, budgetMode: "monthly", monthlyBudget: draft.monthlyBudget ?? 2_000, payment: "finance" })}>Monthly payment</button>
        </div>
        {draft.budgetMode === "monthly" ? <>
          <div className="choice-row">
            {monthlyBudgetOptions.map((monthly) => <button type="button" key={monthly} className={`choice${draft.monthlyBudget === monthly ? " is-selected" : ""}`} aria-pressed={draft.monthlyBudget === monthly} onClick={() => setDraft({ ...draft, monthlyBudget: monthly })}>Up to {aed(monthly)} a month</button>)}
            {draft.monthlyBudget && !monthlyBudgetOptions.includes(draft.monthlyBudget) && <button type="button" className="choice is-selected" aria-pressed>Up to {aed(draft.monthlyBudget)} a month</button>}
          </div>
          <p className="question-hint">With {draft.downPct}% down over {draft.termMonths} months, {aed(draft.monthlyBudget ?? 0)} a month buys a car of up to about <strong>{aed(maxPriceForMonthly(draft.monthlyBudget ?? 0, draft.downPct, draft.termMonths))}</strong> (at the higher indicative rate). Change the down payment or period below to see it move.</p>
        </> : <>
          <div className="choice-row">
            {budgetOptions.map((budget) => <button type="button" key={budget} className={`choice${draft.budget === budget ? " is-selected" : ""}`} aria-pressed={draft.budget === budget} onClick={() => update("budget", budget)}>{budgetLabel(budget)}</button>)}
            {!budgetOptions.includes(draft.budget) && <button type="button" className="choice is-selected" aria-pressed>{budgetLabel(draft.budget)}</button>}
          </div>
          <p className="question-hint">Maximum car price. With finance, we also show the down payment and an estimated monthly payment.</p>
        </>}
      </fieldset>
      <fieldset className="question-group">
        <legend><span>5</span> Do you have a car to trade in?</legend>
        <div className="choice-row">{[true, false].map((value) => <button type="button" key={String(value)} className={`choice${draft.tradeIn === value ? " is-selected" : ""}`} aria-pressed={draft.tradeIn === value} onClick={() => setDraft({ ...draft, tradeIn: value, ...(value && !draft.tradeInCar ? { tradeInCar: defaultTradeIn() } : {}) })}>{value ? "Yes, trade in my car" : "No"}</button>)}</div>
        {draft.tradeIn && draft.tradeInCar && <TradeInForm details={draft.tradeInCar} onChange={(tradeInCar) => setDraft({ ...draft, tradeInCar })} />}
      </fieldset>
      <fieldset className="question-group">
        <legend><span>6</span> How will you pay?</legend>
        <div className="choice-row">{(["cash", "finance"] as Payment[]).map((payment) => <button type="button" key={payment} className={`choice${draft.payment === payment ? " is-selected" : ""}`} aria-pressed={draft.payment === payment} onClick={() => setDraft({ ...draft, payment, ...(payment === "cash" && draft.budgetMode === "monthly" ? { budgetMode: "price" as const } : {}) })}>{payment === "cash" ? "Cash buyer" : "Finance"}</button>)}</div>
        {draft.payment === "cash" && draft.budgetMode === "monthly" && <p className="question-hint">A monthly budget needs finance.</p>}
        {draft.payment === "finance" && <>
          <p className="question-sub">Down payment</p>
          <div className="choice-row">{downPaymentOptions.map((pct) => { const floor = draft.condition === "used" ? minDownPayment.used : minDownPayment.new; return <button type="button" key={pct} disabled={pct < floor} className={`choice${draft.downPct === pct ? " is-selected" : ""}`} aria-pressed={draft.downPct === pct} onClick={() => update("downPct", pct)}>{pct}%</button>; })}</div>
          <p className="question-sub">Repayment period</p>
          <div className="choice-row">{termOptions.map((months) => <button type="button" key={months} className={`choice${draft.termMonths === months ? " is-selected" : ""}`} aria-pressed={draft.termMonths === months} onClick={() => update("termMonths", months)}>{months} months</button>)}</div>
          <p className="question-hint">UAE rules: at least 20% down on a new car (banks usually ask ~30% on used) and up to 60 months.</p>
          <AffordabilityForm value={draft.affordability} onChange={(affordability) => setDraft({ ...draft, affordability })} />
        </>}
      </fieldset>
      <div className="question-footer"><p>Your answers stay in this browser. Nothing is sent anywhere.</p><button type="submit" className="primary-button">Show my options <span aria-hidden="true">↗</span></button></div>
    </form>;
  }

  return <div className="car-journey">
    <div className="car-answers">
      <p>{conditionLabels[answers.condition]} · {answers.make === "any" ? "Any brand" : answers.make} · {answers.body === "any" ? "Any type" : answers.body}{answers.fuel !== "any" ? ` · ${answers.fuel}` : ""} · {budgetSummary(answers)} · {answers.payment === "cash" ? "Cash" : `Finance ${answers.downPct}% down, ${answers.termMonths} months`}{answers.tradeIn ? ` · Trade-in${answers.tradeInCar ? `: ${describeTradeIn(answers.tradeInCar)}` : ""}` : ""}</p>
      <button type="button" className="text-button" onClick={() => { setDraft(answers); setStage("questions"); }}>Change answers <span aria-hidden="true">↗</span></button>
    </div>

    {answers.condition === "used" && <article className="recommendation car-used">
      <div className="recommendation-top"><span className="provider-wordmark">Al-Futtaim Automall</span><span className="concept-tag">Used cars · Al-Futtaim</span></div>
      <h3>Inspected used cars {ceiling ? `up to ${aed(ceiling)}` : "for any budget"}</h3>
      <p className="recommendation-description">Automall is Al-Futtaim’s used-car retailer, with stock you can search online by make, body type and price{answers.payment === "finance" ? " and finance arranged through its partner banks" : ""}. Banks usually ask for about 30% down on a used car.</p>
      <a className="secondary-button" href="https://www.automall.ae/en/" target="_blank" rel="noreferrer">Browse Automall <span aria-hidden="true">↗</span></a>
    </article>}

    <div className="car-section-head">
      <h3>{answers.condition === "used" ? "Or compare new models" : "Cars for your budget"}</h3>
      <p>{overBudget
        ? `Nothing matches ${answers.budgetMode === "monthly" ? `${aed(answers.monthlyBudget ?? 0)} a month (cars up to about ${aed(ceiling)})` : `a budget of ${aed(ceiling)}`} — here are the closest options above it.`
        : `${cars.length} ${cars.length === 1 ? "model" : "models"} from Al-Futtaim brands · tick up to 3 to compare in one quotation`}</p>
    </div>
    {cars.length === 0 ? <div className="no-match"><span className="no-match-mark">—</span><div><h3>No model matches these choices.</h3><p>Try another brand, type or engine.</p></div></div>
      : <div className="recommendation-grid">{(showAll ? cars : cars.slice(0, visibleLimit)).map((car) => {
        const key = carKey(car);
        const isSelected = selected.includes(key);
        const finance = financeSummary(car.price, answers.downPct, answers.termMonths);
        return <article className={`recommendation car-card${isSelected ? " is-selected" : ""}`} key={key}>
          <div className="recommendation-top"><span className="provider-wordmark">{key}</span><span className="concept-tag">{car.fuel}</span></div>
          <p className="recommendation-label">{car.body} · {dealerFor(car.make)}</p>
          <p className="car-price">From {aed(car.price)}<span> · indicative starting price</span></p>
          {answers.payment === "finance"
            ? <p className="car-finance"><strong>≈ {aed(finance.low)}–{finance.high.toLocaleString("en-AE")} / month</strong><span>{aed(finance.down)} down ({answers.downPct}%) · {answers.termMonths} months · indicative flat rate 1.99–3.25%</span></p>
            : <p className="car-finance"><strong>Cash price from {aed(car.price)}</strong><span>Ask the dealer about cash offers and current promotions</span></p>}
          {answers.payment === "finance" && answers.affordability?.salary ? (() => {
            const check = affordabilityCheck(finance.high, answers.affordability);
            return <p className={`bank-check${check.ok ? " is-ok" : " is-over"}`}>{check.ok ? `✓ Within the 50% salary rule (${check.share}% of salary with your other debts)` : `Above what banks allow by about ${aed(check.gap)} a month — try a larger down payment or longer period`}</p>;
          })() : null}
          {overBudget && <p className="availability-note">Above your budget{answers.budgetMode === "monthly" ? ` of ${aed(answers.monthlyBudget ?? 0)} a month` : ` of ${aed(ceiling)}`}.</p>}
          <div className="car-actions">
            <a className="secondary-button" href={car.href} target="_blank" rel="noreferrer">View {car.make} <span aria-hidden="true">↗</span></a>
            <label className="car-compare"><input type="checkbox" checked={isSelected} disabled={!isSelected && selected.length >= 3} onChange={() => toggleCar(key)} /> Add to my quotation</label>
          </div>
        </article>;
      })}</div>}
    {!showAll && cars.length > visibleLimit && <button type="button" className="secondary-button car-show-all" onClick={() => setShowAll(true)}>Show all {cars.length} models <span aria-hidden="true">↓</span></button>}

    {selectedCars.length === 1 && <p className="car-compare-hint">Tick one or two more cars to compare them side by side.</p>}
    {selectedCars.length >= 2 && (() => {
      const rows = selectedCars.map((car) => ({ car, finance: financeSummary(car.price, answers.downPct, answers.termMonths), insurance: insuranceEstimate(car.price), firstYear: firstYearCost(car.price, answers) }));
      const cheapest = rows.reduce((best, row) => (row.firstYear.low < best.firstYear.low ? row : best), rows[0]);
      const range = (value: { low: number; high: number }) => value.low === value.high ? aed(value.low) : `${aed(value.low)}–${value.high.toLocaleString("en-AE")}`;
      return <section className="car-compare-table" aria-labelledby="car-compare-title">
        <h3 id="car-compare-title">Compare your cars</h3>
        <div className="car-compare-scroll">
          <table>
            <thead>
              <tr><th scope="col"><span className="visually-hidden">Detail</span></th>{rows.map(({ car }) => <th scope="col" key={carKey(car)}>{carKey(car)}{car === cheapest.car && <span className="car-compare-best">Lowest first year</span>}</th>)}</tr>
            </thead>
            <tbody>
              <tr><th scope="row">Type</th>{rows.map(({ car }) => <td key={carKey(car)}>{car.body} · {car.fuel}</td>)}</tr>
              <tr><th scope="row">Starting price</th>{rows.map(({ car }) => <td key={carKey(car)}>{aed(car.price)}</td>)}</tr>
              {answers.payment === "finance" && <>
                <tr><th scope="row">Down payment ({answers.downPct}%)</th>{rows.map(({ car, finance }) => <td key={carKey(car)}>{aed(finance.down)}</td>)}</tr>
                <tr><th scope="row">Monthly ({answers.termMonths} months)</th>{rows.map(({ car, finance }) => <td key={carKey(car)}>{range(finance)}{answers.budgetMode === "monthly" && answers.monthlyBudget && finance.high > answers.monthlyBudget ? <em> · above your monthly budget</em> : null}</td>)}</tr>
              </>}
              <tr><th scope="row">Insurance a year</th>{rows.map(({ car, insurance }) => <td key={carKey(car)}>{range(insurance)}</td>)}</tr>
              <tr className="car-compare-total"><th scope="row">First-year cost</th>{rows.map(({ car, firstYear }) => <td key={carKey(car)}>{range(firstYear)}</td>)}</tr>
              <tr><th scope="row">Sold by</th>{rows.map(({ car }) => <td key={carKey(car)}>{dealerFor(car.make)}</td>)}</tr>
            </tbody>
          </table>
        </div>
        <p className="availability-note">First-year cost = {answers.payment === "finance" ? "down payment + 12 monthly payments + insurance" : "cash price + first year of insurance"}. Indicative figures; the dealer, lender and insurer confirm the real ones.</p>
      </section>;
    })()}

    {quoteCars.length > 0 && (() => {
      const tradeInCar = tradeInValue ? answers.tradeInCar : undefined;
      const span = (a: number, b: number) => { const [low, high] = a <= b ? [a, b] : [b, a]; return low === high ? aed(low) : `${aed(low)}–${high.toLocaleString("en-AE")}`; };
      const fees = driveAwayFees.registration + driveAwayFees.salikTag;
      const rows = quoteCars.map((car) => {
        const best = offerWithTradeIn(car.price, tradeInValue?.equity.high ?? 0, answers.payment, answers.downPct, answers.termMonths);
        const worst = offerWithTradeIn(car.price, tradeInValue?.equity.low ?? 0, answers.payment, answers.downPct, answers.termMonths);
        const cover = insuranceEstimate(car.price);
        const upkeep = maintenanceCost(car.make, maintenanceYears);
        // Paid on the day: cash price (or the part of the down payment the trade-in doesn't cover) + fees + insurance + package.
        const upfront = answers.payment === "cash"
          ? { low: best.toPay + fees + cover.low + upkeep.low, high: worst.toPay + fees + cover.high + upkeep.high }
          : { low: best.cashToday + fees + cover.low + upkeep.low, high: worst.cashToday + fees + cover.high + upkeep.high };
        const bank = answers.payment === "finance" && answers.affordability?.salary ? affordabilityCheck(worst.monthly.high, answers.affordability) : null;
        return { car, best, worst, cover, upkeep, upfront, bank, without: financeSummary(car.price, answers.downPct, answers.termMonths) };
      });
      const cell = (car: CarModel, content: ReactNode) => <td key={carKey(car)}>{content}</td>;
      return <section className="car-offer car-compare-table" aria-labelledby="car-offer-title">
        <p className="eyebrow">ONE AL-FUTTAIM · YOUR OFFER</p>
        <h3 id="car-offer-title">{tradeInCar ? `Your offer with your ${tradeInCar.make}${tradeInCar.model === "Other" ? "" : ` ${tradeInCar.model}`} traded in` : "Your Al-Futtaim offer"}</h3>
        <p className="car-offer-intro">Everything to drive away in one place: the car{tradeInCar ? ", your trade-in" : ""}{answers.payment === "finance" ? ", finance" : ""}, registration, insurance and an optional maintenance package.</p>
        {tradeInCar && tradeInValue && <div className="trade-in-estimate">
          <p className="eyebrow">AUTOMALL TRADE-IN · INDICATIVE</p>
          <p className="trade-in-figure">{span(tradeInValue.offer.low, tradeInValue.offer.high)}</p>
          <p>For your {describeTradeIn(tradeInCar)} · {tradeInCar.specs} specs · {tradeInConditionLabels[tradeInCar.condition].toLowerCase()} condition · {accidentLabels[tradeInCar.accident].toLowerCase()} · {serviceLabels[tradeInCar.service].toLowerCase()}. A {tradeInValue.age}-year-old {tradeInCar.make} typically keeps about {tradeInValue.keptPct}% of its new price before mileage and condition.{tradeInCar.loan > 0 ? ` Your ${aed(tradeInCar.loan)} loan is settled from it.` : ""}</p>
          <a className="secondary-button" href="https://www.automall.ae/en/valuation-sell/" target="_blank" rel="noreferrer">Get your firm valuation from Automall <span aria-hidden="true">↗</span></a>
        </div>}
        <div className="maintenance-picker">
          <p className="question-sub">Add a maintenance package</p>
          <div className="choice-row">{maintenanceYearOptions.map((years) => <button type="button" key={years} className={`choice${maintenanceYears === years ? " is-selected" : ""}`} aria-pressed={maintenanceYears === years} onClick={() => setMaintenanceYears(years)}>{years === 0 ? "No package" : `${years} ${years === 1 ? "year" : "years"}`}</button>)}</div>
          <p className="question-hint">{maintenanceMakes.map((make) => maintenancePlan(make).basis).join(" · ")}. Scheduled servicing at the brand’s Al-Futtaim service centre, paid with the car.</p>
        </div>
        <div className="car-compare-scroll">
          <table>
            <thead><tr><th scope="col"><span className="visually-hidden">Detail</span></th>{rows.map(({ car }) => <th scope="col" key={carKey(car)}>{carKey(car)}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">New car price</th>{rows.map(({ car }) => cell(car, aed(car.price)))}</tr>
              {tradeInValue && <tr><th scope="row">Your trade-in</th>{rows.map(({ car }) => cell(car, `− ${span(tradeInValue.offer.low, tradeInValue.offer.high)}`))}</tr>}
              {tradeInCar && tradeInCar.loan > 0 && <tr><th scope="row">Loan on your car to settle</th>{rows.map(({ car }) => cell(car, `+ ${aed(tradeInCar.loan)}`))}</tr>}
              <tr><th scope="row">Registration &amp; plates · RTA</th>{rows.map(({ car }) => cell(car, `+ ${aed(driveAwayFees.registration)}`))}</tr>
              <tr><th scope="row">Salik tag</th>{rows.map(({ car }) => cell(car, `+ ${aed(driveAwayFees.salikTag)}`))}</tr>
              <tr><th scope="row">Insurance, first year · Orient</th>{rows.map(({ car, cover }) => cell(car, `+ ${span(cover.low, cover.high)}`))}</tr>
              {maintenanceYears > 0 && <tr><th scope="row">{maintenanceYears}-year maintenance</th>{rows.map(({ car, upkeep }) => cell(car, <>+ {span(upkeep.low, upkeep.high)}<span className="car-offer-sub">{maintenancePlan(car.make).name}</span></>))}</tr>}
              {answers.payment === "cash"
                ? <tr className="car-compare-total"><th scope="row">Drive-away total</th>{rows.map(({ car, upfront }) => cell(car, span(upfront.low, upfront.high)))}</tr>
                : <>
                  <tr><th scope="row">Down payment ({answers.downPct}%)</th>{rows.map(({ car, best, worst }) => cell(car, <>{aed(best.down)}{tradeInValue && worst.cashToday === 0 ?<span className="car-offer-good"> · covered by your trade-in</span> : null}</>))}</tr>
                  <tr className="car-compare-total"><th scope="row">Cash needed on the day</th>{rows.map(({ car, upfront }) => cell(car, span(upfront.low, upfront.high)))}</tr>
                  <tr><th scope="row">Amount financed</th>{rows.map(({ car, best, worst }) => cell(car, span(best.loan, worst.loan)))}</tr>
                  <tr className="car-compare-total"><th scope="row">Monthly ({answers.termMonths} months)</th>{rows.map(({ car, best, worst }) => cell(car, span(best.monthly.low, worst.monthly.high)))}</tr>
                  {tradeInValue && <tr><th scope="row">Monthly without a trade-in</th>{rows.map(({ car, without }) => cell(car, `${span(without.low, without.high)} (${aed(without.down)} down in cash)`))}</tr>}
                  {answers.affordability?.salary ? <tr><th scope="row">Bank check · 50% rule</th>{rows.map(({ car, bank }) => cell(car, bank ? (bank.ok ? <span className="car-offer-good">✓ Fits — {bank.share}% of salary</span> : <em>Over by about {aed(bank.gap)} a month</em>) : "—"))}</tr> : null}
                </>}
            </tbody>
          </table>
        </div>
        <p className="availability-note">{answers.payment === "finance" ? `${tradeInValue ? "The trade-in pays your down payment first; anything above it lowers the amount you borrow. " : ""}Cash on the day = the down payment not covered by a trade-in, plus registration, Salik, insurance and any package. ` : "Drive-away total = the car, minus any trade-in, plus registration, Salik, insurance and any package. "}First-time owners in Dubai also open a traffic file (about {aed(driveAwayFees.trafficFile)}). Indicative: the dealer, Al-Futtaim Finance, Orient and Automall confirm the real figures.</p>
      </section>;
    })()}

    {quoteCars.length > 0 && <section className="car-bookings" aria-labelledby="car-bookings-title">
      <p className="eyebrow">BOOK YOUR NEXT STEPS</p>
      <h3 id="car-bookings-title">Pick a time that suits you</h3>
      <p className="car-offer-intro">Choose what to book; it goes with your quotation and the concierge confirms each slot. Nothing is booked in this demo.</p>
      <div className="booking-grid">
        <article className={`booking-card${testDriveOn ? " is-on" : ""}`}>
          <label className="booking-toggle"><input type="checkbox" checked={testDriveOn} onChange={(event) => setTestDriveOn(event.target.checked)} /> <strong>Test drive</strong></label>
          {testDriveOn && testDriveCar && <>
            <label className="modal-input-label">Car<select value={carKey(testDriveCar)} onChange={(event) => setTestDrive({ ...testDrive, car: event.target.value })}>{quoteCars.map((car) => <option key={carKey(car)}>{carKey(car)}</option>)}</select></label>
            <label className="modal-input-label">Showroom<select value={testDrivePlace} onChange={(event) => setTestDrive({ ...testDrive, place: event.target.value })}>{testDriveShowrooms.map((place) => <option key={place}>{place}</option>)}</select></label>
            <SlotPicker date={testDrive.date} time={testDrive.time} onChange={(date, time) => setTestDrive({ ...testDrive, date, time })} />
          </>}
        </article>
        {answers.tradeIn && <article className={`booking-card${inspectionOn ? " is-on" : ""}`}>
          <label className="booking-toggle"><input type="checkbox" checked={inspectionOn} onChange={(event) => setInspectionOn(event.target.checked)} /> <strong>Trade-in inspection · Automall</strong></label>
          {inspectionOn && <>
            <p className="booking-note">About 30 minutes; turns your estimate into a firm offer. Bring the registration card (Mulkiya) and any loan details.</p>
            <label className="modal-input-label">Branch<select value={inspection.place} onChange={(event) => setInspection({ ...inspection, place: event.target.value })}>{automallBranches.map((place) => <option key={place}>{place}</option>)}</select></label>
            <SlotPicker date={inspection.date} time={inspection.time} onChange={(date, time) => setInspection({ ...inspection, date, time })} />
          </>}
        </article>}
        <article className={`booking-card${reserveOn ? " is-on" : ""}`}>
          <label className="booking-toggle"><input type="checkbox" checked={reserveOn} onChange={(event) => setReserveOn(event.target.checked)} /> <strong>Reserve a car in stock</strong> <em>(optional)</em></label>
          <p className="booking-note">Holds the car while finance and paperwork are done. The dealer confirms the deposit amount and refund terms; nothing is charged here.</p>
          {reserveOn && reservedCar && <label className="modal-input-label">Car to hold<select value={carKey(reservedCar)} onChange={(event) => setReserveCar(event.target.value)}>{quoteCars.map((car) => <option key={carKey(car)}>{carKey(car)}</option>)}</select></label>}
        </article>
      </div>
    </section>}

    <div className="car-steps">
      <h3>Your next steps</h3>
      <ol>
        <li><strong>Choose up to 3 cars</strong><span>{selected.length > 0 ? `${selected.length} selected: ${listText(selected)}` : `None ticked yet — the quotation will use ${cars[0] ? carKey(cars[0]) : "your top match"}.`}</span></li>
        {answers.condition === "used" && <li><strong>Browse used cars · Al-Futtaim Automall</strong><span>Inspected used cars {ceiling ? `up to ${aed(ceiling)}` : "at every budget"}, searchable online by make, type and price. <a href="https://www.automall.ae/en/" target="_blank" rel="noreferrer">Automall ↗</a></span></li>}
        {answers.tradeIn && <li><strong>Value your current car · Al-Futtaim Automall</strong><span>Free online valuation, then an inspection at a showroom; the trade-in value is deducted from your next car. <a href="https://www.automall.ae/en/news/how-to-trade-in-your-car" target="_blank" rel="noreferrer">How trade-in works ↗</a></span></li>}
        {answers.payment === "finance" && <li><strong>Arrange finance · Al-Futtaim Finance</strong><span>Car finance regulated by the UAE Central Bank, at least {minDown}% down, up to 60 months.{flexDrive ? " Toyota and Lexus buyers can also ask about Flex Drive: lower payments in the first two years." : ""} <a href="https://www.alfuttaim.com/en/our-brands/al-futtaim-finance/" target="_blank" rel="noreferrer">Al-Futtaim Finance ↗</a></span></li>}
        <li><strong>Insure it · Orient Insurance</strong><span>{insurance ? `Comprehensive cover is typically about ${aed(insurance.low)}–${insurance.high.toLocaleString("en-AE")} a year for the ${insuranceFor} (1.5–3% of the car’s value).` : "Comprehensive cover is typically 1.5–3% of the car’s value a year."} <a href="https://www.insuranceuae.com/car-insurance/" target="_blank" rel="noreferrer">Orient car insurance ↗</a></span></li>
        <li><strong>Look after it · Al-Futtaim Auto Centers</strong><span>Servicing for every make across the UAE once you drive away.</span></li>
      </ol>
    </div>

    {cars.length > 0 && <div className="package-cta">
      <div><p className="eyebrow">ONE AL-FUTTAIM · YOUR QUOTATION</p><h3>Get one quotation for {quoteCars.length} {quoteCars.length === 1 ? "car" : "cars"}{answers.payment === "finance" ? ", finance" : ""}{answers.tradeIn ? " and trade-in" : ""}</h3><p>One concierge asks the dealer{answers.payment === "finance" ? ", Al-Futtaim Finance" : ""}{answers.tradeIn ? " and Automall" : ""} for you and brings everything back in My Al-Futtaim.</p></div>
      <button type="button" className="primary-button" onClick={openQuote}>Request a quotation <span aria-hidden="true">↗</span></button>
    </div>}

    <details className="offer-sources">
      <summary>Where do these prices and rules come from?</summary>
      <p>Starting prices are indicative: Toyota from Toyota UAE, other brands from UAE price-listing sites, which sometimes disagree. Monthly payments use indicative flat rates (1.99–3.25%) and are not a loan offer. Final prices, rates and approval come from the dealer and the lender.</p>
      {answers.tradeIn && <p>Trade-in values are estimated from public UAE depreciation data (about 87% kept after a year for Toyota, about 80% for an average car), adjusted for mileage, specs, condition, accidents and service history, then reduced to a typical dealer offer. Automall’s own valuation and inspection set the real figure.</p>}
      <p>Drive-away costs use Dubai RTA fees reported for 2026 (registration and plates about AED 455) and a AED 100 Salik tag. Bank checks use the UAE Central Bank rule that all loan payments stay within 50% of salary. Maintenance packages use Toyota and Lexus published starting prices; other brands are estimates until the dealer quotes.</p>
      <ul>{[...carSources, ...carOfferSources, ...(answers.tradeIn ? tradeInSources : [])].map((source) => <li key={source.href}><a href={source.href} target="_blank" rel="noreferrer">{source.label}</a></li>)}</ul>
    </details>

    {/* Rendered into <body>: the results section's entrance animation would otherwise trap the fixed overlay. */}
    {quoteStage !== "closed" && createPortal(<div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setQuoteStage("closed"); }}>
      <section className="handoff-modal package-modal" role="dialog" aria-modal="true" aria-labelledby="car-quote-title">
        <button className="modal-close" type="button" aria-label="Close" onClick={() => setQuoteStage("closed")}>×</button>
        {quoteStage === "form" ? <form onSubmit={submitQuote}>
          <p className="eyebrow">DEMO · CAR QUOTATION · {emirate.toUpperCase()}</p>
          <h2 id="car-quote-title">Request a quotation</h2>
          <p className="modal-copy">One Al-Futtaim concierge gathers {listText(["the car price", ...(answers.payment === "finance" ? ["your finance offer"] : []), ...(answers.tradeIn ? ["a trade-in valuation"] : [])])} into one quotation. This is a demo: nothing is sent or stored.</p>
          <fieldset className="package-section">
            <legend><span>1</span> Your cars</legend>
            {quoteCars.map((car) => { const finance = financeSummary(car.price, answers.downPct, answers.termMonths); return <div className="package-item" key={carKey(car)}><span><strong>{carKey(car)}</strong>From {aed(car.price)}{answers.payment === "finance" ? ` · ≈ ${aed(finance.low)}–${finance.high.toLocaleString("en-AE")}/month with ${aed(finance.down)} down` : " · cash"}</span></div>; })}
            {maintenanceYears > 0 && maintenanceMakes.map((make) => { const cost = maintenanceCost(make, maintenanceYears); return <div className="package-item" key={make}><span><strong>{maintenanceYears}-year {maintenancePlan(make).name}</strong>About {cost.low === cost.high ? aed(cost.low) : `${aed(cost.low)}–${cost.high.toLocaleString("en-AE")}`}, included in the offer</span></div>; })}
            <div className="package-item"><span><strong>Your bookings</strong>{[
              bookings.testDrive ? `Test drive: ${bookings.testDrive.car}, ${bookings.testDrive.place}, ${formatDay(bookings.testDrive.date)} at ${bookings.testDrive.time}` : "No test drive",
              ...(bookings.inspection ? [`Trade-in inspection: ${bookings.inspection.place}, ${formatDay(bookings.inspection.date)} at ${bookings.inspection.time}`] : []),
              ...(bookings.reservation ? [`Reserve ${bookings.reservation.car} in stock`] : []),
            ].join(" · ")}</span></div>
          </fieldset>
          {answers.tradeIn && <fieldset className="package-section">
            <legend><span>2</span> Your trade-in</legend>
            {answers.tradeInCar && tradeInValue
              ? <div className="package-item"><span><strong>{describeTradeIn(answers.tradeInCar)}</strong>Indicative Automall offer {aed(tradeInValue.offer.low)}–{tradeInValue.offer.high.toLocaleString("en-AE")}{answers.tradeInCar.loan > 0 ? ` · ${aed(answers.tradeInCar.loan)} loan to settle` : ""} · confirmed after inspection</span></div>
              : <label className="modal-input-label">Current car <em>(make, model, year)</em><input name="tradeInCar" placeholder="e.g. Nissan Altima 2019, 85,000 km" /></label>}
          </fieldset>}
          <fieldset className="package-section">
            <legend><span>{answers.tradeIn ? 3 : 2}</span> How should the concierge reach you?</legend>
            <div className="choice-row">{(["Email", "Phone", "WhatsApp"] as const).map((method) => <button type="button" key={method} className={`choice${contact === method ? " is-selected" : ""}`} aria-pressed={contact === method} onClick={() => setContact(method)}>{method}</button>)}</div>
            <div className="package-fields">
              <label className="modal-input-label">Your name<input required name="name" autoComplete="name" placeholder="Name" /></label>
              {contact === "Email"
                ? <label className="modal-input-label">Email address<input required name="email" type="email" autoComplete="email" placeholder="you@example.com" /></label>
                : <label className="modal-input-label">Mobile number<input required name="phone" type="tel" autoComplete="tel" placeholder="+971 5X XXX XXXX" /></label>}
            </div>
          </fieldset>
          <fieldset className="package-section">
            <legend><span>{answers.tradeIn ? 4 : 3}</span> Consent</legend>
            {quoteBusinesses.map((business) => { const remembered = consents.some((item) => item.business === business && item.granted); return <label className="consent-row" key={business}><input required type="checkbox" checked={quoteConsents.includes(business)} onChange={(event) => setQuoteConsents(event.target.checked ? [...quoteConsents, business] : quoteConsents.filter((item) => item !== business))} /><span>I agree that the Al-Futtaim concierge may share my name, contact details and car request with <strong>{business}</strong> so they can prepare my quotation.{remembered && <em className="consent-remembered"> Already given — manage in My Al-Futtaim.</em>}</span></label>; })}
            <label className="consent-row"><input required type="checkbox" /><span>I understand this is a prototype and no information will actually be sent.</span></label>
          </fieldset>
          <button className="primary-button modal-submit" type="submit">Request quotation <span aria-hidden="true">↗</span></button>
        </form> : <div className="success-state package-success">
          <span className="success-mark">✓</span>
          <p className="eyebrow">DEMO ONLY · REF {reference}</p>
          <h2 id="car-quote-title">Quotation requested.</h2>
          <p>In a live service, one Al-Futtaim concierge would gather your quotation. Your contact details were not sent or stored.</p>
          <div className="package-summary">
            <p className="package-step-name">What would happen next</p>
            <ol>
              <li>The dealer prepares a drive-away price for {listText(quoteCars.map(carKey))}, with registration{maintenanceYears > 0 ? ` and a ${maintenanceYears}-year maintenance package` : ""}.</li>
              {bookings.testDrive && <li>The dealer confirms your test drive of the {bookings.testDrive.car} on {formatDay(bookings.testDrive.date)} at {bookings.testDrive.time}, {bookings.testDrive.place}.</li>}
              {answers.payment === "finance" && <li>Al-Futtaim Finance prepares a finance offer: {answers.downPct}% down over {answers.termMonths} months{answers.affordability?.salary ? ", checked against your salary" : ""}.</li>}
              {answers.tradeIn && <li>{bookings.inspection ? `Automall inspects your car on ${formatDay(bookings.inspection.date)} at ${bookings.inspection.time} (${bookings.inspection.place}) and confirms a firm trade-in offer.` : "Automall values your current car and deducts it from the price."}</li>}
              {bookings.reservation && <li>The dealer holds the {bookings.reservation.car} and tells you the deposit and refund terms.</li>}
              <li>You review one combined quotation in My Al-Futtaim and choose.</li>
            </ol>
          </div>
          <button type="button" className="secondary-button" onClick={() => { setQuoteStage("closed"); onOpenMyAlFuttaim(); }}>Open My Al-Futtaim</button>
        </div>}
      </section>
    </div>, document.body)}
  </div>;
}

// Day (next two weeks) and time slot for a showroom appointment.
function SlotPicker({ date, time, onChange }: { date: string; time: string; onChange: (date: string, time: string) => void }) {
  const days = Array.from({ length: 14 }, (_, index) => isoDay(index + 1));
  return <>
    <label className="modal-input-label">Day<select value={date} onChange={(event) => onChange(event.target.value, time)}>{days.map((day) => <option key={day} value={day}>{formatDay(day)}</option>)}</select></label>
    <p className="question-sub">Time</p>
    <div className="choice-row">{timeSlots.map((slot) => <button type="button" key={slot} className={`choice${time === slot ? " is-selected" : ""}`} aria-pressed={time === slot} onClick={() => onChange(date, slot)}>{slot}</button>)}</div>
  </>;
}

// Optional salary check: UAE banks keep all loan payments within 50% of salary.
function AffordabilityForm({ value, onChange }: { value?: Affordability; onChange: (value?: Affordability) => void }) {
  const current = value ?? { salary: 0, otherLoans: 0, cardLimits: 0 };
  const set = (key: keyof Affordability, raw: string) => {
    const next = { ...current, [key]: Math.max(0, Number(raw) || 0) };
    onChange(next.salary > 0 || next.otherLoans > 0 || next.cardLimits > 0 ? next : undefined);
  };
  const limit = current.salary > 0 ? maxCarPayment(current) : null;
  return <div className="affordability-form">
    <p className="question-sub">Will the bank approve it? <em>(optional)</em></p>
    <div className="trade-in-fields">
      <label className="modal-input-label">Monthly salary <em>(AED)</em><input type="number" min={0} step={500} inputMode="numeric" value={current.salary || ""} placeholder="e.g. 15000" onChange={(event) => set("salary", event.target.value)} /></label>
      <label className="modal-input-label">Other loan payments <em>(AED a month)</em><input type="number" min={0} step={100} inputMode="numeric" value={current.otherLoans || ""} placeholder="0" onChange={(event) => set("otherLoans", event.target.value)} /></label>
      <label className="modal-input-label">Credit card limits <em>(AED, total)</em><input type="number" min={0} step={1_000} inputMode="numeric" value={current.cardLimits || ""} placeholder="0" onChange={(event) => set("cardLimits", event.target.value)} /></label>
    </div>
    <p className="question-hint">{limit === null
      ? "UAE banks keep all your loan payments within 50% of your salary, and usually count 5% of your credit-card limits as a monthly debt. Add your salary to see which cars fit. It stays in this browser."
      : limit > 0
        ? <>Banks could approve a car payment of up to about <strong>{aed(limit)} a month</strong> (50% of {aed(current.salary)}{current.otherLoans || current.cardLimits ? ", minus your other loans and 5% of card limits" : ""}).</>
        : <>Your other loans and cards already use the 50% limit, so a bank would likely not approve a car loan now.</>}</p>
  </div>;
}

// The same questions as Automall's free online valuation, with an indicative estimate that updates as you answer.
function TradeInForm({ details, onChange }: { details: TradeInDetails; onChange: (details: TradeInDetails) => void }) {
  const set = <K extends keyof TradeInDetails>(key: K, value: TradeInDetails[K]) => onChange({ ...details, [key]: value });
  const brand = tradeInBrands.find((item) => item.make === details.make);
  const years = Array.from({ length: 16 }, (_, index) => valuationYear() - index);
  const value = newPriceFor(details) > 0 ? valueTradeIn(details) : null;
  return <div className="trade-in-form">
    <p className="question-hint">Tell us about your car — the same details Al-Futtaim Automall asks for in its free online valuation.</p>
    <div className="trade-in-fields">
      <label className="modal-input-label">Brand
        <select value={details.make} onChange={(event) => { const make = event.target.value; const first = Object.keys(tradeInBrands.find((item) => item.make === make)?.models ?? {})[0] ?? "Other"; onChange({ ...details, make, model: first }); }}>
          {tradeInBrands.map((item) => <option key={item.make}>{item.make}</option>)}
        </select>
      </label>
      <label className="modal-input-label">Model
        <select value={details.model} onChange={(event) => set("model", event.target.value)}>
          {Object.keys(brand?.models ?? {}).map((model) => <option key={model}>{model}</option>)}
          <option value="Other">Other model</option>
        </select>
      </label>
      {details.model === "Other" && <label className="modal-input-label">Price when new <em>(AED, roughly)</em>
        <input type="number" min={10_000} step={1_000} inputMode="numeric" value={details.newPrice ?? ""} placeholder="e.g. 120000" onChange={(event) => set("newPrice", Number(event.target.value) || undefined)} />
      </label>}
      <label className="modal-input-label">Year
        <select value={details.year} onChange={(event) => set("year", Number(event.target.value))}>
          {years.map((year) => <option key={year} value={year}>{year}</option>)}
        </select>
      </label>
      <label className="modal-input-label">Mileage <em>(km)</em>
        <input type="number" min={0} step={1_000} inputMode="numeric" value={details.km} onChange={(event) => set("km", Math.max(0, Number(event.target.value) || 0))} />
      </label>
      <label className="modal-input-label">Car loan still to pay <em>(AED, 0 if none)</em>
        <input type="number" min={0} step={1_000} inputMode="numeric" value={details.loan} onChange={(event) => set("loan", Math.max(0, Number(event.target.value) || 0))} />
      </label>
    </div>
    <p className="question-sub">Regional specs</p>
    <div className="choice-row">{(["GCC", "non-GCC"] as const).map((specs) => <button type="button" key={specs} className={`choice${details.specs === specs ? " is-selected" : ""}`} aria-pressed={details.specs === specs} onClick={() => set("specs", specs)}>{specs === "GCC" ? "GCC specs" : "Non-GCC (imported)"}</button>)}</div>
    <p className="question-sub">Condition</p>
    <div className="choice-row">{(Object.keys(tradeInConditionLabels) as (keyof typeof tradeInConditionLabels)[]).map((condition) => <button type="button" key={condition} className={`choice${details.condition === condition ? " is-selected" : ""}`} aria-pressed={details.condition === condition} onClick={() => set("condition", condition)}>{tradeInConditionLabels[condition]}</button>)}</div>
    <p className="question-sub">Accident history</p>
    <div className="choice-row">{(Object.keys(accidentLabels) as (keyof typeof accidentLabels)[]).map((accident) => <button type="button" key={accident} className={`choice${details.accident === accident ? " is-selected" : ""}`} aria-pressed={details.accident === accident} onClick={() => set("accident", accident)}>{accidentLabels[accident]}</button>)}</div>
    <p className="question-sub">Service history</p>
    <div className="choice-row">{(Object.keys(serviceLabels) as (keyof typeof serviceLabels)[]).map((service) => <button type="button" key={service} className={`choice${details.service === service ? " is-selected" : ""}`} aria-pressed={details.service === service} onClick={() => set("service", service)}>{serviceLabels[service]}</button>)}</div>
    {value
      ? <div className="trade-in-estimate" aria-live="polite">
          <p className="eyebrow">INDICATIVE TRADE-IN VALUE</p>
          <p className="trade-in-figure">{aed(value.offer.low)}–{value.offer.high.toLocaleString("en-AE")}</p>
          <p>What Automall would likely offer for your {describeTradeIn(details)}. A private sale might fetch about {aed(value.privateSale.low)}–{value.privateSale.high.toLocaleString("en-AE")}, with more effort.{details.loan > 0 ? ` After settling your ${aed(details.loan)} loan, ${value.equity.low >= 0 ? `about ${aed(value.equity.low)}–${value.equity.high.toLocaleString("en-AE")} goes towards your next car` : value.equity.high <= 0 ? `you would still owe about ${aed(-value.equity.high)}–${(-value.equity.low).toLocaleString("en-AE")}, added to what you pay for the next car` : `between ${aed(-value.equity.low)} owed and ${aed(value.equity.high)} left for your next car`}.` : ""}</p>
        </div>
      : <p className="question-hint">Enter roughly what the car cost new to see an estimate.</p>}
  </div>;
}
