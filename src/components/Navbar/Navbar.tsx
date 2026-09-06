import { useState } from "react";
import { navLinks, siteConfig } from "../../data/siteConfig";
import { useActiveSection } from "../../hooks/useActiveSection";
import { scrollToSection } from "../../utils/scroll";
import "./Navbar.css";

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const activeId = useActiveSection(navLinks.map((link) => link.sectionId));

  const handleNavigate = (sectionId: string) => {
    setMenuOpen(false);
    scrollToSection(sectionId);
  };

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
          {navLinks.map((link) => (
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
        {navLinks.map((link) => (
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
