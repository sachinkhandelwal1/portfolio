export interface Project {
  /** Unique, URL-safe identifier. Used as the React key and for future deep-linking. */
  id: string;
  title: string;
  /** Short list of skills/technologies used, shown as tags. */
  skills: string[];
  description: string;
  /** e.g. "2024" or "2023–2024" */
  years: string;
  /** Paths relative to /images/projects, in the order they should appear in the slideshow. */
  images: string[];
  /** Optional link to the project's repository. Omit to hide the GitHub link entirely. */
  githubUrl?: string;
  /** Optional link to whatever inspired the project, shown under the description. */
  inspirationUrl?: string;
}

export interface ExperienceEntry {
  id: string;
  company: string;
  role: string;
  /** e.g. "Jun 2023 – Aug 2023" or "Sep 2022 – Present" */
  dates: string;
  location: string;
  bullets: string[];
  /** Path relative to /images/logos. Omit to hide the logo. */
  logo?: string;
}

export interface NavLink {
  label: string;
  sectionId: string;
}

export interface ContactLink {
  label: string;
  href: string;
  /** Icon key rendered by the Icon component. */
  icon: "email" | "phone" | "linkedin" | "github" | "resume";
}

export interface ArcadeGame {
  /** URL-safe id, used in the route: #/arcade/<id> */
  id: string;
  title: string;
  tagline: string;
  description: string;
  skills: string[];
  /** Path under public/ */
  cover: string;
  howTo: string[];
  /** One or two sentences on how the game runs in the browser. */
  tech: string;
  bestOn: string;
  /** Path under public/ for games embedded with an iframe. Omit for built-in games. */
  src?: string;
  /** Shown under the spinner while an iframe game loads. */
  loadingNote?: string;
}
