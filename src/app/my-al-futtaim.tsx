"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { ConsentRecord, PackageRequest, SavedMovingPlan, SearchRecord, carPlanLabels, carPlanOf, householdLabels, requestStatuses, schoolLabels, timingLabels } from "./concierge-store";
import { nextStepsFor } from "./next-steps";
import { OfferLine, OfferPart, estimateTotals, homeCostKeys, firstYearNotes, firstYearTotal, formatDate, formatRange, formatEstimate, marketSources, offerParts } from "./offer-estimates";

const lineKey = (line: OfferLine) => line.key ?? line.title;
const rentingCostKeys = homeCostKeys;

// Keeps only the accepted options. Renting costs only apply while at least one home is accepted.
function acceptedOfferParts(parts: OfferPart[], skipped: string[]): OfferPart[] {
  const homeAccepted = parts.some((part) => part.lines.some((line) => line.group === "home" && !skipped.includes(lineKey(line))));
  return parts
    .map((part) => ({ ...part, lines: part.lines.filter((line) => !skipped.includes(lineKey(line)) && (homeAccepted || !rentingCostKeys.includes(lineKey(line)))) }))
    .filter((part) => part.lines.length > 0);
}

// Rebuilds the skipped list from a saved decision: per option when saved that way, otherwise per business (older decisions).
function skippedFromDecision(parts: OfferPart[], decision: { accepted: string[]; acceptedItems?: string[] }) {
  return parts.flatMap((part) => part.lines
    .filter((line) => decision.acceptedItems ? !decision.acceptedItems.includes(lineKey(line)) : !decision.accepted.includes(part.business))
    .map(lineKey));
}

type Props = {
  savedPlan: SavedMovingPlan | null;
  requests: PackageRequest[];
  consents: ConsentRecord[];
  onContinuePlan: () => void;
  onStartPlan: () => void;
  onAdvanceRequest: (ref: string) => void;
  onDecideRequest: (ref: string, accepted: string[], acceptedItems: string[]) => void;
  onToggleConsent: (business: string) => void;
  onToggleAfterStep: (ref: string, stepId: string) => void;
  searches: SearchRecord[];
  onSearchAgain: (query: string) => void;
  onRemoveSearch: (id: string) => void;
  onClearAll: () => void;
  onBack: () => void;
};

export default function MyAlFuttaim({ savedPlan, requests, consents, onContinuePlan, onStartPlan, onAdvanceRequest, onDecideRequest, onToggleConsent, onToggleAfterStep, searches, onSearchAgain, onRemoveSearch, onClearAll, onBack }: Props) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [reviewRef, setReviewRef] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [decisionSent, setDecisionSent] = useState(false);
  const [viewOnly, setViewOnly] = useState(false);
  const reviewRequest = requests.find((item) => item.ref === reviewRef) ?? null;
  const reviewParts = reviewRequest ? offerParts(reviewRequest) : [];
  const acceptedParts = acceptedOfferParts(reviewParts, skipped);
  const acceptedTotals = estimateTotals(acceptedParts);
  const firstYear = firstYearTotal(acceptedParts);
  const acceptedNotes = firstYearNotes(acceptedParts);
  const optionCount = reviewParts.reduce((sum, part) => sum + part.lines.length, 0);
  const acceptedCount = acceptedParts.reduce((sum, part) => sum + part.lines.length, 0);

  function openReview(ref: string) {
    const request = requests.find((item) => item.ref === ref);
    if (!request) return;
    setReviewRef(ref);
    const parts = offerParts(request);
    // A decided offer opens read-only with the saved choices. A new one starts with the first of each set of
    // alternatives accepted (one home, one school, one car) and the others skipped, so nothing is chosen twice.
    setSkipped(request.decision ? skippedFromDecision(parts, request.decision) : parts.flatMap((part) => part.lines.filter((line) => line.alternativeNote).map(lineKey)));
    setViewOnly(Boolean(request.decision));
    setDecisionSent(false);
  }

  function toggleLine(key: string, accept: boolean) {
    setSkipped((current) => accept ? current.filter((item) => item !== key) : current.includes(key) ? current : [...current, key]);
  }

  function closeReview() {
    setReviewRef(null);
    setDecisionSent(false);
  }

  function confirmDecision() {
    if (!reviewRequest) return;
    onDecideRequest(reviewRequest.ref, acceptedParts.map((part) => part.business), acceptedParts.flatMap((part) => part.lines.map(lineKey)));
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
                  {(() => {
                    const parts = offerParts(request);
                    const accepted = acceptedOfferParts(parts, skippedFromDecision(parts, request.decision));
                    const total = parts.reduce((sum, part) => sum + part.lines.length, 0);
                    const count = accepted.reduce((sum, part) => sum + part.lines.length, 0);
                    const year = firstYearTotal(accepted);
                    return <p><strong>You accepted {count} of {total} options</strong> · {formatDate(request.decision.decidedAt)}{year ? ` · first-year estimate ${formatRange(year)}` : ""}</p>;
                  })()}
                  {request.decision.accepted.length > 0 && <p className="my-af-meta">Accepted: {request.decision.accepted.join(" · ")}</p>}
                  {request.businesses.length > request.decision.accepted.length && <p className="my-af-meta">Skipped: {request.businesses.filter((business) => !request.decision?.accepted.includes(business)).join(" · ")}</p>}
                  <p className="availability-note">In a live service, your concierge would now arrange each accepted part with the business. Bookings and payments stay with each business.</p>
                  <button type="button" className="secondary-button" onClick={() => openReview(request.ref)}>View my offer <span aria-hidden="true">↗</span></button>
                  {(() => {
                    const decision = request.decision;
                    if (!decision) return null;
                    const parts = offerParts(request);
                    const acceptedKeys = acceptedOfferParts(parts, skippedFromDecision(parts, decision)).flatMap((part) => part.lines.map(lineKey));
                    const steps = nextStepsFor(request, acceptedKeys);
                    if (steps.length === 0) return null;
                    const done = request.afterDone ?? [];
                    const doneCount = steps.filter((step) => done.includes(step.id)).length;
                    return <div className="next-steps">
                      <p className="next-steps-head"><strong>Your next steps</strong><span>{doneCount} of {steps.length} done</span></p>
                      <ul>{steps.map((step) => <li key={step.id} className={done.includes(step.id) ? "is-done" : ""}>
                        <label>
                          <input type="checkbox" checked={done.includes(step.id)} onChange={() => onToggleAfterStep(request.ref, step.id)} />
                          <span><strong>{step.title}</strong>{step.detail && <em>{step.detail}</em>}<small>{step.business}</small></span>
                        </label>
                      </li>)}</ul>
                      <p className="availability-note">Typical steps and documents — each business confirms its own requirements.</p>
                    </div>;
                  })()}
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
                const acceptedPart = acceptedParts.find((item) => item.business === part.business);
                const isSkipped = !acceptedPart;
                return <article className={`offer-part${isSkipped ? " is-skipped" : ""}`} key={part.business}>
                  <div className="offer-part-top">
                    <h3>{part.business}</h3>
                    {viewOnly && <span className={`concept-tag${isSkipped ? "" : " is-accepted"}`}>{isSkipped ? "Skipped" : "Accepted"}</span>}
                  </div>
                  {part.lines.map((line) => {
                    const key = lineKey(line);
                    const lineAccepted = Boolean(acceptedPart?.lines.some((item) => lineKey(item) === key));
                    const automatic = rentingCostKeys.includes(key);
                    return <div className={`offer-line${lineAccepted ? "" : " is-skipped"}`} key={key}>
                    <div className="offer-line-head">
                      <p className="offer-line-title">{line.title}</p>
                      {automatic
                        ? <span className="offer-line-auto">{lineAccepted ? "Comes with your home" : "Only with a home"}</span>
                        : viewOnly
                        ? <span className={`concept-tag${lineAccepted ? " is-accepted" : ""}`}>{lineAccepted ? "Accepted" : "Skipped"}</span>
                        : <div className="choice-row" role="group" aria-label={`Include ${line.title}`}>
                          <button type="button" className={`choice${lineAccepted ? " is-selected" : ""}`} aria-pressed={lineAccepted} onClick={() => toggleLine(key, true)}>Accept</button>
                          <button type="button" className={`choice${!lineAccepted ? " is-selected" : ""}`} aria-pressed={!lineAccepted} onClick={() => toggleLine(key, false)}>Skip</button>
                        </div>}
                    </div>
                    {line.covers.length > 0 && <ul>{line.covers.map((cover) => <li key={cover}>{cover}</li>)}</ul>}
                    {line.estimate
                      ? <p className="offer-estimate"><span className="offer-estimate-label">Market estimate</span><strong>{formatEstimate(line.estimate)}</strong><em>{line.estimate.basis}{line.alternativeNote ? ` · ${line.alternativeNote}` : ""}</em></p>
                      : line.noEstimate && <p className="offer-estimate is-empty"><span className="offer-estimate-label">Market estimate</span><em>{line.noEstimate}</em></p>}
                  </div>; })}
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
                <p><strong>{viewOnly ? "You accepted" : "Accepting"} {acceptedCount} of {optionCount} options</strong>{acceptedParts.length > 0 ? ` · ${acceptedParts.map((part) => part.business).join(", ")}` : " · choose at least one"}</p>
                {firstYear && <p className="offer-first-year">First-year estimate: <strong>{formatRange(firstYear)}</strong></p>}
                {(acceptedTotals.length > 0 || acceptedNotes.length > 0) && <p className="offer-total">Made up of: {acceptedNotes.map((note) => <span key={note}>{note}</span>)}{acceptedTotals.map((total) => <span key={total.period}>{formatEstimate(total)}</span>)}</p>}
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
              {firstYear && <><p className="package-step-name">First-year estimate for what you accepted</p><ul><li><strong>{formatRange(firstYear)}</strong> ({[...acceptedNotes, ...acceptedTotals.map((total) => formatEstimate(total))].join(" + ")})</li></ul></>}
              {acceptedCount < optionCount && <><p className="package-step-name">You skipped</p><ul>{reviewParts.flatMap((part) => part.lines.filter((line) => !acceptedParts.some((item) => item.lines.some((accepted) => lineKey(accepted) === lineKey(line)))).map((line) => <li key={lineKey(line)}>{line.title}</li>))}</ul></>}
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
