import { DEFAULT_FILE, HOME, findEntry, projectByFilename, projectBySlug, projectPath, profile } from "./content";
import type { XpAppId } from "../components/xp/xp-types";

export type Destination = { app: XpAppId; path?: string };
const files = [
  ["about", "about.md", "About Me"],
  ["experience", "experience.log", "Work Experience"],
  ["skills", "skills.txt", "Technical Skills"],
  ["contact", "contact.sh", "Contact Me"],
  ["work", "work", "Client Projects"],
  ["archive", "projects", "Public Projects"],
] as const;

export function destinationFrom(search: string): Destination | null {
  const params = new URLSearchParams(search);
  const app = params.get("app");
  const view = params.get("view");
  if (params.has("project")) {
    const project = projectBySlug(params.get("project")!);
    if (!project) return null;
    return app === "iexplore" ? { app, path: project.slug } : { app: "notepad", path: projectPath(project) };
  }
  if (app === "editor") {
    const entry = findEntry(params.get("file") ?? DEFAULT_FILE);
    return entry ? { app, path: entry.path } : null;
  }
  if (app === "camera" || app === "terminal" || app === "explorer") return { app };
  if (view === "recruiter") return { app: "career" };
  if (view === "projects") return { app: "iexplore" };
  if (view === "home") return { app: "notepad", path: DEFAULT_FILE };
  const file = files.find(([key]) => key === view);
  return file ? { app: "notepad", path: `${HOME}/${file[1]}` } : null;
}

export function describeDestination(dest?: Destination) {
  const title = `${profile.name} — ${profile.role}`;
  const section = (search: string, name: string) => ({ search, title: `${name} — ${profile.name}` });
  if (!dest) return { search: "?view=desktop", title };
  const { app, path } = dest;
  if (app === "career") return section("?view=recruiter", "Career Overview");
  if (app === "iexplore") {
    const project = path && projectBySlug(path);
    return project ? section(`?app=iexplore&project=${project.slug}`, project.name)
      : section("?view=projects", "Projects");
  }
  if (app === "editor") {
    const file = (path ?? DEFAULT_FILE).replace(`${HOME}/`, "");
    return section(`?app=editor&file=${encodeURIComponent(file)}`, file);
  }
  if (app !== "notepad") return section(`?app=${app}`, app === "explorer" ? "My Computer" : app === "camera" ? "Camera" : "Terminal");
  const file = files.find(([, name]) => path === `${HOME}/${name}`);
  if (file) return section(`?view=${file[0]}`, file[2]);
  const project = projectByFilename(path?.split("/").pop() ?? "");
  if (project) return section(`?project=${project.slug}`, project.name);
  return { search: "?view=home", title };
}
