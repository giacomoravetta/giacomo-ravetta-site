export const languages = {
  en: "English",
  it: "Italiano",
} as const;

export type Lang = keyof typeof languages;
export const defaultLang: Lang = "en";

/**
 * Route keys map to a path segment per language, so Italian pages can have
 * Italian slugs. Add a key here and a page under src/pages (and src/pages/it).
 */
export const routes = {
  home: { en: "", it: "" },
  work: { en: "work", it: "lavori" },
  about: { en: "about", it: "chi-sono" },
  services: { en: "services", it: "servizi" },
  web: { en: "services/web-design-development", it: "servizi/web-design-sviluppo" },
  ai: { en: "services/ai-integration", it: "servizi/integrazione-ai" },
  automation: { en: "services/automation", it: "servizi/automazione" },
  dataviz: { en: "services/data-visualization", it: "servizi/visualizzazione-dati" },
  cv: { en: "cv", it: "cv" },
  contact: { en: "contact", it: "contatto" },
  privacy: { en: "privacy", it: "privacy" },
} as const;

export type RouteKey = keyof typeof routes;

/**
 * Pages reachable only by their address (the contact page an NFC tag points to):
 * no menu link, left out of the sitemap and marked noindex by BaseLayout.
 */
export const hiddenRoutes: readonly RouteKey[] = ["contact"];

export const ui = {
  en: {
    "site.name": "Giacomo Ravetta",
    "site.tagline": "Web design, AI, automation & data visualization",
    "site.description":
      "Giacomo Ravetta — web design and development, AI integration, automation and data visualization. Based in Saronno, Italy.",

    "nav.home": "Home",
    "nav.about": "About me",
    "nav.services": "Services",
    "nav.work": "Work",
    "nav.language": "Language",
    "nav.skip": "Skip to content",
    "nav.menu.open": "Open menu",
    "nav.menu.close": "Close menu",

    "home.title": "Home",
    "home.heading": "Technology that actually helps",
    "home.intro":
      "I design and build websites, bring AI into the tools you already use, automate the work that repeats itself and make data readable.",
    "home.services": "Services",
    "home.cta.heading": "Have a project in mind?",
    "home.cta.body": "Pick a time that suits you and tell me about it.",
    "home.cta.button": "Book a meeting",
    "home.cta.email": "Send an email",

    "work.title": "Work",
    "work.heading": "Work",
    "work.intro": "A selection of projects I've designed, built or visualized.",
    "work.tags": "Themes",
    "work.cinemaSaronno.title": "Cinema Saronno",
    "work.cinemaSaronno.body":
      "Website design and development for a local cinema.",
    "work.studioAlbanese.title": "Studio Albanese",
    "work.studioAlbanese.body":
      "Website design and development for a law firm.",
    "work.librariesOfMilan.title": "Libraries of Milan",
    "work.librariesOfMilan.body":
      "A data visualization project mapping Milan's public libraries.",
    "work.giustoDireNordio.title": "Giusto Dire Nordio",
    "work.giustoDireNordio.body": "A civic and political project site.",

    "about.title": "About me",
    "about.heading": "About me",
    "about.intro":
      "Mine is an atypical path into tech: from Philosophy and photography to freelance development across web, data visualization and AI.",
    "about.body":
      "What I bring to a project is the combination that shaped me: a philosopher's habit of asking what a problem really is, a photographer's eye for how things should look and feel, and a developer's toolkit for actually making them. I like work that lives at the intersection of technology and creativity — and I'm always open to conversations about what to build next.",
    "about.photo.alt": "Portrait of Giacomo Ravetta",
    "about.cv.heading": "Curriculum vitae",
    "about.cv.body": "My experience, a degree in Philosophy, and the tools I work with.",
    "about.cv.link": "Read the full CV",
    "cv.title": "Curriculum vitae",
    "cv.subtitle": "Freelance developer · web, data visualization & AI",
    "cv.story": "My story",
    "cv.experience": "Experience",
    "cv.education": "Education",
    "cv.skills": "Skills",
    "cv.languages": "Languages",
    "cv.contacts": "Contacts",
    "cv.download": "Download PDF",

    "services.title": "Services",
    "services.heading": "Services",
    "services.benefits": "What it brings",
    "services.includes": "What it includes",
    "services.more": "See the service",
    "services.back": "All services",

    "contact.title": "Contact",
    "contact.save": "Save contact",
    "contact.save.hint": "Adds my details to your address book.",
    "contact.email": "Write me an email",
    "contact.site": "Visit the website",
    "contact.photo.alt": "Portrait of Giacomo Ravetta",
    "contact.country": "Italy",

    "footer.place": "Saronno (VA), Italy",
    "footer.vat": "VAT no. IT",
    "footer.privacy": "Privacy policy",
  },
  it: {
    "site.name": "Giacomo Ravetta",
    "site.tagline": "Web design, AI, automazione e visualizzazione dati",
    "site.description":
      "Giacomo Ravetta — web design e sviluppo, integrazione AI, automazione e visualizzazione dati, a Saronno (VA).",

    "nav.home": "Home",
    "nav.about": "Chi sono",
    "nav.services": "Servizi",
    "nav.work": "Lavori",
    "nav.language": "Lingua",
    "nav.skip": "Vai al contenuto",
    "nav.menu.open": "Apri il menu",
    "nav.menu.close": "Chiudi il menu",

    "home.title": "Home",
    "home.heading": "Tecnologia che aiuta davvero",
    "home.intro":
      "Progetto e sviluppo siti web, porto l'AI negli strumenti che usi già, automatizzo il lavoro che si ripete e rendo leggibili i dati.",
    "home.services": "Servizi",
    "home.cta.heading": "Hai un progetto in mente?",
    "home.cta.body": "Scegli un orario che ti è comodo e raccontamelo.",
    "home.cta.button": "Prenota un incontro",
    "home.cta.email": "Scrivimi un'email",

    "work.title": "Lavori",
    "work.heading": "Lavori",
    "work.intro":
      "Una selezione di progetti che ho progettato, sviluppato o visualizzato.",
    "work.tags": "Temi",
    "work.cinemaSaronno.title": "Cinema Saronno",
    "work.cinemaSaronno.body":
      "Design e sviluppo del sito per un cinema locale.",
    "work.studioAlbanese.title": "Studio Albanese",
    "work.studioAlbanese.body":
      "Design e sviluppo del sito per uno studio legale.",
    "work.librariesOfMilan.title": "Libraries of Milan",
    "work.librariesOfMilan.body":
      "Un progetto di data visualization sulle biblioteche pubbliche di Milano.",
    "work.giustoDireNordio.title": "Giusto Dire Nordio",
    "work.giustoDireNordio.body": "Un sito per un progetto civico e politico.",

    "about.title": "Chi sono",
    "about.heading": "Chi sono",
    "about.intro":
      "Il mio è un percorso atipico verso la tecnologia: dalla Filosofia e dalla fotografia allo sviluppo freelance tra web, visualizzazione dati e AI.",
    "about.body":
      "Quello che porto in un progetto è la combinazione che mi ha formato: l'abitudine del filosofo a chiedersi quale sia davvero il problema, l'occhio del fotografo per come le cose dovrebbero apparire e trasmettere, e gli strumenti dello sviluppatore per realizzarle davvero. Mi piace il lavoro che vive all'incrocio tra tecnologia e creatività, e sono sempre aperto a conversazioni su cosa costruire.",
    "about.photo.alt": "Ritratto di Giacomo Ravetta",
    "about.cv.heading": "Curriculum vitae",
    "about.cv.body": "Le mie esperienze, una laurea in Filosofia e gli strumenti con cui lavoro.",
    "about.cv.link": "Leggi il CV completo",
    "cv.title": "Curriculum vitae",
    "cv.subtitle": "Sviluppatore freelance · web, data visualization e AI",
    "cv.story": "La mia storia",
    "cv.experience": "Esperienza",
    "cv.education": "Istruzione",
    "cv.skills": "Competenze",
    "cv.languages": "Lingue",
    "cv.contacts": "Contatti",
    "cv.download": "Scarica PDF",

    "services.title": "Servizi",
    "services.heading": "Servizi",
    "services.benefits": "Cosa porta",
    "services.includes": "Cosa comprende",
    "services.more": "Vedi il servizio",
    "services.back": "Tutti i servizi",

    "contact.title": "Contatto",
    "contact.save": "Salva contatto",
    "contact.save.hint": "Aggiunge i miei dati alla tua rubrica.",
    "contact.email": "Scrivimi un'email",
    "contact.site": "Visita il sito",
    "contact.photo.alt": "Ritratto di Giacomo Ravetta",
    "contact.country": "Italia",

    "footer.place": "Saronno (VA)",
    "footer.vat": "P.IVA ",
    "footer.privacy": "Informativa privacy",
  },
} as const satisfies Record<Lang, Record<string, string>>;

export type UiKey = keyof (typeof ui)[typeof defaultLang];
