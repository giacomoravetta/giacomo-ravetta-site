/**
 * My contact details, in one place: used by the contact page and its downloadable card
 * (`src/lib/vcard.ts`), the booking call to action and the structured data.
 * No phone number, by choice. The email address is on the contact page, in the card and,
 * since 2026-12-02 at Giacomo's request, behind the "Send an email" button of the booking
 * section on every page; it is not in the structured data.
 */
import type { Lang } from "../i18n/ui";

export const contact = {
  givenName: "Giacomo",
  familyName: "Ravetta",
  email: "info@giacomoravetta.com",
  /** Meeting booking page (Proton Calendar). */
  bookingUrl: "https://calendar.proton.me/bookings#2OP4yz_Zg2FLqwGcfbzuIdekE_pUTKgLwRNH6LNN4kc=",
  github: "https://github.com/giacomoravetta",
  linkedin: "https://www.linkedin.com/in/giacomo-ravetta-2876631a7",
  /** Town only: no street address is published. */
  /** Italian VAT number (partita IVA): shown in the footer and the privacy policy. */
  vatNumber: "04036160127",
  place: { locality: "Saronno", region: "VA", postalCode: "21047", country: "IT" },
} as const;

export const jobTitle: Record<Lang, string> = {
  en: "Web designer and developer",
  it: "Web designer e sviluppatore",
};

/** File name of the downloadable contact card, served at the root of each language. */
export const vcardFile = "giacomo-ravetta.vcf";
