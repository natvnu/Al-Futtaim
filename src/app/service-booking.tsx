"use client";

// "Service my car" for makes Al-Futtaim does not sell: pick the car, the work, an Auto Center, a day and a time.
import { FormEvent, useState } from "react";
import { formatDay, isoDay } from "./car-offer";
import { ServiceCar, ServiceType, branchesFor, otherMakes, serviceBookingSources, serviceTimeSlots, serviceTypes } from "./service-booking-data";

type Props = { emirate: string; initialCar?: ServiceCar; initialServices: ServiceType[] };

const listText = (items: string[]) => items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

export default function ServiceBooking({ emirate, initialCar, initialServices }: Props) {
  const branches = branchesFor(emirate);
  const days = Array.from({ length: 14 }, (_, index) => isoDay(index + 1));
  const [make, setMake] = useState(initialCar?.make ?? "");
  const [otherMake, setOtherMake] = useState("");
  const [model, setModel] = useState(initialCar?.model ?? "");
  const [year, setYear] = useState(initialCar?.year ? String(initialCar.year) : "");
  const [km, setKm] = useState("");
  const [services, setServices] = useState<ServiceType[]>(initialServices.length ? initialServices : ["routine"]);
  const [branch, setBranch] = useState(branches[0].name);
  const [date, setDate] = useState(days[0]);
  const [time, setTime] = useState("10:00");
  const [reference, setReference] = useState<string | null>(null);

  const carMake = make === "Other" ? otherMake.trim() : make;
  const carName = [year, carMake, model.trim()].filter(Boolean).join(" ") || "your car";
  const branchInfo = branches.find((item) => item.name === branch) ?? branches[0];
  const isMobile = !branchInfo.emirate;
  const serviceNames = serviceTypes.filter((item) => services.includes(item.id)).map((item) => item.label.toLowerCase());
  const workText = listText(serviceNames).replace(/^./, (letter) => letter.toUpperCase());
  const modelOptions = otherMakes.find((item) => item.make === make)?.models ?? [];

  const toggleService = (id: ServiceType) => setServices((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!carMake || services.length === 0) return;
    setReference(`AC-${Math.floor(1000 + Math.random() * 9000)}`);
  };

  if (reference) {
    return <section className="service-booking" aria-labelledby="service-booking-title">
      <div className="success-state service-success">
        <span className="success-mark">✓</span>
        <p className="eyebrow">DEMO ONLY · REF {reference}</p>
        <h3 id="service-booking-title">Service requested for {carName}.</h3>
        <p className="car-offer-intro">In a live service, Al-Futtaim Auto Centers would confirm this slot. Nothing was sent or stored.</p>
        <dl className="service-summary">
          <div><dt>Work</dt><dd>{workText}</dd></div>
          <div><dt>{isMobile ? "Where" : "Auto Center"}</dt><dd>{isMobile ? "Mobile service at your home or office" : `Al-Futtaim Auto Centers, ${branch}`}</dd></div>
          <div><dt>When</dt><dd>{formatDay(date)} at {time}</dd></div>
          {km && <div><dt>Mileage</dt><dd>{Number(km).toLocaleString("en-AE")} km</dd></div>}
        </dl>
        <div className="package-summary">
          <p className="package-step-name">What would happen next</p>
          <ol>
            <li>The Auto Center confirms your slot and gives you a price for the work before starting.</li>
            <li>{isMobile ? "The service van comes to the address you give when they call; bigger jobs go to the nearest centre." : "Drop the car off at the time you picked. Bring the registration card (Mulkiya) and the spare key if you have one."}</li>
            <li>Nothing extra is done without your approval.</li>
          </ol>
        </div>
        <button type="button" className="secondary-button" onClick={() => setReference(null)}>Change booking</button>
      </div>
    </section>;
  }

  return <section className="service-booking" aria-labelledby="service-booking-title">
    <p className="eyebrow">AL-FUTTAIM AUTO CENTERS · ALL MAKES</p>
    <h3 id="service-booking-title">{carMake ? `Book a service for your ${carMake}` : "Book a service for your car"}</h3>
    <p className="car-offer-intro">Al-Futtaim Auto Centers service every make at 18+ branches across the UAE. Choose the work, the centre you prefer and a time that suits you.</p>
    <form onSubmit={submit}>
      <p className="question-sub is-first">Your car</p>
      <div className="trade-in-fields service-car-fields">
        <label className="modal-input-label">Make<select required value={make} onChange={(event) => { setMake(event.target.value); setModel(""); }}>
          <option value="" disabled>Choose a make</option>
          {otherMakes.map((item) => <option key={item.make}>{item.make}</option>)}
          <option>Other</option>
        </select></label>
        {make === "Other" && <label className="modal-input-label">Which make?<input required value={otherMake} placeholder="e.g. Peugeot" onChange={(event) => setOtherMake(event.target.value)} /></label>}
        <label className="modal-input-label">Model <em>(optional)</em><input list="service-models" value={model} placeholder={modelOptions[0] ? `e.g. ${modelOptions[0]}` : "e.g. Altima"} onChange={(event) => setModel(event.target.value)} /></label>
        <datalist id="service-models">{modelOptions.map((name) => <option key={name} value={name} />)}</datalist>
        <label className="modal-input-label">Year <em>(optional)</em><input type="number" min={1980} max={new Date().getFullYear() + 1} inputMode="numeric" value={year} placeholder="e.g. 2020" onChange={(event) => setYear(event.target.value)} /></label>
        <label className="modal-input-label">Mileage <em>(km, optional)</em><input type="number" min={0} step={1000} inputMode="numeric" value={km} placeholder="e.g. 60000" onChange={(event) => setKm(event.target.value)} /></label>
      </div>
      <p className="question-hint">Driving a Toyota, Lexus, Honda, Volvo or BYD? Those are serviced at the brand’s own Al-Futtaim service centre.</p>

      <p className="question-sub">What does it need?</p>
      <div className="choice-row">{serviceTypes.map((item) => <button type="button" key={item.id} className={`choice${services.includes(item.id) ? " is-selected" : ""}`} aria-pressed={services.includes(item.id)} onClick={() => toggleService(item.id)}>{item.label}</button>)}</div>
      {services.length === 0 && <p className="question-hint" role="alert">Pick at least one.</p>}

      <div className="service-slot-grid">
        <div>
          <p className="question-sub">Which Auto Center do you prefer?</p>
          <label className="modal-input-label"><span className="visually-hidden">Auto Center</span><select value={branch} onChange={(event) => setBranch(event.target.value)}>{branches.map((item) => <option key={item.name} value={item.name}>{item.emirate && item.emirate !== emirate && !item.name.includes(item.emirate) ? `${item.name} · ${item.emirate}` : item.name}</option>)}</select></label>
          <p className="booking-note">{branchInfo.note}</p>
        </div>
        <div>
          <p className="question-sub">Which day?</p>
          <label className="modal-input-label"><span className="visually-hidden">Day</span><select value={date} onChange={(event) => setDate(event.target.value)}>{days.map((day) => <option key={day} value={day}>{formatDay(day)}</option>)}</select></label>
        </div>
      </div>
      <p className="question-sub">What time?</p>
      <div className="choice-row">{serviceTimeSlots.map((slot) => <button type="button" key={slot} className={`choice${time === slot ? " is-selected" : ""}`} aria-pressed={time === slot} onClick={() => setTime(slot)}>{slot}</button>)}</div>

      <div className="service-footer">
        <p>{carMake && services.length ? `${workText} for ${carName} · ${isMobile ? "mobile service" : branch} · ${formatDay(date)}, ${time}` : "Choose your car and the work it needs."}</p>
        <button type="submit" className="primary-button" disabled={!carMake || services.length === 0}>Request this slot <span aria-hidden="true">↗</span></button>
      </div>
    </form>
    <details className="offer-sources">
      <summary>About these branches and times</summary>
      <p>Dubai Festival City (the largest centre, open daily 8am–10pm) and Mussafah near Dalma Mall are published Auto Centers; the other branches are examples for this prototype. The Auto Center confirms the slot, the price and the exact branch.</p>
      <ul>{serviceBookingSources.map((source) => <li key={source.href}><a href={source.href} target="_blank" rel="noreferrer">{source.label}</a></li>)}</ul>
    </details>
  </section>;
}
