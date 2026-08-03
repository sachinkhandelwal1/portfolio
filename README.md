# Portfolio

A single-page personal portfolio built with React, Vite, and TypeScript.
Minimalist, black/dark-blue-on-white "engineering" aesthetic, fully
responsive, and content-driven by plain data files so you rarely need to
touch component code.

## Project structure

```
public/
  images/
    projects/        PNG screenshots for the Projects section
    logos/            Company/organization logos for the Experience section
  resume/
    resume.pdf         Your résumé, linked from the Information section

src/
  components/          One folder per component, each with its .tsx and .css
    Navbar/            Fixed top navigation with scroll-spy highlighting
    TitleSection/       Hero: "BIG THINGS COMING" + CountdownTimer
    CountdownTimer/      Looping 1000-day countdown, styled as a schematic readout
    InformationSection/  Name, tagline, and contact links
    EducationSection/
    ProjectsSection/     Renders ProjectCard for every entry in data/projects.ts
    ProjectCard/         Title, skills, description, years, GitHub link
    ProjectSlideshow/    Manual image carousel with swipe support
    ImageModal/          Lightbox shown when a project image is clicked
    ExperienceSection/   Renders ExperienceCard for every entry in data/experience.ts
    ExperienceCard/
    SectionDivider/       "// 0N SECTION NAME" divider between sections
    Icon/                 Small inline-SVG icon set (no icon library dependency)
    Footer/
  data/
    siteConfig.ts        Name, tagline, contact links, countdown start date, education
    projects.ts           ← Edit this to add/remove/update projects
    experience.ts          ← Edit this to add/remove/update experience entries
  hooks/
    useCountdown.ts       Countdown/loop math
    useActiveSection.ts    IntersectionObserver-based scroll-spy
  utils/
    scroll.ts              Smooth-scroll-to-section helper
    assetPath.ts            Resolves /public paths correctly under the GitHub Pages base path
  types/
    index.ts                Shared TypeScript interfaces (Project, ExperienceEntry, ...)
```

## Running locally

Requires Node.js 20+.

```bash
npm install
npm run dev
```

This starts a local dev server (typically at `http://localhost:5173`) with
hot reload.

Other scripts:

```bash
npm run build     # Type-check and build for production into dist/
npm run preview   # Serve the production build locally
npm run lint       # Run oxlint
```

## Deploying to GitHub Pages

This repo includes a GitHub Actions workflow
(`.github/workflows/deploy.yml`) that builds and deploys `dist/` to GitHub
Pages automatically on every push to `main`.

One-time setup:

1. In `vite.config.ts`, set `GITHUB_PAGES_REPO_NAME` to match your GitHub
   repository's name (e.g. if your repo is `github.com/you/portfolio`, this
   should be `"portfolio"`). If you're deploying to a user/org site
   (`you.github.io`) or a custom domain instead of a project site, set the
   `base` in `vite.config.ts` to `"/"`.
2. Push this project to a GitHub repository.
3. In the repository's **Settings → Pages**, set **Source** to
   **GitHub Actions**.
4. Push to `main` (or run the workflow manually from the **Actions** tab).
   Your site will be published at `https://<username>.github.io/<repo-name>/`.

You can also build and deploy manually with any static host by running
`npm run build` and uploading the contents of `dist/`.

## Adding a project

Open `src/data/projects.ts` and append an object to the `projects` array:

```ts
{
  id: "my-new-project",              // unique, used as the React key
  title: "My New Project",
  skills: ["TypeScript", "Node.js"],
  description: "A short description of what it does and why it's interesting.",
  years: "2026",
  images: ["my-new-project-1.png", "my-new-project-2.png"],
  githubUrl: "https://github.com/you/my-new-project", // optional — omit to hide the link
}
```

Then drop the referenced PNG files into `public/images/projects/`. No
component code needs to change — the Projects section renders directly from
this array.

## Adding an experience entry

Open `src/data/experience.ts` and append an object to the `experience`
array:

```ts
{
  id: "my-new-role",
  company: "Company Name",
  role: "Job Title",
  dates: "Jun 2026 – Present",
  location: "City, State",
  bullets: [
    "What you did, written as a strong, specific accomplishment.",
    "Another bullet point.",
  ],
  logo: "company-name.png", // optional — omit to show a placeholder initial
}
```

If you include `logo`, add the image file to `public/images/logos/`.

## Replacing images

- **Project screenshots**: replace files in `public/images/projects/`,
  keeping the filenames referenced in `src/data/projects.ts` (or update the
  filenames in that file to match new ones). PNG is recommended per the
  design brief; images are lazy-loaded automatically.
- **Company/org logos**: replace files in `public/images/logos/`.
- **Résumé**: replace `public/resume/resume.pdf` with your own PDF, keeping
  the same filename (or update the `href` for the "Resume" entry in
  `src/data/siteConfig.ts` if you rename it).
- **Favicon**: replace `public/favicon.svg`.

## Updating contact information

Open `src/data/siteConfig.ts` and edit the `contactLinks` array (email,
phone, LinkedIn, GitHub, résumé) and the `siteConfig.name` /
`siteConfig.tagline` fields. Education details live in the same file, under
`educationConfig`.

## The countdown timer

The countdown's start date and cycle length live in
`src/data/siteConfig.ts`:

```ts
export const siteConfig = {
  // ...
  deploymentDate: "2026-07-23",   // set once, on deployment
  countdownDurationDays: 1000,
  // ...
};
```

The timer computes `deploymentDate + countdownDurationDays` as its target,
counts down to it in real time, and automatically restarts the next
1000-day cycle the instant it reaches zero — indefinitely, with no manual
reset. To restart the countdown at any point, just change
`deploymentDate` to a new date; no component code needs to be touched.

## Accessibility notes

- Semantic landmarks (`<header>`, `<main>`, `<section>`, `<footer>`) and a
  logical heading hierarchy throughout.
- All interactive elements (nav links, slideshow arrows/dots, modal
  controls) are real `<button>`/`<a>` elements, reachable and operable by
  keyboard, with visible focus outlines.
- The image lightbox traps focus on open, supports Escape to close and
  arrow keys to navigate, and restores scroll behavior on close.
- `prefers-reduced-motion` is respected — animations and smooth scrolling
  are disabled for users who request it.
