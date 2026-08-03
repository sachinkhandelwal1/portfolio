import { SectionDivider } from "../SectionDivider/SectionDivider";
import { ExperienceCard } from "../ExperienceCard/ExperienceCard";
import { experience } from "../../data/experience";
import "./ExperienceSection.css";

export function ExperienceSection() {
  return (
    <section id="experience" className="experience container" aria-labelledby="experience-heading">
      <SectionDivider index="04" label="EXPERIENCE" />

      <h2 id="experience-heading" className="visually-hidden">
        Experience
      </h2>

      <div className="experience__list">
        {experience.map((entry) => (
          <ExperienceCard key={entry.id} entry={entry} />
        ))}
      </div>
    </section>
  );
}
