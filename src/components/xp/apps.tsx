"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CvAction } from "../portfolio-actions";
import { FileTree } from "@/components/file-tree";
import { ProjectSummary, Study } from "../project-study";
import { FileView } from "@/components/file-view";
import {
  HOME,
  isWorkProject,
  profile,
  projectBySlug,
  projectPath,
  projectRepoLinks,
  projects,
  featuredProjects,
} from "@/lib/content";
import {
  complete,
  parseCommand,
  type ShellAction,
} from "@/lib/shell";
import { xpId } from "./xp-types";
import { xpIcon } from "./xp-icons";
import { displayNameForPath } from "./app-defs";
import { CopyEmail } from "../copy-email";

/* ---------- WordPad: rich document viewer (reuses FileView) ---------- */
function openResolved(raw: string, cwd: string, onOpenFile: (path: string) => void) {
  const res = parseCommand(
    raw.startsWith("cat ") || raw.startsWith("cd ") || raw.startsWith("open ")
      ? raw
      : `open ${raw}`,
    { cwd },
  );
  for (const a of res.actions as ShellAction[]) {
    if (a.type === "open" || a.type === "cwd") {
      onOpenFile(a.path);
      return;
    }
    if (a.type === "href" && typeof window !== "undefined") {
      window.open(a.url, "_blank", "noopener,noreferrer");
    }
  }
}

export function WordPadApp({
  path,
  onOpenFile,
}: {
  path: string;
  onOpenFile: (path: string) => void;
}) {
  const cwd = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : HOME;
  const open = useCallback(
    (raw: string) => openResolved(raw, cwd, onOpenFile),
    [cwd, onOpenFile],
  );
  return (
    <div className="xp-wordpad">
      <div className="xp-wordpad__ruler" aria-hidden="true" />
      <ScrollArea className="xp-wordpad__scroll">
        <div className="xp-wordpad__page">
          <FileView
            path={path}
            skin="ide"
            onOpen={open}
          />
        </div>
      </ScrollArea>
    </div>
  );
}

/* ---------- Log Viewer: monospace log skin + working filter ---------- */
export function LogViewApp({
  path,
  onOpenFile,
}: {
  path: string;
  onOpenFile: (path: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [match, setMatch] = useState<{ shown: number; total: number }>({
    shown: 0,
    total: 0,
  });
  const bodyRef = useRef<HTMLDivElement>(null);
  const cwd = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : HOME;
  const open = useCallback(
    (raw: string) => openResolved(raw, cwd, onOpenFile),
    [cwd, onOpenFile],
  );

  useEffect(() => {
    const root = bodyRef.current;
    if (!root) return;
    const q = query.trim().toLowerCase();
    const items = Array.from(root.querySelectorAll("li"));
    let shown = 0;
    for (const li of items) {
      const hit = !q || (li.textContent ?? "").toLowerCase().includes(q);
      (li as HTMLElement).style.display = hit ? "" : "none";
      if (hit) shown += 1;
    }
    setMatch({ shown, total: items.length });
  }, [query, path]);

  return (
    <div className="xp-logview">
      <div className="xp-logview__bar">
        <span className="xp-logview__file">{displayNameForPath(path)}</span>
        <span className="xp-logview__count" aria-live="polite">
          {query.trim()
            ? `${match.shown} of ${match.total} records`
            : `${match.total} records · read-only`}
        </span>
        <label className="sr-only" htmlFor="xp-log-filter">
          Filter log records
        </label>
        <input
          id="xp-log-filter"
          className="xp-logview__filter"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter…"
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      <ScrollArea className="xp-logview__scroll">
        <div ref={bodyRef} className="xp-logview__body">
          <FileView
            path={path}
            skin="ide"
            onOpen={open}
          />
        </div>
      </ScrollArea>
    </div>
  );
}

/* ---------- Contacts: address-book card + contact.bat console strip ----------
 * Phone icon, Contacts identity; the console echoes the same data the
 * batch file would print. All actions are real. */

const CONTACT_BAT = [
  "C:\\fadlan> contact.bat",
  `name:     ${profile.fullName}`,
  `email:    ${profile.email}`,
  `github:   ${profile.github.replace("https://", "")}`,
  `linkedin: ${profile.linkedin.replace("https://", "")}`,
];

export function ContactApp() {
  return (
    <ScrollArea style={{ height: "100%" }}>
      <div className="xp-shellview">
        <div className="xp-contact__head">
          <Image unoptimized src={xpIcon("contact")} alt="" width={40} height={40} draggable={false} />
          <div>
            <h1>{profile.fullName}</h1>
            <p>contact.bat — address book · {profile.location}</p>
          </div>
        </div>
        <dl className="xp-shellview__card">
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
        <div className="xp-shellview__actions">
          <CvAction />
          <CopyEmail />
          <a className="portfolio-button" href={`mailto:${profile.email}`}>
            Email
          </a>
          <a className="portfolio-button" href={profile.github} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a className="portfolio-button" href={profile.linkedin} target="_blank" rel="noreferrer">
            LinkedIn
          </a>
        </div>
        <pre className="xp-shellview__term" aria-label="contact.bat output">
          <code>{CONTACT_BAT.join("\n")}</code>
        </pre>
      </div>
    </ScrollArea>
  );
}

/* ---------- Explorer: My Computer dir browser (reuses FileTree data) ---------- */
export function ExplorerApp({
  path,
  onOpenFile,
}: {
  path: string;
  onOpenFile: (path: string) => void;
}) {
  const [dir, setDir] = useState(path);
  const open = useCallback(
    (raw: string) => {
      const res = parseCommand(
        raw.startsWith("cat ") || raw.startsWith("cd ") || raw.startsWith("open ")
          ? raw
          : `open ${raw}`,
        { cwd: dir },
      );
      for (const a of res.actions as ShellAction[]) {
        if (a.type === "cwd") {
          setDir(a.path);
          return;
        }
        if (a.type === "open") {
          onOpenFile(a.path);
          return;
        }
        if (a.type === "href" && typeof window !== "undefined") {
          window.open(a.url, "_blank", "noopener,noreferrer");
        }
      }
    },
    [dir, onOpenFile],
  );
  return (
    <div className="xp-explorer">
      <div className="xp-explorer__tree">
        <FileTree openPath={dir} onOpen={open} skin="ide" />
      </div>
      <div className="xp-explorer__main">
        <p className="xp-explorer__path">
          {dir.replace(HOME, "My Computer › fadlan")}
        </p>
        <FileView
          path={dir}
          skin="ide"
          onOpen={open}
        />
      </div>
    </div>
  );
}

/* ---------- Terminal: pure cmd-style console (files open in Notepad) ---------- */
type LogLine = { id: number; kind: string; text: string };

const TERM_COLORS: Record<string, string> = {
  "log-in": "#7fcf7f",
  "log-out": "#c0c0c0",
  "log-err": "#ff6b5e",
  "log-ok": "#7fcf7f",
  "log-dim": "#808080",
};

export function TerminalApp({ onOpenFile }: { onOpenFile: (path: string) => void }) {
  const [cwd, setCwd] = useState(HOME);
  const [input, setInput] = useState("");
  const [log, setLog] = useState<LogLine[]>([
    { id: 0, kind: "log-dim", text: `login: ${profile.user}  pts/0  ${profile.location}` },
    { id: 1, kind: "log-out", text: "type  help  ·  Tab completes" },
  ]);
  const idRef = useRef(2);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const hist = useRef<string[]>([]);
  const histIdx = useRef(-1);

  const push = useCallback((kind: string, lines: string[]) => {
    setLog((prev) => [
      ...prev,
      ...lines.map((text) => ({ id: ++idRef.current, kind, text })),
    ]);
  }, []);

  const run = useCallback(
    (line: string) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      push("log-in", [`${profile.user}@${profile.host}:${cwd === HOME ? "~" : cwd}$ ${trimmed}`]);
      hist.current = [trimmed, ...hist.current.filter((h) => h !== trimmed)];
      histIdx.current = -1;
      const res = parseCommand(trimmed, { cwd });
      for (const a of res.actions) {
        if (a.type === "clear") {
          setLog([]);
          continue;
        }
        if (a.type === "cwd") {
          setCwd(a.path);
          if (a.lines?.length) push("log-out", a.lines);
          continue;
        }
        if (a.type === "open") {
          push("log-ok", [`open  ${a.path}`]);
          onOpenFile(a.path);
          continue;
        }
        if (a.type === "href") {
          push("log-ok", a.lines);
          window.open(a.url, "_blank", "noopener,noreferrer");
          continue;
        }
        const mail = a.lines.find((l) => l.startsWith("MAILTO="));
        if (mail) {
          void Promise.resolve().then(() => navigator.clipboard.writeText(mail.slice(7)))
            .then(() => push("log-ok", ["email copied to clipboard"]))
            .catch(() => push("log-err", ["Clipboard blocked. Select the email address to copy it."]));
        }
        push(
          a.tone === "err" ? "log-err" : a.tone === "ok" ? "log-ok" : a.tone === "dim" ? "log-dim" : "log-out",
          a.lines,
        );
      }
      setInput("");
    },
    [cwd, onOpenFile, push],
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [log]);

  const prompt = `${profile.user}@${profile.host}:${cwd === HOME ? "~" : cwd.replace(HOME, "~")}$`;

  return (
    <div className="xp-term">
      <div className="xp-term__log" role="log">
        {log.map((l) => (
          <p key={l.id} style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: TERM_COLORS[l.kind] ?? "#c0c0c0" }}>
            {l.text}
          </p>
        ))}
        <div ref={endRef} />
      </div>
      <form
        className="xp-term__line"
        onSubmit={(e) => {
          e.preventDefault();
          run(input);
        }}
      >
        <span aria-hidden="true" className="xp-term__prompt">{prompt}</span>
        <label className="sr-only" htmlFor="xp-term-input">Command</label>
        <input
          ref={inputRef}
          id="xp-term-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Tab" && !e.shiftKey && complete(e.currentTarget.value, cwd) !== e.currentTarget.value) {
              e.preventDefault();
              setInput(complete(e.currentTarget.value, cwd));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              const n = Math.min(histIdx.current + 1, hist.current.length - 1);
              if (n >= 0 && hist.current[n]) {
                histIdx.current = n;
                setInput(hist.current[n]);
              }
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              const n = histIdx.current - 1;
              if (n < 0) {
                histIdx.current = -1;
                setInput("");
              } else {
                histIdx.current = n;
                setInput(hist.current[n] ?? "");
              }
            }
          }}
          placeholder="help"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="xp-term__input"
        />
      </form>
    </div>
  );
}

/* ---------- Internet Explorer 6: toolbar + address bar + portal pages ----------
 * Internal history (portal home, project pages) is real navigation; external
 * URLs open in the real browser; unknown addresses get the classic
 * "page cannot be displayed" treatment. */

const IE_HOME = "http://fadlan.portfolio/projects";
const IE_WORK = "http://fadlan.portfolio/work";

type IePage =
  | { url: string; kind: "home" }
  | { url: string; kind: "project"; slug: string }
  | { url: string; kind: "error" };

function ieResolve(raw: string): { page: IePage; external?: string } {
  const url = raw.trim();
  const lower = url.toLowerCase();
  if (/^https?:\/\//.test(lower) && !lower.includes("fadlan.portfolio")) {
    return { page: { url, kind: "error" }, external: url };
  }
  const m = lower
    .replace(/^https?:\/\//, "")
    .replace(/^fadlan\.portfolio\/?/, "")
    .replace(/^\/+/, "");
  if (m === "" || m === "projects" || m === "projects/" || m === "work" || m === "work/") {
    return { page: { url: IE_HOME, kind: "home" } };
  }
  const pm = m.match(/^(projects|work)\/([\w-]+)\/?$/);
  if (pm && projectBySlug(pm[2])) {
    const base = pm[1] === "work" ? IE_WORK : IE_HOME;
    return { page: { url: `${base}/${pm[2]}`, kind: "project", slug: pm[2] } };
  }
  return { page: { url, kind: "error" } };
}

function ieDestination(slug?: string): IePage {
  const project = slug && projectBySlug(slug);
  if (!project) return { kind: "home", url: IE_HOME };
  const url = `${isWorkProject(project) ? IE_WORK : IE_HOME}/${project.slug}`;
  return { kind: "project", slug: project.slug, url };
}

export function IExploreApp({ onOpenFile, slug, visitId, onNavigate }: {
  onOpenFile: (path: string) => void;
  slug?: string;
  visitId: string;
  onNavigate: (slug: string | undefined, visitId: string) => void;
}) {
  const [hist, setHist] = useState(() => {
    const initial = { id: visitId, page: ieDestination(slug) };
    return slug ? [{ id: "home", page: ieDestination() }, initial] : [initial];
  });
  const [idx, setIdx] = useState(slug ? 1 : 0);
  const [draft, setDraft] = useState<string | null>(null);
  const [rev, setRev] = useState(0);
  const { page, id } = hist[idx];

  // A browser traversal selects an exact visit. An explicit desktop launch
  // appends a new destination, even when the current page has no slug either.
  if (visitId !== id) {
    const existing = hist.findIndex((item) => item.id === visitId);
    if (existing >= 0) setIdx(existing);
    else {
      setHist([...hist.slice(0, idx + 1), { id: visitId, page: ieDestination(slug) }]);
      setIdx(idx + 1);
    }
    setDraft(null);
  }

  const go = useCallback(
    (raw: string) => {
      const { page: next, external } = ieResolve(raw);
      if (external) {
        window.open(external, "_blank", "noopener,noreferrer");
        setDraft(null);
        return;
      }
      const visit = xpId("ie");
      setHist((prev) => [...prev.slice(0, idx + 1), { id: visit, page: next }]);
      setIdx(idx + 1);
      onNavigate(next.kind === "project" ? next.slug : undefined, visit);
      setDraft(null);
    },
    [idx, onNavigate],
  );

  const visit = (index: number) => {
    const item = hist[index];
    if (!item) return;
    setDraft(null);
    setIdx(index);
    onNavigate(item.page.kind === "project" ? item.page.slug : undefined, item.id);
  };
  const back = () => visit(idx - 1);
  const fwd = () => visit(idx + 1);
  const refresh = useCallback(() => {
    setDraft(null);
    setRev((r) => r + 1);
  }, []);
  const home = useCallback(() => go(IE_HOME), [go]);

  const openExternal = useCallback((url: string) => {
    window.open(url, "_blank", "noopener,noreferrer");
  }, []);

  return (
    <div className="xp-ie" key={rev}>
      <div className="xp-ie__toolbar" role="toolbar" aria-label="Browser toolbar">
        <button
          type="button"
          className="xp-ie__back"
          disabled={idx <= 0}
          onClick={back}
          aria-label="Back"
          title="Back"
        >
          ➔
        </button>
        <button
          type="button"
          className="xp-ie__nav"
          disabled={idx >= hist.length - 1}
          onClick={fwd}
          aria-label="Forward"
          title="Forward"
        >
          ➔
        </button>
        <button type="button" className="xp-ie__nav" onClick={refresh} aria-label="Refresh" title="Refresh">
          ⟳
        </button>
        <button type="button" className="xp-ie__nav" onClick={home} aria-label="Home" title="Home">
          ⌂
        </button>
      </div>
      <form
        className="xp-ie__addrbar"
        onSubmit={(e) => {
          e.preventDefault();
          go(draft ?? page.url);
        }}
      >
        <label htmlFor="xp-ie-addr">Address</label>
        <input
          id="xp-ie-addr"
          value={draft ?? page.url}
          onChange={(e) => setDraft(e.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
        />
        <button type="submit" className="xp-ie__go">
          <span aria-hidden="true">➔</span> Go
        </button>
      </form>
      <div className="xp-ie__links" aria-label="Links bar">
        <span>Links</span>
        <span aria-hidden="true">»</span>
        <button type="button" onClick={home}>Projects</button>
        <button type="button" onClick={() => openExternal(profile.github)}>GitHub</button>
        <button type="button" onClick={() => openExternal(profile.linkedin)}>LinkedIn</button>
        <a href={`mailto:${profile.email}`}>Email</a>
      </div>
      <ScrollArea key={page.url} className="xp-ie__page">
        {page.kind === "home" ? (
          <IePortal
            onOpen={(slug, section) =>
              go(`${section === "work" ? IE_WORK : IE_HOME}/${slug}`)
            }
          />
        ) : page.kind === "project" ? (
          <IeDetail
            slug={page.slug}
            onBack={back}
            onOpenFile={onOpenFile}
            onExternal={openExternal}
          />
        ) : (
          <IeError url={page.url} onHome={home} />
        )}
      </ScrollArea>
    </div>
  );
}

function IePortal({
  onOpen,
}: {
  onOpen: (slug: string, section: "projects" | "work") => void;
}) {
  return (
    <div className="xp-ie__doc">
      <p className="xp-ie__crumb">fadlan.portfolio › projects</p>
      <h1>Featured projects</h1>
      {[featuredProjects, projects.filter((p) => !p.featured)].map((group, i) => (
        <section key={i}>
          {i === 1 && <h2 className="xp-ie__h2">Project archive</h2>}
          <ul className="xp-ie__cards">
            {group.map((project) => {
              const open = () => onOpen(project.slug, isWorkProject(project) ? "work" : "projects");
              return (
                <li key={project.id}>
                  <button className="xp-ie__title" onClick={open}>{project.name}</button>
                  <ProjectSummary project={project} open={open} />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function IeDetail({
  slug,
  onBack,
  onOpenFile,
  onExternal,
}: {
  slug: string;
  onBack: () => void;
  onOpenFile: (path: string) => void;
  onExternal: (url: string) => void;
}) {
  const project = projectBySlug(slug);
  if (!project) return null;
  const repos = projectRepoLinks(project);
  const work = isWorkProject(project);
  return (
    <div className="xp-ie__doc">
      <p className="xp-ie__crumb">
        <button type="button" className="xp-ie__linklike" onClick={onBack}>
          ‹ projects
        </button>{" "}
        › {project.slug}
      </p>
      {work ? <p className="xp-ie__workbanner">Client work — not a public repo</p> : null}
      <h1>{project.name}</h1>
      <Study project={project} />
      <table className="xp-ie__spec">
        <tbody>
          <tr>
            <th scope="row">language</th>
            <td>{project.language}</td>
          </tr>
          <tr>
            <th scope="row">stack</th>
            <td>{project.stack.join(" · ")}</td>
          </tr>
          {project.availability ? (
            <tr>
              <th scope="row">repo</th>
              <td>{project.availability}</td>
            </tr>
          ) : null}
          {project.note ? (
            <tr>
              <th scope="row">note</th>
              <td>{project.note}</td>
            </tr>
          ) : null}
        </tbody>
      </table>
      <p className="xp-ie__actions">
        <button type="button" onClick={() => onOpenFile(projectPath(project))}>
          Open in WordPad
        </button>
        {repos.map((link) => (
          <button key={link.url} type="button" onClick={() => onExternal(link.url)}>
            {link.label}
          </button>
        ))}
        {project.site ? (
          <button type="button" onClick={() => onExternal(project.site!)}>Site</button>
        ) : null}
        {project.demo ? (
          <button type="button" onClick={() => onExternal(project.demo!)}>Live demo</button>
        ) : null}
      </p>
    </div>
  );
}

function IeError({ url, onHome }: { url: string; onHome: () => void }) {
  return (
    <div className="xp-ie__doc">
      <h1>The page cannot be displayed</h1>
      <p className="xp-ie__lede">
        The address <code>{url}</code> is not on this portfolio. The most likely
        causes: a typo, or a page that sailed with Internet Explorer 6.
      </p>
      <p>
        <button type="button" className="xp-ie__linklike" onClick={onHome}>
          Back to projects
        </button>
      </p>
    </div>
  );
}
