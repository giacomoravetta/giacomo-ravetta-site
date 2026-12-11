/**
 * The privacy policy (GDPR, arts. 13 and 14), per language: sections of paragraphs and
 * lists, rendered by `src/pages/privacy.astro`. It also covers cookies: the site uses none
 * (PostHog runs in cookieless mode, `src/components/posthog.astro`), so there is no banner.
 * Anything new that stores data on the visitor's device or loads from another company's
 * servers (an embed, a font CDN, a form) has to be added here first.
 * Town only, no street address and no phone number (Giacomo's instruction).
 */
import { contact } from "../lib/contact";
import type { Lang } from "./ui";

/** A block is a paragraph, or a list when it is an array. */
type Block = string | string[];

interface Policy {
  title: string;
  updated: string;
  intro: string;
  sections: { heading: string; blocks: Block[] }[];
}

const name = `${contact.givenName} ${contact.familyName}`;
const { email, vatNumber } = contact;

export const privacy: Record<Lang, Policy> = {
  en: {
    title: "Privacy policy",
    updated: "Last updated: 10 December 2026",
    intro:
      "This page explains which personal data this website handles, why, and what your rights are, under the EU General Data Protection Regulation (Regulation (EU) 2016/679, GDPR). In short: no cookies, no advertising, no profiling, and nothing is sold or shared for marketing.",
    sections: [
      {
        heading: "Who is responsible",
        blocks: [
          `The data controller is ${name}, freelance professional, Saronno (VA), Italy, VAT no. IT${vatNumber}.`,
          `For anything about your data, write to ${email}.`,
        ],
      },
      {
        heading: "Cookies",
        blocks: [
          "This site sets no cookies and stores nothing on your device (no local storage either). That is why there is no cookie banner: there is nothing to accept or refuse.",
          "Fonts, images and scripts are served from this site itself. Nothing is loaded from Google or from advertising networks.",
        ],
      },
      {
        heading: "Data handled when you visit",
        blocks: [
          [
            "Hosting and security. The site is served by Cloudflare. Like every web server it receives your IP address, the page requested, the time and your browser type, and keeps them briefly in technical logs to deliver the pages and to keep the site safe from abuse.",
            "Anonymous statistics. I use PostHog, hosted in the European Union, in cookieless mode, to see which pages are read and which buttons are used (for example the booking button). It records the page, the buttons pressed, the referring site, the browser and device type and an approximate location (country or city). Visitors are told apart only within a single day, through a code worked out on PostHog's servers from the IP address and browser details with a key that is deleted every day: you cannot be recognised from one day to the next, or across other sites, and no profile is built. Your IP address is not kept with these statistics.",
            "Error reports. If a page fails in your browser, a technical report of the error (the message, the page and the browser type) is sent to the same service so that I can fix it.",
          ],
          "Legal basis: my legitimate interest in running a secure, working site and in understanding in aggregate how it is used (art. 6(1)(f) GDPR). You can object at any time by writing to me.",
        ],
      },
      {
        heading: "Data you give me",
        blocks: [
          [
            "Email. If you write to me, I receive your address and whatever you put in the message, and I use them only to answer and to follow up on your request.",
            "Booking a meeting. The booking button opens a page of Proton Calendar, a service of Proton AG (Switzerland). The name, email address and notes you enter there reach me so that the meeting can take place; Proton's own privacy policy applies to that page.",
            "Work together. If we do, I handle the data needed for quotes, contracts and invoices.",
          ],
          "Legal basis: steps taken at your request before a contract and the performance of a contract (art. 6(1)(b) GDPR); for invoices and accounts, legal obligations (art. 6(1)(c) GDPR).",
          "The site has no contact forms, no newsletter and no accounts.",
        ],
      },
      {
        heading: "Links to other sites",
        blocks: [
          "The site links to my profiles (LinkedIn, GitHub, Lichess) and to the websites of projects I worked on. These are plain links: nothing is sent to those sites unless you follow one, and from then on their own policies apply.",
        ],
      },
      {
        heading: "Who receives the data",
        blocks: [
          "Only the providers that make the site and my mail work, acting on my instructions as processors:",
          [
            "Cloudflare, Inc. (United States): hosting and protection of the site. Transfers outside the EU rest on the EU-US Data Privacy Framework and on the European Commission's standard contractual clauses.",
            "PostHog, Inc.: statistics and error reports, stored on servers in the European Union.",
            "Proton AG (Switzerland): email and calendar. Switzerland is covered by an adequacy decision of the European Commission.",
          ],
          "Data may also be given to my accountant and to public authorities where the law requires it. It is never sold and never used for advertising.",
        ],
      },
      {
        heading: "How long it is kept",
        blocks: [
          [
            "Technical logs: for the short time the hosting provider needs for security and operation.",
            "Statistics and error reports: 12 months at most.",
            "Emails and booking details: for as long as needed to deal with your request, then deleted unless a working relationship follows.",
            "Contracts, invoices and accounts: 10 years, as Italian law requires.",
          ],
        ],
      },
      {
        heading: "Your rights",
        blocks: [
          "You can ask to see the data I hold about you, to have it corrected or deleted, to have its use restricted, to receive it in a portable format, and you can object to its use (arts. 15 to 22 GDPR). No decision about you is ever made by automated means.",
          `Write to ${email}: I will answer within one month. You also have the right to lodge a complaint with the Italian data protection authority (Garante per la protezione dei dati personali, www.garanteprivacy.it) or with the authority of the country where you live.`,
        ],
      },
      {
        heading: "Changes",
        blocks: ["If the site starts handling data differently, this page will be updated and the date at the top will change."],
      },
    ],
  },
  it: {
    title: "Informativa privacy",
    updated: "Ultimo aggiornamento: 10 dicembre 2026",
    intro:
      "Questa pagina spiega quali dati personali tratta questo sito, perché, e quali sono i tuoi diritti, ai sensi del Regolamento generale sulla protezione dei dati (Regolamento (UE) 2016/679, GDPR). In breve: nessun cookie, nessuna pubblicità, nessuna profilazione, e nessun dato viene venduto o ceduto a fini di marketing.",
    sections: [
      {
        heading: "Titolare del trattamento",
        blocks: [
          `Il titolare del trattamento è ${name}, libero professionista, Saronno (VA), P.IVA ${vatNumber}.`,
          `Per qualsiasi richiesta sui tuoi dati scrivi a ${email}.`,
        ],
      },
      {
        heading: "Cookie",
        blocks: [
          "Questo sito non installa cookie e non salva nulla sul tuo dispositivo (nemmeno nella memoria locale del browser). Per questo non c'è un banner dei cookie: non c'è nulla da accettare o rifiutare.",
          "Caratteri, immagini e script sono serviti dal sito stesso. Nulla viene caricato da Google o da reti pubblicitarie.",
        ],
      },
      {
        heading: "Dati trattati quando visiti il sito",
        blocks: [
          [
            "Hosting e sicurezza. Il sito è servito da Cloudflare. Come ogni server web riceve il tuo indirizzo IP, la pagina richiesta, l'ora e il tipo di browser, e li conserva per breve tempo nei log tecnici per consegnare le pagine e proteggere il sito dagli abusi.",
            "Statistiche anonime. Uso PostHog, ospitato nell'Unione europea, in modalità senza cookie, per capire quali pagine vengono lette e quali pulsanti vengono usati (per esempio quello di prenotazione). Registra la pagina, i pulsanti premuti, il sito di provenienza, il tipo di browser e di dispositivo e una posizione approssimativa (paese o città). I visitatori vengono distinti solo all'interno della stessa giornata, tramite un codice calcolato sui server di PostHog a partire dall'indirizzo IP e dai dati del browser con una chiave che viene cancellata ogni giorno: non puoi essere riconosciuto da un giorno all'altro né su altri siti, e non viene costruito alcun profilo. Il tuo indirizzo IP non viene conservato insieme a queste statistiche.",
            "Segnalazioni di errore. Se una pagina non funziona nel tuo browser, un rapporto tecnico dell'errore (il messaggio, la pagina e il tipo di browser) viene inviato allo stesso servizio, così posso correggerlo.",
          ],
          "Base giuridica: il mio legittimo interesse a gestire un sito sicuro e funzionante e a capire in forma aggregata come viene usato (art. 6, par. 1, lett. f GDPR). Puoi opporti in qualsiasi momento scrivendomi.",
        ],
      },
      {
        heading: "Dati che mi fornisci tu",
        blocks: [
          [
            "Email. Se mi scrivi, ricevo il tuo indirizzo e ciò che scrivi nel messaggio, e li uso solo per risponderti e dare seguito alla tua richiesta.",
            "Prenotazione di un incontro. Il pulsante di prenotazione apre una pagina di Proton Calendar, un servizio di Proton AG (Svizzera). Il nome, l'indirizzo email e le note che inserisci lì arrivano a me perché l'incontro possa avvenire; a quella pagina si applica l'informativa privacy di Proton.",
            "Collaborazione. Se lavoriamo insieme, tratto i dati necessari per preventivi, contratti e fatture.",
          ],
          "Base giuridica: l'esecuzione di misure precontrattuali adottate su tua richiesta e l'esecuzione di un contratto (art. 6, par. 1, lett. b GDPR); per fatture e contabilità, obblighi di legge (art. 6, par. 1, lett. c GDPR).",
          "Il sito non ha moduli di contatto, newsletter o account.",
        ],
      },
      {
        heading: "Link ad altri siti",
        blocks: [
          "Il sito rimanda ai miei profili (LinkedIn, GitHub, Lichess) e ai siti dei progetti a cui ho lavorato. Sono semplici link: nulla viene inviato a quei siti finché non ne apri uno, e da quel momento valgono le loro informative.",
        ],
      },
      {
        heading: "Chi riceve i dati",
        blocks: [
          "Solo i fornitori che fanno funzionare il sito e la mia posta, che agiscono su mie istruzioni come responsabili del trattamento:",
          [
            "Cloudflare, Inc. (Stati Uniti): hosting e protezione del sito. I trasferimenti fuori dall'UE si basano sul Data Privacy Framework UE-USA e sulle clausole contrattuali tipo della Commissione europea.",
            "PostHog, Inc.: statistiche e segnalazioni di errore, conservate su server nell'Unione europea.",
            "Proton AG (Svizzera): posta elettronica e calendario. La Svizzera è coperta da una decisione di adeguatezza della Commissione europea.",
          ],
          "I dati possono essere comunicati anche al mio commercialista e alle autorità pubbliche quando la legge lo richiede. Non vengono mai venduti né usati per pubblicità.",
        ],
      },
      {
        heading: "Per quanto tempo vengono conservati",
        blocks: [
          [
            "Log tecnici: per il breve tempo necessario al fornitore di hosting per sicurezza e funzionamento.",
            "Statistiche e segnalazioni di errore: al massimo 12 mesi.",
            "Email e dati delle prenotazioni: per il tempo necessario a gestire la tua richiesta, poi cancellati se non ne nasce un rapporto di lavoro.",
            "Contratti, fatture e contabilità: 10 anni, come richiede la legge italiana.",
          ],
        ],
      },
      {
        heading: "I tuoi diritti",
        blocks: [
          "Puoi chiedere di accedere ai dati che ho su di te, di farli correggere o cancellare, di limitarne il trattamento, di riceverli in un formato portabile, e puoi opporti al loro trattamento (artt. 15-22 GDPR). Nessuna decisione che ti riguarda viene presa con mezzi automatizzati.",
          `Scrivi a ${email}: rispondo entro un mese. Hai inoltre il diritto di proporre reclamo al Garante per la protezione dei dati personali (www.garanteprivacy.it) o all'autorità del paese in cui vivi.`,
        ],
      },
      {
        heading: "Modifiche",
        blocks: ["Se il sito inizierà a trattare i dati in modo diverso, questa pagina verrà aggiornata e la data in alto cambierà."],
      },
    ],
  },
};
