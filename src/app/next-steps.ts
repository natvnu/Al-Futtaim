// What happens after the customer confirms their combined offer: practical next steps and the documents
// each one usually needs. Documents are typical UAE requirements (2025–26 guides) — each business confirms its own.
import { dealerFor } from "./car-journey-data";
import { formatDay } from "./car-offer";
import { PackageRequest, alFuttaimSchools } from "./concierge-store";
import { catalogCar, schoolTermNote } from "./offer-estimates";

export type NextStep = { id: string; title: string; detail?: string; business: string };

const homes = ["Al Badia Living", "Al Badia Residences", "Marsa Plaza", "Al Badia Hillside"];

export function nextStepsFor(request: PackageRequest, acceptedKeys: string[]): NextStep[] {
  const steps: NextStep[] = [];
  const add = (step: NextStep) => { if (!steps.some((item) => item.id === step.id)) steps.push(step); };
  const accepted = (key: string) => acceptedKeys.includes(key);

  if (request.kind === "business" && request.order) {
    for (const store of request.businesses.filter(accepted)) {
      add({ id: `sizes-${store}`, business: store, title: `Confirm sizes, colours and delivery date with ${store}`, detail: `For ${request.order.quantity} ${request.order.item}${request.order.neededBy ? `, needed by ${new Date(request.order.neededBy).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : ""}.` });
      add({ id: `invoice-${store}`, business: store, title: "Approve the quote and arrange a VAT invoice", detail: "Company trade licence and TRN (tax registration number) for the invoice." });
    }
    return steps;
  }

  for (const item of request.items.filter((entry) => accepted(entry.brand))) {
    const car = catalogCar(item.brand);
    if (homes.includes(item.brand)) {
      add({ id: `viewing-${item.brand}`, business: "Dubai Festival City", title: `Book a viewing at ${item.brand}` });
      if (request.answers?.intent === "buy") {
        add({ id: "mortgage", business: "Your bank", title: "Get mortgage pre-approval", detail: "Salary certificate, 3–6 months of bank statements, passport, visa and Emirates ID. Most banks need a 20–25% down payment." });
        add({ id: "transfer", business: "Dubai Festival City", title: "Sign the sale agreement and transfer at a DLD trustee office", detail: "Transfer fee 4% of the price plus trustee fees, paid at transfer." });
      } else {
        add({ id: "tenancy-docs", business: "Dubai Festival City", title: "Prepare your tenancy documents", detail: "Passport and UAE residence visa, Emirates ID, salary certificate or employment contract, and rent cheques (often 1–4 a year)." });
        add({ id: "ejari", business: "Dubai Festival City", title: "Sign the tenancy contract, register Ejari and connect DEWA", detail: "Ejari about AED 220; DEWA deposit AED 2,000 for an apartment." });
      }
    } else if (alFuttaimSchools.some((school) => school.brand === item.brand)) {
      add({ id: `school-${item.brand}`, business: item.brand, title: `Apply and book the assessment at ${item.brand}`, detail: schoolTermNote(request.answers?.timing) });
      add({ id: "school-docs", business: item.brand, title: "Gather school documents", detail: "Recent school reports, transfer certificate, passport and visa copies, Emirates ID once issued, and vaccination records." });
    } else if (car) {
      const booked = request.car?.bookings?.testDrive;
      add(booked?.car === item.brand
        ? { id: `test-drive-${item.brand}`, business: dealerFor(car.make), title: `Test drive the ${item.brand}: ${formatDay(booked.date)} at ${booked.time}`, detail: `${booked.place}. Bring your driving licence.` }
        : { id: `test-drive-${item.brand}`, business: dealerFor(car.make), title: `Book a test drive: ${item.brand}` });
      if (request.car?.bookings?.reservation?.car === item.brand) {
        add({ id: `reserve-${item.brand}`, business: dealerFor(car.make), title: `Confirm the reservation of the ${item.brand}`, detail: "The dealer confirms the deposit amount and refund terms before you pay." });
      }
      add({ id: "car-docs", business: dealerFor(car.make), title: "Prepare documents to buy and register the car", detail: "Emirates ID, UAE driving licence; for finance also a salary certificate and 3–6 months of bank statements." });
    } else {
      switch (item.brand) {
        case "Orient Insurance": add({ id: "medical", business: item.brand, title: "Activate medical cover before your visa medical", detail: "Your employer may arrange it; Orient confirms the start date and network." }); break;
        case "Orient Home Insurance": add({ id: "home-insurance", business: "Orient Insurance", title: "Start contents insurance from move-in day", detail: "List the value of your furniture, electronics and belongings." }); break;
        case "Orient Motor Insurance": add({ id: "motor-insurance", business: "Orient Insurance", title: "Insure the car before you drive it home" }); break;
        case "Hertz UAE": add({ id: "car-pickup", business: item.brand, title: "Pick up your rental car at Hertz", detail: "Driving licence (home-country licence with an international permit, or UAE licence), passport and a credit card for the deposit." }); break;
        case "Al-Futtaim Automall": if (item.section === "Trade in") break; add({ id: "automall", business: item.brand, title: "View and inspect used cars at Automall", detail: "Ask for the inspection report and warranty terms." }); break;
        case "IKEA": add({ id: "ikea-delivery", business: item.brand, title: "Book furniture delivery for the week you get the keys" }); break;
        case "Plug-Ins": add({ id: "plugins-delivery", business: item.brand, title: "Book appliance delivery and installation", detail: "Check first which white goods your landlord provides." }); break;
        case "HealthHub by Al-Futtaim": add({ id: "clinic", business: item.brand, title: "Register at a HealthHub clinic near your home", detail: "Book online or call 800 2344; bring your medical insurance card." }); break;
        case "Al-Futtaim Auto Centers": add({ id: "service", business: item.brand, title: "Note your first service date" }); break;
        case "ACE": add({ id: "ace", business: item.brand, title: "Pick up move-in essentials at ACE" }); break;
        case "Toys\"R\"Us UAE": add({ id: "toys", business: item.brand, title: "Get school supplies before the first day" }); break;
        case "Al-Futtaim Finance": add({ id: "finance", business: item.brand, title: "Submit your finance application", detail: "Salary certificate, 3–6 months of bank statements, Emirates ID and passport." }); break;
      }
    }
  }
  if (request.kind === "car" && request.car?.tradeInCar && accepted("Al-Futtaim Automall")) {
    const inspection = request.car.bookings?.inspection;
    add({
      id: "trade-in",
      business: "Al-Futtaim Automall",
      title: inspection ? `Trade-in inspection: ${formatDay(inspection.date)} at ${inspection.time}` : `Bring your ${request.car.tradeInCar} for inspection`,
      detail: `${inspection ? `${inspection.place}, with your ${request.car.tradeInCar}. ` : ""}Registration card (Mulkiya) and any outstanding loan details.`,
    });
  }
  return steps;
}
