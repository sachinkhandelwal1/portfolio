import { SectionDivider } from "../SectionDivider/SectionDivider";
import { Icon } from "../Icon/Icon";
import { contactLinks, siteConfig } from "../../data/siteConfig";
import { assetPath } from "../../utils/assetPath";
import "./InformationSection.css";

export function InformationSection() {
  return (
    <section id="information" className="information container" aria-labelledby="information-heading">
      <SectionDivider index="01" label="INFORMATION" />

      <h2 id="information-heading" className="section-heading">
        {siteConfig.tagline}
      </h2>

      <ul className="information__links">
        {contactLinks.map((link) => (
          <li key={link.icon}>
            <a
              className="information__link"
              href={link.icon === "resume" ? assetPath(link.href) : link.href}
              target={link.icon === "resume" ? "_blank" : undefined}
              rel={link.icon === "resume" ? "noopener noreferrer" : undefined}
            >
              <Icon name={link.icon} size={18} className="information__link-icon" />
              <span>{link.label}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
