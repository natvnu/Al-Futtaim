"use client";

import { useState } from "react";
import { ConsentRecord, PackageRequest, SavedMovingPlan, carPlanLabels, householdLabels, requestStatuses } from "./concierge-store";

type Props = {
  savedPlan: SavedMovingPlan | null;
  requests: PackageRequest[];
  consents: ConsentRecord[];
  onContinuePlan: () => void;
  onStartPlan: () => void;
  onAdvanceRequest: (ref: string) => void;
  onToggleConsent: (business: string) => void;
  onClearAll: () => void;
  onBack: () => void;
};

function formatDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function MyAlFuttaim({ savedPlan, requests, consents, onContinuePlan, onStartPlan, onAdvanceRequest, onToggleConsent, onClearAll, onBack }: Props) {
  const [confirmClear, setConfirmClear] = useState(false);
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
                  <span className="concept-tag">{requestStatuses[request.status] ?? requestStatuses[0]}</span>
                </div>
                <ol className="status-timeline" aria-label={`Status of request ${request.ref}`}>
                  {requestStatuses.map((status, index) => <li key={status} className={index < request.status ? "is-complete" : index === request.status ? "is-current" : ""} aria-current={index === request.status ? "step" : undefined}><span />{status}</li>)}
                </ol>
                <p className="my-af-meta">{request.businesses.join(" · ")}</p>
                {request.status < requestStatuses.length - 1
                  ? <button type="button" className="text-button" onClick={() => onAdvanceRequest(request.ref)}>Simulate next update (demo) <span aria-hidden="true">↗</span></button>
                  : <p className="availability-note">In a live service, the combined offer would be ready to review here.</p>}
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
    </section>
  );
}
