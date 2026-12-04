"use client";

import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  AgeGroup, BusinessOrder, CarPlan, ConsentRecord, Furnishing, businessUnitPrices, furnishingLabels, rentBudgetOptions, Household, MoveTiming, MovingAnswers, PackageRequest, SavedMovingPlan, SchoolChoice, SearchRecord,
  ageGroupLabels, alFuttaimSchools, carPlanLabels, carPlanOf, childAgesOf, clearAllConciergeData, rentalMonthOptions, schoolLabels, timingLabels, householdLabels, readConsents, readRequests, readSavedMovingPlan, readSearches,
  writeConsents, writeRequests, writeSavedMovingPlan, writeSearches,
} from "./concierge-store";
import MyAlFuttaim from "./my-al-futtaim";
import CarJourney from "./car-journey";
import { buyingCostLine, catalogCar, describeOfferLine, formatEstimate, rentingCostLines, schoolTermNote } from "./offer-estimates";
import { CarAnswers, CarBody, CarFuel, dealerFor, matchingCars } from "./car-journey-data";
import { parseTradeInText } from "./trade-in";
import ServiceBooking from "./service-booking";
import { ServiceCar, ServiceType, parseServiceCar, parseServiceTypes } from "./service-booking-data";

type Need = "moving" | "business-retail" | "furnishings" | "improvement" | "property" | "planning" | "car" | "car-insurance" | "car-rental" | "car-service" | "used-car" | "medical" | "retail" | "school-supplies" | "gift" | "unsupported";
type Journey = "moving" | "refreshing" | "renovating";
type Provider = "IKEA" | "ACE";
type PropertyIntent = "rent" | "buy" | "either";
type VehicleMake = "Any make" | "Toyota" | "Lexus" | "Honda" | "Volvo" | "BYD";
type MedicalCover = "individual" | "family" | "not-sure";
type RetailCategory = "clothing" | "shoes";
type GiftCategory = "all" | "watches" | "fashion" | "home" | "toys" | "electronics" | "unsupported";
type SearchCriteria = {
  journey: Journey;
  emirate: string;
  homeType: string;
  propertyIntent: PropertyIntent;
  bedroomPreference: string;
  selectedNeeds: Need[];
  vehicleMake: VehicleMake;
  vehiclePriceMin?: number | null;
  vehiclePriceMax?: number | null;
  medicalCover: MedicalCover;
  retailCategory: RetailCategory;
  giftCategory?: GiftCategory;
  businessOrder?: BusinessOrder;
  carAnswers?: CarAnswers;
  // "Service my car" for a make Al-Futtaim does not sell (e.g. Nissan): booked at Al-Futtaim Auto Centers.
  serviceCar?: ServiceCar;
  serviceTypes?: ServiceType[];
  household?: Household;
  carPlan?: CarPlan;
  school?: SchoolChoice;
  children?: number;
  childAges?: AgeGroup[];
  rentalMonths?: number;
  timing?: MoveTiming;
  furnished?: Furnishing;
};

type Recommendation = {
  brand: string;
  provider?: Provider;
  label: string;
  title: string;
  description: string;
  reason: string;
  tag: string;
  href?: string;
  cta: string;
  price?: string;
  note?: string;
  // An in-app action instead of a link, e.g. opening the full car journey from the moving plan.
  action?: "car-journey";
};

type PropertyOffer = {
  brand: string;
  intent: Exclude<PropertyIntent, "either">;
  bedrooms: number[];
  label: string;
  title: string;
  description: string;
  href: string;
  tag: string;
};

const requestSuggestions = ["I'm moving to Dubai", "Rent a car", "Buy a car", "Used cars", "Service my car", "Find a home", "Buy a gift"];

const carServiceCentres: { brand: string; makes: VehicleMake[]; label: string; title: string; description: string; href: string; tag: string; cta: string }[] = [
  {
    brand: "Al-Futtaim Auto Centers",
    makes: ["Any make", "Toyota", "Lexus", "Honda", "Volvo", "BYD"],
    label: "Car servicing · All makes",
    title: "Service any car at Al-Futtaim Auto Centers",
    description: "A UAE-wide network of service centres for all makes and models, covering routine servicing, tyres, batteries and repairs. Confirm branch, services and prices directly.",
    href: "https://www.alfuttaim.com/automotive/al-futtaim-auto-centers/",
    tag: "Al-Futtaim Automotive",
    cta: "Explore Auto Centers",
  },
  {
    brand: "Toyota UAE Service",
    makes: ["Any make", "Toyota"],
    label: "Car servicing · Toyota",
    title: "Book a Toyota service",
    description: "Al-Futtaim Toyota service centres operate across the UAE. Check the official page for booking, branches and opening hours.",
    href: "https://www.toyota.ae/repair",
    tag: "Official Toyota aftersales",
    cta: "View Toyota service",
  },
  {
    brand: "Lexus UAE Service",
    makes: ["Any make", "Lexus"],
    label: "Car servicing · Lexus",
    title: "Lexus service plans and aftercare",
    description: "Explore Lexus service plans and aftersales products from Al-Futtaim Lexus. Confirm eligibility and booking with your nearest Lexus service centre.",
    href: "https://www.lexus.ae/en/owners/service-plan-and-products",
    tag: "Official Lexus aftersales",
    cta: "View Lexus service",
  },
  {
    brand: "Honda UAE Service",
    makes: ["Any make", "Honda"],
    label: "Car servicing · Honda",
    title: "Contact Honda UAE service",
    description: "Find Honda UAE contact details for service bookings and enquiries. Confirm branch locations and hours before visiting.",
    href: "https://honda-mideast.com/en-ae/dealer-contacts/contacts-uae",
    tag: "Official Honda contacts",
    cta: "Contact Honda service",
  },
];
const supportedEmirates = ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Umm Al Quwain", "Ras Al Khaimah", "Fujairah"];

// "2,000 a month", "per month", "monthly budget" — a monthly payment rather than a car price.
const monthlyBudgetText = /\d\s*k?\s*(?:aed\s*)?(?:a|per|\/)\s*month\b|\bmonthly\s+(?:budget|payment)/;

// Business (bulk / corporate) clothing orders, e.g. "34 suits for my automotive business".
const businessItems: { pattern: RegExp; item: string; brands: string[] }[] = [
  { pattern: /\bsuits?\b/, item: "suits", brands: ["Marks & Spencer", "Zara", "Ted Baker"] },
  { pattern: /\bblazers?\b|\bjackets?\b/, item: "blazers", brands: ["Marks & Spencer", "Zara", "Ted Baker"] },
  { pattern: /\bshirts?\b/, item: "shirts", brands: ["Marks & Spencer", "Zara", "Ted Baker"] },
  { pattern: /\btrousers?\b|\bpants\b/, item: "trousers", brands: ["Marks & Spencer", "Zara", "Ted Baker"] },
  { pattern: /\bties\b|\btie\b/, item: "ties", brands: ["Marks & Spencer", "Ted Baker"] },
  { pattern: /\bshoes?\b|\bfootwear\b/, item: "pairs of shoes", brands: ["Marks & Spencer", "Zara"] },
  { pattern: /\buniforms?\b|\bworkwear\b|\bclothing\b|\bclothes\b|\boutfits?\b/, item: "workwear outfits", brands: ["Marks & Spencer", "Zara", "Ted Baker"] },
];
const businessContextPattern = /\b(?:for (?:my|our|the) (?:\w+\s){0,2}(?:business|company|staff|team|employees|showroom|dealership|office|branch|workers|sales team)|corporate|bulk|wholesale|uniforms?|workwear|b2b)\b/;

function parseBusinessOrder(normalized: string): BusinessOrder | null {
  const match = businessItems.find((entry) => entry.pattern.test(normalized));
  const quantityMatch = normalized.match(/\b(\d{1,4})\s+(?:\w+\s){0,2}(?:suits?|blazers?|jackets?|shirts?|trousers?|pants|ties?|shoes?|pairs?|uniforms?|outfits?|sets?)\b/);
  const quantity = quantityMatch ? Number(quantityMatch[1]) : null;
  const isBusiness = businessContextPattern.test(normalized) || (quantity !== null && quantity >= 5);
  if (!match || !isBusiness) return null;
  return { quantity: quantity ?? 0, item: match.item };
}

const retailBrands: { brand: string; categories: RetailCategory[]; description: string; href: string; tag: string }[] = [
  {
    brand: "Zara",
    categories: ["clothing", "shoes"],
    description: "Explore clothing and footwear on Zara’s UAE store.",
    href: "https://www.zara.com/ae/",
    tag: "UAE online store",
  },
  {
    brand: "Marks & Spencer",
    categories: ["clothing", "shoes"],
    description: "Explore clothing and footwear on Marks & Spencer’s UAE store.",
    href: "https://www.marksandspencer.ae/en-ae/",
    tag: "UAE online store",
  },
  {
    brand: "Ted Baker",
    categories: ["clothing"],
    description: "Explore Ted Baker clothing on its UAE store.",
    href: "https://www.tedbaker.ae/",
    tag: "UAE online store",
  },
];

const giftStores: { brand: string; categories: Exclude<GiftCategory, "all" | "jewelry" | "beauty" | "spa">[]; description: string; href: string }[] = [
  { brand: "Seiko", categories: ["watches"], description: "Explore Seiko watches through Al-Futtaim’s UAE brand page and check current models with the retailer.", href: "https://www.alfuttaim.com/en/our-brands/seiko/" },
  { brand: "Zara", categories: ["fashion"], description: "Browse Zara UAE fashion and accessories; confirm current gift items and availability with the store.", href: "https://www.zara.com/ae/" },
  { brand: "Marks & Spencer", categories: ["fashion"], description: "Browse Marks & Spencer UAE for clothing and accessories that may suit a gift; confirm current products with the store.", href: "https://www.marksandspencer.ae/en-ae/" },
  { brand: "Ted Baker", categories: ["fashion"], description: "Browse Ted Baker UAE fashion and accessories; confirm current gift items and availability with the store.", href: "https://www.tedbaker.ae/" },
  { brand: "IKEA", categories: ["home"], description: "Explore home and lifestyle gifts from IKEA UAE; check current products and stock with the store.", href: "https://www.ikea.com/ae/en/" },
  { brand: "Toys\"R\"Us UAE", categories: ["toys"], description: "Browse Toys\"R\"Us UAE for toys and children’s gifts; confirm current assortment with the store.", href: "https://toysrusmena.com/" },
  { brand: "Panasonic", categories: ["electronics"], description: "Explore Panasonic products through Al-Futtaim’s UAE brand page and confirm current gift options with the retailer.", href: "https://www.alfuttaim.com/en/our-brands/panasonic/" },
];

const journeyLabels: Record<Journey, string> = {
  moving: "Moving into a home",
  refreshing: "Refreshing a room",
  renovating: "Planning an improvement",
};

const propertyOffers: PropertyOffer[] = [
  {
    brand: "Al Badia Living",
    intent: "rent",
    bedrooms: [1, 2, 3, 4],
    label: "For rent · Dubai Festival City",
    title: "Al Badia Living",
    description: "One- to four-bedroom apartments. Dubai Festival City currently lists the community as leasing.",
    href: "https://albadialiving.com/?utm_source=dfc_website&utm_medium=live_page&utm_id=block",
    tag: "Leasing listed",
  },
  {
    brand: "Al Badia Residences",
    intent: "rent",
    bedrooms: [1, 2, 3],
    label: "For rent · Dubai Festival City",
    title: "Al Badia Residences",
    description: "Low-rise apartments set among landscaped gardens. The official page lists one- to three-bedroom homes for rent.",
    href: "https://www.dubaifestivalcity.com/live/rent-a-property/al-badia-residences/",
    tag: "Rental property",
  },
  {
    brand: "Marsa Plaza",
    intent: "buy",
    bedrooms: [1, 2, 3, 4],
    label: "For sale · Dubai Festival City",
    title: "Marsa Plaza",
    description: "Creek-side one- to three-bedroom apartments and three- to four-bedroom duplexes. Confirm current sales availability with the property team.",
    href: "https://www.dubaifestivalcity.com/live/buy-a-property/marsa-plaza/",
    tag: "For sale",
  },
  {
    brand: "Al Badia Hillside",
    intent: "buy",
    bedrooms: [1, 3],
    label: "For sale · Dubai Festival City",
    title: "Al Badia Hillside",
    description: "A residential community with published one-bedroom-plus-study and three-bedroom floor plans. Confirm current availability with the property team.",
    href: "https://www.dubaifestivalcity.com/live/al-badia-hillside/",
    tag: "For sale",
  },
];

function packageBusinessCount(items: Recommendation[]): number {
  return new Set(items.map(packageBusinessFor)).size;
}

// The Al-Futtaim business that would receive a package request for a given card.
function packageBusinessFor(item: Recommendation): string {
  const car = catalogCar(item.brand);
  if (car) return dealerFor(car.make);
  if (item.brand.startsWith("Toyota ")) return "Toyota (Al-Futtaim Motors)";
  if (propertyOffers.some((offer) => offer.brand === item.brand)) return "Dubai Festival City";
  if (item.brand.startsWith("Orient")) return "Orient Insurance";
  return item.brand;
}

const vehicleMakes: Exclude<VehicleMake, "Any make">[] =["Toyota", "Lexus", "Honda", "Volvo", "BYD"];

function resolveRequestNeed(
  normalized: string,
  context: { hasMoving: boolean; hasBusinessRetail: boolean; hasSchoolSupplies: boolean; hasGift: boolean; hasCarRental: boolean; hasCarInsurance: boolean; hasCarService: boolean; hasUsedCar: boolean; hasMedical: boolean; hasProperty: boolean; hasCar: boolean },
): Need {
  const routes: { need: Need; matches: boolean }[] = [
    { need: "moving", matches: context.hasMoving },
    // Checked before cars: "suits for my car dealership" is a clothing order, not a car search.
    { need: "business-retail", matches: context.hasBusinessRetail },
    { need: "school-supplies", matches: context.hasSchoolSupplies },
    { need: "car-rental", matches: context.hasCarRental },
    { need: "car-insurance", matches: context.hasCarInsurance },
    { need: "car-service", matches: context.hasCarService },
    { need: "used-car", matches: context.hasUsedCar },
    { need: "car", matches: context.hasCar },
    { need: "medical", matches: context.hasMedical && !context.hasCarInsurance },
    { need: "property", matches: context.hasProperty },
    { need: "gift", matches: context.hasGift },
    { need: "retail", matches: /clothes|clothing|fashion|shoes|footwear|shop/.test(normalized) },
    { need: "furnishings", matches: /furniture|furnish|sofa|\bbed\b|storage|room/.test(normalized) },
    { need: "improvement", matches: /diy|repair|fix|renovat|improv|tool|paint/.test(normalized) },
    { need: "property", matches: /property|home|house|apartment|villa|rent|buy|move into/.test(normalized) },
  ];

  return routes.find((route) => route.matches)?.need ?? "planning";
}

function resolveGiftCategory(normalized: string): GiftCategory {
  if (/jewel|jewelry|jewellery|cosmetic|makeup|beauty|perfume|fragrance|spa|massage|voucher|gift[\s-]*card/.test(normalized)) return "unsupported";
  if (/watch|watches|timepiece|seiko/.test(normalized)) return "watches";
  if (/bag|bags|handbag|accessor|fashion|clothes|clothing|scarf|wallet/.test(normalized)) return "fashion";
  if (/home|house|kitchen|decor|candle|living/.test(normalized)) return "home";
  if (/toy|toys|children|kid|baby|game/.test(normalized)) return "toys";
  if (/electronic|headphone|tablet|phone|camera|speaker|panasonic/.test(normalized)) return "electronics";
  return "all";
}

function isGiftRequest(normalized: string): boolean {
  return /\bgift\b|\bgifts\b|\bpresent\b|\bpresents\b|watch|timepiece|jewel|jewelry|jewellery|cosmetic|makeup|beauty|perfume|fragrance|spa|massage|voucher|gift[\s-]*card|handbag|\bbags?\b|\bwallet\b|accessor|\btoys?\b|headphone/.test(normalized);
}

const toyotaModels: { brand: "Toyota"; name: string; price: number; body: string; href: string }[] = [
  { brand: "Toyota", name: "Yaris", price: 64900, body: "Compact sedan", href: "https://www.toyota.ae/en/new-cars/yaris/" },
  { brand: "Toyota", name: "Corolla", price: 76900, body: "Sedan", href: "https://www.toyota.ae/en/new-cars/corolla/" },
  { brand: "Toyota", name: "Camry", price: 122900, body: "Sedan", href: "https://www.toyota.ae/en/new-cars/camry/" },
  { brand: "Toyota", name: "RAV4", price: 105900, body: "SUV", href: "https://www.toyota.ae/en/new-cars/rav4/" },
  { brand: "Toyota", name: "Land Cruiser Prado", price: 199900, body: "SUV", href: "https://www.toyota.ae/en/new-cars/land-cruiser-prado/" },
];

const carModels: { brand: Exclude<VehicleMake, "Any make">; name: string; body: string; href: string; price?: number }[] = [
  ...toyotaModels,
  ...[
    ["City", "Sedan", "cars/new-city"], ["Civic", "Sedan", "cars/Civic-MMC"], ["Civic Type R", "Performance hatchback", "cars/Civic-TypeR"],
    ["Accord 1.5L", "Sedan", "cars/New-Accord-1-5L"], ["Accord e:HEV", "Hybrid sedan", "cars/New-Accord-eHEV"], ["HR-V", "Crossover SUV", "crossover-suv/Hrv-new"],
    ["ZR-V", "Crossover SUV", "crossover-suv/ZR-V"], ["CR-V", "SUV", "crossover-suv/All-New-CR-V"], ["Pilot", "SUV", "crossover-suv/New-Pilot"], ["Odyssey", "Minivan", "minivan/Odyssey-New"],
  ].map(([name, body, path]) => ({ brand: "Honda" as const, name, body, href: `https://honda-mideast.com/en-ae/automobiles/${path}` })),
  ...["IS", "ES", "LS", "UX", "NX", "RX", "GX", "LX", "LM", "RZ"].map((name) => ({ brand: "Lexus" as const, name, body: "Lexus model", href: "https://www.alfuttaim.com/en/our-brands/lexus/" })),
  ...["EX30", "EX40", "EC40", "EX90", "XC40", "XC60", "XC90", "S90"].map((name) => ({ brand: "Volvo" as const, name, body: "Volvo model", href: "https://www.volvocarsuae.ae/en/" })),
  ...["ATTO 3", "SEAL", "SEALION 7", "HAN", "TANG", "SONG PLUS", "QIN PLUS", "SHARK 6"].map((name) => ({ brand: "BYD" as const, name, body: "BYD model", href: "https://www.alfuttaim.com/en/our-brands/byd/" })),
];

export default function Home() {
  const [journey, setJourney] = useState<Journey>("moving");
  const [emirate, setEmirate] = useState("Dubai");
  const homeType = "Apartment";
  const [propertyIntent, setPropertyIntent] = useState<PropertyIntent>("either");
  const [bedroomPreference, setBedroomPreference] = useState("Any");
  const vehicleMake: VehicleMake = "Any make";
  const medicalCover: MedicalCover = "not-sure";
  const retailCategory: RetailCategory = "clothing";
  const [chatRequest, setChatRequest] = useState("");
  const requestInputRef = useRef<HTMLTextAreaElement>(null);
  const [selectedNeeds, setSelectedNeeds] = useState<Need[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [submittedSearch, setSubmittedSearch] = useState<SearchCriteria | null>(null);
  const [searchCount, setSearchCount] = useState(0);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const resultsRef = useRef<HTMLElement>(null);
  const [movingStage, setMovingStage] = useState<"questions" | "plan">("plan");
  const [movingDraft, setMovingDraft] = useState<MovingAnswers>({ emirate: "Dubai", intent: "rent", bedrooms: "Any", household: "solo", carPlan: "rent" });
  const [movingDone, setMovingDone] = useState<string[]>([]);
  const [savedPlan, setSavedPlan] = useState<SavedMovingPlan | null>(null);
  const [planCopied, setPlanCopied] = useState(false);
  const [packageStage, setPackageStage] = useState<"closed" | "form" | "done">("closed");
  const [packageSelection, setPackageSelection] = useState<string[]>([]);
  const [packageMonths, setPackageMonths] = useState<string[]>([]);
  const [packageContact, setPackageContact] = useState<"Email" | "Phone" | "WhatsApp">("Email");
  const [packageReference, setPackageReference] = useState("");
  const [packageConsents, setPackageConsents] = useState<string[]>([]);
  const [businessStage, setBusinessStage] = useState<"closed" | "form" | "done">("closed");
  const [businessSelection, setBusinessSelection] = useState<string[]>([]);
  const [businessQuantity, setBusinessQuantity] = useState(0);
  const [businessConsents, setBusinessConsents] = useState<string[]>([]);
  const [businessContact, setBusinessContact] = useState<"Email" | "Phone" | "WhatsApp">("Email");
  const [businessReference, setBusinessReference] = useState("");
  const [requests, setRequests] = useState<PackageRequest[]>([]);
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [view, setView] = useState<"concierge" | "my">("concierge");
  const [searches, setSearches] = useState<SearchRecord[]>([]);
  const lastQueryRef = useRef("");
  const recordedSearchRef = useRef(0);

  useEffect(() => {
    setSavedPlan(readSavedMovingPlan());
    setRequests(readRequests());
    setConsents(readConsents());
    setSearches(readSearches());
    // "My Al-Futtaim" is reachable by link (#my-al-futtaim) and the browser back button.
    const syncView = () => setView(window.location.hash === "#my-al-futtaim" ? "my" : "concierge");
    syncView();
    window.addEventListener("hashchange", syncView);
    return () => window.removeEventListener("hashchange", syncView);
  }, []);

  useEffect(() => {
    if (view === "my") window.scrollTo({ top: 0 });
  }, [view]);

  const resultJourney = submittedSearch?.journey ?? journey;
  const resultEmirate = submittedSearch?.emirate ?? emirate;
  const resultHomeType = submittedSearch?.homeType ?? homeType;
  const resultPropertyIntent = submittedSearch?.propertyIntent ?? propertyIntent;
  const resultBedroomPreference = submittedSearch?.bedroomPreference ?? bedroomPreference;
  const resultNeeds = submittedSearch?.selectedNeeds ?? selectedNeeds;
  const resultVehicleMake = submittedSearch?.vehicleMake ?? vehicleMake;
  const resultServiceCar = submittedSearch?.serviceCar;
  const resultVehiclePriceMin = submittedSearch?.vehiclePriceMin ?? null;
  const resultVehiclePriceMax = submittedSearch?.vehiclePriceMax ?? null;
  const resultMedicalCover = submittedSearch?.medicalCover ?? medicalCover;
  const resultRetailCategory = submittedSearch?.retailCategory ?? retailCategory;
  const resultGiftCategory = submittedSearch?.giftCategory ?? "all";
  const resultBusinessOrder = submittedSearch?.businessOrder ?? null;
  const businessOrderText = resultBusinessOrder ? `${resultBusinessOrder.quantity > 0 ? `${resultBusinessOrder.quantity} ` : ""}${resultBusinessOrder.item}` : "";
  const resultHousehold = submittedSearch?.household ?? "solo";
  const resultCarPlan = carPlanOf({ carPlan: submittedSearch?.carPlan ?? "rent" });
  const resultSchool: SchoolChoice = resultHousehold === "family" ? submittedSearch?.school ?? "either" : "none";
  const resultChildren = submittedSearch?.children ?? 1;
  const resultChildAgesKey = childAgesOf({ children: resultChildren, childAges: submittedSearch?.childAges }).join(",");
  const resultRentalMonths = submittedSearch?.rentalMonths ?? 3;
  const resultTiming: MoveTiming = submittedSearch?.timing ?? "unsure";
  const resultFurnished: Furnishing = submittedSearch?.furnished ?? "unsure";
  useEffect(() => {
    if (showResults && searchCount > 0) {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [searchCount, showResults]);

  const recommendations = useMemo(() => {
    const matches: Recommendation[] = [];
    if (resultNeeds.includes("moving")) {
      const steps: { section: string; item: Recommendation }[] = [];
      if (resultEmirate === "Dubai") {
        // Newcomers usually rent first, so default to rentals unless the person asked to buy.
        const intent = resultPropertyIntent === "buy" ? "buy" : "rent";
        const requestedBedrooms = resultBedroomPreference === "Any" ? null : Number(resultBedroomPreference);
        for (const offer of propertyOffers.filter((item) => item.intent === intent && (requestedBedrooms === null || item.bedrooms.includes(requestedBedrooms)))) {
          steps.push({
            section: "Find a home",
            item: {
              brand: offer.brand,
              label: offer.label,
              title: offer.title,
              description: offer.description,
              reason: `Moving to Dubai · ${intent === "rent" ? "Rent" : "Buy"} · ${resultBedroomPreference === "Any" ? "any bedrooms" : `${resultBedroomPreference} bedroom${resultBedroomPreference === "1" ? "" : "s"}`}`,
              tag: offer.tag,
              href: offer.href,
              cta: `View ${offer.brand}`,
              note: "Unit-level availability and prices can change. Check the official property page for current details.",
            },
          });
        }
      }
      if (resultSchool !== "none") {
        // Both Al-Futtaim schools are in Dubai Festival City; show them for any emirate so families can weigh the commute.
        const ages = resultChildAgesKey.split(",") as AgeGroup[];
        const childText = `${resultChildren === 3 ? "3+" : resultChildren} ${resultChildren === 1 ? "child" : "children"} (${ages.map((age) => ageGroupLabels[age]).join(", ")})`;
        for (const school of alFuttaimSchools.filter((item) => resultSchool === "either" || item.curriculum === resultSchool)) {
          steps.push({
            section: "Find a school",
            item: {
              brand: school.brand,
              label: school.label,
              title: resultChildren === 1 ? `A school place at ${school.brand}` : `School places at ${school.brand}`,
              description: school.description,
              reason: `Moving to ${resultEmirate} · ${resultSchool === "either" ? "British or American curriculum" : schoolLabels[resultSchool]} · ${childText}${resultTiming !== "unsure" ? ` · starting ${timingLabels[resultTiming].toLowerCase()}` : ""}`,
              tag: "Al-Futtaim Education Foundation",
              href: school.href,
              cta: `View ${school.brand}`,
              note: `Places, admission dates and fees by year group are confirmed by the school.${resultEmirate !== "Dubai" ? " The campus is in Dubai Festival City, Dubai." : ""}`,
            },
          });
        }
      }
      steps.push({
        section: "Furnish it",
        item: {
          brand: "IKEA",
          provider: "IKEA",
          label: "Home furnishing",
          title: resultFurnished === "furnished" ? "Finishing touches for a furnished home" : resultHousehold === "family" ? "Furnish a family home, kids’ rooms included" : "Furnish your new home room by room",
          description: resultFurnished === "furnished"
            ? "Your home comes furnished, so this is just the extras: bedding, kitchenware, storage and decor. Product selection and availability need confirmation with IKEA."
            : resultHousehold === "family"
            ? "Beds, storage, children’s rooms and kitchen basics for a family setting up from scratch. Product selection and availability need confirmation with IKEA."
            : "Beds, sofas, storage and kitchen basics for a home you are setting up from scratch. Product selection and availability need confirmation with IKEA.",
          reason: `Moving to ${resultEmirate} · ${householdLabels[resultHousehold].toLowerCase()}${resultFurnished !== "unsure" ? ` · ${furnishingLabels[resultFurnished].toLowerCase()} home` : ""}`,
          tag: "Concept recommendation",
          cta: "Preview IKEA handoff",
          note: `Availability and delivery to ${resultEmirate} need confirmation with IKEA.`,
        },
      });
      steps.push({
        section: "Move-in essentials",
        item: {
          brand: "ACE",
          provider: "ACE",
          label: "Tools & hardware",
          title: "Tools and essentials for move-in day",
          description: "Tools, hardware, cleaning and everyday essentials for putting up shelves, assembling furniture and settling in.",
          reason: `Moving to ${resultEmirate} · settling in`,
          tag: "Concept recommendation",
          cta: "Preview ACE handoff",
          note: `Product selection and availability in ${resultEmirate} need confirmation with ACE.`,
        },
      });
      if (resultHousehold === "family") {
        steps.push({
          section: "Settle the kids in",
          item: {
            brand: "Toys\"R\"Us UAE",
            label: "Toys & school essentials · Al-Futtaim Retail",
            title: resultChildAgesKey.includes("3-4") ? "Toys, toddler essentials and school supplies" : "Toys and school essentials for the children",
            description: resultChildAgesKey.includes("3-4")
              ? "Toys\"R\"Us is part of Al-Futtaim Retail. Browse its UAE store for toys, toddler and nursery essentials, and school supplies to help the children settle in."
              : "Toys\"R\"Us is part of Al-Futtaim Retail. Browse its UAE store for toys, games and school essentials to help the children settle in.",
            reason: `Moving to ${resultEmirate} · family with children`,
            tag: "Al-Futtaim Retail",
            href: "https://toysrusmena.com/",
            cta: "Visit Toys\"R\"Us UAE",
            note: "Assortment and stock should be checked with the store.",
          },
        });
      }
      const familyCar = resultHousehold === "family";
      if (resultCarPlan === "rent") {
        const months = `${resultRentalMonths} month${resultRentalMonths === 1 ? "" : "s"}`;
        steps.push({
          section: "Get around",
          item: {
            brand: "Hertz UAE",
            label: "Car rental · Al-Futtaim Automotive",
            title: `Rent a ${familyCar ? "family SUV" : "car"} for ${months}`,
            description: `${resultRentalMonths >= 6 ? "A longer-term" : "A short-term"} rental from Hertz UAE, part of Al-Futtaim Automotive, while you settle in.${resultRentalMonths === 12 ? " Annual contracts are often cheaper per month than renewing monthly." : ""} Check current vehicles, rates and terms directly with Hertz.`,
            reason: `Moving to ${resultEmirate} · rent for ${months}`,
            tag: "Al-Futtaim Automotive",
            href: "https://www.hertz.ae/",
            cta: "Explore Hertz rentals",
            note: "Rental vehicles, rates, terms, and availability are confirmed by Hertz UAE.",
          },
        });
      } else if (resultCarPlan === "new") {
        // The three most affordable new models across Al-Futtaim brands: SUVs for families, sedans otherwise.
        const { cars } = matchingCars({ condition: "new", make: "any", body: familyCar ? "SUV" : "Sedan", fuel: "any", budget: 0, tradeIn: false, payment: "cash", downPct: 20, termMonths: 60 });
        for (const car of cars.slice(0, 3)) {
          const name = `${car.make} ${car.name}`;
          steps.push({
            section: "Get around",
            item: {
              brand: name,
              label: `${car.body} · ${dealerFor(car.make)}`,
              title: `A new ${name}`,
              description: `${car.fuel} ${car.body.toLowerCase()} from ${car.make}. Indicative starting price AED ${car.price.toLocaleString("en-AE")}; grades and options change the final price.`,
              reason: `Moving to ${resultEmirate} · buy a new car${familyCar ? " for the family" : ""}`,
              tag: "Indicative starting price",
              href: car.href,
              cta: `View ${car.make}`,
              price: `From AED ${car.price.toLocaleString("en-AE")}`,
              note: "Prices, trims and availability can change. Confirm current details with the dealer.",
            },
          });
        }
      } else if (resultCarPlan === "used") {
        steps.push({
          section: "Get around",
          item: {
            brand: "Al-Futtaim Automall",
            label: "Used cars · Al-Futtaim Automotive",
            title: `Buy an inspected used ${familyCar ? "family car" : "car"}`,
            description: "Automall is Al-Futtaim’s used-car retailer in the UAE, with stock you can search online. A practical first car while you settle in.",
            reason: `Moving to ${resultEmirate} · buy a used car`,
            tag: "Al-Futtaim Automotive",
            href: "https://www.automall.ae/en/",
            cta: "Browse Automall",
            note: "Used-car stock, mileage, warranty, and prices change often. Confirm details with Automall.",
          },
        });
      }
      if (resultCarPlan === "new" || resultCarPlan === "used") {
        steps.push({
          section: "Get around",
          item: {
            brand: "Orient Motor Insurance",
            label: "Car insurance · UAE",
            title: `Insure your ${resultCarPlan === "new" ? "new" : "used"} car`,
            description: "Orient provides motor cover options for UAE drivers. Confirm eligibility, excess, add-ons and pricing with the insurer before buying.",
            reason: `Moving to ${resultEmirate} · ${carPlanLabels[resultCarPlan].toLowerCase()}`,
            tag: "Orient motor insurance",
            href: "https://www.insuranceuae.com/car-insurance/",
            cta: "View car insurance",
            note: "Motor policies, excess, and optional extras vary by driver profile and vehicle.",
          },
        });
        steps.push({
          section: "Get around",
          item: {
            brand: "Compare all Al-Futtaim cars",
            label: "Car journey · Al-Futtaim Automotive",
            title: "Compare brands, budget, finance and trade-in",
            description: `Open the full car journey: 33 models from Toyota, Lexus, Honda, Volvo and BYD, with cash or finance costs, trade-in and one quotation.${resultCarPlan === "used" ? " Includes Automall used cars." : ""}`,
            reason: `Moving to ${resultEmirate} · ${carPlanLabels[resultCarPlan].toLowerCase()}`,
            tag: "Car journey",
            cta: "Open the car journey",
            action: "car-journey",
            note: "Your moving plan stays saved; come back to it any time.",
          },
        });
        steps.push({
          section: "Look after your car",
          item: {
            brand: "Al-Futtaim Auto Centers",
            label: "Car servicing · All makes",
            title: "Servicing once you drive away",
            description: "A UAE-wide network of Al-Futtaim service centres for every make: routine servicing, tyres, batteries and repairs.",
            reason: `Moving to ${resultEmirate} · ${carPlanLabels[resultCarPlan].toLowerCase()}`,
            tag: "Al-Futtaim Automotive",
            href: "https://www.alfuttaim.com/automotive/al-futtaim-auto-centers/",
            cta: "Explore Auto Centers",
            note: "Service prices and branch hours are confirmed by the service centre.",
          },
        });
      }
      steps.push({
        section: "Get covered",
        item: {
          brand: "Orient Home Insurance",
          label: "Home insurance · UAE",
          title: resultPropertyIntent === "buy" ? "Insure your new home and belongings" : "Insure your belongings",
          description: "Orient home insurance covers contents — furniture, electronics and personal belongings — against fire, theft and water damage, with building cover for owners.",
          reason: `Moving to ${resultEmirate} · ${resultPropertyIntent === "buy" ? "home owner" : "tenant"}`,
          tag: "Orient home insurance",
          href: "https://www.insuranceuae.com/",
          cta: "Visit Orient Insurance",
          note: "Cover, excess and premiums depend on the value of your belongings. Confirm with Orient.",
        },
      });
      steps.push({
        section: "Find a doctor",
        item: {
          brand: "HealthHub by Al-Futtaim",
          label: "Clinics & pharmacy · Dubai",
          title: resultHousehold === "family" ? "A family doctor near your new home" : "A doctor near your new home",
          description: `HealthHub runs 19 Al-Futtaim clinics across Dubai: general practice, specialists${resultHousehold === "family" ? ", paediatrics and vaccinations" : ""}, diagnostics and pharmacy. Book online or call 800 2344.`,
          reason: `Moving to ${resultEmirate} · register with a clinic`,
          tag: "Al-Futtaim Health",
          href: "https://www.healthhubalfuttaim.com/",
          cta: "Visit HealthHub",
          note: `${resultEmirate !== "Dubai" ? "HealthHub clinics are in Dubai. " : ""}Check which clinics accept your medical insurance.`,
        },
      });
      steps.push({
        section: "Electronics & appliances",
        item: {
          brand: "Plug-Ins",
          label: "Electronics · Al-Futtaim Retail",
          title: resultFurnished === "furnished" ? "Electronics for a furnished home" : "Fridge, washer, TV and the rest",
          description: resultFurnished === "furnished"
            ? "Furnished homes often include white goods. Plug-Ins, Al-Futtaim’s electronics retailer, covers the TV, small kitchen appliances and IT."
            : "Plug-Ins is Al-Futtaim’s multi-brand electronics retailer (inside ACE stores too): white goods, TVs, small appliances and IT, with delivery and installation.",
          reason: `Moving to ${resultEmirate} · ${resultFurnished === "furnished" ? "furnished home" : "setting up a home"}`,
          tag: "Al-Futtaim Retail",
          href: "https://www.pluginsme.com/",
          cta: "Visit Plug-Ins",
          note: "Products, prices and delivery are confirmed by Plug-Ins. Check what your landlord already provides first.",
        },
      });
      steps.push({
        section: "Get covered",
        item: {
          brand: "Orient Insurance",
          label: "Medical insurance · UAE",
          title: resultHousehold === "solo" ? "Arrange medical cover for your move" : resultHousehold === "family" ? "Arrange family medical cover" : "Arrange medical cover for both of you",
          description: "Health cover is often needed when you settle in the UAE. Orient offers individual and family medical plans. Contact the Orient Individual Medical Team at Orient.Individualmedical@alfuttaim.com or 800 674368.",
          reason: `Moving to ${resultEmirate} · ${resultHousehold === "family" ? "family cover" : resultHousehold === "couple" ? "cover for two" : "individual cover"}`,
          tag: "Orient medical insurance",
          href: "https://www.insuranceuae.com/medical-insurance/individual/individual/",
          cta: "View plans & contact Orient",
          note: "Requirements depend on your visa and employer. Orient confirms plan benefits, eligibility and premiums.",
        },
      });
      // Order by what to sort out first: medical cover (needed for residency visas), then home, school and car.
      const sectionOrder = ["Get covered", "Find a home", "Find a school", "Find a doctor", "Get around", "Furnish it", "Electronics & appliances", "Move-in essentials", "Settle the kids in", "Look after your car"];
      steps.sort((a, b) => sectionOrder.indexOf(a.section) - sectionOrder.indexOf(b.section));
      const sectionNumbers = new Map<string, number>();
      for (const { section } of steps) if (!sectionNumbers.has(section)) sectionNumbers.set(section, sectionNumbers.size + 1);
      return steps.map(({ section, item }) => ({ ...item, label: `Step ${sectionNumbers.get(section)} · ${section} · ${item.label}` }));
    }
    if (resultNeeds.includes("gift")) {
      for (const store of giftStores.filter((item) => resultGiftCategory === "all" || item.categories.includes(resultGiftCategory as Exclude<GiftCategory, "all" | "jewelry" | "beauty" | "spa">))) {
        matches.push({
          brand: store.brand,
          label: `Gift ideas · ${store.categories.map((category) => category[0].toUpperCase() + category.slice(1)).join(", ")}`,
          title: `Explore gifts at ${store.brand}`,
          description: store.description,
          reason: `${resultGiftCategory === "all" ? "Gift ideas" : resultGiftCategory} · ${resultEmirate}`,
          tag: "Al-Futtaim brand",
          href: store.href,
          cta: `Visit ${store.brand}`,
        });
      }
    }
    if (resultNeeds.includes("business-retail") && resultBusinessOrder) {
      const entry = businessItems.find((item) => item.item === resultBusinessOrder.item) ?? businessItems[businessItems.length - 1];
      const quantity = resultBusinessOrder.quantity;
      for (const brand of entry.brands) {
        const store = retailBrands.find((item) => item.brand === brand);
        if (!store) continue;
        const unitPrice = businessUnitPrices[brand]?.[resultBusinessOrder.item];
        const priceText = unitPrice
          ? ` Indicative store prices: AED ${unitPrice.low.toLocaleString("en-AE")}–${unitPrice.high.toLocaleString("en-AE")} per ${unitPrice.unit}${quantity > 0 ? `, about AED ${(unitPrice.low * quantity).toLocaleString("en-AE")}–${(unitPrice.high * quantity).toLocaleString("en-AE")} for ${quantity}` : ""} before any corporate discount.`
          : "";
        matches.push({
          brand,
          label: `Business order · ${businessOrderText} · Al-Futtaim Retail`,
          title: `${businessOrderText[0].toUpperCase()}${businessOrderText.slice(1)} from ${brand}`,
          description: `${brand} UAE stocks men’s and women’s ${resultBusinessOrder.item}.${priceText} For a company order, ask about bulk pricing, a size run, alterations, delivery date and a VAT invoice.`,
          reason: `Business order · ${businessOrderText} · ${resultEmirate}`,
          tag: "Al-Futtaim Retail",
          href: store.href,
          cta: `Browse ${brand}`,
          note: unitPrice ? "Store prices change often and exclude any corporate discount. Bulk pricing and stock are confirmed by the store." : "No reliable public price found. Bulk pricing, sizes and stock are confirmed by the store.",
        });
      }
    }
    if (resultNeeds.includes("retail")) {
      for (const brand of retailBrands.filter((item) => item.categories.includes(resultRetailCategory))) {
        matches.push({
          brand: brand.brand,
          label: `${resultRetailCategory === "shoes" ? "Footwear" : "Clothing"} · UAE online store`,
          title: `Shop ${brand.brand}`,
          description: brand.description,
          reason: `${resultRetailCategory === "shoes" ? "Shoes" : "Clothing"} · ${resultEmirate}`,
          tag: brand.tag,
          href: brand.href,
          cta: `Shop ${brand.brand}`,
        });
      }
    }
    if (resultNeeds.includes("school-supplies")) {
      matches.push({
        brand: "Toys\"R\"Us UAE",
        label: "School essentials · Al-Futtaim Retail",
        title: "Browse school essentials",
        description: "Toys\"R\"Us is part of Al-Futtaim Retail. Browse its UAE store and check which school supplies are currently available.",
        reason: `School supplies · ${resultEmirate}`,
        tag: "Al-Futtaim Retail",
        href: "https://toysrusmena.com/",
        cta: "Visit Toys\"R\"Us UAE",
      });
    }
    if (resultNeeds.includes("medical")) {
      const coverLabel = resultMedicalCover === "not-sure"
        ? "Individual or family cover"
        : resultMedicalCover === "family" ? "Family cover" : "Individual cover";
      matches.push({
        brand: "Orient Insurance",
        label: "Medical insurance · UAE",
        title: "Explore medical cover with Orient",
        description: "Orient describes individual medical packages with options including inpatient, outpatient, regional and worldwide cover. For details, contact the Orient Individual Medical Team at Orient.Individualmedical@alfuttaim.com or 800 674368.",
        reason: `${coverLabel} · ${resultEmirate}`,
        tag: "Orient medical insurance",
        href: "https://www.insuranceuae.com/medical-insurance/individual/individual/",
        cta: "View plans & contact Orient",
      });
    }
    if (resultNeeds.includes("car-rental")) {
      matches.push({
        brand: "Hertz UAE",
        label: "Car rental · Al-Futtaim Automotive",
        title: "Rent a car with Hertz",
        description: "Explore short-term and long-term car rentals from Hertz UAE, part of Al-Futtaim Automotive. Check current vehicles, rates and rental terms directly with Hertz.",
        reason: `Car rental · ${resultEmirate}`,
        tag: "Al-Futtaim Automotive",
        href: "https://www.hertz.ae/",
        cta: "Explore Hertz rentals",
      });
    }
    if (resultNeeds.includes("car-service")) {
      // Other makes go to Auto Centers only; Toyota, Lexus and Honda also get their own service centre.
      for (const centre of carServiceCentres.filter((item) => resultServiceCar ? item.brand === "Al-Futtaim Auto Centers" : item.makes.includes(resultVehicleMake))) {
        matches.push({
          brand: centre.brand,
          label: centre.label,
          title: centre.title,
          description: centre.description,
          reason: `Car servicing · ${resultServiceCar ? resultServiceCar.make : resultVehicleMake === "Any make" ? "any make" : resultVehicleMake} · ${resultEmirate}`,
          tag: centre.tag,
          href: centre.href,
          cta: centre.cta,
        });
      }
    }
    if (resultNeeds.includes("used-car")) {
      matches.push({
        brand: "Al-Futtaim Automall",
        label: "Used cars · Al-Futtaim Automotive",
        title: "Browse inspected used cars at Automall",
        description: `Automall is Al-Futtaim’s used-car retailer in the UAE, with showrooms across several emirates and stock you can search online${resultVehicleMake === "Any make" ? "" : `, including ${resultVehicleMake} models when available`}. Check current cars, inspection, warranty terms and prices on the official site.`,
        reason: `Used cars · ${resultVehicleMake === "Any make" ? "any make" : resultVehicleMake} · ${resultEmirate}`,
        tag: "Al-Futtaim Automotive",
        href: "https://www.automall.ae/en/",
        cta: "Browse Automall",
      });
    }
    if (resultNeeds.includes("car-insurance")) {
      matches.push({
        brand: "Orient Insurance",
        label: "Car insurance · UAE",
        title: "Explore car insurance with Orient",
        description: "Orient provides motor and vehicle cover options for UAE drivers. Confirm current eligibility, excess, optional add-ons, and pricing with the insurer before buying.",
        reason: `Car insurance · ${resultEmirate}`,
        tag: "Orient motor insurance",
        href: "https://www.insuranceuae.com/car-insurance/",
        cta: "View car insurance",
      });
    }
    if (resultNeeds.includes("car")) {
      const models = carModels.filter((model) =>
        (resultVehicleMake === "Any make" || model.brand === resultVehicleMake) &&
        (resultVehiclePriceMin == null || (model.price != null && model.price >= resultVehiclePriceMin)) &&
        (resultVehiclePriceMax == null || (model.price != null && model.price <= resultVehiclePriceMax))
      );
      for (const model of models) {
        matches.push({
          brand: `${model.brand} ${model.name}`,
          label: `${model.body} · ${model.brand} UAE range`,
          title: model.name,
          description: model.price == null
            ? `${model.name} is listed in ${model.brand}’s UAE range. Confirm current grades, pricing, and availability on the official site.`
            : `${model.body} from the ${model.brand} UAE new-car range. The listed starting price can change; confirm current grade and availability with the official site.`,
          reason: `${resultEmirate} · ${resultVehicleMake === "Any make" ? "Al-Futtaim vehicle portfolio" : `${resultVehicleMake} preference`}`,
          tag: model.price == null ? "Official UAE model listing" : "Published UAE starting price",
          href: model.href,
          cta: `View ${model.brand} ${model.name}`,
          ...(model.price == null ? {} : { price: `From AED ${model.price.toLocaleString("en-AE")}` }),
        });
      }
    }
    if (resultNeeds.includes("property")) {
      if (resultEmirate === "Dubai" && resultHomeType !== "Villa / townhouse") {
        const requestedBedrooms = resultBedroomPreference === "Any" ? null : Number(resultBedroomPreference);
        const offers = propertyOffers.filter((offer) =>
          (resultPropertyIntent === "either" || offer.intent === resultPropertyIntent) &&
          (requestedBedrooms === null || offer.bedrooms.includes(requestedBedrooms))
        );

        for (const offer of offers) {
          matches.push({
            brand: offer.brand,
            label: offer.label,
            title: offer.title,
            description: offer.description,
            reason: `${offer.intent === "rent" ? "Rent" : "Buy"} · ${resultBedroomPreference === "Any" ? "any bedrooms" : `${resultBedroomPreference} bedroom${resultBedroomPreference === "1" ? "" : "s"}`} · Dubai`,
            tag: offer.tag,
            href: offer.href,
            cta: `View ${offer.brand}`,
          });
        }
      }
    } else if (resultJourney === "renovating") {
      matches.push({
        brand: "ACE",
        provider: "ACE",
        label: "Home improvement concept",
        title: "Plan your project with the right essentials",
        description: "Explore tools, materials and home-improvement essentials around the project you have in mind. Product selection and availability need confirmation with ACE.",
        reason: `${journeyLabels[resultJourney]} · ${resultEmirate}`,
        tag: "Concept recommendation",
        cta: "Preview ACE handoff",
      });
    } else if (resultNeeds.includes("furnishings")) {
      matches.push({
        brand: "IKEA",
        provider: "IKEA",
        label: "Home furnishing",
        title: resultJourney === "refreshing" ? "Give one room a fresh start" : "A room-by-room furnishing shortlist",
        description: resultJourney === "refreshing"
          ? "Explore furniture, lighting and storage ideas for the room you want to refresh. Product selection and availability need confirmation with IKEA."
          : "Explore furniture and storage ideas around the rooms you want to make work better.",
        reason: `${journeyLabels[resultJourney]} · ${resultHomeType.toLowerCase()} · ${resultEmirate}`,
        tag: "Concept recommendation",
        cta: "Preview IKEA handoff",
      });
    }
    if (!resultNeeds.includes("property") && resultJourney !== "renovating" && resultNeeds.includes("improvement")) {
      matches.push({
        brand: "ACE",
        provider: "ACE",
        label: "Home improvement",
        title: "A practical home essentials shortlist",
        description: "Explore tools, hardware and everyday essentials for the jobs on your list.",
        reason: `${journeyLabels[resultJourney]} · ${resultEmirate}`,
        tag: "Concept recommendation",
        cta: "Preview ACE handoff",
      });
    }
    return matches;
  }, [resultFurnished, resultBusinessOrder, businessOrderText, resultBedroomPreference, resultCarPlan, resultChildren, resultChildAgesKey, resultRentalMonths, resultTiming, resultSchool, resultEmirate, resultGiftCategory, resultHousehold, resultHomeType, resultJourney, resultMedicalCover, resultNeeds, resultPropertyIntent, resultRetailCategory, resultVehicleMake, resultServiceCar, resultVehiclePriceMax, resultVehiclePriceMin]);

  const noMatchTitle = resultNeeds.includes("medical")
    ? "No medical insurance referral is available."
    : resultNeeds.includes("car-insurance")
      ? "No car insurance referral is available."
    : resultNeeds.includes("gift")
      ? "No connected Al-Futtaim gift shop for that category yet."
    : resultNeeds.includes("car-rental")
      ? "No car rental options are available."
    : resultNeeds.includes("car-service")
      ? "No car servicing options are available."
    : resultNeeds.includes("used-car")
      ? "No used-car options are available."
    : resultNeeds.includes("unsupported")
      ? "This request isn’t connected yet."
    : resultNeeds.includes("retail")
      ? "No retail matches are available."
    : resultNeeds.includes("car")
    ? "No vehicle options match this search yet."
    : resultNeeds.includes("property")
    ? resultEmirate !== "Dubai"
      ? `No verified property match in ${resultEmirate} yet.`
      : resultHomeType === "Villa / townhouse"
        ? "No verified villa options yet."
        : "No verified properties match these filters yet."
    : resultNeeds.length === 0
      ? "Choose what you need to get started."
      : "No verified match for that need yet.";
  const noMatchDescription = resultNeeds.includes("medical")
    ? "Check Orient Insurance’s official UAE medical-insurance page for current contact details."
    : resultNeeds.includes("car-insurance")
      ? "Check Orient Insurance’s official motor-insurance page for current cover options, excess, and eligibility details."
    : resultNeeds.includes("gift")
      ? "Jewellery, beauty products, perfume, and spa vouchers are not connected to verified Al-Futtaim stores in this prototype. Try watches, fashion, home, toys, or electronics."
    : resultNeeds.includes("car-rental")
      ? "Check Hertz UAE directly for current rental vehicles and rates."
    : resultNeeds.includes("car-service")
      ? "Check Al-Futtaim Auto Centers directly for current branches and services."
    : resultNeeds.includes("used-car")
      ? "Check Al-Futtaim Automall directly for current used-car stock."
    : resultNeeds.includes("unsupported")
      ? "This prototype doesn’t yet have verified recommendations for rental cars or school supplies."
    : resultNeeds.includes("retail")
      ? "Try another shopping category. Brand links take you to the official UAE stores."
    : resultNeeds.includes("car")
    ? resultVehiclePriceMin !== null || resultVehiclePriceMax !== null
      ? "No model with a published UAE starting price matches that budget. Models without published prices are not included in price-filtered results."
      : "Try another make or check the official UAE brand pages. Vehicle stock and test-drive availability are not connected here."
    : resultNeeds.includes("property")
    ? resultEmirate !== "Dubai"
      ? "The property offers currently verified in this prototype are in Dubai Festival City. No location match is confirmed here."
      : resultHomeType === "Villa / townhouse"
        ? "The checked Dubai Festival City offers are apartments and duplexes; no villa listing is verified here."
        : "No checked sale or rental offer matches this bedroom and tenure combination. Try another filter or check the official property pages."
    : resultNeeds.length === 0
      ? "Select at least one need to see relevant options."
      : "We haven’t connected a verified option for these needs yet.";
  const carJourneyAnswers = resultNeeds.length === 1 && resultNeeds[0] === "car" ? submittedSearch?.carAnswers ?? null : null;
  const resultsHeading = carJourneyAnswers
    ? "Find your next car"
    : resultNeeds.includes("moving")
    ? movingStage === "questions" ? "A few questions about your move" : `Your move to ${resultEmirate}`
    : resultNeeds.includes("business-retail")
    ? `Business order: ${businessOrderText}`
    : resultNeeds.includes("medical")
    ? "Medical cover to explore"
    : resultNeeds.includes("car") && resultNeeds.includes("car-insurance")
      ? "Cars and insurance to explore"
    : resultNeeds.includes("car-insurance")
      ? "Car insurance to explore"
    : resultNeeds.includes("gift")
      ? resultGiftCategory === "unsupported" ? "Gift category not connected" : resultGiftCategory === "all" ? "Gift ideas to explore" : `${resultGiftCategory[0].toUpperCase()}${resultGiftCategory.slice(1)} gifts to explore`
    : resultNeeds.includes("school-supplies")
      ? "School supplies to explore"
    : resultNeeds.includes("car-rental")
      ? "Cars to rent"
    : resultNeeds.includes("car-service")
      ? resultServiceCar ? `${resultServiceCar.make} servicing` : resultVehicleMake === "Any make" ? "Car servicing" : `${resultVehicleMake} servicing`
    : resultNeeds.includes("used-car")
      ? resultVehicleMake === "Any make" ? "Used cars to explore" : `Used ${resultVehicleMake} cars to explore`
    : resultNeeds.includes("retail")
      ? resultRetailCategory === "shoes" ? "Shoes to shop" : "Clothes to shop"
    : resultNeeds.includes("car")
    ? resultVehicleMake === "Any make" ? "Cars to explore" : `${resultVehicleMake} cars to explore`
    : resultNeeds.includes("property")
    ? resultPropertyIntent === "rent"
      ? "Homes for rent"
      : resultPropertyIntent === "buy"
        ? "Homes to buy"
        : "Property options"
    : resultJourney === "refreshing"
      ? "Room refresh ideas"
      : resultJourney === "renovating"
        ? "Improvement project ideas"
        : "A few places to start.";
  const isMoving = resultNeeds.includes("moving");
  const movingSections = isMoving ? [...new Set(recommendations.map((item) => item.label.split(" · ")[1]))] : [];
  const movingHasHome = movingSections.includes("Find a home");
  const movingDoneCount = movingSections.filter((section) => movingDone.includes(section)).length;
  const packageItems = recommendations.filter((item) => !item.action && packageSelection.includes(item.brand));
  const packageBusinesses = [...new Set(packageItems.map(packageBusinessFor))];
  const resultsSummary = carJourneyAnswers
    ? `Al-Futtaim Automotive · Toyota · Lexus · Honda · Volvo · BYD · ${resultEmirate}`
    : resultNeeds.includes("business-retail")
    ? `Al-Futtaim fashion brands · corporate and bulk orders · ${resultEmirate}`
    : isMoving
    ? `${resultPropertyIntent === "buy" ? "Buy" : "Rent"} · ${resultBedroomPreference === "Any" ? "Any bedrooms" : `${resultBedroomPreference} bedroom${resultBedroomPreference === "1" ? "" : "s"}`} · ${householdLabels[resultHousehold]}${resultSchool !== "none" ? ` · School: ${resultSchool === "either" ? "British or American" : schoolLabels[resultSchool].replace(" curriculum", "")}, ${resultChildren === 3 ? "3+" : resultChildren} ${resultChildren === 1 ? "child" : "children"} (${(resultChildAgesKey.split(",") as AgeGroup[]).map((age) => ageGroupLabels[age]).join(", ")})` : ""} · ${resultCarPlan === "rent" ? `Rent a car for ${resultRentalMonths} month${resultRentalMonths === 1 ? "" : "s"}` : carPlanLabels[resultCarPlan]}${resultTiming !== "unsure" ? ` · Moving ${timingLabels[resultTiming].toLowerCase()}` : ""} · ${resultEmirate}`
    : resultNeeds.includes("medical")
    ? `${resultMedicalCover === "not-sure" ? "Individual or family" : resultMedicalCover === "family" ? "Family" : "Individual"} medical cover · ${resultEmirate}`
    : resultNeeds.includes("car") && resultNeeds.includes("car-insurance")
      ? `${resultVehicleMake === "Any make" ? "Al-Futtaim automotive brands" : resultVehicleMake} · New cars · Motor cover · ${resultEmirate}`
    : resultNeeds.includes("car-insurance")
      ? `Motor cover · UAE · ${resultEmirate}`
    : resultNeeds.includes("gift")
      ? `${resultGiftCategory === "unsupported" ? "No verified match" : resultGiftCategory === "all" ? "Verified Al-Futtaim retail brands" : resultGiftCategory} · ${resultEmirate}`
    : resultNeeds.includes("school-supplies")
      ? `Toys\"R\"Us UAE · ${resultEmirate}`
    : resultNeeds.includes("car-rental")
      ? `Hertz UAE car rentals · ${resultEmirate}`
    : resultNeeds.includes("car-service")
      ? `${resultVehicleMake === "Any make" ? "All makes" : resultVehicleMake} · Servicing & repairs · ${resultEmirate}`
    : resultNeeds.includes("used-car")
      ? `Al-Futtaim Automall · ${resultVehicleMake === "Any make" ? "All makes" : resultVehicleMake} · ${resultEmirate}`
    : resultNeeds.includes("retail")
      ? `${resultRetailCategory === "shoes" ? "Shoes" : "Clothing"} · UAE stores · ${resultEmirate}`
    : resultNeeds.includes("car")
    ? `${resultVehicleMake === "Any make" ? "Al-Futtaim automotive brands" : resultVehicleMake} · New cars${resultVehiclePriceMin !== null || resultVehiclePriceMax !== null ? ` · ${resultVehiclePriceMin !== null ? `From AED ${resultVehiclePriceMin.toLocaleString("en-AE")}` : ""}${resultVehiclePriceMin !== null && resultVehiclePriceMax !== null ? " to " : ""}${resultVehiclePriceMax !== null ? `up to AED ${resultVehiclePriceMax.toLocaleString("en-AE")}` : ""}` : ""} · ${resultEmirate}`
    : resultNeeds.includes("property")
    ? `${resultPropertyIntent === "either" ? "Rent or buy" : resultPropertyIntent} · ${resultBedroomPreference === "Any" ? "Any bedrooms" : resultBedroomPreference === "5+" ? "5+ bedrooms" : `${resultBedroomPreference} bedroom${resultBedroomPreference === "1" ? "" : "s"}`} · ${resultHomeType === "Not sure yet" ? "Any home type" : resultHomeType} · ${resultEmirate}`
    : `Based on what you shared: ${journeyLabels[resultJourney].toLowerCase()}.`;

  // Save each finished search (not the moving plan, which lives under "My plans") to My Al-Futtaim.
  useEffect(() => {
    if (!showResults || searchCount === 0 || recordedSearchRef.current === searchCount) return;
    recordedSearchRef.current = searchCount;
    const query = lastQueryRef.current;
    if (isMoving || !query) return;
    const record: SearchRecord = {
      id: `${Date.now()}`,
      createdAt: new Date().toISOString(),
      query,
      heading: resultsHeading,
      summary: resultsSummary,
      results: recommendations.slice(0, 12).map((item) => ({ brand: item.brand, title: item.title, label: item.label, href: item.href })),
    };
    setSearches((current) => {
      const next = [record, ...current.filter((item) => item.query.toLowerCase() !== query.toLowerCase())];
      writeSearches(next);
      return next;
    });
  }, [showResults, searchCount, isMoving, recommendations, resultsHeading, resultsSummary]);

  function handleRequestSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runRequest(chatRequest.trim());
  }

  function runRequest(request: string) {
    if (!request) return;
    lastQueryRef.current = request;

    const normalized = request.toLowerCase();
    const mentionedMake = vehicleMakes.find((make) => new RegExp(`\\b${make.toLowerCase()}\\b`).test(normalized));
    // A make Al-Futtaim does not sell ("service my Nissan Patrol").
    const otherCar = mentionedMake ? undefined : parseServiceCar(normalized);
    const amountValue = (amount: string, unit?: string) => Math.round(Number(amount.replace(/,/g, "")) * (unit === "k" ? 1000 : unit === "m" ? 1000000 : 1));
    const priceRange = normalized.match(/\bbetween\s+(?:aed\s*)?([\d,]+)\s*(k|m)?\s+and\s+(?:aed\s*)?([\d,]+)\s*(k|m)?/);
    const maxPriceMatch = normalized.match(/\b(?:under|below|less than|up to|max(?:imum)?|budget(?: of)?|within)\s*(?:aed\s*)?([\d,]+(?:\.\d+)?)\s*(k|m)?/);
    const minPriceMatch = normalized.match(/\b(?:over|above|more than|at least|from)\s*(?:aed\s*)?([\d,]+(?:\.\d+)?)\s*(k|m)?/);
    const currencyPriceMatch = normalized.match(/\baed\s*([\d,]+(?:\.\d+)?)\s*(k|m)?/);
    const inferredPriceMin = priceRange ? amountValue(priceRange[1], priceRange[2]) : minPriceMatch ? amountValue(minPriceMatch[1], minPriceMatch[2]) : null;
    const inferredPriceMax = priceRange ? amountValue(priceRange[3], priceRange[4]) : maxPriceMatch ? amountValue(maxPriceMatch[1], maxPriceMatch[2]) : null;
    const hasCarPrice = inferredPriceMin !== null || inferredPriceMax !== null || currencyPriceMatch !== null;
    const finalPriceMin = inferredPriceMin;
    const finalPriceMax = inferredPriceMax ?? (currencyPriceMatch ? amountValue(currencyPriceMatch[1], currencyPriceMatch[2]) : null);
    const bedroomMatch = normalized.match(/\b(\d+|one|two|three|four|five)\s*(?:bed(?:room)?s?|br)\b/);
    const bedroomNumbers: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };
    const requestedBedrooms = bedroomMatch
      ? Number(bedroomMatch[1].replace(/\D/g, "") || bedroomNumbers[bedroomMatch[1]])
      : null;
    const detectedEmirate = supportedEmirates.find((name) => normalized.includes(name.toLowerCase()));
    // Decide rent/buy for the home from the request with the car parts taken out, so
    // "rent a 3 bedroom … and buy a car" means renting a home, not buying one.
    const homeText = normalized
      .replace(/\b(?:to\s+)?(?:buy|purchase|get|rent|rental|hire|lease)\b(?=[^.,;]{0,25}\b(?:car|cars|vehicle|vehicles|suv|sedan)\b)/g, " ")
      .replace(/(\b(?:car|cars|vehicle|vehicles)\b[^.,;]{0,15}?)\b(?:for\s+)?(?:rent|rental|hire|lease)\b/g, "$1");
    const buyingHome = /\b(?:buy|purchase)\b.{0,30}\b(?:home|house|property|apartment|villa)\b|\b(?:home|house|property|apartment|villa)\b.{0,30}\b(?:buy|purchase)\b/.test(homeText);
    const rentingHome = /\b(?:rent|rental|lease)\b.{0,30}\b(?:home|house|property|apartment|villa)\b|\b(?:home|house|property|apartment|villa)\b.{0,30}\b(?:rent|rental|lease)\b/.test(homeText);
    const buyingIntent = /\b(?:to buy|buy|purchase|for sale)\b/.test(homeText);
    const rentingIntent = /\b(?:to rent|rent|rental|lease|for rent)\b/.test(homeText);
    const bedroomPropertySearch = requestedBedrooms !== null && (buyingIntent || rentingIntent);
    // Each request starts neutral ("either") instead of inheriting the previous request's rent/buy choice.
    const inferredPropertyIntent: PropertyIntent = buyingHome || (bedroomPropertySearch && buyingIntent)
      ? "buy"
      : rentingHome || (bedroomPropertySearch && rentingIntent) ? "rent" : "either";
    const hasCarInsuranceRequest = /\b(?:car|vehicle|motor|auto)\b.{0,20}\b(?:insurance|cover|policy)\b|\b(?:insurance|cover|policy)\b.{0,20}\b(?:car|vehicle|motor|auto)\b/.test(normalized);
    // Car types count as cars too, so "buy an SUV" is a car search rather than a home search.
    const mentionsCar = mentionedMake !== undefined || otherCar !== undefined || /\b(?:car|cars|vehicle|vehicles|auto|suv|suvs|sedan|sedans|4x4|pick-?up|minivan|hatchback|crossover)\b/.test(normalized);
    const hasCarServiceRequest = (mentionsCar && /\b(?:service|servicing|maintenance|repair|repairs|fix|oil change|tyres?|tires?|brakes?|battery)\b/.test(normalized))
      || /\b(?:garage|mechanic|oil change|auto cent(?:er|re)s?)\b/.test(normalized);
    const hasUsedCarRequest = /\bautomall\b/.test(normalized)
      || (mentionsCar && /\b(?:used|pre-?owned|second[\s-]*hand|certified)\b/.test(normalized));
    const businessOrder = parseBusinessOrder(normalized);
    const inferredNeed = resolveRequestNeed(normalized, {
      hasBusinessRetail: businessOrder !== null,
      hasMoving: /\b(?:moving|move|relocat\w*)\b.{0,12}\b(?:to|into)\b/.test(normalized)
        || /\b(?:moving|relocating)\s+(?:home|house|apartment|flat)\b/.test(normalized)
        || /\bnew\s+to\s+(?:the\s+uae|dubai|abu dhabi|sharjah|ajman|umm al quwain|ras al khaimah|fujairah)\b/.test(normalized),
      hasSchoolSupplies: /school[\s-]*suppl(?:y|ies)|stationery|back[\s-]*to[\s-]*school/.test(normalized),
      hasGift: isGiftRequest(normalized),
      hasCarRental: /\b(?:rent|rental|hire|lease)\b.{0,20}\b(?:car|vehicle)\b|\b(?:car|vehicle)\b.{0,20}\b(?:rent|rental|hire|lease)\b/.test(normalized),
      hasCarInsurance: hasCarInsuranceRequest,
      hasCarService: hasCarServiceRequest,
      hasUsedCar: hasUsedCarRequest,
      hasMedical: /\b(?:medical|health|healthcare|hospital|clinic|doctor|dentist|wellness)\b/.test(normalized)
        || /(?:medical|health)\s+(?:insurance|cover|plan|policy)/.test(normalized),
      hasProperty: buyingHome || rentingHome || bedroomPropertySearch,
      hasCar: mentionsCar || hasCarPrice,
    });
    const inferredNeeds: Need[] = hasCarInsuranceRequest && (inferredNeed === "car" || inferredNeed === "car-insurance")
      ? ["car", "car-insurance"]
      : [inferredNeed];

    const isCarNeed = inferredNeeds.some((need) => need.startsWith("car") || need === "used-car" || need === "business-retail");
    const inferredJourney: Journey = isCarNeed
      ? "moving"
      : /renovat|repair|fix|improv|tool|paint/.test(normalized)
      ? "renovating"
      : /refresh|update|new look/.test(normalized) ? "refreshing" : "moving";
    const search: SearchCriteria = {
      journey: inferredJourney,
      emirate: detectedEmirate ?? emirate,
      homeType,
      propertyIntent: inferredPropertyIntent,
      bedroomPreference: requestedBedrooms === null ? bedroomPreference : requestedBedrooms >= 5 ? "5+" : String(requestedBedrooms),
      selectedNeeds: inferredNeeds,
      vehicleMake: mentionedMake ?? vehicleMake,
      vehiclePriceMin: finalPriceMin,
      vehiclePriceMax: finalPriceMax,
      medicalCover,
      retailCategory,
      giftCategory: resolveGiftCategory(normalized),
      ...(businessOrder ? { businessOrder } : {}),
      ...(inferredNeeds.includes("car-service") ? { serviceTypes: parseServiceTypes(normalized), ...(otherCar ? { serviceCar: otherCar } : {}) } : {}),
      // A plain "buy a car" request opens the car journey, pre-filled from what was typed.
      ...(inferredNeeds.length === 1 && inferredNeeds[0] === "car" ? {
        carAnswers: {
          // "2,000 a month", "AED 2500 per month", "monthly budget of 2k" → search by monthly payment instead of price.
          ...(() => {
            const match = normalized.match(/(?:aed\s*)?([\d,]+(?:\.\d+)?)\s*(k)?\s*(?:aed\s*)?(?:a|per|\/)\s*month\b|\bmonthly\s+(?:budget|payment|instal+ment)s?\s*(?:of|is|around|about|up to|max(?:imum)?)?\s*(?:aed\s*)?([\d,]+(?:\.\d+)?)\s*(k)?/);
            const raw = match ? (match[1] ?? match[3]) : null;
            const value = raw ? Math.round(Number(raw.replace(/,/g, "")) * ((match?.[2] ?? match?.[4]) === "k" ? 1_000 : 1)) : 0;
            return value >= 300 && value <= 50_000 ? { budgetMode: "monthly" as const, monthlyBudget: value } : {};
          })(),
          condition: "new",
          make: mentionedMake ?? "any",
          body: (/\bsuv\b|\b4x4\b|crossover/.test(normalized) ? "SUV" : /\bsedan\b|\bsaloon\b/.test(normalized) ? "Sedan" : /\bminivan\b|\bmpv\b|people carrier/.test(normalized) ? "Minivan" : /\bpick-?up\b|\btruck\b/.test(normalized) ? "Pickup" : "any") as CarBody | "any",
          fuel: (/\belectric\b|\bev\b/.test(normalized) ? "Electric" : /\bhybrid\b/.test(normalized) ? "Hybrid" : "any") as CarFuel | "any",
          // A monthly amount is not a car price, and it always means finance.
          budget: monthlyBudgetText.test(normalized) ? 0 : finalPriceMax ?? 0,
          tradeIn: /\btrade[\s-]?in\b|\bpart[\s-]?exchange\b|\bmy (?:old|current) car\b/.test(normalized),
          ...(/\btrade[\s-]?in\b|\bpart[\s-]?exchange\b|\bmy (?:old|current) car\b/.test(normalized) ? { tradeInCar: parseTradeInText(normalized) } : {}),
          payment: (monthlyBudgetText.test(normalized) || /\bfinanc|\bloan\b|\binstal+ments?\b|\bmonthly\b|\bemi\b/.test(normalized)) && !/\bcash\b/.test(normalized) ? "finance" : "cash",
          downPct: Math.max(20, Math.min(50, Number(normalized.match(/\b(\d{2})\s*%\s*(?:down|deposit|downpayment|down payment)/)?.[1] ?? 20))),
          termMonths: 60,
        },
      } : {}),
    };
    setJourney(inferredJourney);
    if (detectedEmirate) setEmirate(detectedEmirate);
    setPropertyIntent(inferredPropertyIntent);
    if (requestedBedrooms !== null) setBedroomPreference(requestedBedrooms >= 5 ? "5+" : String(requestedBedrooms));
    setSelectedNeeds(inferredNeeds);
    if (inferredNeeds.includes("moving")) {
      // Pre-fill the follow-up questions with whatever the request already told us.
      const household: Household = /\b(?:kids?|children|child|family|baby|babies|son|daughter)\b/.test(normalized)
        ? "family"
        : /\b(?:partner|wife|husband|spouse|couple|fianc[ée]e?|girlfriend|boyfriend)\b/.test(normalized) ? "couple" : "solo";
      const buysCar = /\b(?:buy|purchase|get)\b.{0,25}\b(?:car|vehicle|suv)\b/.test(normalized);
      const carPlan: CarPlan = /\bno car\b|\bwithout a car\b|\bdon'?t need a car\b/.test(normalized)
        ? "none"
        : buysCar && /\b(?:used|second[\s-]*hand|pre-?owned)\b/.test(normalized) ? "used"
        : buysCar ? "new" : "rent";
      const rentalMatch = normalized.match(/\b(?:for|about)\s+(\d+|a|one|two|three|six|twelve)\s+(month|months|year)\b/);
      const rentalWords: Record<string, number> = { a: 1, one: 1, two: 3, three: 3, six: 6, twelve: 12 };
      const rentalRaw = rentalMatch ? (rentalMatch[2] === "year" ? 12 : Number(rentalMatch[1]) || rentalWords[rentalMatch[1]] || 3) : 3;
      const rentalMonths = [...rentalMonthOptions].reverse().find((option) => option <= rentalRaw) ?? 1;
      const ageNumbers = [...normalized.matchAll(/\b(\d{1,2})\s*(?:-|\s)?\s*(?:years?\s*old|yrs?\s*old|y\/?o)\b/g), ...[...normalized.matchAll(/\bage[ds]?\s+((?:\d{1,2}(?:\s*(?:,|and|&)\s*)?)+)/g)].flatMap((match) => [...match[1].matchAll(/\d{1,2}/g)])]
        .map((match) => Number(match[1] ?? match[0]))
        .filter((age) => age >= 2 && age <= 18);
      const toAgeGroup = (age: number): AgeGroup => age <= 4 ? "3-4" : age <= 10 ? "5-10" : age <= 15 ? "11-15" : "16-18";
      const timing: MoveTiming = /\bnext\s+(?:week|month)\b|\bin\s+(?:a|one|two|2|three|3)\s+weeks?\b|\bthis month\b/.test(normalized)
        ? "soon"
        : /\bin\s+(?:1|2|3|one|two|three|a couple of)\s+months?\b/.test(normalized) ? "1-3"
        : /\bin\s+(?:4|5|6|four|five|six)\s+months?\b/.test(normalized) ? "3-6" : "unsure";
      const school: SchoolChoice = /\bbritish\b|\buk curriculum\b|\bgcse\b|\ba[- ]?levels?\b/.test(normalized)
        ? "british"
        : /\bamerican\b|\bus curriculum\b/.test(normalized) ? "american" : "either";
      const childMatch = normalized.match(/\b(\d|one|two|three|four|five)\s+(?:kids?|children|child|sons?|daughters?)\b/);
      const childWords: Record<string, number> = { one: 1, two: 2, three: 3, four: 3, five: 3 };
      const children = Math.min(Math.max(childMatch ? Number(childMatch[1]) || childWords[childMatch[1]] || 1 : /\bkids\b|\bchildren\b/.test(normalized) ? 2 : 1, ageNumbers.length), 3);
      setMovingDraft({
        emirate: search.emirate,
        intent: inferredPropertyIntent === "buy" ? "buy" : "rent",
        bedrooms: requestedBedrooms === null ? "Any" : String(Math.min(requestedBedrooms, 4)),
        household,
        carPlan,
        school,
        children,
        childAges: Array.from({ length: children }, (_, index) => ageNumbers[index] !== undefined ? toAgeGroup(ageNumbers[index]) : "5-10"),
        rentalMonths,
        timing,
        // "rent budget 150k", "budget of AED 200,000", "up to 120k a year"
        rentBudget: (() => {
          const match = homeText.match(/\b(?:rent(?:al)?\s+)?(?:budget|up to|max(?:imum)?|under)\s*(?:of\s*)?(?:aed\s*)?([\d,]+(?:\.\d+)?)\s*(k|m)?\b/);
          const value = match ? Math.round(Number(match[1].replace(/,/g, "")) * (match[2] === "k" ? 1_000 : match[2] === "m" ? 1_000_000 : 1)) : 0;
          return value >= 20_000 && value <= 2_000_000 ? value : 0;
        })(),
        furnished: /\bunfurnished\b/.test(normalized) ? "unfurnished" : /\bfurnished\b/.test(normalized) ? "furnished" : "unsure",
      });
      setMovingDone([]);
      setMovingStage("questions");
    } else {
      setMovingStage("plan");
    }
    setSubmittedSearch(search);
    setShowResults(true);
    setSearchCount((count) => count + 1);
  }

  function showMovingPlan(answers: MovingAnswers, done: string[] = []) {
    const search: SearchCriteria = {
      journey: "moving",
      emirate: answers.emirate,
      homeType,
      propertyIntent: answers.intent,
      bedroomPreference: answers.bedrooms,
      selectedNeeds: ["moving"],
      vehicleMake,
      medicalCover: answers.household === "family" ? "family" : "individual",
      retailCategory,
      household: answers.household,
      carPlan: answers.carPlan,
      school: answers.school ?? "either",
      children: answers.children ?? 1,
      childAges: childAgesOf(answers),
      rentalMonths: answers.rentalMonths ?? 3,
      furnished: answers.furnished ?? "unsure",
      timing: answers.timing ?? "unsure",
    };
    setMovingDraft(answers);
    setEmirate(answers.emirate);
    setSelectedNeeds(["moving"]);
    setSubmittedSearch(search);
    setMovingDone(done);
    setMovingStage("plan");
    setShowResults(true);
    setSearchCount((count) => count + 1);
    const plan = { answers, done };
    writeSavedMovingPlan(plan);
    setSavedPlan(plan);
  }

  function toggleMovingStep(section: string) {
    const done = movingDone.includes(section) ? movingDone.filter((item) => item !== section) : [...movingDone, section];
    setMovingDone(done);
    const plan = { answers: movingDraft, done };
    writeSavedMovingPlan(plan);
    setSavedPlan(plan);
  }

  // Opens the full "Buy a car" journey from the moving plan, pre-filled from the move answers.
  // The moving plan stays saved, so "Continue my plan" brings the customer back.
  function openCarJourneyFromMove() {
    const used = carPlanOf(movingDraft) === "used";
    const family = movingDraft.household === "family";
    const carAnswers: CarAnswers = { condition: used ? "used" : "new", make: "any", body: family ? "SUV" : "any", fuel: "any", budget: 0, tradeIn: false, payment: "cash", downPct: used ? 30 : 20, termMonths: 60 };
    const text = `Buy a ${used ? "used " : ""}${family ? "family SUV" : "car"} for my move to ${movingDraft.emirate}`;
    setChatRequest(text);
    lastQueryRef.current = text;
    setSelectedNeeds(["car"]);
    setSubmittedSearch({ journey: "moving", emirate: movingDraft.emirate, homeType, propertyIntent: "either", bedroomPreference: "Any", selectedNeeds: ["car"], vehicleMake, medicalCover, retailCategory, carAnswers });
    setMovingStage("plan");
    setShowResults(true);
    setSearchCount((count) => count + 1);
  }

  function clearMovingPlan() {
    writeSavedMovingPlan(null);
    setSavedPlan(null);
    setMovingDone([]);
    setShowResults(false);
    setChatRequest("");
  }

  function openMovingPackage() {
    // Pre-select every step that isn't ticked off yet; finished steps don't need an offer.
    setPackageSelection(recommendations.filter((item) => !item.action && !movingDone.includes(item.label.split(" · ")[1])).map((item) => item.brand));
    const now = new Date();
    setPackageMonths(Array.from({ length: 6 }, (_, index) => new Date(now.getFullYear(), now.getMonth() + index, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" })));
    // Consent given once is remembered: businesses already allowed start ticked.
    setPackageConsents(consents.filter((item) => item.granted).map((item) => item.business));
    setPackageStage("form");
  }

  function submitMovingPackage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ref = `AF-MOVE-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const now = new Date().toISOString();
    const request: PackageRequest = {
      ref,
      createdAt: now,
      emirate: resultEmirate,
      items: packageItems.map((item) => ({ brand: item.brand, section: item.label.split(" · ")[1] })),
      businesses: packageBusinesses,
      contactMethod: packageContact,
      status: 0,
      answers: movingDraft,
    };
    const nextRequests = [request, ...requests];
    setRequests(nextRequests);
    writeRequests(nextRequests);
    const updated = new Map(consents.map((item) => [item.business, item]));
    for (const business of packageBusinesses) {
      const existing = updated.get(business);
      if (!existing?.granted) updated.set(business, { business, granted: true, updatedAt: now });
    }
    const nextConsents = [...updated.values()];
    setConsents(nextConsents);
    writeConsents(nextConsents);
    setPackageReference(ref);
    setPackageStage("done");
  }

  function openBusinessQuote() {
    setBusinessSelection(recommendations.map((item) => item.brand));
    setBusinessQuantity(resultBusinessOrder?.quantity || 10);
    setBusinessConsents(consents.filter((item) => item.granted).map((item) => item.business));
    setBusinessStage("form");
  }

  function submitBusinessQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resultBusinessOrder || businessSelection.length === 0) return;
    const form = new FormData(event.currentTarget);
    const neededBy = String(form.get("neededBy") ?? "");
    const ref = `AF-BIZ-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const now = new Date().toISOString();
    // Company name, sizes and contact details are only used for this demo screen; they are never stored.
    const request: PackageRequest = {
      ref,
      createdAt: now,
      emirate: resultEmirate,
      kind: "business",
      order: { quantity: businessQuantity, item: resultBusinessOrder.item, ...(neededBy ? { neededBy } : {}) },
      items: businessSelection.map((brand) => ({ brand, section: "Business order" })),
      businesses: businessSelection,
      contactMethod: businessContact,
      status: 0,
    };
    const nextRequests = [request, ...requests];
    setRequests(nextRequests);
    writeRequests(nextRequests);
    const updated = new Map(consents.map((item) => [item.business, item]));
    for (const business of businessSelection) {
      if (!updated.get(business)?.granted) updated.set(business, { business, granted: true, updatedAt: now });
    }
    const nextConsents = [...updated.values()];
    setConsents(nextConsents);
    writeConsents(nextConsents);
    setBusinessReference(ref);
    setBusinessStage("done");
  }

  // Saves a request from any journey (e.g. a car quotation) and records the consents it was sent with.
  function saveRequestWithConsents(request: PackageRequest) {
    const nextRequests = [request, ...requests];
    setRequests(nextRequests);
    writeRequests(nextRequests);
    const now = new Date().toISOString();
    const updated = new Map(consents.map((item) => [item.business, item]));
    for (const business of request.businesses) {
      if (!updated.get(business)?.granted) updated.set(business, { business, granted: true, updatedAt: now });
    }
    const nextConsents = [...updated.values()];
    setConsents(nextConsents);
    writeConsents(nextConsents);
  }

  function advanceRequest(ref: string) {
    const next = requests.map((item) => item.ref === ref ? { ...item, status: Math.min(item.status + 1, 3) } : item);
    setRequests(next);
    writeRequests(next);
  }

  function toggleAfterStep(ref: string, stepId: string) {
    const next = requests.map((item) => {
      if (item.ref !== ref) return item;
      const done = item.afterDone ?? [];
      return { ...item, afterDone: done.includes(stepId) ? done.filter((id) => id !== stepId) : [...done, stepId] };
    });
    setRequests(next);
    writeRequests(next);
  }

  function decideRequest(ref: string, accepted: string[], acceptedItems: string[]) {
    const next = requests.map((item) => item.ref === ref ? { ...item, decision: { accepted, acceptedItems, decidedAt: new Date().toISOString() } } : item);
    setRequests(next);
    writeRequests(next);
  }

  function toggleConsent(business: string) {
    const next = consents.map((item) => item.business === business ? { ...item, granted: !item.granted, updatedAt: new Date().toISOString() } : item);
    setConsents(next);
    writeConsents(next);
  }

  function searchAgain(query: string) {
    setView("concierge");
    window.history.pushState(null, "", "#top");
    setChatRequest(query);
    runRequest(query);
  }

  function removeSearch(id: string) {
    const next = searches.filter((item) => item.id !== id);
    setSearches(next);
    writeSearches(next);
  }

  function clearAllMyData() {
    clearAllConciergeData();
    setSavedPlan(null);
    setRequests([]);
    setConsents([]);
    setSearches([]);
    setMovingDone([]);
    setShowResults(false);
  }

  function goToConcierge() {
    setView("concierge");
    window.location.hash = "top";
  }

  function continuePlanFromMy() {
    if (!savedPlan) return;
    setView("concierge");
    window.history.pushState(null, "", "#top");
    showMovingPlan(savedPlan.answers, savedPlan.done);
  }

  function startPlanFromMy() {
    goToConcierge();
    setChatRequest("I'm moving to Dubai");
    window.requestAnimationFrame(() => requestInputRef.current?.focus());
  }

  async function copyMovingPlan() {
    const lines = [`My move to ${resultEmirate} — Al-Futtaim Personal Concierge`, resultsSummary, ""];
    for (const section of movingSections) {
      const items = recommendations.filter((item) => !item.action && item.label.split(" · ")[1] === section);
      lines.push(`${movingDone.includes(section) ? "[x]" : "[ ]"} ${items[0]?.label.split(" · ").slice(0, 2).join(" · ")}`);
      for (const item of items) lines.push(`    ${item.brand}${item.href ? ` — ${item.href}` : " (demo handoff)"}`);
    }
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setPlanCopied(true);
      window.setTimeout(() => setPlanCopied(false), 2000);
    } catch {
      setPlanCopied(false);
    }
  }

  function handleRequestKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  function editAnswers() {
    setShowResults(false);
    window.requestAnimationFrame(() => {
      requestInputRef.current?.focus({ preventScroll: true });
      requestInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  function chooseNextNeed(need: Need) {
    const nextRequest: Record<Need, string> = {
      moving: "I'm moving to Dubai",
      furnishings: "Help me furnish a room",
      improvement: "I want to improve my home",
      property: "Find a home to rent or buy",
      planning: "Help me find the right next step",
      car: "I want to buy a car",
      "car-insurance": "I need car insurance",
      "car-rental": "I want to rent a car",
      "car-service": "I need my car serviced",
      "used-car": "I want to buy a used car",
      medical: "I need medical insurance",
      retail: "I want to shop for clothes or shoes",
      "school-supplies": "I need school supplies",
      "business-retail": "I need 20 suits for my company",
      gift: "I want to buy a gift",
      unsupported: "Help me find a service",
    };
    setChatRequest(nextRequest[need]);
    setShowResults(false);
    window.requestAnimationFrame(() => {
      requestInputRef.current?.focus({ preventScroll: true });
      requestInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  function openHandoff(selectedProvider: Provider) {
    setProvider(selectedProvider);
    setSubmitted(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

  return (
    <main className="site-shell">
      <p className="prototype-banner" role="note">Unofficial concept prototype — not an official Al-Futtaim website or service. Nothing you enter is sent anywhere; prices are indicative public estimates.</p>
      <header className="topbar">
        <a className="brand-lockup" href="#top" aria-label="Al-Futtaim concierge">
          <span className="brand-mark">af</span>
          <span className="brand-name">Al-Futtaim <span>PERSONAL CONCIERGE</span></span>
        </a>
        <div className="topbar-right">
          <a className={`my-af-link${view === "my" ? " is-active" : ""}`} href="#my-al-futtaim" aria-current={view === "my" ? "page" : undefined}>My Al-Futtaim{requests.length > 0 && <span className="my-af-badge">{requests.length}</span>}</a>
          <span className="topbar-status"><span className="availability-dot" /> UAE · Prototype</span>
        </div>
      </header>

      {view === "my" ? <MyAlFuttaim
        savedPlan={savedPlan}
        requests={requests}
        consents={consents}
        onContinuePlan={continuePlanFromMy}
        onStartPlan={startPlanFromMy}
        onAdvanceRequest={advanceRequest}
        onDecideRequest={decideRequest}
        onToggleAfterStep={toggleAfterStep}
        onToggleConsent={toggleConsent}
        searches={searches}
        onSearchAgain={searchAgain}
        onRemoveSearch={removeSearch}
        onClearAll={clearAllMyData}
        onBack={goToConcierge}
      /> : <>
      <section className="intro" id="top">
        <div className="intro-chat">
          <p className="eyebrow"><span>01</span> AL-FUTTAIM PERSONAL CONCIERGE</p>
          <h1>How can we help?</h1>
          <p className="intro-text">Tell us what you’re looking for and we’ll find a relevant place to start.</p>
          <form className="request-form" onSubmit={handleRequestSubmit}>
            <label className="visually-hidden" htmlFor="concierge-request">Describe what you need</label>
            <textarea
              ref={requestInputRef}
              id="concierge-request"
              className="request-input"
              value={chatRequest}
              onChange={(event) => setChatRequest(event.target.value)}
              onKeyDown={handleRequestKeyDown}
              placeholder="I’m looking for a two-bedroom apartment in Dubai..."
              rows={3}
            />
            <div className="request-suggestions" aria-label="Suggested requests">
              <span>TRY ASKING</span>
              {requestSuggestions.map((suggestion) => (
                <button
                  className="request-suggestion"
                  type="button"
                  key={suggestion}
                  onClick={() => {
                    setChatRequest(suggestion);
                    requestInputRef.current?.focus();
                  }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
            <button className="primary-button request-send" type="submit" disabled={!chatRequest.trim()}>
              Find options <span aria-hidden="true">↗</span>
            </button>
          </form>
          <div className="intro-note"><span className="note-rule" />A few thoughtful questions. No account needed.</div>
          {savedPlan && !(showResults && isMoving) && <div className="saved-plan-banner">
            <div><strong>Your move to {savedPlan.answers.emirate} is in progress</strong><span>{savedPlan.done.length} {savedPlan.done.length === 1 ? "step" : "steps"} done · saved in this browser</span></div>
            <button type="button" className="secondary-button" onClick={() => showMovingPlan(savedPlan.answers, savedPlan.done)}>Continue my plan <span aria-hidden="true">↗</span></button>
          </div>}
        </div>
      </section>

      {showResults && <section ref={resultsRef} className="results" aria-live="polite" aria-labelledby="results-heading">
        <div className="results-header"><div><p className="eyebrow">{isMoving && movingStage === "questions" ? "A FEW QUICK QUESTIONS" : `A FIRST LOOK · ${resultEmirate.toUpperCase()}`}</p><h2 id="results-heading">{resultsHeading}</h2><p className="results-subtitle">{isMoving && movingStage === "questions" ? "We’ve filled in what we could from your message. Change anything that isn’t right." : resultsSummary}</p></div>{isMoving && movingStage === "plan"
          ? <button type="button" className="text-button" onClick={() => setMovingStage("questions")}>Change answers <span aria-hidden="true">↗</span></button>
          : <button type="button" className="text-button" onClick={editAnswers}>Edit request <span aria-hidden="true">↗</span></button>}</div>
        {carJourneyAnswers ? <CarJourney
          key={searchCount}
          initial={carJourneyAnswers}
          emirate={resultEmirate}
          consents={consents}
          onSubmitQuote={saveRequestWithConsents}
          onOpenMyAlFuttaim={() => { window.location.hash = "my-al-futtaim"; }}
        /> : isMoving && movingStage === "questions" ? <form className="moving-questions" onSubmit={(event) => { event.preventDefault(); showMovingPlan(movingDraft, movingDone); }}>
          <fieldset className="question-group">
            <legend><span>1</span> Where are you moving to?</legend>
            <div className="choice-row">{supportedEmirates.map((name) => <button type="button" key={name} className={`choice${movingDraft.emirate === name ? " is-selected" : ""}`} aria-pressed={movingDraft.emirate === name} onClick={() => setMovingDraft({ ...movingDraft, emirate: name })}>{name}</button>)}</div>
            {movingDraft.emirate !== "Dubai" && <p className="question-hint">Homes verified in this prototype are in Dubai Festival City. The rest of your plan still applies.</p>}
          </fieldset>
          <fieldset className="question-group">
            <legend><span>2</span> When are you moving?</legend>
            <div className="choice-row">{(Object.keys(timingLabels) as MoveTiming[]).map((timing) => <button type="button" key={timing} className={`choice${(movingDraft.timing ?? "unsure") === timing ? " is-selected" : ""}`} aria-pressed={(movingDraft.timing ?? "unsure") === timing} onClick={() => setMovingDraft({ ...movingDraft, timing })}>{timingLabels[timing]}</button>)}</div>
          </fieldset>
          <fieldset className="question-group">
            <legend><span>3</span> Renting or buying a home?</legend>
            <div className="choice-row">{(["rent", "buy"] as const).map((intent) => <button type="button" key={intent} className={`choice${movingDraft.intent === intent ? " is-selected" : ""}`} aria-pressed={movingDraft.intent === intent} onClick={() => setMovingDraft({ ...movingDraft, intent })}>{intent === "rent" ? "Rent" : "Buy"}</button>)}</div>
          </fieldset>
          <fieldset className="question-group">
            <legend><span>4</span> Your home</legend>
            <p className="question-sub is-first">How many bedrooms?</p>
            <div className="choice-row">{["Any", "1", "2", "3", "4"].map((bedrooms) => <button type="button" key={bedrooms} className={`choice${movingDraft.bedrooms === bedrooms ? " is-selected" : ""}`} aria-pressed={movingDraft.bedrooms === bedrooms} onClick={() => setMovingDraft({ ...movingDraft, bedrooms })}>{bedrooms === "Any" ? "Not sure" : bedrooms === "4" ? "4+" : bedrooms}</button>)}</div>
            {movingDraft.intent === "rent" && <>
              <p className="question-sub">Annual rent budget</p>
              <div className="choice-row">
                {rentBudgetOptions.map((budget) => <button type="button" key={budget} className={`choice${(movingDraft.rentBudget ?? 0) === budget ? " is-selected" : ""}`} aria-pressed={(movingDraft.rentBudget ?? 0) === budget} onClick={() => setMovingDraft({ ...movingDraft, rentBudget: budget })}>{budget === 0 ? "Not sure" : `Up to AED ${(budget / 1000).toLocaleString("en-AE")}k`}</button>)}
                {movingDraft.rentBudget && !rentBudgetOptions.includes(movingDraft.rentBudget) ? <button type="button" className="choice is-selected" aria-pressed>{`Up to AED ${movingDraft.rentBudget.toLocaleString("en-AE")}`}</button> : null}
              </div>
            </>}
            <p className="question-sub">Will the home be furnished?</p>
            <div className="choice-row">{(Object.keys(furnishingLabels) as Furnishing[]).map((furnished) => <button type="button" key={furnished} className={`choice${(movingDraft.furnished ?? "unsure") === furnished ? " is-selected" : ""}`} aria-pressed={(movingDraft.furnished ?? "unsure") === furnished} onClick={() => setMovingDraft({ ...movingDraft, furnished })}>{furnishingLabels[furnished]}</button>)}</div>
            {movingDraft.household === "family" && movingDraft.bedrooms !== "Any" && Number(movingDraft.bedrooms) < (movingDraft.children ?? 1) && <p className="question-hint">Tip: with {movingDraft.children} children, many families look at {Math.min((movingDraft.children ?? 1) + 1, 4)} bedrooms.</p>}
          </fieldset>
          <fieldset className="question-group">
            <legend><span>5</span> Who’s moving?</legend>
            <div className="choice-row">{(Object.keys(householdLabels) as Household[]).map((household) => <button type="button" key={household} className={`choice${movingDraft.household === household ? " is-selected" : ""}`} aria-pressed={movingDraft.household === household} onClick={() => setMovingDraft({ ...movingDraft, household })}>{householdLabels[household]}</button>)}</div>
          </fieldset>
          {movingDraft.household === "family" && <fieldset className="question-group">
            <legend><span>6</span> The children and school</legend>
            <p className="question-sub is-first">How many children?</p>
            <div className="choice-row">{[1, 2, 3].map((children) => <button type="button" key={children} className={`choice${(movingDraft.children ?? 1) === children ? " is-selected" : ""}`} aria-pressed={(movingDraft.children ?? 1) === children} onClick={() => setMovingDraft({ ...movingDraft, children, childAges: Array.from({ length: children }, (_, index) => childAgesOf(movingDraft)[index] ?? "5-10") })}>{children === 3 ? "3+" : children}</button>)}</div>
            <p className="question-sub">How old are they?</p>
            {childAgesOf(movingDraft).map((age, index) => <div className="child-age-row" key={index}>
              <span>Child {index + 1}</span>
              <div className="choice-row">{(Object.keys(ageGroupLabels) as AgeGroup[]).map((group) => <button type="button" key={group} className={`choice${age === group ? " is-selected" : ""}`} aria-pressed={age === group} aria-label={`Child ${index + 1}: ${ageGroupLabels[group]}`} onClick={() => { const childAges = childAgesOf(movingDraft); childAges[index] = group; setMovingDraft({ ...movingDraft, childAges }); }}>{ageGroupLabels[group]}</button>)}</div>
            </div>)}
            <p className="question-sub">Which school curriculum?</p>
            <div className="choice-row">{(Object.keys(schoolLabels) as SchoolChoice[]).map((school) => <button type="button" key={school} className={`choice${(movingDraft.school ?? "either") === school ? " is-selected" : ""}`} aria-pressed={(movingDraft.school ?? "either") === school} onClick={() => setMovingDraft({ ...movingDraft, school })}>{schoolLabels[school]}</button>)}</div>
            <p className="question-hint">Al-Futtaim runs two schools in Dubai Festival City: Deira International School (British &amp; IB) and Universal American School (American &amp; IB).</p>
          </fieldset>}
          <fieldset className="question-group">
            <legend><span>{movingDraft.household === "family" ? 7 : 6}</span> Will you need a car?</legend>
            <div className="choice-row">{(Object.keys(carPlanLabels) as (keyof typeof carPlanLabels)[]).map((carPlan) => <button type="button" key={carPlan} className={`choice${carPlanOf(movingDraft) === carPlan ? " is-selected" : ""}`} aria-pressed={carPlanOf(movingDraft) === carPlan} onClick={() => setMovingDraft({ ...movingDraft, carPlan })}>{carPlanLabels[carPlan]}</button>)}</div>
            {carPlanOf(movingDraft) === "rent" && <>
              <p className="question-sub">For how long?</p>
              <div className="choice-row">{rentalMonthOptions.map((months) => <button type="button" key={months} className={`choice${(movingDraft.rentalMonths ?? 3) === months ? " is-selected" : ""}`} aria-pressed={(movingDraft.rentalMonths ?? 3) === months} onClick={() => setMovingDraft({ ...movingDraft, rentalMonths: months })}>{months === 12 ? "12 months" : `${months} month${months === 1 ? "" : "s"}`}</button>)}</div>
            </>}
            {carPlanOf(movingDraft) === "new" && <p className="question-hint">We’ll suggest {movingDraft.household === "family" ? "family SUVs" : "sedans"} from the Toyota UAE range with published starting prices. Lexus, Honda, Volvo and BYD are available via “Buy a car”.</p>}
          </fieldset>
          <div className="question-footer"><p>Your answers stay in this browser. Nothing is sent anywhere.</p><button type="submit" className="primary-button">Show my plan <span aria-hidden="true">↗</span></button></div>
        </form> : recommendations.length > 0 ? <>
        {resultNeeds.includes("car-service") && resultVehicleMake === "Any make" && <ServiceBooking key={`${resultServiceCar?.make ?? ""}-${resultServiceCar?.model ?? ""}-${resultEmirate}-${(submittedSearch?.serviceTypes ?? []).join(",")}`} emirate={resultEmirate} initialCar={resultServiceCar} initialServices={submittedSearch?.serviceTypes ?? []} />}
        <p className="results-count" role="status">{isMoving ? `${movingSections.length} steps · ${recommendations.length} Al-Futtaim options for your move` : <>{recommendations.length}{" "}{resultNeeds.includes("business-retail") ? recommendations.length === 1 ? "Al-Futtaim store" : "Al-Futtaim stores" : resultNeeds.includes("gift") ? recommendations.length === 1 ? "gift shop" : "gift shops" : resultNeeds.includes("property") ? recommendations.length === 1 ? "property" : "properties" : resultNeeds.includes("car-rental") ? recommendations.length === 1 ? "rental option" : "rental options" : resultNeeds.includes("car-service") ? recommendations.length === 1 ? "service option" : "service options" : resultNeeds.includes("used-car") ? recommendations.length === 1 ? "used-car option" : "used-car options" : resultNeeds.includes("car") ? recommendations.length === 1 ? "car option" : "car options" : resultNeeds.includes("car-insurance") ? recommendations.length === 1 ? "car insurance option" : "car insurance options" : resultNeeds.includes("medical") ? recommendations.length === 1 ? "medical cover option" : "medical cover options" : resultNeeds.includes("retail") ? recommendations.length === 1 ? "store" : "stores" : recommendations.length === 1 ? "option" : "options"} {recommendations.length === 1 ? "matches" : "match"} your search</>}</p>
        {isMoving && <div className="plan-tracker">
          <div className="plan-progress" role="progressbar" aria-label="Moving plan progress" aria-valuemin={0} aria-valuemax={movingSections.length} aria-valuenow={movingDoneCount}><span style={{ width: `${movingSections.length ? (movingDoneCount / movingSections.length) * 100 : 0}%` }} /></div>
          <p className="plan-progress-text">{movingDoneCount === movingSections.length && movingSections.length > 0 ? "All steps done. Welcome home." : `${movingDoneCount} of ${movingSections.length} steps done`} · <span>saved in this browser</span></p>
          <p className="plan-done-note">Steps you mark as done are left out of your move-in package. Untick them to include them again.</p>
          <div className="plan-actions">
            <button type="button" className="primary-button" onClick={openMovingPackage}>Request my move-in package <span aria-hidden="true">↗</span></button>
            <button type="button" className="secondary-button" onClick={copyMovingPlan}>{planCopied ? "Copied ✓" : "Copy plan to share"}</button>
            <button type="button" className="text-button" onClick={clearMovingPlan}>Clear plan</button>
          </div>
        </div>}
        <div className="recommendation-grid">{recommendations.map((item) => { const section = isMoving ? item.label.split(" · ")[1] : ""; const isDone = isMoving && movingDone.includes(section); return <article className={`recommendation${isDone ? " is-done" : ""}`} key={item.brand}>
          <div className="recommendation-top"><span className="provider-wordmark">{item.brand}</span><span className="concept-tag">{item.tag}</span></div>
          <p className="recommendation-label">{item.label}</p><h3>{item.title}</h3><p className="recommendation-description">{item.description}</p>
          {item.price && <p className="vehicle-price">{item.price}<span> · listed starting price</span></p>}
          {isMoving && (() => {
            // Same market estimate as the combined offer, shown up front on the plan card.
            const line = describeOfferLine({ brand: item.brand, section }, movingDraft);
            if (!line.estimate) return line.noEstimate ? <p className="plan-estimate is-empty"><span>Market estimate</span><em>{line.noEstimate}</em></p> : null;
            const isRent = section === "Find a home" && movingDraft.intent === "rent";
            const budget = movingDraft.rentBudget ?? 0;
            const costs = isRent ? rentingCostLines(line.estimate, movingDraft.furnished === "furnished")[0].estimate : undefined;
            const buying = section === "Find a home" && movingDraft.intent === "buy" && line.estimate.period === "one-off" ? buyingCostLine(line.estimate).estimate : undefined;
            return <p className="plan-estimate">
              <span>Market estimate</span>
              <strong>{formatEstimate(line.estimate)}</strong>
              {costs && <em>Plus about {formatEstimate(costs)} in move-in costs (deposit, Ejari, DEWA, agency fee)</em>}
              {buying && <em>Plus about {formatEstimate(buying)} in buying costs (4% transfer fee, trustee, agency, mortgage fees); most banks also need a 20–25% down payment</em>}
              {section === "Find a school" && <em className="is-term">{schoolTermNote(movingDraft.timing)}</em>}
              {isRent && budget > 0 && <em className={line.estimate.low > budget ? "is-over" : "is-within"}>{line.estimate.low > budget ? `Typical rent here is above your budget of AED ${budget.toLocaleString("en-AE")}` : line.estimate.high <= budget ? "Within your rent budget" : `Partly within your budget of AED ${budget.toLocaleString("en-AE")}`}</em>}
            </p>;
          })()}
          <div className="match-reason"><span className="match-icon">↳</span><span><strong>Why this appeared</strong>{item.reason}</span></div>
          {item.note
            ? <p className="availability-note">{item.note}</p>
            : resultNeeds.includes("retail")
            ? <p className="availability-note">Products, sizes, prices, and stock are shown and confirmed by the retailer’s official store.</p>
            : resultNeeds.includes("gift")
            ? <p className="availability-note">This is an Al-Futtaim brand destination, not live gift inventory. Confirm suitable products, gifting options, and stock with the store.</p>
            : resultNeeds.includes("school-supplies")
            ? <p className="availability-note">Al-Futtaim operates Toys&apos;R&apos;Us, but school-supply assortment and stock should be checked with the store.</p>
            : resultNeeds.includes("medical")
            ? <p className="availability-note">Orient’s medical team can explain plan benefits, network, eligibility and current premiums. This prototype does not assess or quote cover.</p>
            : resultNeeds.includes("car-insurance")
            ? <p className="availability-note">Motor policies, excess, and optional extras vary by driver profile and vehicle. Confirm current coverage details with the insurer.</p>
            : resultNeeds.includes("car-rental")
            ? <p className="availability-note">Rental vehicles, rates, terms, and availability are confirmed by Hertz UAE.</p>
            : resultNeeds.includes("car-service")
            ? <p className="availability-note">Service prices, appointment slots, and branch hours are confirmed by the service centre. Nothing is booked or sent by this prototype.</p>
            : resultNeeds.includes("used-car")
            ? <p className="availability-note">Used-car stock, mileage, warranty, and prices change often. Confirm details with Automall before visiting.</p>
            : resultNeeds.includes("car")
            ? <p className="availability-note">Prices, trims, and vehicle availability can change. Confirm current details with the official UAE brand site.</p>
            : item.href
              ? <p className="availability-note">Unit-level availability and prices can change. Check the official property page for current details.</p>
              : <p className="availability-note">Availability and service details for {resultEmirate} need confirmation.</p>}
          {item.action === "car-journey" ? <button type="button" className="primary-button" onClick={openCarJourneyFromMove}>{item.cta} <span aria-hidden="true">↗</span></button> : item.href ? <a className="secondary-button" href={item.href} target="_blank" rel="noreferrer">{item.cta} <span aria-hidden="true">↗</span></a> : <button type="button" className="secondary-button" onClick={() => item.provider && openHandoff(item.provider)}>{item.cta} <span aria-hidden="true">↗</span></button>}
          {isMoving && <button type="button" className={`step-toggle${isDone ? " is-done" : ""}`} aria-pressed={isDone} onClick={() => toggleMovingStep(section)}>{isDone ? `✓ ${section} — done (not in your package)` : `Mark “${section}” as done`}</button>}
        </article>; })}</div>
        {resultNeeds.includes("business-retail") && recommendations.length > 0 && <div className="package-cta">
          <div><p className="eyebrow">ONE AL-FUTTAIM · FOR BUSINESS</p><h3>Get one business quote from {recommendations.length} stores</h3><p>Tell us the quantity, sizes and date once. A single concierge asks each store for bulk pricing and comes back with one quote to compare.</p></div>
          <button type="button" className="primary-button" onClick={openBusinessQuote}>Request a business quote <span aria-hidden="true">↗</span></button>
        </div>}
        {isMoving && <div className="package-cta">
          <div><p className="eyebrow">ONE AL-FUTTAIM</p><h3>Get one package instead of {packageBusinessCount(recommendations)} separate enquiries</h3><p>Choose what to include and give consent once. A single concierge coordinates offers from each business.</p></div>
          <button type="button" className="primary-button" onClick={openMovingPackage}>Request my move-in package <span aria-hidden="true">↗</span></button>
        </div>}</> : resultNeeds.includes("planning") ? <div className="next-step-panel">
          <div className="no-match"><span className="no-match-mark">↳</span><div><h3>Let’s narrow it down.</h3><p>Choose the area you’d like to explore first. We’ll use it to shape your options.</p></div></div>
          <div className="next-step-options">
            <button type="button" className="secondary-button" onClick={() => chooseNextNeed("property")}>Find a property <span aria-hidden="true">↗</span></button>
            <button type="button" className="secondary-button" onClick={() => chooseNextNeed("furnishings")}>Furnish a room <span aria-hidden="true">↗</span></button>
            <button type="button" className="secondary-button" onClick={() => chooseNextNeed("improvement")}>Improve a home <span aria-hidden="true">↗</span></button>
          </div>
        </div> : <div className="no-match"><span className="no-match-mark">—</span><div><h3>{noMatchTitle}</h3><p>{noMatchDescription} Your selection hasn’t been sent anywhere.</p></div></div>}
        {isMoving && movingStage === "plan" && !movingHasHome && <p className="unmatched-note">{resultEmirate !== "Dubai" ? `The homes verified in this prototype are in Dubai Festival City, so no home in ${resultEmirate} is shown.` : "No verified home matches that bedroom and rent/buy combination, so the home step is left out."}</p>}
        {recommendations.length > 0 && resultNeeds.includes("planning") && <p className="unmatched-note">Broader planning is not connected to a verified option here yet, so we have left it unmatched.</p>}
        {!carJourneyAnswers && <p className="prototype-disclaimer">{resultNeeds.includes("business-retail") ? "Store links open each brand’s UAE online store. Indicative prices come from the brands’ UAE sites and exclude corporate discounts; bulk pricing, sizes and delivery are confirmed by each store. Nothing is ordered or sent." : resultNeeds.includes("moving") ? "One request, several Al-Futtaim businesses. Each step links to its provider or previews a demo handoff; nothing is booked, quoted, or sent. Confirm details with each provider." : resultNeeds.includes("gift") ? "Gift results link to brands in Al-Futtaim’s retail portfolio. Store links do not confirm particular products, gift cards, or live stock. Jewelry, beauty, perfume, and spa vouchers are not currently connected." : resultNeeds.includes("school-supplies") ? "Toys'R'Us is listed in Al-Futtaim Retail’s published brand portfolio. Check the UAE store for current school-supply products and availability." : resultNeeds.includes("retail") ? "Brand affiliations are based on Al-Futtaim’s published retail portfolio. Shopping links open the brands’ UAE online stores; products and stock are managed by each retailer." : resultNeeds.includes("medical") ? "Orient is the insurer and must confirm product terms, eligibility, benefits, network, and premiums. No medical information is collected or sent by this prototype." : resultNeeds.includes("car-insurance") ? "Motor cover terms, eligibility, and pricing vary by policy and driver profile. This prototype does not quote or bind insurance." : resultNeeds.includes("car-service") ? "Links go to official Al-Futtaim Automotive and brand aftersales pages. No appointment is booked and no vehicle details are sent by this prototype." : resultNeeds.includes("used-car") ? "Al-Futtaim Automall is the group’s used-car retailer. Live stock is not connected to this prototype; the link opens the official Automall site." : resultNeeds.includes("car") ? "Links go to official brand pages. Published starting prices may change; vehicle stock, trim availability, and test drives are not connected to this prototype." : "Prototype concepts only. These are not confirmed offers, live availability, or a promise of service. Validate each option with its provider before launch."}</p>}
      </section>}
      </>}

      <footer className="footer"><span>AL-FUTTAIM · PERSONAL CONCIERGE</span><span>BUILT AROUND WHAT MATTERS TO YOU</span></footer>

      {provider && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setProvider(null); }}>
        <section className="handoff-modal" role="dialog" aria-modal="true" aria-labelledby="handoff-title">
          <button className="modal-close" type="button" aria-label="Close" onClick={() => setProvider(null)}>×</button>
          {!submitted ? <>
            <p className="eyebrow">DEMO HANDOFF · {provider}</p><h2 id="handoff-title">Would you like {provider} to get in touch?</h2><p className="modal-copy">This is a demonstration of the consent step. No information will be sent to {provider} or stored.</p>
            <form onSubmit={handleSubmit}>
              <label className="modal-input-label">Your name<input required name="name" autoComplete="name" placeholder="Name" /></label>
              <label className="modal-input-label">Email address<input required name="email" type="email" autoComplete="email" placeholder="you@example.com" /></label>
              <label className="consent-row"><input required type="checkbox" /><span>I agree to share my name and email with {provider} so they can follow up about this home-related enquiry. I understand this is a prototype and no data will actually be sent.</span></label>
              <button className="primary-button modal-submit" type="submit">Preview consent <span aria-hidden="true">↗</span></button>
            </form>
          </> : <div className="success-state"><span className="success-mark">✓</span><p className="eyebrow">DEMO ONLY</p><h2 id="handoff-title">Consent preview complete.</h2><p>Your details stayed in this browser and were not sent or stored.</p><button type="button" className="secondary-button" onClick={() => setProvider(null)}>Back to recommendations</button></div>}
        </section>
      </div>}

      {packageStage !== "closed" && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPackageStage("closed"); }}>
        <section className="handoff-modal package-modal" role="dialog" aria-modal="true" aria-labelledby="package-title">
          <button className="modal-close" type="button" aria-label="Close" onClick={() => setPackageStage("closed")}>×</button>
          {packageStage === "form" ? <form onSubmit={submitMovingPackage}>
            <p className="eyebrow">DEMO · MOVE-IN PACKAGE · {resultEmirate.toUpperCase()}</p>
            <h2 id="package-title">Request your move-in package</h2>
            <p className="modal-copy">Choose what to include. One Al-Futtaim concierge would coordinate offers from each business and come back to you with a single package to review. This is a demo: nothing is sent or stored.</p>

            <fieldset className="package-section">
              <legend><span>1</span> Your package</legend>
              {movingSections.map((section) => <div className="package-step" key={section}>
                <p className="package-step-name">{section}{movingDone.includes(section) && <span> · already done</span>}</p>
                {recommendations.filter((item) => !item.action && item.label.split(" · ")[1] === section).map((item) => <label className="package-item" key={item.brand}>
                  <input type="checkbox" checked={packageSelection.includes(item.brand)} onChange={(event) => setPackageSelection(event.target.checked ? [...packageSelection, item.brand] : packageSelection.filter((brand) => brand !== item.brand))} />
                  <span><strong>{item.brand}</strong>{item.title === item.brand ? item.label.split(" · ").slice(2).join(" · ") : item.title}</span>
                </label>)}
              </div>)}
              {packageItems.length === 0 && <p className="question-hint">Choose at least one item to request a package.</p>}
            </fieldset>

            <fieldset className="package-section">
              <legend><span>2</span> About your move</legend>
              <p className="package-answers">{resultsSummary}</p>
              <div className="package-fields">
                <label className="modal-input-label">Move-in month<select name="moveMonth" className="package-select" defaultValue={packageMonths[{ soon: 0, "1-3": 2, "3-6": 4, unsure: 1 }[resultTiming]]}>{packageMonths.map((month) => <option key={month}>{month}</option>)}</select></label>              </div>
            </fieldset>

            <fieldset className="package-section">
              <legend><span>3</span> How should the concierge reach you?</legend>
              <div className="choice-row">{(["Email", "Phone", "WhatsApp"] as const).map((method) => <button type="button" key={method} className={`choice${packageContact === method ? " is-selected" : ""}`} aria-pressed={packageContact === method} onClick={() => setPackageContact(method)}>{method}</button>)}</div>
              <div className="package-fields">
                <label className="modal-input-label">Your name<input required name="name" autoComplete="name" placeholder="Name" /></label>
                {packageContact === "Email"
                  ? <label className="modal-input-label">Email address<input required name="email" type="email" autoComplete="email" placeholder="you@example.com" /></label>
                  : <label className="modal-input-label">Mobile number<input required name="phone" type="tel" autoComplete="tel" placeholder="+971 5X XXX XXXX" /></label>}
              </div>
            </fieldset>

            <fieldset className="package-section">
              <legend><span>4</span> Consent</legend>
              <p className="package-consent-intro">Give consent once, for each business in your package:</p>
              <label className="consent-row consent-all"><input type="checkbox" checked={packageBusinesses.length > 0 && packageBusinesses.every((business) => packageConsents.includes(business))} onChange={(event) => setPackageConsents(event.target.checked ? [...new Set([...packageConsents, ...packageBusinesses])] : packageConsents.filter((item) => !packageBusinesses.includes(item)))} /><span><strong>Agree for all {packageBusinesses.length} businesses listed below</strong></span></label>
              {packageBusinesses.map((business) => { const remembered = consents.some((item) => item.business === business && item.granted); return <label className="consent-row" key={business}><input required type="checkbox" checked={packageConsents.includes(business)} onChange={(event) => setPackageConsents(event.target.checked ? [...packageConsents, business] : packageConsents.filter((item) => item !== business))} /><span>I agree that the Al-Futtaim concierge may share my name, contact details and move details with <strong>{business}</strong> so they can prepare an offer.{remembered && <em className="consent-remembered"> Already given — manage in My Al-Futtaim.</em>}</span></label>; })}
              <label className="consent-row"><input required type="checkbox" /><span>I understand this is a prototype and no information will actually be sent.</span></label>
            </fieldset>

            <button className="primary-button modal-submit" type="submit" disabled={packageItems.length === 0}>Request package from {packageBusinesses.length} {packageBusinesses.length === 1 ? "business" : "businesses"} <span aria-hidden="true">↗</span></button>
          </form> : <div className="success-state package-success">
            <span className="success-mark">✓</span>
            <p className="eyebrow">DEMO ONLY · REF {packageReference}</p>
            <h2 id="package-title">Package request previewed.</h2>
            <p>In a live service, one Al-Futtaim concierge would coordinate this request. Your details stayed in this browser and were not sent or stored.</p>
            <div className="package-summary">
              <p className="package-step-name">Included in your package</p>
              <ul>{packageItems.map((item) => <li key={item.brand}><strong>{item.brand}</strong> · {item.label.split(" · ")[1]}</li>)}</ul>
              <p className="package-step-name">What would happen next</p>
              <ol>
                <li>A single concierge contacts you by {packageContact === "WhatsApp" ? packageContact : packageContact.toLowerCase()} to confirm your move details.</li>
                <li>{packageBusinesses.join(", ")} each prepare their own offer.</li>
                <li>You receive one combined package to review, and choose what to accept.</li>
              </ol>
            </div>
            <button type="button" className="secondary-button" onClick={() => setPackageStage("closed")}>Back to my plan</button>
          </div>}
        </section>
      </div>}

      {businessStage !== "closed" && resultBusinessOrder && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setBusinessStage("closed"); }}>
        <section className="handoff-modal package-modal" role="dialog" aria-modal="true" aria-labelledby="business-title">
          <button className="modal-close" type="button" aria-label="Close" onClick={() => setBusinessStage("closed")}>×</button>
          {businessStage === "form" ? <form onSubmit={submitBusinessQuote}>
            <p className="eyebrow">DEMO · BUSINESS QUOTE · {resultEmirate.toUpperCase()}</p>
            <h2 id="business-title">Request a business quote</h2>
            <p className="modal-copy">One Al-Futtaim concierge asks each store for bulk pricing, sizes and delivery, then comes back with one quote to compare. This is a demo: nothing is sent or stored.</p>

            <fieldset className="package-section">
              <legend><span>1</span> Your order</legend>
              <div className="package-fields">
                <label className="modal-input-label">Quantity<input required type="number" min={1} max={9999} value={businessQuantity || ""} onChange={(event) => setBusinessQuantity(Number(event.target.value))} /></label>
                <label className="modal-input-label">Item<input readOnly value={resultBusinessOrder.item} /></label>
              </div>
              <label className="modal-input-label">Sizes and details <em>(optional)</em><textarea name="sizes" className="package-textarea" rows={3} placeholder="e.g. 20 × size 50, 10 × size 52, 4 × size 54 · navy · logo embroidery" /></label>
              <label className="modal-input-label">Needed by <em>(optional)</em><input name="neededBy" type="date" /></label>
            </fieldset>

            <fieldset className="package-section">
              <legend><span>2</span> Ask these stores</legend>
              {recommendations.map((item) => <label className="package-item" key={item.brand}>
                <input type="checkbox" checked={businessSelection.includes(item.brand)} onChange={(event) => setBusinessSelection(event.target.checked ? [...businessSelection, item.brand] : businessSelection.filter((brand) => brand !== item.brand))} />
                <span><strong>{item.brand}</strong>{item.title}</span>
              </label>)}
              {businessSelection.length === 0 && <p className="question-hint">Choose at least one store.</p>}
            </fieldset>

            <fieldset className="package-section">
              <legend><span>3</span> Your company and contact</legend>
              <div className="package-fields">
                <label className="modal-input-label">Company name<input required name="company" autoComplete="organization" placeholder="Company" /></label>
                <label className="modal-input-label">Your name<input required name="name" autoComplete="name" placeholder="Name" /></label>
              </div>
              <div className="choice-row">{(["Email", "Phone", "WhatsApp"] as const).map((method) => <button type="button" key={method} className={`choice${businessContact === method ? " is-selected" : ""}`} aria-pressed={businessContact === method} onClick={() => setBusinessContact(method)}>{method}</button>)}</div>
              {businessContact === "Email"
                ? <label className="modal-input-label">Work email<input required name="email" type="email" autoComplete="email" placeholder="you@company.com" /></label>
                : <label className="modal-input-label">Mobile number<input required name="phone" type="tel" autoComplete="tel" placeholder="+971 5X XXX XXXX" /></label>}
            </fieldset>

            <fieldset className="package-section">
              <legend><span>4</span> Consent</legend>
              {businessSelection.map((business) => { const remembered = consents.some((item) => item.business === business && item.granted); return <label className="consent-row" key={business}><input required type="checkbox" checked={businessConsents.includes(business)} onChange={(event) => setBusinessConsents(event.target.checked ? [...businessConsents, business] : businessConsents.filter((item) => item !== business))} /><span>I agree that the Al-Futtaim concierge may share my company, contact and order details with <strong>{business}</strong> so they can prepare a quote.{remembered && <em className="consent-remembered"> Already given — manage in My Al-Futtaim.</em>}</span></label>; })}
              <label className="consent-row"><input required type="checkbox" /><span>I understand this is a prototype and no information will actually be sent.</span></label>
            </fieldset>

            <button className="primary-button modal-submit" type="submit" disabled={businessSelection.length === 0}>Request quote from {businessSelection.length} {businessSelection.length === 1 ? "store" : "stores"} <span aria-hidden="true">↗</span></button>
          </form> : <div className="success-state package-success">
            <span className="success-mark">✓</span>
            <p className="eyebrow">DEMO ONLY · REF {businessReference}</p>
            <h2 id="business-title">Business quote requested.</h2>
            <p>In a live service, one Al-Futtaim concierge would collect bulk prices from each store. Your company and contact details were not sent or stored.</p>
            <div className="package-summary">
              <p className="package-step-name">Your request</p>
              <ul><li><strong>{businessQuantity} {resultBusinessOrder.item}</strong> · {businessSelection.join(", ")}</li></ul>
              <p className="package-step-name">What would happen next</p>
              <ol>
                <li>Your concierge confirms sizes, colours and the delivery date with you by {businessContact === "WhatsApp" ? "WhatsApp" : businessContact.toLowerCase()}.</li>
                <li>{businessSelection.join(", ")} each send a bulk quote.</li>
                <li>You compare them in My Al-Futtaim and choose one.</li>
              </ol>
            </div>
            <button type="button" className="secondary-button" onClick={() => setBusinessStage("closed")}>Back to results</button>
          </div>}
        </section>
      </div>}
    </main>
  );
}