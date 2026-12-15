import { useEffect, useState } from "react";
import { Toast } from "./components/Toast";
import { useAuth } from "./lib/auth";
import { pickupLabel, useSettings } from "./lib/settings";
import { useCars } from "./lib/vehicles";
import { apiGet } from "./lib/api";
import { bookingToRow } from "./lib/bookings";
import { addDays } from "./lib/helpers";
import { readPage, sectionIds } from "./lib/routes";
import { About } from "./pages/About";
import { LicenseBanner } from "./components/LicenseBanner";
import { LicensePage } from "./pages/License";
import { AuthPage } from "./pages/AuthPage";
import { Booking } from "./pages/Booking";
import { Details } from "./pages/Details";
import { Fleet } from "./pages/Fleet";
import { Home } from "./pages/Home";
import { Admin } from "./pages/admin/Admin";
import { CustomerPage } from "./pages/customer/CustomerPage";
import type { BookingData, Me, Dates, Go, Page, Section } from "./types";

export default function App() {
  const cars = useCars();
  const settings = useSettings();
  const [page, setPage] = useState<Page>(readPage);
  const { loading: authLoading, profile, signOut, refreshProfile } = useAuth();
  const authenticated = profile !== null;
  const isAdmin = profile?.role === "ADMIN"; // the role comes from our database, via the server
  const [carIndex, setCarIndex] = useState(0);
  const [dates, setDates] = useState<Dates>({ start: addDays(7), end: addDays(9) });
  const [myBookings, setMyBookings] = useState<BookingData[] | null>(null);
  const [myBookingsError, setMyBookingsError] = useState<string | null>(null);

  // The customer's own bookings come from the server (newest first).
  const loadMine = () => {
    setMyBookingsError(null);
    apiGet<BookingData[]>("/api/bookings/mine")
      .then(setMyBookings)
      .catch((error) => setMyBookingsError(error instanceof Error ? error.message : "Could not load your bookings."));
  };
  useEffect(() => {
    if (profile?.role === "CUSTOMER" && profile.license?.status !== "APPROVED") refreshProfile();
  }, [page]);
  useEffect(() => {
    if (authenticated) loadMine();
    else setMyBookings(null);
  }, [authenticated, page]);

  // Page is stored in the URL (#/fleet), so Back, Refresh and shared links work.
  useEffect(() => {
    const sync = () => { setPage(readPage()); window.scrollTo({ top: 0 }); };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const go: Go = (next, carId) => {
    if (carId !== undefined) setCarIndex(carId);
    else if (next === "booking" && cars[carIndex]?.status === "UNAVAILABLE") setCarIndex(Math.max(0, cars.findIndex((c) => c.status !== "UNAVAILABLE")));
    if (next in sectionIds) {
      const jump = () => document.getElementById(sectionIds[next as Section])?.scrollIntoView({ behavior: "smooth" });
      if (page === "home") jump();
      else { window.location.hash = "/home"; window.setTimeout(jump, 150); }
      return;
    }
    if (window.location.hash === `#/${next}`) window.scrollTo({ top: 0, behavior: "smooth" });
    else window.location.hash = `/${next}`;
  };

  const mine = myBookings && myBookings.length > 0 ? bookingToRow(myBookings[0], pickupLabel(settings)) : null;
  // A customer with no license on file is taken straight to the license page after logging in.
  const signIn = (me?: Me) => go(me && me.role === "CUSTOMER" && !me.license ? "license" : "fleet");
  const logout = async () => { await signOut(); go("home"); };
  const adminSignIn = () => go("admin");
  const adminLogout = logout;
  const customerProps = { go, onLogout: logout, authenticated, record: mine, bookings: myBookings ?? [], bookingsLoading: authenticated && myBookings === null && myBookingsError === null, bookingsError: myBookingsError };

  if (authLoading) return <main className="access-denied"><div className="eyebrow">One moment</div><div className="display-sm">LOADING</div></main>;

  return <>
    {profile?.role === "CUSTOMER" && !["login", "register", "adminLogin", "forgotPassword", "resetPassword", "license", "admin"].includes(page) && <LicenseBanner go={go} license={profile.license} />}
    {page === "license" && <LicensePage go={go} authenticated={authenticated} onLogout={logout} />}
    {page === "home" && <Home go={go} authenticated={authenticated} onLogout={logout} />}
    {page === "fleet" && <Fleet go={go} authenticated={authenticated} onLogout={logout} />}
    {page === "details" && <Details go={go} authenticated={authenticated} onLogout={logout} carIndex={carIndex} dates={dates} setDates={setDates} />}
    {page === "booking" && <Booking go={go} authenticated={authenticated} onLogout={logout} carIndex={carIndex} dates={dates} setDates={setDates} onSubmit={loadMine} />}
    {page === "about" && <About go={go} authenticated={authenticated} onLogout={logout} />}
    {page === "login" && <AuthPage mode="login" go={go} onSignIn={signIn} />}
    {page === "register" && <AuthPage mode="register" go={go} onSignIn={signIn} />}
    {page === "forgotPassword" && <AuthPage mode="forgot" go={go} onSignIn={signIn} />}
    {page === "resetPassword" && <AuthPage mode="reset" go={go} onSignIn={signIn} />}
    {page === "adminLogin" && <AuthPage mode="admin" go={go} onSignIn={adminSignIn} />}
    {page === "bookingStatus" && <CustomerPage type="booking" {...customerProps} />}
    {page === "deliveryStatus" && <CustomerPage type="delivery" {...customerProps} />}
    {page === "transactions" && <CustomerPage type="transactions" {...customerProps} />}
    {page === "profile" && <CustomerPage type="profile" {...customerProps} />}
    {page === "admin" && (isAdmin ? <Admin onLogout={adminLogout} /> : <AuthPage mode="admin" go={go} onSignIn={adminSignIn} />)}
    <Toast />
  </>;
}
