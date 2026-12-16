import { credentials, experience, featuredProjects, profile, projectPath, skillGroups } from "@/lib/content";
import { CvAction } from "../portfolio-actions";
import { CopyEmail } from "../copy-email";

type Props = { onOpen?: (path: string) => void; onReturn?: () => void };

export function CareerOverview({ onOpen, onReturn }: Props) {
  return (
    <article className="career">
      {onReturn && (
        <div className="career-tools">
          <button className="portfolio-button" onClick={onReturn}>Back to desktop</button>
          <button className="portfolio-button" onClick={() => window.print()}>Print overview</button>
        </div>
      )}
      <header>
        <h1>{profile.fullName}</h1>
        <strong>{profile.headline}</strong>
        <p>{profile.summary}</p>
        <p><b>{profile.location}</b> · {profile.availability}</p>
        <div className="project-links">
          <CvAction />
          <a href={`mailto:${profile.email}`}>{profile.email}</a>
          {onReturn && <CopyEmail />}
          <a href={profile.github} target="_blank" rel="noreferrer">GitHub</a>
          <a href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
        </div>
      </header>
      <h2>Work experience</h2>
      {experience.map((job) => (
        <section key={job.org}>
          <h3>{job.title}</h3>
          <p className="career-org">{job.org}</p>
          <p>{job.detail}</p>
        </section>
      ))}
      <h2>Featured projects</h2>
      {featuredProjects.map((project) => (
        <section key={project.id}>
          <h3>
            {onOpen ? <button onClick={() => onOpen(projectPath(project))}>{project.name}</button>
              : <a href={`/?project=${project.slug}`}>{project.name}</a>}
          </h3>
          <p>{project.blurb}</p>
          <p className="career-org">{project.stack.join(" · ")}</p>
        </section>
      ))}
      <h2>Technical skills</h2>
      {skillGroups.map(({ title, items }) => (
        <p key={title}><b>{title}</b> — {items.join(", ")}</p>
      ))}
      <h2>Education, certifications and achievements</h2>
      {credentials.map((row) => (
        <section key={row.title}>
          <h3>{row.title}</h3>
          <p className="career-org">{row.org}</p>
          <p>{row.detail}</p>
        </section>
      ))}
    </article>
  );
}
