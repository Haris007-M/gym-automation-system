/*
 * The public website: its original texts, photos and colours, plus the list of everything the super admin can edit under
 * Super Admin → Website. What the super admin saves is kept in the database and replaces the originals below.
 *
 * To make something new editable: add it to SiteContent, to websiteDefaults and to websiteSections.
 * Photos are free-license stock (Unsplash), stored in /public/images.
 */
import { classesPerWeek, contact } from "@/config/site-data";

/** Plate colours, like the weights of a competition bar. */
export const PLATES = ["red", "green", "blue", "yellow"] as const;
export type PlateColor = (typeof PLATES)[number];

export type Discipline = { name: string; kg: number; color: PlateColor; text: string; tags: string[]; image: string; alt: string; focus: number };
export type Coach = { name: string; role: string; discipline: string; color: PlateColor; image: string; focus: number };
export type SiteContent = {
  colors: Record<"ink" | "paper" | PlateColor, string>;
  general: { claim: string; hours: string; tagline: string };
  menu: { ethos: string; programs: string; results: string; coaches: string; spaces: string; packages: string; contact: string };
  hero: { lines: string[]; text: string; explore: string; images: { image: string }[] };
  ethos: { text: string; image: string; alt: string };
  disciplines: { title: string[]; text: string; enquire: string; items: Discipline[] };
  results: { title: string[]; text: string; items: { before: string; value: string; after: string; text: string }[]; note: string };
  coaches: { title: string[]; text: string; train: string; items: Coach[] };
  spaces: { title: string[]; items: { name: string; text: string; image: string; alt: string }[] };
  membership: { title: string[]; text: string; enquire: string; empty: string; extras: { name: string; badge: string; perks: string[] }[] };
  marquee: { items: string[] };
  commit: { title: string[]; text: string; steps: string[]; sent: string; privacy: string };
};

export const websiteDefaults: SiteContent = {
  colors: { ink: "#232226", paper: "#ebeae6", red: "#d8343a", green: "#2d8a60", blue: "#2f55d4", yellow: "#f0b71d" },
  general: { claim: "Claim your pass", hours: contact.hours, tagline: "Performance & Recovery Club" },
  menu: { ethos: "Ethos", programs: "Disciplines", results: "Results", coaches: "Coaches", spaces: "Spaces", packages: "Membership", contact: "Claim your pass" },
  hero: {
    lines: ["Redefine", "Limits"],
    text: "HIIT & Strength, Power Yoga, Recovery and 1-on-1 Coaching, under one roof.",
    explore: "Explore disciplines",
    images: [{ image: "/images/banner-strength.jpg" }, { image: "/images/banner-classes.jpg" }, { image: "/images/cta-barbell.jpg" }, { image: "/images/banner-equipment.jpg" }],
  },
  ethos: { text: "We don't just build bodies. We forge resilience.", image: "/images/cta-barbell.jpg", alt: "Athlete leaning over a loaded barbell" },
  disciplines: {
    title: ["Choose your", "discipline"],
    text: "Four ways to train, colour-coded like the plates on a competition bar.",
    enquire: "Enquire about",
    items: [
      { name: "HIIT & Strength", kg: 25, color: "red", text: "Maximize caloric burn and muscle growth.", tags: ["Kettlebells", "Barbell work", "Intervals"], image: "/images/gallery-1.jpg", alt: "Woman rowing a dumbbell on a bench", focus: 60 },
      { name: "Power Yoga", kg: 10, color: "green", text: "Builds heat, endurance, and flexibility.", tags: ["Flow", "Breath", "Flexibility"], image: "/images/program-yoga.jpg", alt: "Yoga lunge at sunset", focus: 58 },
      { name: "Recovery", kg: 20, color: "blue", text: "Active mobility and stretching between hard sessions.", tags: ["Mobility", "Stretching", "Core"], image: "/images/program-classes.jpg", alt: "Mobility class on mats", focus: 62 },
      { name: "Coaching", kg: 15, color: "yellow", text: "1-on-1 programming tailored to you.", tags: ["1-on-1", "Personal plan", "Form"], image: "/images/gallery-2.jpg", alt: "Man curling a barbell", focus: 45 },
    ],
  },
  // Only numbers that are true for the gym: opening hours and the weekly timetable in site-data.ts.
  results: {
    title: ["Measurable", "impact"],
    text: "We don't guess. We track every visit and every plan, so you can see your progress.",
    items: [
      { before: "", value: "100", after: "%", text: "Of QR check-ins saved to your member portal." },
      { before: "", value: "17", after: "h", text: "Open every day, Monday to Saturday." },
      { before: "", value: String(classesPerWeek), after: "+", text: "Classes every week, scheduled for any lifestyle." },
    ],
    note: "Counted from our opening hours and weekly timetable.",
  },
  coaches: {
    title: ["The", "architects"],
    text: "Three coaches, three specialisms. Pick who you want in your corner.",
    train: "Train with",
    items: [
      { name: "Strength", role: "Strength coach", discipline: "HIIT & Strength", color: "red", image: "/images/gallery-2.jpg", focus: 42 },
      { name: "Yoga", role: "Yoga coach", discipline: "Power Yoga", color: "green", image: "/images/program-classes.jpg", focus: 60 },
      { name: "Mobility", role: "Mobility coach", discipline: "Recovery", color: "blue", image: "/images/about-portrait.jpg", focus: 50 },
    ],
  },
  spaces: {
    title: ["Engineered for", "greatness"],
    items: [
      { name: "Gym floor", text: "Racks, machines and free weights, lit for heavy work.", image: "/images/banner-equipment.jpg", alt: "Rows of dumbbells on the gym floor" },
      { name: "Class studio", text: "A daylight studio with room to move.", image: "/images/banner-classes.jpg", alt: "Core workout in a bright studio" },
      { name: "Lifting zone", text: "Bars, plates and solid ground under your feet.", image: "/images/banner-strength.jpg", alt: "Loaded barbell on the lifting floor" },
    ],
  },
  // Names, prices and lengths of the memberships come from the dashboard (Packages & pricing).
  membership: {
    title: ["Find your", "way in"],
    text: "Every membership starts with a conversation about how you train. Tell us your goal and start today.",
    enquire: "Enquire about",
    empty: "Please contact us or visit the front desk for our current packages and prices.",
    extras: [
      { name: "Monthly", badge: "", perks: ["Full gym access", "QR member pass", "Member portal", "Group classes"] },
      { name: "Quarterly", badge: "Most popular", perks: ["Everything in Monthly", "Personal workout plan", "Body check-ups"] },
      { name: "Yearly", badge: "", perks: ["Everything in Quarterly", "Trainer sessions", "Priority support"] },
    ],
  },
  marquee: { items: ["Commit. Sweat. Evolve.", "No excuses", "Pure performance", "Own your state"] },
  commit: {
    title: ["Ready to", "commit?"],
    text: "Claim your pass. Tell us how you want to train and the team will take it from there.",
    steps: ["Send this form with what you want to train.", "We reply with the details and a time to come in.", "Walk in, meet your coach, start training."],
    sent: "Thank you! We have your enquiry and will contact you soon.",
    privacy: "We only use your details to reply to this enquiry.",
  },
};

/* ------------------------------------------------------------------ what can be edited, and how */

type Base = { key: string; label: string; hint?: string };
export type FieldDef = Base &
  (
    | { kind: "text" | "area"; max: number; optional?: boolean }
    | { kind: "lines"; max: number; maxLines: number } // one entry per line
    | { kind: "number"; min: number; maxValue: number }
    | { kind: "digits" }
    | { kind: "color" | "plate" | "image" | "focus" }
    | { kind: "list"; item: string; min: number; maxItems: number; fields: FieldDef[] }
  );
export type SectionDef = { key: keyof SiteContent; title: string; hint?: string; fields: FieldDef[] };

const title: FieldDef = { key: "title", label: "Big title", kind: "lines", max: 24, maxLines: 3, hint: "One line per row." };
const intro: FieldDef = { key: "text", label: "Small text", kind: "area", max: 240 };
const photo: FieldDef = { key: "image", label: "Photo", kind: "image" };
const alt: FieldDef = { key: "alt", label: "What the photo shows", kind: "text", max: 140, hint: "Read aloud to blind visitors and used by Google." };
const focus: FieldDef = { key: "focus", label: "Move the photo left / right", kind: "focus" };
const plate: FieldDef = { key: "color", label: "Colour", kind: "plate" };

export const websiteSections: SectionDef[] = [
  {
    key: "colors",
    title: "Brand colours",
    hint: "Used on the website only. The dashboard keeps its own look.",
    fields: [
      { key: "ink", label: "Dark background", kind: "color" },
      { key: "paper", label: "Light background", kind: "color" },
      { key: "yellow", label: "Main brand colour (moving band, badges, hover)", kind: "color" },
      { key: "red", label: "Accent 1", kind: "color" },
      { key: "green", label: "Accent 2", kind: "color" },
      { key: "blue", label: "Accent 3", kind: "color" },
    ],
  },
  {
    key: "general",
    title: "Button, hours and footer",
    fields: [
      { key: "claim", label: "Main button", kind: "text", max: 24 },
      { key: "hours", label: "Opening hours", kind: "text", max: 80 },
      { key: "tagline", label: "Small text at the very bottom", kind: "text", max: 60 },
    ],
  },
  {
    key: "menu",
    title: "Menu names",
    fields: [
      { key: "ethos", label: "Section 1 (sentence and photo)", kind: "text", max: 20 },
      { key: "programs", label: "Section 2 (disciplines)", kind: "text", max: 20 },
      { key: "results", label: "Section 3 (numbers)", kind: "text", max: 20 },
      { key: "coaches", label: "Section 4 (coaches)", kind: "text", max: 20 },
      { key: "spaces", label: "Section 5 (spaces)", kind: "text", max: 20 },
      { key: "packages", label: "Section 6 (memberships)", kind: "text", max: 20 },
      { key: "contact", label: "Section 7 (form)", kind: "text", max: 20 },
    ],
  },
  {
    key: "hero",
    title: "Opening screen",
    fields: [
      { key: "lines", label: "Giant title", kind: "lines", max: 12, maxLines: 2, hint: "Two short words, one per row." },
      { key: "text", label: "Small text", kind: "area", max: 160 },
      { key: "explore", label: "Second button", kind: "text", max: 24 },
      { key: "images", label: "Background photos", kind: "list", item: "Photo", min: 1, maxItems: 5, fields: [photo], hint: "They switch quickly behind the title. Use wide photos, 1600 pixels or more." },
    ],
  },
  { key: "ethos", title: "Sentence and large photo", fields: [{ key: "text", label: "Sentence", kind: "area", max: 140 }, photo, alt] },
  {
    key: "disciplines",
    title: "Disciplines",
    fields: [
      title,
      intro,
      { key: "enquire", label: "Start of the buttons", kind: "text", max: 24, hint: "The name follows: “Enquire about Power Yoga”." },
      {
        key: "items",
        label: "Disciplines",
        kind: "list",
        item: "Discipline",
        min: 1,
        maxItems: 6,
        fields: [
          { key: "name", label: "Name", kind: "text", max: 26 },
          { key: "kg", label: "Weight on the plate (kg)", kind: "number", min: 1, maxValue: 99 },
          plate,
          { key: "text", label: "Text", kind: "area", max: 140 },
          { key: "tags", label: "Keywords", kind: "lines", max: 24, maxLines: 5, hint: "One per row." },
          photo,
          focus,
          alt,
        ],
      },
    ],
  },
  {
    key: "results",
    title: "Numbers",
    hint: "Only publish numbers that are true for your gym.",
    fields: [
      title,
      intro,
      {
        key: "items",
        label: "Numbers",
        kind: "list",
        item: "Number",
        min: 1,
        maxItems: 6,
        fields: [
          { key: "before", label: "Sign before", kind: "text", max: 2, optional: true },
          { key: "value", label: "Number", kind: "digits" },
          { key: "after", label: "Sign after", kind: "text", max: 3, optional: true },
          { key: "text", label: "Text", kind: "area", max: 100 },
        ],
      },
      { key: "note", label: "Note below", kind: "text", max: 140, optional: true },
    ],
  },
  {
    key: "coaches",
    title: "Coaches",
    fields: [
      title,
      intro,
      { key: "train", label: "Start of the button", kind: "text", max: 20, hint: "The name follows: “Train with Ali”." },
      {
        key: "items",
        label: "Coaches",
        kind: "list",
        item: "Coach",
        min: 1,
        maxItems: 8,
        fields: [
          { key: "name", label: "First name", kind: "text", max: 14 },
          { key: "role", label: "Full name and job", kind: "text", max: 60 },
          { key: "discipline", label: "Discipline", kind: "text", max: 26, hint: "Write it as under Disciplines: the button then ticks it in the form." },
          plate,
          { ...photo, hint: "A tall photo works best." },
          focus,
        ],
      },
    ],
  },
  {
    key: "spaces",
    title: "Spaces",
    fields: [
      { ...title, max: 30 },
      {
        key: "items",
        label: "Spaces",
        kind: "list",
        item: "Space",
        min: 1,
        maxItems: 6,
        fields: [
          { key: "name", label: "Name", kind: "text", max: 20 },
          { key: "text", label: "Text", kind: "area", max: 140 },
          { ...photo, hint: "Shown full screen: use a wide photo, 1600 pixels or more." },
          alt,
        ],
      },
    ],
  },
  {
    key: "membership",
    title: "Memberships",
    hint: "Names, prices and lengths come from Packages & pricing in the owner's area.",
    fields: [
      title,
      intro,
      { key: "enquire", label: "Start of the buttons", kind: "text", max: 24 },
      { key: "empty", label: "Text when there is no package on sale", kind: "area", max: 200 },
      {
        key: "extras",
        label: "What each package includes",
        kind: "list",
        item: "Package",
        min: 0,
        maxItems: 12,
        hint: "A package without an entry here shows its own description.",
        fields: [
          { key: "name", label: "Package name", kind: "text", max: 80, hint: "Exactly as in Packages & pricing." },
          { key: "badge", label: "Badge", kind: "text", max: 24, optional: true },
          { key: "perks", label: "Included", kind: "lines", max: 60, maxLines: 8, hint: "One per row." },
        ],
      },
    ],
  },
  { key: "marquee", title: "Moving band", fields: [{ key: "items", label: "Slogans", kind: "lines", max: 40, maxLines: 8, hint: "One per row." }] },
  {
    key: "commit",
    title: "Contact form",
    hint: "Enquiries arrive under Walk-ins & trials at reception.",
    fields: [
      title,
      intro,
      { key: "steps", label: "Steps", kind: "lines", max: 100, maxLines: 5, hint: "One per row." },
      { key: "sent", label: "Message after sending", kind: "area", max: 200 },
      { key: "privacy", label: "Small privacy note", kind: "text", max: 140 },
    ],
  },
];

/* ------------------------------------------------------------------ checking what was typed or saved */

/** Only photos that come with the app or were uploaded in the editor. */
export const PHOTO_PATH = /^\/(images|site-photos)\/[\w-]+\.(jpg|jpeg|png|webp)$/;

/** Values for a new list entry. */
export function blankItem(fields: FieldDef[]): Record<string, unknown> {
  return Object.fromEntries(
    fields.map((f) => {
      if (f.kind === "lines" || f.kind === "list") return [f.key, []];
      if (f.kind === "number") return [f.key, 10];
      if (f.kind === "focus") return [f.key, 50];
      if (f.kind === "plate") return [f.key, "red"];
      if (f.kind === "image") return [f.key, "/images/cta-barbell.jpg"];
      return [f.key, ""];
    }),
  );
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function cleanField(f: FieldDef, raw: unknown, fallback: unknown, where: string, errors: string[]): unknown {
  const bad = (message: string) => {
    errors.push(`${where} → ${f.label}: ${message}`);
    return fallback;
  };
  switch (f.kind) {
    case "text":
    case "area": {
      const v = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
      if (!v && !f.optional) return bad("please fill this in.");
      return v.length > f.max ? bad(`at most ${f.max} letters.`) : v;
    }
    case "lines": {
      const v = (Array.isArray(raw) ? raw : []).filter((l): l is string => typeof l === "string").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
      if (!v.length) return bad("please fill this in.");
      if (v.length > f.maxLines) return bad(`at most ${f.maxLines} rows.`);
      return v.some((l) => l.length > f.max) ? bad(`at most ${f.max} letters per row.`) : v;
    }
    case "number":
      return typeof raw === "number" && Number.isInteger(raw) && raw >= f.min && raw <= f.maxValue ? raw : bad(`a whole number from ${f.min} to ${f.maxValue}.`);
    case "digits":
      return typeof raw === "string" && /^\d{1,4}$/.test(raw.trim()) ? raw.trim() : bad("only digits, at most 4.");
    case "focus":
      return typeof raw === "number" && raw >= 0 && raw <= 100 ? Math.round(raw) : bad("a number from 0 to 100.");
    case "color":
      return typeof raw === "string" && /^#[0-9a-f]{6}$/i.test(raw) ? raw.toLowerCase() : bad("a colour like #f0b71d.");
    case "plate":
      return PLATES.includes(raw as PlateColor) ? raw : bad("please choose a colour.");
    case "image":
      return typeof raw === "string" && PHOTO_PATH.test(raw) ? raw : bad("please choose a photo.");
    case "list": {
      if (!Array.isArray(raw)) return bad("the list is missing.");
      if (raw.length < f.min) return bad(`at least ${f.min}.`);
      if (raw.length > f.maxItems) return bad(`at most ${f.maxItems}.`);
      const blank = blankItem(f.fields);
      return raw.map((entry, i) => cleanFields(f.fields, entry, blank, `${where} → ${f.item} ${i + 1}`, errors));
    }
  }
}

function cleanFields(fields: FieldDef[], raw: unknown, fallback: Record<string, unknown>, where: string, errors: string[]) {
  const source = isObject(raw) ? raw : {};
  return Object.fromEntries(fields.map((f) => [f.key, cleanField(f, source[f.key], fallback[f.key], where, errors)]));
}

/**
 * Turns anything into complete, safe website content: unknown keys are dropped and whatever is missing or not allowed is
 * replaced by the original text. `errors` lists what had to be replaced (used when saving, ignored when showing the page).
 */
export function cleanContent(raw: unknown): { content: SiteContent; errors: string[] } {
  const errors: string[] = [];
  const source = isObject(raw) ? raw : {};
  const content = Object.fromEntries(
    websiteSections.map((s) => [s.key, cleanFields(s.fields, source[s.key], websiteDefaults[s.key] as Record<string, unknown>, s.title, errors)]),
  ) as unknown as SiteContent;
  const { ink, paper } = content.colors;
  if (contrast(ink, paper) < 4.5 || contrast(ink, "#ffffff") < 4.5) {
    errors.push("Brand colours: the dark background must be darker, or the light one lighter. Otherwise the text cannot be read.");
    content.colors = { ...content.colors, ink: websiteDefaults.colors.ink, paper: websiteDefaults.colors.paper };
  }
  return { content, errors };
}

/** Every uploaded photo the content uses. */
export const uploadedPhotos = (content: SiteContent) => new Set(JSON.stringify(content).match(/\/site-photos\/[\w-]+\.(?:jpg|jpeg|png|webp)/g) ?? []);

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast between two colours, 1 (the same) to 21 (black on white). */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
/** Black or white, whichever is easier to read on this colour. */
const readableOn = (hex: string) => (contrast(hex, "#1d1c20") >= contrast(hex, "#ffffff") ? "#1d1c20" : "#ffffff");

/** The colours as CSS variables for the page. */
export const colorVars = (colors: SiteContent["colors"]) =>
  ({
    "--ink": colors.ink,
    "--paper": colors.paper,
    ...Object.fromEntries(PLATES.flatMap((p) => [[`--plate-${p}`, colors[p]], [`--on-${p}`, readableOn(colors[p])]])),
  }) as React.CSSProperties;
