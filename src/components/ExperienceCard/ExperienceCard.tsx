import type { ExperienceEntry } from "../../types";
import { assetPath } from "../../utils/assetPath";
import "./ExperienceCard.css";

interface ExperienceCardProps {
  entry: ExperienceEntry;
}

export function ExperienceCard({ entry }: ExperienceCardProps) {
  return (
    <article className="experience-card">
      <div className="experience-card__logo-col">
        {entry.logo ? (
          <img
            className="experience-card__logo"
            src={assetPath(`images/logos/${entry.logo}`)}
            alt={`${entry.company} logo`}
            loading="lazy"
          />
        ) : (
          <div className="experience-card__logo experience-card__logo--placeholder" aria-hidden="true">
            {entry.company.charAt(0)}
          </div>
        )}
      </div>

      <div className="experience-card__body">
        <div className="experience-card__heading">
          <div>
            <h3 className="experience-card__role">{entry.role}</h3>
            <p className="experience-card__company">{entry.company}</p>
          </div>
          <div className="experience-card__meta">
            <p className="experience-card__dates">{entry.dates}</p>
            <p className="experience-card__location">{entry.location}</p>
          </div>
        </div>

        <ul className="experience-card__bullets">
          {entry.bullets.map((bullet, i) => (
            <li key={i}>{bullet}</li>
          ))}
        </ul>
      </div>
    </article>
  );
}
