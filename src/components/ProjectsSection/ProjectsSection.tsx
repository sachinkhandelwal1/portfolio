import { SectionDivider } from "../SectionDivider/SectionDivider";
import { ProjectCard } from "../ProjectCard/ProjectCard";
import { projects } from "../../data/projects";
import "./ProjectsSection.css";

export function ProjectsSection() {
  return (
    <section id="projects" className="projects container" aria-labelledby="projects-heading">
      <SectionDivider index="03" label="PROJECTS" />

      <h2 id="projects-heading" className="visually-hidden">
        Projects
      </h2>

      <div className="projects__list">
        {projects.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </div>
    </section>
  );
}
