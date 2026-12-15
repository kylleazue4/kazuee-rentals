// Page names and URL handling (the page is kept in the address bar, e.g. #/fleet).
import type { Page, Section } from "../types";

export const pages: string[] = ["home", "fleet", "details", "booking", "login", "register", "bookingStatus", "deliveryStatus", "transactions", "profile", "adminLogin", "admin", "about", "forgotPassword", "resetPassword", "license"];

export const sectionIds: Record<Section, string> = { locations: "locations", howItWorks: "how-it-works", contact: "contact" };

export const readPage = (): Page => {
  const p = window.location.hash.replace(/^#\/?/, "");
  return pages.includes(p) ? (p as Page) : "home";
};
