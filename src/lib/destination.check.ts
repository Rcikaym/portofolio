import assert from "node:assert/strict";
import { DEFAULT_FILE, HOME, featuredProjects, projectPath, projectRepoLinks, projects, workProjects } from "./content";
import { describeDestination, destinationFrom } from "./destination";

for (const view of ["about", "experience", "skills", "contact", "projects", "work", "archive", "recruiter", "home"]) {
  const search = `?view=${view}`;
  const target = destinationFrom(search);
  assert.ok(target);
  assert.equal(describeDestination(target).search, search);
}
assert.deepEqual(destinationFrom("?app=editor&file=experience.log"), { app: "editor", path: `${HOME}/experience.log` });
assert.equal(destinationFrom("?app=editor")?.path, DEFAULT_FILE);
for (const invalid of ["?app=editor&file=missing.txt", "?view=constructor", "?project=missing", "?app=bad", "?theme=ide"]) {
  assert.equal(destinationFrom(invalid), null);
}
assert.deepEqual(featuredProjects.map((p) => p.slug), ["zavora", "plc-mes", "nimelist", "jira-wanna-be"]);
for (const project of [...workProjects, ...projects]) {
  for (const app of ["notepad", "editor", "iexplore"] as const) {
    const dest = { app, path: app === "iexplore" ? project.slug : projectPath(project) };
    assert.deepEqual(destinationFrom(describeDestination(dest).search), dest);
  }
}
for (const project of workProjects) assert.deepEqual(projectRepoLinks(project), []);
assert.equal(projectRepoLinks(featuredProjects[3]).length, 2);
console.log("portfolio navigation checks passed");
