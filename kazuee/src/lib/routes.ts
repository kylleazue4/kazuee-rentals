// Page names and URL handling (the page is kept in the address bar, e.g. #/fleet).
import type { Page, Section } from "../types";

export const pages: string[] = ["home", "fleet", "details", "booking", "login", "register", "bookingStatus", "deliveryStatus", "transactions", "profile", "adminLogin", "admin", "about", "forgotPassword", "resetPassword", "license"];

export const sectionIds: Record<Section, string> = { locations: "locations", howItWorks: "how-it-works", contact: "contact" };

export const readPage = (): Page => {
  // New recovery links include #/resetPassword. Also support older links that
  // return to the site root with a Supabase PKCE code in the query string.
  const hashPage = window.location.hash.replace(/^#\/?/, "").split(/[?&]/, 1)[0];
  if (pages.includes(hashPage)) return hashPage as Page;
  if (new URLSearchParams(window.location.search).has("code")) return "resetPassword";
  return "home";
};
