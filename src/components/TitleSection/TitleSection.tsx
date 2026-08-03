import { CountdownTimer } from "../CountdownTimer/CountdownTimer";
import { siteConfig } from "../../data/siteConfig";
import "./TitleSection.css";

export function TitleSection() {
  const startDate = new Date(`${siteConfig.deploymentDate}T00:00:00`);

  return (
    <section id="home" className="title-section" aria-label="Introduction">
      <CountdownTimer startDate={startDate} cycleDays={siteConfig.countdownDurationDays} />
      <h1 className="title-section__headline">{siteConfig.heroHeadline}</h1>
    </section>
  );
}
