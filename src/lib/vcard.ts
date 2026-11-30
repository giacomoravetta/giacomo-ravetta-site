/**
 * The downloadable contact card (vCard 3.0, the version every phone's address book reads),
 * built at build time: one per language, at /giacomo-ravetta.vcf and /it/giacomo-ravetta.vcf.
 * Name, role, email, website, booking page, LinkedIn, GitHub, town and a small portrait.
 * No phone number, by choice.
 *
 * Opened on an iPhone it shows the "Add contact" sheet; Android downloads it and opens it
 * in Contacts. `public/_headers` gives it the text/vcard content type in production.
 */
import type { APIRoute } from "astro";
import photo from "../assets/contact-photo.jpg?inline";
import { getLangFromUrl, localizedPath, useTranslations } from "../i18n/utils";
import { contact, jobTitle } from "./contact";

/** Escapes a text value (not used for URLs, which are written as they are). */
const text = (value: string) =>
  value.replaceAll("\\", "\\\\").replaceAll("\n", "\\n").replaceAll(",", "\\,").replaceAll(";", "\\;");

/** Folds a line at 75 characters, as the format asks: continuation lines start with a space. */
function fold(line: string): string {
  const parts = [line.slice(0, 75)];
  for (let i = 75; i < line.length; i += 74) parts.push(` ${line.slice(i, i + 74)}`);
  return parts.join("\r\n");
}

export const GET: APIRoute = ({ site, url }) => {
  const lang = getLangFromUrl(url);
  const t = useTranslations(lang);
  const origin = site ?? new URL("http://localhost:4321");
  const { place } = contact;
  // A labelled link: Apple's address book shows the label, others keep the plain URL.
  const link = (n: number, href: string, label: string) => [`item${n}.URL:${href}`, `item${n}.X-ABLabel:${text(label)}`];

  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${text(contact.familyName)};${text(contact.givenName)};;;`,
    `FN:${text(`${contact.givenName} ${contact.familyName}`)}`,
    `TITLE:${text(jobTitle[lang])}`,
    `EMAIL;TYPE=INTERNET,WORK,PREF:${contact.email}`,
    `URL;TYPE=WORK:${new URL(localizedPath("home", lang), origin).href}`,
    ...link(1, contact.bookingUrl, t("home.cta.button")),
    ...link(2, contact.linkedin, "LinkedIn"),
    ...link(3, contact.github, "GitHub"),
    `ADR;TYPE=WORK:;;;${text(place.locality)};${text(place.region)};${text(place.postalCode)};${text(t("contact.country"))}`,
    `NOTE:${text(t("site.tagline"))}`,
    // The portrait, embedded (a data URL import: "data:image/jpeg;base64,<data>").
    `PHOTO;ENCODING=b;TYPE=JPEG:${photo.slice(photo.indexOf(",") + 1)}`,
    "END:VCARD",
  ];

  return new Response(lines.map(fold).join("\r\n") + "\r\n", {
    headers: { "Content-Type": "text/vcard; charset=utf-8" },
  });
};
