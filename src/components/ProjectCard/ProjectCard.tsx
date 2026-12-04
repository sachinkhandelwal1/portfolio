import type { Project } from "../../types";
import { ProjectSlideshow } from "../ProjectSlideshow/ProjectSlideshow";
import { Icon } from "../Icon/Icon";
import "./ProjectCard.css";

interface ProjectCardProps {
  project: Project;
}

export function ProjectCard({ project }: ProjectCardProps) {
  return (
    <article className="project-card">
      <div className="project-card__media">
        <ProjectSlideshow images={project.images} title={project.title} />
      </div>

      <div className="project-card__body">
        <h3 className="project-card__title">{project.title}</h3>

        <ul className="project-card__skills">
          {project.skills.map((skill) => (
            <li key={skill} className="project-card__skill">
              {skill}
            </li>
          ))}
        </ul>

        <p className="project-card__description">{project.description}</p>

        {project.inspirationUrl && (
          <p className="project-card__inspiration">
            Inspired by{" "}
            <a href={project.inspirationUrl} target="_blank" rel="noopener noreferrer">
              this video
            </a>
          </p>
        )}

        <div className="project-card__meta">
          <span className="project-card__years">{project.years}</span>

          {project.githubUrl && (
            <a
              className="project-card__github"
              href={project.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon name="github" size={16} />
              View on GitHub
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
