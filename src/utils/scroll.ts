/** Height of the fixed navbar, in pixels, used to offset scroll targets. */
export const NAVBAR_HEIGHT = 72;

/**
 * Smoothly scrolls to a section by id, accounting for the fixed navbar so
 * the section heading isn't hidden underneath it.
 */
export function scrollToSection(sectionId: string): void {
  const el = document.getElementById(sectionId);
  if (!el) return;

  const top = el.getBoundingClientRect().top + window.scrollY - NAVBAR_HEIGHT;
  window.scrollTo({ top, behavior: "smooth" });
}
