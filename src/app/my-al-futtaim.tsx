"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { ConsentRecord, MovingAnswers, PackageRequest, SavedMovingPlan, carPlanLabels, householdLabels, requestStatuses } from "./concierge-store";

type Props = {
  savedPlan: SavedMovingPlan | null;
  requests: PackageRequest[];
  consents: ConsentRecord[];
  onContinuePlan: () => void;
  onStartPlan: () => void;
  onAdvanceRequest: (ref: string) => void;
  onDecideRequest: (ref: string, accepted: string[]) => void;
  onToggleConsent: (business: string) => void;
  onClearAll: () => void;
  onBack: () => void;
};

function formatDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

type OfferPart = { business: string; lines: { title: string; covers: string[] }[] };

// Which Al-Futtaim business prepares the offer for a plan item.
function businessForItem(item: { brand: string; section: string }) {
  if (item.section === "Find a home") return "Dubai Festival City";
  if (item.brand.startsWith("Orient")) return "Orient Insurance";
  return item.brand;
}

// Describes what each business's part of the offer would cover. No prices are invented:
// each business quotes its own.
function describeOfferLine(item: { brand: string; section: string }, answers?: MovingAnswers): { title: string; covers: string[] } {
  const bedrooms = !answers || answers.bedrooms === "Any" ? "" : `${answers.bedrooms === "4" ? "4+" : answers.bedrooms}-bedroom `;
  const family = answers?.household === "family";
  if (item.section === "Find a home") {
    return answers?.intent === "buy"
      ? { title: `Purchase of a ${bedrooms}home at ${item.brand}`, covers: ["Available units and floor plans", "Price, payment plan and handover date"] }
      : { title: `Rental of a ${bedrooms}home at ${item.brand}`, covers: ["Available units and floor plans", "Annual rent, payment terms and move-in date"] };
  }
  switch (item.brand) {
    case "IKEA": return { title: `Furniture for your ${bedrooms}home`, covers: ["Room-by-room furniture selection", family ? "Children’s rooms and storage" : "Storage and kitchen basics", "Delivery and assembly options"] };
    case "ACE": return { title: "Move-in essentials kit", covers: ["Tools and hardware for assembling and hanging", "Cleaning and everyday essentials"] };
    case "Toys\"R\"Us UAE": return { title: "Toys and school essentials", covers: ["Toys and baby items", "School essentials for the new term"] };
    case "Hertz UAE": return { title: "Car rental while you settle", covers: ["Monthly or short-term rental", family ? "A vehicle with room for the family" : "A vehicle class to suit you"] };
    case "Al-Futtaim Automall": return { title: "Used car selection", covers: ["Inspected used cars matching your needs", "Warranty terms"] };
    case "Orient Motor Insurance": return { title: "Motor insurance for your car", covers: ["Cover options, excess and add-ons"] };
    case "Orient Insurance": return { title: family ? "Family medical cover" : answers?.household === "couple" ? "Medical cover for two" : "Individual medical cover", covers: ["Plan benefits and hospital network", "Eligibility for your visa"] };
    default: return { title: item.brand, covers: [] };
  }
}

function offerParts(request: PackageRequest): OfferPart[] {
  const parts = new Map<string, OfferPart>();
  for (const item of request.items) {
    const business = businessForItem(item);
    if (!request.businesses.includes(business)) continue;
    const part = parts.get(business) ?? { business, lines: [] };
    part.lines.push(describeOfferLine(item, request.answers));
    parts.set(business, part);
  }
  return [...parts.values()];
}

export default function MyAlFuttaim({ savedPlan, requests, consents, onContinuePlan, onStartPlan, onAdvanceRequest, onDecideRequest, onToggleConsent, onClearAll, onBack }: Props) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [reviewRef, setReviewRef] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [decisionSent, setDecisionSent] = useState(false);
  const reviewRequest = requests.find((item) => item.ref === reviewRef) ?? null;
  const reviewParts = reviewRequest ? offerParts(reviewRequest) : [];
  const acceptedParts = reviewParts.filter((part) => !skipped.includes(part.business));

  function openReview(ref: string) {
    setReviewRef(ref);
    setSkipped([]);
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
  const hasAnything = Boolean(savedPlan) || requests.length > 0 || consents.length > 0;

  return (
    <section className="my-af" aria-labelledby="my-af-title">
      <button type="button" className="text-button my-af-back" onClick={onBack}><span aria-hidden="true">←</span> Back to the concierge</button>
      <p className="eyebrow"><span>02</span> ONE AL-FUTTAIM · DEMO</p>
      <h1 id="my-af-title">My Al-Futtaim</h1>
      <p className="intro-text">Your plans, requests and consents across every Al-Futtaim business, in one place. Saved only in this browser — no names, emails or phone numbers are kept.</p>

      <div className="my-af-stats" aria-label="Summary">
        <div><strong>{savedPlan ? 1 : 0}</strong><span>active plan</span></div>
        <div><strong>{requests.length}</strong><span>{requests.length === 1 ? "package request" : "package requests"}</span></div>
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
                <p className="my-af-meta">{savedPlan.answers.intent === "buy" ? "Buy" : "Rent"} · {savedPlan.answers.bedrooms === "Any" ? "Any bedrooms" : `${savedPlan.answers.bedrooms} bedroom${savedPlan.answers.bedrooms === "1" ? "" : "s"}`} · {householdLabels[savedPlan.answers.household]} · {carPlanLabels[savedPlan.answers.carPlan]}</p>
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
                    <p className="recommendation-label">Move-in package · {request.emirate}</p>
                    <h3>Ref {request.ref}</h3>
                    <p className="my-af-meta">Requested {formatDate(request.createdAt)} · {request.businesses.length} {request.businesses.length === 1 ? "business" : "businesses"} · contact by {request.contactMethod === "WhatsApp" ? "WhatsApp" : request.contactMethod.toLowerCase()}</p>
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
                </div> : <>
                  <p className="my-af-meta">{request.businesses.join(" · ")}</p>
                  {request.status < requestStatuses.length - 1
                    ? <><p className="availability-note">Your combined offer can be reviewed once every business has prepared its part.</p><button type="button" className="text-button" onClick={() => onAdvanceRequest(request.ref)}>Simulate next update (demo) <span aria-hidden="true">↗</span></button></>
                    : <button type="button" className="primary-button my-af-review" onClick={() => openReview(request.ref)}>Review your combined offer <span aria-hidden="true">↗</span></button>}
                </>}
              </article>)}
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
            <p>Remove your plan, requests and consents from this browser.</p>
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
            <h2 id="offer-title">Review your combined offer</h2>
            <p className="modal-copy">Your concierge has gathered one offer from each business for your move to {reviewRequest.emirate}. Keep what suits you and skip the rest — you decide once, for everything.</p>

            <div className="offer-parts">
              {reviewParts.map((part) => {
                const isSkipped = skipped.includes(part.business);
                return <article className={`offer-part${isSkipped ? " is-skipped" : ""}`} key={part.business}>
                  <div className="offer-part-top">
                    <h3>{part.business}</h3>
                    <div className="choice-row" role="group" aria-label={`Include ${part.business}`}>
                      <button type="button" className={`choice${!isSkipped ? " is-selected" : ""}`} aria-pressed={!isSkipped} onClick={() => setSkipped((current) => current.filter((item) => item !== part.business))}>Accept</button>
                      <button type="button" className={`choice${isSkipped ? " is-selected" : ""}`} aria-pressed={isSkipped} onClick={() => setSkipped((current) => current.includes(part.business) ? current : [...current, part.business])}>Skip</button>
                    </div>
                  </div>
                  {part.lines.map((line) => <div className="offer-line" key={line.title}>
                    <p className="offer-line-title">{line.title}</p>
                    {line.covers.length > 0 && <ul>{line.covers.map((cover) => <li key={cover}>{cover}</li>)}</ul>}
                  </div>)}
                  <dl className="offer-terms">
                    <div><dt>Price</dt><dd>Quoted by {part.business}</dd></div>
                    <div><dt>Valid until</dt><dd>Set by {part.business}</dd></div>
                  </dl>
                </article>;
              })}
            </div>

            <div className="offer-footer">
              <p><strong>Accepting {acceptedParts.length} of {reviewParts.length}</strong>{acceptedParts.length > 0 ? ` · ${acceptedParts.map((part) => part.business).join(", ")}` : " · choose at least one"}</p>
              <button type="button" className="primary-button" disabled={acceptedParts.length === 0} onClick={confirmDecision}>Confirm with my concierge <span aria-hidden="true">↗</span></button>
            </div>
            <p className="prototype-disclaimer">Demo only. Offers, prices and validity are not real — each Al-Futtaim business would quote its own part in a live service. Nothing is sent, booked or charged.</p>
          </> : <div className="success-state package-success">
            <span className="success-mark">✓</span>
            <p className="eyebrow">DEMO ONLY · REF {reviewRequest.ref}</p>
            <h2 id="offer-title">Decision sent to your concierge.</h2>
            <p>In a live service, your concierge would now arrange each accepted part with the business. Nothing was sent, booked or charged.</p>
            <div className="package-summary">
              <p className="package-step-name">You accepted</p>
              <ul>{acceptedParts.map((part) => <li key={part.business}><strong>{part.business}</strong> · {part.lines.map((line) => line.title).join(", ")}</li>)}</ul>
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
