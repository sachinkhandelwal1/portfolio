import { SectionDivider } from "../SectionDivider/SectionDivider";
import { educationConfig } from "../../data/siteConfig";
import "./EducationSection.css";

export function EducationSection() {
  return (
    <section id="education" className="education container" aria-labelledby="education-heading">
      <SectionDivider index="02" label="EDUCATION" />

      <h2 id="education-heading" className="visually-hidden">
        Education
      </h2>

      <div className="education__card">
        <div>
          <p className="education__university">{educationConfig.university}</p>
          <p className="education__degree">{educationConfig.degree}</p>
        </div>
        <p className="education__grad">{educationConfig.expectedGraduation}</p>
      </div>
    </section>
  );
}
