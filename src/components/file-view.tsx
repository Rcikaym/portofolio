import { useContext, useId } from "react";
import { CvAction, DesktopLaunch, PortfolioAssets } from "./portfolio-actions";
import { xpIcon } from "./xp/xp-icons";
import Image from "next/image";
import { CopyEmail } from "./copy-email";
import {
  HOME,
  featuredProjects,
  about,
  childrenOf,
  credentials,
  experience,
  findEntry,
  profile,
  projectByFilename,
  projectPath,
  projectRepoLinks,
  projects,
  skillGroups,
  workProjects,
  type Project,
} from "@/lib/content";
import { ProjectSummary, Study } from "./project-study";
import { HelloType } from "@/components/hello-type";
import { headingAnchor } from "@/lib/ide";

// Keep logical outline keys stable across apps. Only DOM ids belong to a
// particular mounted copy of a document (including minimized windows).
function useDocumentAnchor() {
  const scope = useId();
  return (name: string) => ({ id: `${scope}-${name}`, "data-anchor": name });
}

export type FileSkin = "unix" | "ide";

type FileViewProps = {
  path: string;
  onOpen: (path: string) => void;
  skin?: FileSkin;
};

export function FileView({
  path,
  onOpen,
  skin = "unix",
}: FileViewProps) {
  const entry = findEntry(path);
  const name = path.split("/").pop() ?? path;

  if (entry?.kind === "dir") {
    return <DirList path={path} onOpen={onOpen} skin={skin} />;
  }

  if (name === "README.md") {
    return <Readme onOpen={onOpen} skin={skin} />;
  }
  if (name === "about.md") {
    return <About />;
  }
  if (name === "experience.log") {
    return <Experience onOpen={onOpen} />;
  }
  if (name === "skills.txt") {
    return <Skills onOpen={onOpen} />;
  }
  if (name === "contact.sh") {
    return (
      <Contact skin={skin} />
    );
  }
  const project = projectByFilename(name);
  if (project) {
    return <ProjectView project={project} />;
  }
  return (
    <p className="dim">
      {skin === "ide" ? `${name} is empty.` : `cat: ${name}: empty inode`}
    </p>
  );
}

function DirList({
  path,
  onOpen,
  skin,
}: {
  path: string;
  onOpen: (target: string) => void;
  skin: FileSkin;
}) {
  const anchor = useDocumentAnchor();
  const kids = childrenOf(path);
  const name = path.split("/").pop() ?? path;
  const folder = skin === "ide";
  if (path === `${HOME}/work` || path === `${HOME}/projects`) {
    const entries = name === "work" ? workProjects : projects;
    const featured = featuredProjects.filter((project) => entries.includes(project));
    const archive = entries.filter((project) => !project.featured);
    return (
      <article className="doc project-directory">
        <h1>{name === "work" ? "Client Projects" : "Public Projects"}</h1>
        {[featured, archive].map((group, index) => group.length > 0 && (
          <section key={index}>
            <h2>{index === 0 ? "Featured projects" : "Project archive"}</h2>
            {group.map((project) => (
              <div {...anchor(projectPath(project))} key={project.id}>
                <button className="index-link" onClick={() => onOpen(projectPath(project))}>{project.filename}</button>
                <h3>{project.name}</h3>
                <ProjectSummary project={project} open={() => onOpen(projectPath(project))} />
              </div>
            ))}
          </section>
        ))}
      </article>
    );
  }
  return (
    <article className="doc" {...anchor("file")}>
      <h1>{folder ? name : `${name}/`}</h1>
      <ul className="index">
        {kids.map((kid) => (
          <li key={kid.path}>
            <button
              type="button"
              className="index-link"
              onClick={() => onOpen(kid.path)}
            >
              {kid.kind === "dir" && !folder ? `${kid.name}/` : kid.name}
            </button>
            <span className="dim">{kid.kind === "dir" ? "directory" : "file"}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function Readme({
  onOpen,
  skin,
}: {
  onOpen: (path: string) => void;
  skin: FileSkin;
}) {
  const anchor = useDocumentAnchor();
  const launch = useContext(DesktopLaunch);
  const { photo } = useContext(PortfolioAssets);
  const tree = [
    ["about.md", "About Me"], ["skills.txt", "Technical Skills"],
    ["projects", "Public Projects"], ["work", "Client Projects"],
    ["experience.log", "Work Experience"], ["contact.sh", "Contact Me"],
  ];

  return (
    <article className="doc introduction" {...anchor("readme")}>
      <header className="identity">
        <div>
          <HelloType />
          <h1>{profile.fullName}</h1>
          <strong>{profile.headline}</strong>
        </div>
        {(photo || launch) && (
          <Image src={photo ? "/profile.jpg" : xpIcon("user")} unoptimized
            alt="" width={56} height={56} />
        )}
      </header>
      <p>{profile.summary}</p>
      <p className="availability"><strong>{profile.location}</strong> · {profile.availability}</p>
      <div className="portfolio-actions">
        {launch && <button className="portfolio-button career-open" onClick={() => launch("career")}>Career Overview</button>}
        <CvAction />
        <button className="portfolio-button" onClick={() => launch ? launch("iexplore") : onOpen(`${HOME}/projects`)}>View Projects</button>
        <button className="portfolio-button" onClick={() => onOpen(`${HOME}/experience.log`)}>View Experience</button>
        <button className="portfolio-button" onClick={() => onOpen(`${HOME}/contact.sh`)}>Contact Me</button>
      </div>
      <div className="readme-panels">
        <section>
          <h2>Selected achievements</h2>
          <ul>
            <li><b>{experience.length} roles</b> in software and IT support</li>
            <li><b>~80% less time</b> on manual hardware inspection at Kemendikdasmen</li>
            <li><b>855/990</b> TOEIC Listening &amp; Reading</li>
            <li><b>1st place</b> in Bekasi City’s LKS Web Technology competition</li>
            <li><b>BNSP</b> Junior Coder certification</li>
          </ul>
        </section>
        <section>
          <h2>Featured projects</h2>
          {featuredProjects.map((project) => (
            <button className="project-shortcut" key={project.id} onClick={() => onOpen(projectPath(project))}>
              {launch && <Image src={xpIcon("folderClosed")} unoptimized alt="" width={22} height={22} />}
              {project.name}
            </button>
          ))}
        </section>
      </div>
      <nav {...anchor("readme-index")} aria-label="Portfolio files">
        <h2>Quick navigation</h2>
        {tree.map(([file, label]) => (
          <button className="index-link" key={file} title={file} onClick={() => onOpen(`${HOME}/${file}`)}>
            {launch ? label : skin === "unix" && !file.includes(".") ? file + "/" : file}
          </button>
        ))}
      </nav>
    </article>
  );
}

function About() {
  const anchor = useDocumentAnchor();
  const { photo } = useContext(PortfolioAssets);
  const desktop = useContext(DesktopLaunch);
  return (
    <article className="doc" {...anchor("about")}>
      <header className="doc-head">
        <Image
          src={photo ? "/profile.jpg" : desktop ? xpIcon("user") : profile.avatar}
          unoptimized={!!desktop}
          alt=""
          width={72}
          height={72}
          className="avatar"
        />
        <div>
          <h1>{profile.fullName}</h1>
          <p className="dim">
            {profile.role} · {profile.location}
          </p>
        </div>
      </header>
      {about.map((para) => (
        <p key={para}>{para}</p>
      ))}
      <p>
        Public code ships as{" "}
        <a href={profile.github} rel="noreferrer" target="_blank">
          {profile.handle}
        </a>
        . Repos live in <span className="path">~/fadlan/projects</span>. Client
        work is in <span className="path">~/fadlan/work</span>.
      </p>
    </article>
  );
}

function Experience({ onOpen }: { onOpen: (path: string) => void }) {
  const anchor = useDocumentAnchor();
  return (
    <article className="doc" {...anchor("experience")}>
      <h1>Work Experience</h1>
      <ol className="log">
        {experience.map((row) => {
          const linked =
            "workId" in row
              ? [...workProjects, ...projects].find((project) => project.id === row.workId)
              : undefined;
          return (
            <li key={row.title} {...anchor(headingAnchor("job", row.title))}>
              <span className="log-when">{row.when}</span>
              <div>
                <h2>{row.title}</h2>
                <p className="log-org">{row.org}</p>
                <p>{row.detail}</p>
                {linked ? (
                  <p>
                    <button
                      type="button"
                      className="index-link"
                      onClick={() => onOpen(projectPath(linked))}
                    >
                      {linked.name}
                    </button>
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="dim hint" {...anchor("credentials")}>
        Education, certifications and achievements
      </p>
      <ol className="log">
        {credentials.map((row) => (
          <li key={row.title}>
            <span className="log-when">{row.when}</span>
            <div>
              <h2>{row.title}</h2>
              <p className="log-org">{row.org}</p>
              <p>{row.detail}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="dim hint">
        Live profile:{" "}
        <a href={profile.linkedin} rel="noreferrer" target="_blank">
          linkedin.com/in/fadlanhamsyari
        </a>
      </p>
    </article>
  );
}

export function SkillList({ onOpen }: { onOpen?: (path: string) => void }) {
  return skillGroups.map(({ title, items }) => {
    const examples = [...workProjects, ...projects].filter((project) =>
      [project.language, ...project.stack].some((skill) => items.includes(skill)),
    );
    return (
      <section className="skill-group" key={title}>
        <h2>{title}</h2>
        <p>{items.join(" · ")}</p>
        {onOpen && examples.length > 0 && (
          <details>
            <summary>Projects using these skills</summary>
            {examples.map((project) => (
              <button key={project.id} className="project-shortcut" onClick={() => onOpen(projectPath(project))}>
                {project.name} ({items.filter((item) => project.language === item || project.stack.includes(item)).join(", ")})
              </button>
            ))}
          </details>
        )}
      </section>
    );
  });
}

function Skills({ onOpen }: { onOpen: (path: string) => void }) {
  const anchor = useDocumentAnchor();
  return (
    <article className="doc" {...anchor("skills")}>
      <h1>Technical Skills</h1>
      <SkillList onOpen={onOpen} />
    </article>
  );
}

function Contact({
  skin,
}: {
  skin: FileSkin;
}) {
  const anchor = useDocumentAnchor();
  if (skin === "ide") {
    return (
      <article className="doc" {...anchor("contact")}>
        <h1>Contact</h1>
        <dl className="spec">
          <div>
            <dt>name</dt>
            <dd>{profile.fullName}</dd>
          </div>
          <div>
            <dt>email</dt>
            <dd>{profile.email}</dd>
          </div>
          <div>
            <dt>github</dt>
            <dd>
              <a href={profile.github} target="_blank" rel="noreferrer">
                {profile.github.replace("https://", "")}
              </a>
            </dd>
          </div>
          <div>
            <dt>linkedin</dt>
            <dd>
              <a href={profile.linkedin} target="_blank" rel="noreferrer">
                {profile.linkedin.replace("https://", "")}
              </a>
            </dd>
          </div>
        </dl>
        <div className="contact-row">
          <CopyEmail />
          <CvAction />
          <a className="cmd-link" href={`mailto:${profile.email}`}>
            Email
          </a>
          <a
            className="cmd-link"
            href={profile.github}
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
          <a
            className="cmd-link"
            href={profile.linkedin}
            target="_blank"
            rel="noreferrer"
          >
            LinkedIn
          </a>
        </div>
      </article>
    );
  }

  return (
    <article className="doc">
      <h1>contact.sh</h1>
      <pre className="env">
        <code>
          {`#!/usr/bin/env bash
NAME=${profile.fullName}
MAIL=${profile.email}
GH=${profile.github}
LI=${profile.linkedin}
`}
        </code>
      </pre>
      <div className="contact-row">
        <CopyEmail />
          <CvAction />
        <a className="cmd-link" href={`mailto:${profile.email}`}>
          [ mailto ]
        </a>
        <a
          className="cmd-link"
          href={profile.github}
          target="_blank"
          rel="noreferrer"
        >
          [ github ]
        </a>
        <a
          className="cmd-link"
          href={profile.linkedin}
          target="_blank"
          rel="noreferrer"
        >
          [ linkedin ]
        </a>
      </div>
    </article>
  );
}

function ProjectView({ project }: { project: Project }) {
  const anchor = useDocumentAnchor();
  const repos = projectRepoLinks(project);
  return (
    <article className="doc" {...anchor(`project-${project.id}`)}>
      <h1>{project.name}</h1>
      <Study project={project} />
      <dl className="spec" {...anchor(`project-${project.id}-stack`)}>
        <div>
          <dt>language</dt>
          <dd>{project.language}</dd>
        </div>
        <div>
          <dt>stack</dt>
          <dd>{project.stack.join(" · ")}</dd>
        </div>
        {repos.length > 0 ? (
          <div>
            <dt>{repos.length > 1 ? "repos" : "repo"}</dt>
            <dd>
              {repos.map((link, i) => (
                <span key={link.url}>
                  {i > 0 ? <br /> : null}
                  <a href={link.url} target="_blank" rel="noreferrer">
                    {repos.length > 1
                      ? `${link.label} — ${link.url.replace("https://", "")}`
                      : link.url.replace("https://", "")}
                  </a>
                </span>
              ))}
            </dd>
          </div>
        ) : project.availability ? (
          <div>
            <dt>repo</dt>
            <dd>{project.availability}</dd>
          </div>
        ) : null}
        {project.site ? (
          <div>
            <dt>site</dt>
            <dd>
              <a href={project.site} target="_blank" rel="noreferrer">
                {project.site.replace("https://", "")}
              </a>
            </dd>
          </div>
        ) : null}
        {project.demo ? (
          <div>
            <dt>demo</dt>
            <dd>
              <a href={project.demo} target="_blank" rel="noreferrer">
                {project.demo.replace("https://", "")}
              </a>
            </dd>
          </div>
        ) : null}
        {project.note ? (
          <div>
            <dt>note</dt>
            <dd>{project.note}</dd>
          </div>
        ) : null}
      </dl>
    </article>
  );
}
