import Image from "next/image";
import { projectRepoLinks, type Project } from "@/lib/content";

function PlcDiagram() {
  return (
    <figure className="plc-diagram">
      <figcaption>Machine data and configuration</figcaption>
      <div role="img" aria-label="Siemens S7-200 SMART PLCs connect via Snap7 to Python data acquisition. The Docker stack on a Radxa E24C edge device uses TimescaleDB for machine metrics and a separate event-sourced PostgreSQL store for configuration.">
        <div className="plc-node">Siemens S7-200 SMART PLCs</div>
        <div className="plc-arrow">↓ Snap7</div>
        <div className="plc-edge">
          <b>Radxa E24C · Docker</b>
          <div className="plc-node">Python data acquisition</div>
          <div className="plc-arrow">↓ Machine readings</div>
          <div className="plc-node">TimescaleDB · Time-series metrics</div>
          <div className="plc-config">Separate configuration store</div>
          <div className="plc-node">PostgreSQL · Configuration events</div>
        </div>
      </div>
    </figure>
  );
}

function Screenshot({ image }: { image: NonNullable<Project["screenshots"]>[number] }) {
  return <Image {...image} alt={image.alt} className="study-image" />;
}

export function ProjectSummary({ project, open }: { project: Project; open: () => void }) {
  const cover = project.screenshots?.[0];
  const repos = projectRepoLinks(project);
  return (
    <div className="project-summary">
      {project.type && <p className="project-type">{project.type}</p>}
      {cover && <Screenshot image={cover} />}
      <p>{project.blurb}</p>
      <p className="xp-ie__meta">{project.stack.join(" · ")}</p>
      <div className="project-links">
        <button className="portfolio-button" onClick={open}>{project.featured ? "View Case Study" : "View Project"}</button>
        {project.site && <a href={project.site} target="_blank" rel="noreferrer">Visit Site</a>}
        {project.demo && <a href={project.demo} target="_blank" rel="noreferrer">Live Demo</a>}
        {repos.map(({ url, label }) => (
          <a key={url} href={url} target="_blank" rel="noreferrer">
            Source Code{repos.length > 1 && ` (${label})`}
          </a>
        ))}
      </div>
    </div>
  );
}

export function Study({ project }: { project: Project }) {
  const sections = [
    ["Problem", project.problem],
    ["My role", project.role],
    ["Solution", project.solution],
    ["Key features", project.features],
    ["Technical implementation", project.implementation],
    ["Challenges", project.challenges],
    ["Outcome", project.outcome],
  ] as const;
  return (
    <div className="project-study">
      {(project.type || project.period) && <p className="project-type">{[project.type, project.period].filter(Boolean).join(" · ")}</p>}
      <p>{project.blurb}</p>
      {project.screenshots?.map((image) => <Screenshot key={image.src} image={image} />)}
      {project.video && <a href={project.video} target="_blank" rel="noreferrer">Watch demonstration</a>}
      {project.diagram === "plc-edge" && <PlcDiagram />}
      {sections.map(([label, value]) => value?.length ? (
        <section key={label}>
          <h2>{label}</h2>
          {typeof value === "string" ? <p>{value}</p> : <ul>{value.map((line) => <li key={line}>{line}</li>)}</ul>}
        </section>
      ) : null)}
    </div>
  );
}
