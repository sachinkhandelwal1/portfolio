import type { NavLink, ContactLink } from "../types";

/**
 * Central site configuration.
 *
 * Editing this file is the only step required to rebrand the site,
 * restart the countdown, or update top-level contact details.
 */

export const siteConfig = {
  name: "Sachin Khandelwal",
  tagline: "Sachin Khandelwal's Portfolio",

  /**
   * ISO date the countdown timer should treat as day zero.
   * Set this once, on deployment, and leave it — the timer computes
   * `deploymentDate + countdownDurationDays` on every render, and
   * automatically loops every `countdownDurationDays` days from this date
   * forever, so there is nothing else to maintain.
   *
   * Format: "YYYY-MM-DD" (interpreted at local midnight).
   */
  deploymentDate: "2026-07-23",

  /** Length of each countdown cycle, in days. */
  countdownDurationDays: 1000,

  /** Headline shown behind the countdown timer. */
  heroHeadline: "BIG THINGS COMING...",
};

export const navLinks: NavLink[] = [
  { label: "Home", sectionId: "home" },
  { label: "Information", sectionId: "information" },
  { label: "Education", sectionId: "education" },
  { label: "Projects", sectionId: "projects" },
  { label: "Experience", sectionId: "experience" },
];

export const contactLinks: ContactLink[] = [
  { label: "sachinjai.cdn@gmail.com", href: "mailto:sachinjai.cdn@gmail.com", icon: "email" },
  { label: "just email me", href: "sachinjai.cdn@gmail.com", icon: "phone" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/sachin-khandelwal-272667305/", icon: "linkedin" },
  { label: "GitHub", href: "https://github.com/sachinkhandelwal1", icon: "github" },
  { label: "Resume", href: "resume/resume.pdf", icon: "resume" },
];

export const educationConfig = {
  university: "Queen's University",
  degree: "BASc in Electrical Engineering",
  expectedGraduation: "Expected May 2029",
};
