/**
 * ─────────────────────────────────────────────────────────────
 *  ALL SITE TEXT LIVES HERE.
 *  Edit this file to change anything you read on the website.
 *  Placeholders to replace are written in CAPS:
 *    (none left)
 * ─────────────────────────────────────────────────────────────
 */

export const site = {
  /** Your deployed URL, e.g. "https://lj-deseo.vercel.app" (used for SEO, sitemap, OG). */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://portfolio-tan-two-95.vercel.app",
  title: "Laila Jane “Lj” Padolina — Web & Mobile Developer",
  description:
    "Portfolio of Laila Jane “Lj” Padolina, a Web & Mobile Developer who builds every layer of a product — database, API and the web or mobile app on top.",
  locale: "en_PH",
};

export const person = {
  fullName: "Laila Jane Padolina",
  nickname: "Lj",
  initials: "LJ",
  /** Hero headline – each line is split into animated letters. */
  heroLines: ["Laila Jane", "Padolina"],
  role: "Web & Mobile Developer",
  tagline: "I build every layer of the stack — the database, the API, and the app you hold in your hand.",
  location: "Lucena City, Philippines",
  availability: "Open to OJT · 2026",
};

export const contact = {
  email: "padolinalail4@gmail.com",
  github: "https://github.com/Padolinalj",
  linkedin: "https://www.linkedin.com/in/laila-jane-padolina-47b04544a",
  /** Your CV (curriculum vitae) at /public/Padolina-CV.pdf. Replace the file to update it. */
  resume: "/Padolina-CV.pdf",
};

export const nav = [
  { label: "About", href: "#about" },
  { label: "Work", href: "#work" },
  { label: "Skills", href: "#skills" },
  { label: "Journey", href: "#journey" },
  { label: "Contact", href: "#contact" },
];

export const hero = {
  eyebrow: "Portfolio · Vol. 01",
  scrollHint: "Scroll to explore",
  layers: ["DATABASE", "API", "APP"] as const,
  /* Poster hero (first view) */
  tag: "Developer • Designer",
  hello: "Hello, I’m",
  roleLine: "BSIT Student · Web & Mobile Developer",
  intro:
    "I'm a 4th-year IT student from Lucena City who enjoys building web and mobile apps. Currently looking for an OJT placement where I can learn and contribute.",
  giantWord: "PORTFOLIO",
  cta: "View my work",
  /** CONFIRM these numbers. */
  stats: [
    { value: "4th yr", label: "BSIT student" },
    { value: "3", label: "Featured projects" },
  ],
  sideLabel: "Lucena City, PH — Open to OJT 2026",
  /** Cut-out photo on a transparent background (WebP + PNG fallback, same size). */
  photo: { webp: "/images/hero/lj-cutout.webp", png: "/images/hero/lj-cutout.png", width: 1312, height: 1129 },
};

export const about = {
  heading: "I build apps from the database up.",
  /** Your original photo. After replacing it, run `npm run portrait` to rebuild the 3D wireframe below. */
  portrait: "/images/portrait.png",
  /** Generated from `portrait` by `npm run portrait`: transparent cut-out + depth map for the 3D scan. */
  portrait3d: {
    photo: "/portrait/photo.webp",
    depth: "/portrait/depth.png",
  },
  portraitAlt: "Laila Jane “Lj” Padolina smiling, wearing glasses, a white collared shirt and a navy blazer",
  paragraphs: [
    "I'm Laila Jane Padolina, but you can call me Lj. I'm a 4th-year BS Information Technology student at Manuel S. Enverga University Foundation in Lucena City, majoring in Web and Mobile Application.",
    "For our capstone, my group and I built WashHub PH, a car wash booking system with a mobile app for customers and web portals for shop owners and admins. Working on it taught me how all the parts connect: setting up the database, writing the API, and building the screens people actually use. I'm still learning every day, and right now I'm getting ready for my OJT, where I hope to work on real projects with a real team.",
  ],
  facts: [
    { label: "School", value: "MSEUF — College of Computing and Multimedia Studies" },
    { label: "Program", value: "BS Information Technology, major in Web and Mobile Application" },
    { label: "Years", value: "2023 – 2027" },
    { label: "Based in", value: "Lucena City, PH" },
  ],
  /** The exploded stack (bottom → top). `phrase` must appear word-for-word in paragraphs[1]; it lights up on hover. */
  stack: [
    {
      id: "db",
      code: "L1",
      name: "Database",
      tech: "Where data lives: PostgreSQL on Neon",
      chips: ["PostgreSQL", "Neon"],
      tip: "I design schemas & relations",
      phrase: "setting up the database",
    },
    {
      id: "api",
      code: "L2",
      name: "API",
      tech: "What connects it: Node.js, Express, WebSocket",
      chips: ["Node.js", "Express", "WebSocket"],
      tip: "I write REST & real-time APIs",
      phrase: "writing the API",
    },
    {
      id: "app",
      code: "L3",
      name: "App",
      tech: "What users see: React Native, Expo, web portals",
      chips: ["React Native", "Expo", "Web portals"],
      tip: "I ship the dashboards & mobile apps",
      phrase: "building the screens people actually use",
    },
  ],
  /** The whoami terminal (replaces the facts table). */
  whoami: {
    title: "lj@portfolio: ~",
    command: "whoami",
    rows: [
      { key: "school", value: "MSEUF — College of Computing and Multimedia Studies" },
      { key: "program", value: "BS Information Technology · Web & Mobile Application" },
      { key: "years", value: "2023 – 2027" },
      { key: "based", value: "Lucena City, PH" },
    ],
    status: "preparing for OJT",
  },
};

export const marquee = [
  "JavaScript",
  "TypeScript",
  "PHP",
  "SQL",
  "React Native",
  "Expo",
  "Node.js",
  "Express",
  "Laravel",
  "REST APIs",
  "WebSocket",
  "PostgreSQL",
  "MySQL",
  "Firebase",
  "Leaflet",
  "Git / GitHub",
  "Render",
];

export type Project = {
  slug: string;
  number: string;
  title: string;
  year: string;
  label: string;
  summary: string;
  /** Replace these files in /public/images/projects with real screenshots (keep or update the path). */
  cover: string;
  coverAlt: string;
  accent: "cobalt" | "tangerine" | "ink";
  skills: string[];
  stack: { layer: "Database" | "API" | "App" | "Platform"; items: string[] }[];
  overview: string;
  highlights: string[];
  role: string;
  /** Group members (shown in the case study). Mark yourself with "(Me)". */
  team?: string[];
  links?: { label: string; href: string }[];
};

export const projects: Project[] = [
  {
    slug: "washhub-ph",
    number: "01",
    title: "WashHub PH",
    year: "2026",
    label: "Capstone",
    summary:
      "Our capstone project. Customers can find and book nearby car washes in Lucena City, while shop owners and admins manage bookings through their own web portals.",
    cover: "/images/projects/washhub-ph/cover.webp",
    coverAlt:
      "WashHub PH Owner Portal dashboard in a browser window, next to the customer app on a phone showing a map of carwashes in Lucena",
    accent: "cobalt",
    skills: [
      "JavaScript",
      "React Native",
      "Expo",
      "Node.js",
      "Express",
      "REST APIs",
      "WebSocket",
      "PostgreSQL",
      "SQL",
      "Firebase",
      "Leaflet",
      "Render",
      "Git/GitHub",
    ],
    stack: [
      { layer: "Database", items: ["PostgreSQL (Neon)", "SQL migrations", "Slot rules as DB triggers"] },
      { layer: "API", items: ["Node.js", "Express REST API", "WebSocket live updates", "Firebase Authentication", "Brevo email codes"] },
      { layer: "App", items: ["React Native + Expo customer app", "Owner Portal", "Admin Portal", "Leaflet · MapTiler · OSRM maps"] },
      { layer: "Platform", items: ["Android & iOS (Expo)", "Web portals (React Native Web)", "Hosted on Render"] },
    ],
    overview:
      "WashHub PH helps drivers find a nearby car wash, book a time slot and follow the wash until it's done, while shop owners and administrators run everything else. One Express API on PostgreSQL powers three Expo apps that share code: a customer mobile app, an Owner Portal and an Admin Portal.",
    highlights: [
      "Customer app: carwash map with directions, one-page booking with vehicle-based pricing, and a live status timeline from booking to completed",
      "Owner Portal: accept or decline bookings, assign staff, manage services and staff, chat with customers, and track revenue (app bookings plus walk-ins) with CSV and printable sales reports",
      "Admin Portal: review owner applications and documents, suspend or restore accounts, handle appeals and customer reports, with an activity log",
      "Booking slot limits enforced by PostgreSQL triggers, so two customers can't take the same bay at the same time",
      "Real-time sync: every save is pushed to all open apps over WebSocket",
      "Firebase sign-in with 6-digit email codes sent through Brevo, plus 50+ automated API tests",
    ],
    role: "Capstone project — full-stack development",
    team: ["Ralph Gian Villapando", "Kristine Claire Aurin", "Laila Jane Padolina (Me)"],
    links: [{ label: "GitHub", href: "https://github.com/Padolinalj/Wash-Hub" }],  },
  {
    slug: "lokalit",
    number: "02",
    title: "LokalIT",
    year: "2025",
    label: "Team of 5",
    summary:
      "A barangay document request system where residents can request documents online and track them until they're ready for pickup.",
    cover: "/images/projects/lokalit/cover.webp",
    coverAlt:
      "LokalIT barangay staff dashboard with request charts in a browser window, next to the resident app on a phone choosing a document to request",
    accent: "cobalt",
    skills: ["TypeScript", "React Native", "Expo", "Next.js", "Tailwind CSS", "Supabase", "PostgreSQL", "SQL"],
    stack: [
      { layer: "Database", items: ["PostgreSQL (Supabase)", "Row Level Security", "Business rules in SQL"] },
      { layer: "API", items: ["Supabase Auth", "Supabase Realtime", "Supabase Storage", "Edge Functions (phone login, push)"] },
      {
        layer: "App",
        items: ["React Native + Expo Router resident app", "Next.js + Tailwind staff dashboard", "TanStack Query · Zod", "English / Filipino"],
      },
      { layer: "Platform", items: ["Android APK (EAS Build)", "Vercel (staff dashboard)"] },
    ],
    overview:
      "LokalIT lets residents request a Barangay Clearance, Certificate of Residency or Certificate of Indigency from their phone and follow it in real time until it's ready to claim. Barangay staff review, process and release requests from a web dashboard, and every certificate carries a QR code anyone can scan to check that it's real.",
    highlights: [
      "Five-step request wizard in the resident app: document, purpose, requirements checklist, photo upload and review",
      "Live status tracking with Supabase Realtime, plus in-app and push notifications",
      "Staff Kanban board with drag and drop, where only allowed status moves light up and rejections need a reason",
      "PDF certificates with a QR code and a public page that verifies them, no login needed",
      "Sandbox GCash/Maya payments and pickup-slot booking",
      "Accessible by design: English and Filipino, WCAG AA contrast, reduced-motion support and an in-app usability (SUS) survey",
    ],
    role: "HCI102 team project — frontend development",
    team: ["John Raymell Pabellosa", "Joshua Arevalo", "Ralph Gian Villapando", "Kurt Uzl Alpuerto", "Laila Jane Padolina (Me)"],
    links: [{ label: "GitHub", href: "https://github.com/Padolinalj/LokalIT" }],
  },
  {
    slug: "savebite",
    number: "03",
    title: "SaveBite",
    year: "2025",
    label: "Mini project",
    summary:
      "A mobile app that helps households reduce food waste by tracking expiry dates, sending reminders, suggesting recipes, and letting neighbors share extra food.",
    cover: "/images/projects/savebite/cover.webp",
    coverAlt: "SaveBite mobile app on two phones: the Home screen with an impact summary, and My Pantry listing food with days left",
    accent: "ink",
    skills: ["React Native", "Expo", "JavaScript"],
    stack: [
      { layer: "Database", items: ["Stored on the phone"] },
      { layer: "App", items: ["React Native + Expo"] },
    ],
    overview:
      "SaveBite is a mini project built by a team of three. It keeps a list of the food you have and when it expires, so you can use it, cook it or give it away before it goes bad.",
    highlights: [
      "Pantry list with expiry dates and reminders",
      "Recipe ideas for food that expires soon",
      "Share extra food with neighbours",
    ],
    role: "Team member — mobile app",
    team: ["John Rymell Pabellosa", "Kurt Uzl Alpuerto", "Laila Jane Padolina (Me)"],
    links: [{ label: "GitHub", href: "https://github.com/Padolinalj/SaveBite" }],
  },
];

export type SkillGroup = { layer: string; skills: string[] };

/** Skills grouped by the layer of the stack they live in. Names must match `projects[].skills`. */
export const skillGroups: SkillGroup[] = [
  { layer: "Frontend & Mobile", skills: ["React Native", "Expo", "JavaScript", "TypeScript", "Next.js", "Tailwind CSS", "Leaflet"] },
  { layer: "Backend", skills: ["Node.js", "Express", "Laravel", "PHP", "REST APIs", "WebSocket"] },
  { layer: "Database", skills: ["PostgreSQL", "MySQL", "SQL", "Firebase", "Supabase"] },
  { layer: "Tools", skills: ["Git/GitHub", "Render"] },
];

export const skillsCopy = {
  heading: "Tools I use",
  hint: "Click a skill to see which of my projects used it.",
  noneLabel: "Practising — not in a featured project yet",
};

/** Edit freely. Only add things that really happened. */
export const journey = [
  {
    year: "2023",
    title: "Started BSIT at MSEUF",
    body: "I enrolled at Manuel S. Enverga University Foundation and chose Web and Mobile Application as my major.",
  },
  {
    year: "2024",
    title: "Learning the basics",
    body: "I took classes in programming, databases, and web and mobile development.",
  },
  {
    year: "2025",
    title: "Group projects",
    body: "I built SaveBite with a team of three and worked on the LokalIT frontend with a team of five.",
  },
  {
    year: "2026",
    title: "Capstone and OJT",
    body: "My group and I built WashHub PH for our capstone. I'm also getting ready for my on-the-job training.",
  },
  {
    year: "2027",
    title: "Graduation",
    body: "I plan to finish my degree and start working in web development.",
  },
];

export const certificates = {
  heading: "Certificates",
  intro: "Courses and workshops I’ve completed. Each card opens the official verification page.",
  /** Each item: { title, issuer, year, href, image? } — href is the public verification link,
   *  image is a picture of the certificate in /public/images/certificates. */
  items: [
    {
      title: "AI for Good Workshop",
      issuer: "AI Singapore · supported by Meta",
      year: "2026",
      href: "https://certificates.aisingapore.org/certificate-verification/12D089A17-12D089887-12CF90632/",
      image: "/images/certificates/ai-for-good.webp",
    },
    {
      title: "Advanced Programming in Swift",
      issuer: "Meta · Coursera",
      year: "2026",
      href: "https://www.coursera.org/account/accomplishments/verify/9KLOJXJJXBTD",
      image: "/images/certificates/swift.webp",
    },
    {
      title: "Backend Development and API Creation",
      issuer: "Packt · Coursera",
      year: "2026",
      href: "https://www.coursera.org/account/accomplishments/verify/89CGPRND7B6M",
      image: "/images/certificates/backend-api.webp",
    },
  ] as { title: string; issuer: string; year: string; href: string; image?: string }[],
  /** Link to the full collection (shown under the cards). */
  more: {
    label: "See all my certificates",
    href: "https://drive.google.com/drive/folders/1E_iorlZ79tpIaXJ904dXwpQboZLMyZEe?usp=sharing",
  },
};

export const contactCopy = {
  eyebrow: "Contact",
  headline: "Get in touch",
  body: "I'm open to OJT opportunities and always happy to talk about projects. The fastest way to reach me is by email.",
  copyLabel: "Copy email",
  copiedLabel: "Copied!",
};

export const footer = {
  note: "Designed and built from scratch by Lj.",
  stackNote: "Next.js · Three.js · GSAP",
};
