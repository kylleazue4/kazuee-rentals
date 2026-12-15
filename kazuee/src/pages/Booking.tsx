import type { ComponentProps } from "react";
import { VehiclesNotice } from "../components/VehiclesNotice";
import { useEffect, useState } from "react";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Header } from "../components/Header";
import { Icon } from "../components/Icon";
import { Logo } from "../components/Logo";
import { DeliveryPicker, type DeliveryChoice } from "../components/DeliveryPicker";
import { ReviewBlock } from "../components/ReviewBlock";
import { SectionTitle } from "../components/SectionTitle";
import { useCars } from "../lib/vehicles";
import { addDays, dayCount, fmtRange, parseDay, peso } from "../lib/helpers";
import { apiGet, apiPost } from "../lib/api";
import { useAuth } from "../lib/auth";
import { pickupLabel, shortCity, useSettings } from "../lib/settings";
import { bookingToRow } from "../lib/bookings";
import type { BookingData, Dates, Go } from "../types";

function BookingView({ go, authenticated, onLogout, carIndex, dates, setDates, onSubmit }: { go: Go; authenticated: boolean; onLogout: () => void; carIndex: number; dates: Dates; setDates: (d: Dates) => void; onSubmit: () => void }) {
  const { profile } = useAuth();
  const settings = useSettings();
  const lic = profile?.license ?? null;
  const licenseNotice = profile?.role === "ADMIN" ? "" : !lic ? "Add your driver's license to book a car." : lic.status === "PENDING" ? "Your driver's license is being reviewed. You can submit a booking once it is approved." : lic.status === "REJECTED" ? "Your driver's license was not approved. Please submit a new one." : lic.expired ? "Your driver's license has expired. Please submit a new one." : "";
  const cars = useCars();
  const car = cars[carIndex];
  const [step, setStep] = useState(1);
  const [done, setDone] = useState<string[] | null>(null);
  const [mode, setMode] = useState<"pickup" | "delivery">("delivery");
  const [delivery, setDelivery] = useState<DeliveryChoice | null>(null);
  const days = dayCount(dates.start, dates.end);
  const rental = days * car.rate;
  const fee = mode === "delivery" ? (delivery?.fee ?? 0) : 0;
  const total = rental + fee;
  const range = days > 0 ? fmtRange(dates.start, dates.end) : "";
  const year = parseDay(dates.start).getFullYear();
  const where = mode === "delivery" ? (delivery?.label ?? "") : pickupLabel(settings);
  const [availability, setAvailability] = useState<"checking" | "available" | "unavailable" | "unknown">("checking");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [paymentChoice, setPaymentChoice] = useState<"IN_PERSON" | "GCASH" | "MAYA" | "CARD">("IN_PERSON");
  const [paymentMethods, setPaymentMethods] = useState<{ gcash: { imageUrl: string; enabled: boolean }; maya: { imageUrl: string; enabled: boolean }; cardEnabled: boolean; inPersonEnabled: boolean }>({ gcash: { imageUrl: "", enabled: true }, maya: { imageUrl: "", enabled: true }, cardEnabled: true, inPersonEnabled: true });
  useEffect(() => { let active = true; apiGet<typeof paymentMethods>("/api/settings/payment-methods").then((v) => { if (active) { setPaymentMethods(v); setPaymentChoice((current) => current === "IN_PERSON" && v.inPersonEnabled ? current : current === "GCASH" && v.gcash.enabled ? current : current === "MAYA" && v.maya.enabled ? current : current === "CARD" && v.cardEnabled ? current : v.inPersonEnabled ? "IN_PERSON" : v.gcash.enabled ? "GCASH" : v.maya.enabled ? "MAYA" : v.cardEnabled ? "CARD" : "IN_PERSON"); } }).catch(() => undefined); return () => { active = false; }; }, []);
  const [paymentReference, setPaymentReference] = useState("");
  const [cardholder, setCardholder] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");

  // Ask the server whether this car is free on the chosen dates.
  useEffect(() => {
    if (days === 0) return;
    let cancelled = false;
    setAvailability("checking");
    apiGet<{ available: boolean }>(`/api/vehicles/${car.id}/availability?start=${dates.start}&end=${dates.end}`)
      .then((r) => { if (!cancelled) setAvailability(r.available ? "available" : "unavailable"); })
      .catch(() => { if (!cancelled) setAvailability("unknown"); });
    return () => { cancelled = true; };
  }, [car.id, dates.start, dates.end, days]);

  const datesOk = days > 0 && car.status !== "UNAVAILABLE" && availability !== "unavailable" && days <= settings.maxRentalDays;

  // The browser only sends WHICH car, the dates and the delivery spot. The server works out the price.
  const submit = async () => {
    if (submitting) return;
    if ((paymentChoice === "GCASH" || paymentChoice === "MAYA") && !paymentReference.trim()) {
      setSubmitError("Please enter the demo payment reference number.");
      return;
    }
    if (paymentChoice === "CARD") {
      const digits = cardNumber.replace(/\D/g, "");
      if (!cardholder.trim() || digits.length < 12 || digits.length > 19 || !/^\d{2}\/\d{2}$/.test(cardExpiry) || !/^\d{3,4}$/.test(cardCvv)) {
        setSubmitError("Please complete the simulated card form with valid-looking demo details.");
        return;
      }
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      const booking = await apiPost<BookingData>("/api/bookings", {
        vehicleId: car.id,
        startDate: dates.start,
        endDate: dates.end,
        fulfillment: mode === "delivery" ? "DELIVERY" : "PICKUP",
        delivery: mode === "delivery" && delivery ? { lat: delivery.lat, lng: delivery.lng, label: delivery.label, city: delivery.city } : undefined,
        paymentMethod: paymentChoice === "IN_PERSON" ? "IN_PERSON" : "ONLINE",
        onlinePayment: paymentChoice === "IN_PERSON" ? undefined : {
          provider: paymentChoice,
          referenceNumber: paymentChoice === "GCASH" || paymentChoice === "MAYA" ? paymentReference.trim() : undefined,
        },
      });
      setDone(bookingToRow(booking, pickupLabel(settings)));
      onSubmit();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };
  if (!authenticated) {
    return <div><Header go={go} dark={false} authenticated={false} onLogout={onLogout} /><main className="access-denied"><div className="modal-icon"><Icon name="shield" size={28} /></div><div className="eyebrow">Customer access</div><div className="display-sm">LOGIN REQUIRED</div><p>Please sign in before continuing to a rental request.</p><div className="confirmation-actions"><Button onClick={() => go("login")} icon="arrow">Login</Button><Button kind="secondary" onClick={() => go("register")}>Create account</Button><Button kind="ghost" onClick={() => go("fleet")}>Back to our cars</Button></div></main></div>;
  }
  if (done) return <div className="confirmation"><Logo /><div className="success-ring"><Icon name="check" size={42} /></div><div className="eyebrow">Request received</div><div className="display-md">RENTAL REQUEST<br />SUBMITTED!</div><p>{done[7] === "Pay online" ? "Your simulated online payment has been recorded for demonstration. No real transaction occurred. Your rental request is now awaiting administrator approval." : "Your request has been sent to Kazuee Car Rentals. Please wait for administrator approval."}</p><div className="confirmation-card"><div><small>Booking ID</small><strong>{done[0]}</strong></div><div><small>Vehicle</small><strong>{done[2]}</strong></div><div><small>Rental dates</small><strong>{done[3]}, {year}</strong></div><div><small>Location</small><strong>{done[4]}</strong></div><div><small>Total amount</small><strong>{done[5]}</strong></div><Badge>PENDING APPROVAL</Badge></div><div className="confirmation-actions"><Button onClick={() => go("bookingStatus")}>View booking status</Button><Button kind="secondary" onClick={() => go("fleet")}>Back to our cars</Button></div></div>;
  return <div><Header go={go} dark={false} authenticated={authenticated} onLogout={onLogout} /><main className="booking-page">
    <div className="booking-top"><div><div className="eyebrow">Rental request</div><div className="display-md">BOOK YOUR DRIVE</div></div><button onClick={() => go("fleet")}><Icon name="x" /> Exit booking</button></div>
    {licenseNotice && <div className="license-notice"><span>{licenseNotice}</span><button onClick={() => go("license")}>My license</button></div>}<div className="progress">{["Vehicle", "Dates", "Location", "Review", "Confirmation"].map((name, i) => <button className={i + 1 <= step ? "active" : ""} onClick={() => i < 4 && i + 1 <= step && setStep(i + 1)} key={name}><span>0{i + 1}</span><strong>{name}</strong></button>)}</div>
    {step === 1 && <div className="step-content"><SectionTitle eyebrow="Step 01" title="YOUR SELECTED VEHICLE" /><div className="selected-car"><img src={car.image} alt="" /><div><Badge>{car.status}</Badge><div className="display-sm">{car.brand} {car.model}</div><p>{car.type} · {car.year} · {car.color}</p><strong>{peso(car.rate)} <span>/ day</span></strong></div></div><div className="step-actions"><Button kind="secondary" onClick={() => go("fleet")}>Change vehicle</Button><Button onClick={() => setStep(2)} disabled={car.status === "UNAVAILABLE"} icon="arrow">Continue to dates</Button></div></div>}
    {step === 2 && <div className="step-content narrow"><SectionTitle eyebrow="Step 02" title="SELECT YOUR DATES" body="Choose when your Negros journey begins." /><div className="form-card"><div className="date-row"><label>Start date<input type="date" min={addDays(0)} value={dates.start} onChange={(e) => setDates({ start: e.target.value, end: dates.end < e.target.value ? e.target.value : dates.end })} /></label><label>End date<input type="date" min={dates.start} value={dates.end} onChange={(e) => setDates({ ...dates, end: e.target.value })} /></label></div><div className="price-lines"><p><span>Rental duration</span><strong>{days} {days === 1 ? "day" : "days"}</strong></p><p><span>Daily rate</span><strong>{peso(car.rate)}</strong></p><p className="total"><span>Estimated total</span><strong>{peso(rental)}</strong></p></div>{days > settings.maxRentalDays ? <small className="form-error">Rentals can be at most {settings.maxRentalDays} days. Please contact us for longer rentals.</small> : days === 0 || car.status === "UNAVAILABLE" ? <small className="form-error">Please choose valid start and end dates.</small> : availability === "unavailable" ? <small className="form-error">Sorry, this car is already booked for some of those dates. Please choose other dates.</small> : availability === "checking" ? <small className="demo-note">Checking availability...</small> : <div className="available-callout"><Icon name="check" /><div><strong>Available for your selected dates</strong><span>Your vehicle is ready to reserve.</span></div></div>}</div><div className="step-actions"><Button kind="secondary" onClick={() => setStep(1)}>Back</Button><Button onClick={() => setStep(3)} disabled={!datesOk} icon="arrow">Continue to location</Button></div></div>}
    {step === 3 && <div className="step-content map-step"><SectionTitle eyebrow="Step 03" title="WHERE SHOULD WE DELIVER YOUR CAR?" body="Collect from our Talisay office, or have your car delivered to a requested location." /><div className="choice-row">
      <button className={mode === "pickup" ? "selected" : ""} onClick={() => setMode("pickup")}><Icon name="car" /><span><small>Option 01</small><strong>Pickup at Kazuee</strong><em>{mode === "pickup" ? "Selected · " : ""}{shortCity(settings)} office</em></span>{mode === "pickup" && <i><Icon name="check" /></i>}</button>
      <button className={mode === "delivery" ? "selected" : ""} onClick={() => setMode("delivery")}><Icon name="route" /><span><small>Option 02</small><strong>Request delivery</strong><em>{mode === "delivery" ? (delivery ? `Selected · ${delivery.label}` : "Choose a spot on the map") : "Choose a delivery location"}</em></span>{mode === "delivery" && <i><Icon name="check" /></i>}</button>
    </div>{mode === "delivery" && <DeliveryPicker onChange={setDelivery} />}<div className="step-actions"><Button kind="secondary" onClick={() => setStep(2)}>Back</Button><Button onClick={() => setStep(4)} disabled={mode === "delivery" && !delivery} icon="arrow">Review booking</Button></div></div>}
    {step === 4 && <div className="step-content review-step"><SectionTitle eyebrow="Step 04" title="REVIEW YOUR REQUEST" body="Please confirm the details below before submitting." /><div className="review-grid"><div className="review-main"><ReviewBlock title="Customer" rows={[["Name", profile?.fullName ?? ""], ["Phone", profile?.phone || "—"], ["Email", profile?.email ?? ""]]} /><ReviewBlock title="Vehicle" rows={[["Model", `${car.brand} ${car.model}`], ["Daily rate", peso(car.rate)], ["Rental period", `${range}, ${year} · ${days} ${days === 1 ? "day" : "days"}`]]} /><ReviewBlock title="Pickup / Delivery" rows={[["From", pickupLabel(settings)], ["To", mode === "delivery" ? where : `Pickup at our ${shortCity(settings)} office`], ["Estimated distance", mode === "delivery" ? `${delivery?.distanceKm ?? "—"} km` : "—"]]} /><section className="review-block"><div className="eyebrow">Payment method</div>
      <div className="choice-row payment-choice">
        {paymentMethods.inPersonEnabled && <button type="button" className={paymentChoice === "IN_PERSON" ? "selected" : ""} onClick={() => setPaymentChoice("IN_PERSON")}><Icon name="location" /><span><small>Option 01</small><strong>Pay in person</strong><em>Cash or bank transfer at pickup or delivery</em></span>{paymentChoice === "IN_PERSON" && <i><Icon name="check" /></i>}</button>}
        {(paymentMethods.gcash.enabled || paymentMethods.maya.enabled || paymentMethods.cardEnabled) && <button type="button" className={paymentChoice !== "IN_PERSON" ? "selected" : ""} onClick={() => setPaymentChoice(paymentMethods.gcash.enabled ? "GCASH" : paymentMethods.maya.enabled ? "MAYA" : "CARD")}><Icon name="shield" /><span><small>Option 02</small><strong>Pay online</strong><em>Available online methods · Demo only</em></span>{paymentChoice !== "IN_PERSON" && <i><Icon name="check" /></i>}</button>}
      </div>
      {paymentChoice !== "IN_PERSON" && <div className="demo-payment">
        <div className="eyebrow">Choose online payment</div>
        <div className="demo-provider-row">
          {(["GCASH", "MAYA", "CARD"] as const).filter((provider) => provider === "GCASH" ? paymentMethods.gcash.enabled : provider === "MAYA" ? paymentMethods.maya.enabled : paymentMethods.cardEnabled).map((provider) => <button type="button" key={provider} className={paymentChoice === provider ? "selected" : ""} onClick={() => { setPaymentChoice(provider); setSubmitError(""); }}>
            <strong>{provider === "GCASH" ? "GCash" : provider === "MAYA" ? "Maya" : "Credit / Debit Card"}</strong><small>{provider === "CARD" ? "Simulated card" : "Demo QR"}</small>
          </button>)}
        </div>
        {(paymentChoice === "GCASH" || paymentChoice === "MAYA") && <div className="demo-qr-panel">
          {(paymentChoice === "GCASH" ? paymentMethods.gcash.imageUrl : paymentMethods.maya.imageUrl) ? <img src={paymentChoice === "GCASH" ? paymentMethods.gcash.imageUrl : paymentMethods.maya.imageUrl} alt={`${paymentChoice === "GCASH" ? "GCash" : "Maya"} payment QR code`} /> : <div className="demo-qr-placeholder"><strong>{paymentChoice === "GCASH" ? "GCash" : "Maya"}</strong><span>QR CODE NOT CONFIGURED</span><small>Ask the administrator to upload the payment QR in Admin → Payment Settings.</small></div>}
          <div><strong>KAZUEE CAR RENTALS</strong><p>Demo QR illustration only. It cannot receive payments. Do not scan or transfer money.</p><label>Demo reference number<input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} maxLength={60} placeholder="Enter any presentation reference number" /></label></div>
        </div>}
        {paymentChoice === "CARD" && <div className="demo-card-form">
          <p>SIMULATED CARD PAYMENT — no card details are sent or saved.</p>
          <label>Cardholder name<input autoComplete="off" value={cardholder} onChange={(e) => setCardholder(e.target.value)} placeholder="Name on card" /></label>
          <label>Card number<input autoComplete="off" inputMode="numeric" value={cardNumber} onChange={(e) => setCardNumber(e.target.value.replace(/[^0-9 ]/g, "").slice(0, 23))} placeholder="4242 4242 4242 4242" /></label>
          <div className="demo-card-row"><label>Expiry (MM/YY)<input autoComplete="off" value={cardExpiry} onChange={(e) => setCardExpiry(e.target.value.slice(0, 5))} placeholder="MM/YY" /></label><label>CVV<input autoComplete="off" inputMode="numeric" value={cardCvv} onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="123" /></label></div>
        </div>}
        <small className="demo-payment-note">DEMO ONLY · No real payment gateway or transaction is connected.</small>
      </div>}
    </section></div><aside className="summary"><div className="eyebrow">Price summary</div><img src={car.image} alt="" /><p><span>Rental fee</span><strong>{peso(rental)}</strong></p><p><span>Delivery fee</span><strong>{peso(fee)}</strong></p><p className="total"><span>Total amount</span><strong>{peso(total)}</strong></p><small>{paymentChoice === "IN_PERSON" ? "You will pay in person. This request is subject to management approval." : "Your online payment will be recorded as a simulated demo payment. No real transaction will occur."}</small>{submitError && <p className="form-error" role="alert">{submitError}</p>}<Button onClick={submit} disabled={submitting} icon="arrow">{submitting ? "Submitting..." : "Submit rental request"}</Button></aside></div><div className="step-actions"><Button kind="secondary" onClick={() => setStep(3)}>Back to location</Button></div></div>}
  </main></div>;
}

export function Booking(props: ComponentProps<typeof BookingView>) {
  const cars = useCars();
  if (!cars[props.carIndex]) return <VehiclesNotice go={props.go} authenticated={props.authenticated} onLogout={props.onLogout} />;
  return <BookingView {...props} />;
}
