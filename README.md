# Lj — Portfolio · "The Full Stack, Exploded"

Personal portfolio of **Laila Jane "Lj" Padolina**, Web & Mobile Developer.
Built with Next.js (App Router) · TypeScript · Tailwind CSS v4 · three.js / React Three Fiber · GSAP + ScrollTrigger · Motion · Lenis.

---

## 1. Setup (Windows / PowerShell)

Requires **Node.js 20.9+** (tested on Node 22).

```powershell
npm install
npm run dev        # http://localhost:3000
```

Other scripts:

| Command             | What it does                              |
| ------------------- | ----------------------------------------- |
| `npm run build`     | Production build                          |
| `npm start`         | Serve the production build (after build)  |
| `npm run lint`      | ESLint (fails on any warning)             |
| `npm run typecheck` | TypeScript check                          |

---

## 2. Editing content

**All text lives in one file: [`src/data/content.ts`](src/data/content.ts).**
Name, role, about text, projects, skills, journey, certificates, contact and footer are all there.

Placeholders to replace:

| Placeholder    | Where in `content.ts`   | Example                                   |
| -------------- | ----------------------- | ----------------------------------------- |
| `EMAIL_HERE`   | `contact.email`         | `lj@example.com`                          |
| `GITHUB_URL`   | `contact.github`        | `https://github.com/your-username`        |
| `LINKEDIN_URL` | `contact.linkedin`      | `https://www.linkedin.com/in/your-name`   |
| `SITE_URL`     | `site.url` (or env var) | `https://lj-deseo.vercel.app`             |
| CV             | `public/Padolina-CV.pdf` | replace the file, keep the name (or update `contact.resume`) |

While a value is still a placeholder, the site shows it as plain text instead of a broken link.

- **Certificates**: replace each item in `certificates.items` with `{ title, issuer, year, href }`. Cards with a `href` become links.
- **Skills ↔ projects**: the Skills section highlights projects whose `skills` array has the same name, so keep spellings identical (e.g. `"Git/GitHub"`).
- **Journey**: edit freely. The 2024 entry is a general description, so make it specific or remove it.

---

## 3. Replacing images

| Replace this placeholder                      | With                                    |
| --------------------------------------------- | --------------------------------------- |
| `public/images/portrait.png`                  | Your photo (already added; replace to update) |
| `public/images/projects/washhub-ph/cover.webp` | WashHub PH (real screenshots, done)    |
| `public/images/projects/lokalit/cover.webp`    | LokalIT (real screenshots, done)       |
| `public/images/projects/savebite/cover.webp`   | SaveBite (real screenshots, done)      |

If your file uses a different name or format (e.g. `portrait.jpg`, `washhub-ph.png`), update the matching path in `content.ts` (`about.portrait`, `projects[].cover`).
JPG/PNG/WebP are optimised by Next.js automatically. Recommended sizes: covers **1600×1000**, portrait **800×1000** or larger.
Also update `coverAlt` / `portraitAlt` so they describe the real images.

The favicon (`src/app/icon.svg`), Apple icon and Open Graph image (`src/app/opengraph-image.tsx`) are generated from code, so there's nothing to replace there.

### Swapping the profile photo (3D scan in the hero)

The hero photo is a 3D "scan": a 128×128 plane raised by a depth map of your face, with a cyan scan grid, normal lines, a bounding box and a floor grid. On hover (or tap on phones) it morphs into the flat, full-colour photo.
It uses two files in `public/portrait/`:

| File         | What it is                                               |
| ------------ | -------------------------------------------------------- |
| `photo.webp` | your photo, cut out on a transparent background          |
| `depth.png`  | a greyscale height map (white = closest to the camera)   |

**Recommended: regenerate both from a new photo.**

1. Replace `public/images/portrait.png` with a front-facing head-and-shoulders photo on a plain white or light background.
2. Run:
   ```powershell
   npm install -D playwright-core   # once
   npm run portrait                 # or: npm run portrait -- C:\path\to\photo.jpg
   ```
   This needs Microsoft Edge or Chrome, plus internet to download the public MediaPipe face model. Your photo is processed on your PC and never uploaded.

**Quick swap without the script:** put any image at `public/portrait/photo.webp` (a transparent PNG/WebP looks best; if you change the name or format, update `about.portrait3d.photo` in `content.ts`). Then remove the `about.portrait3d.depth` line in `content.ts`. Without a depth map, the relief comes from the photo's brightness alone.

Code: `src/components/portrait/ScanPortrait.tsx` (frame, hover/tap, fallbacks) and `ScanPortraitScene.tsx` (the three.js scene and the `uProgress` morph shader). With reduced motion turned on, or without WebGL, a plain photo is shown instead.

---

## 4. Deploying on Vercel

1. Push this folder to a GitHub repository:
   ```powershell
   git init
   git add .
   git commit -m "Portfolio"
   git branch -M main
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```
2. Go to <https://vercel.com/new>, import the repository. Vercel auto-detects Next.js, so keep the defaults.
3. Under **Environment Variables**, add `NEXT_PUBLIC_SITE_URL` = your final URL (e.g. `https://lj-deseo.vercel.app`). This feeds the sitemap, robots.txt, canonical URLs and Open Graph tags.
4. Click **Deploy**. Every later `git push` redeploys automatically.

---

## 5. How it's built

```
src/
  app/                 layout (fonts, theme boot script), page, case-study route,
                       sitemap, robots, OG image, icons, 404
  components/
    sections/          Navbar, Hero, About, TechMarquee, Projects, Skills,
                       Journey, Certificates, Contact, Footer
    three/             StackScene (R3F), StackCanvas (lazy loader), StackFallback (SVG)
    ui/                Preloader, Magnetic, RevealHeading, TiltCard,
                       ProjectModal, CaseStudy, CopyEmail, ThemeToggle, …
    providers/         ThemeProvider, SmoothScroll (Lenis ↔ ScrollTrigger)
  lib/                 gsap setup, media-query hooks, useReveal, events, utils
  data/content.ts      ← all editable text
```

**Performance and accessibility notes**
- The 3D scene loads only after the page is idle (dynamic import, `ssr: false`). DPR is capped at 1.5, rendering pauses when it is off-screen (the stack lives in the About section), phones get a lighter material and fewer particles, and an SVG fallback shows without WebGL.
- `prefers-reduced-motion` turns off smooth scroll, scroll animations, the 3D scroll explode, the pinned horizontal scroll and the grain animation. The 3D stack keeps a slow idle spin and the tech marquee a slow drift (with a pause button). All content stays visible.
- The theme defaults to the OS setting, and a toggle remembers your choice. A tiny inline script applies it before first paint, so there's no flash.
- The preloader runs once per browser session.
- Case studies open in a modal with a shared-element transition and get a real URL (`/projects/<slug>`). Each one is also a statically generated page for SEO and direct links.
- The magnetic/tilt effects run only with a mouse. Nothing is hover-only, and tap targets are at least 44px.
