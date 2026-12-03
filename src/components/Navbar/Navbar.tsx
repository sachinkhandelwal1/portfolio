import { useMemo, useState } from "react";
import { navLinks, siteConfig } from "../../data/siteConfig";
import { useActiveSection } from "../../hooks/useActiveSection";
import { navigate } from "../../hooks/useHashRoute";
import { scrollToSection } from "../../utils/scroll";
import "./Navbar.css";

interface NavbarProps {
  /** Which page is showing: the one-page portfolio, or the Arcade. */
  view?: "home" | "arcade";
}

export function Navbar({ view = "home" }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const sectionIds = useMemo(() => (view === "home" ? navLinks.map((link) => link.sectionId) : []), [view]);
  const sectionActive = useActiveSection(sectionIds);
  const activeId = view === "arcade" ? "arcade" : sectionActive;

  const handleNavigate = (sectionId: string) => {
    setMenuOpen(false);
    if (sectionId === "arcade") {
      navigate("/arcade");
      return;
    }
    if (view !== "home") {
      // Back to the portfolio page first, then scroll once it has rendered.
      navigate("/");
      setTimeout(() => scrollToSection(sectionId), 60);
      return;
    }
    scrollToSection(sectionId);
  };

  const allLinks = [...navLinks, { label: "Arcade", sectionId: "arcade" }];

  return (
    <header className="navbar">
      <div className="navbar__inner container">
        <a
          href="#information"
          className="navbar__mark"
          onClick={(e) => {
            e.preventDefault();
            handleNavigate("information");
          }}
        >
          <span className="navbar__mark-bracket">{"{"}</span>
          {siteConfig.name}
          <span className="navbar__mark-bracket">{"}"}</span>
        </a>

        <nav className="navbar__links" aria-label="Primary">
          {allLinks.map((link) => (
            <button
              key={link.sectionId}
              type="button"
              className={
                "navbar__link" +
                (activeId === link.sectionId ? " navbar__link--active" : "")
              }
              aria-current={activeId === link.sectionId ? "true" : undefined}
              onClick={() => handleNavigate(link.sectionId)}
            >
              {link.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          className={
            "navbar__toggle" + (menuOpen ? " navbar__toggle--open" : "")
          }
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      <nav
        id="mobile-nav"
        className={
          "navbar__mobile" + (menuOpen ? " navbar__mobile--open" : "")
        }
        aria-label="Primary mobile"
        aria-hidden={!menuOpen}
      >
        {allLinks.map((link) => (
          <button
            key={link.sectionId}
            type="button"
            className={
              "navbar__mobile-link" +
              (activeId === link.sectionId ? " navbar__mobile-link--active" : "")
            }
            onClick={() => handleNavigate(link.sectionId)}
          >
            {link.label}
          </button>
        ))}
      </nav>
    </header>
  );
}
