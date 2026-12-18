# Fadlan Hamsyari Priyanto

**Software Engineer | Full-Stack Development & Industrial Automation**

I build web applications, backend systems, and industrial automation software. My work includes a clinical patient portal, a manufacturing execution system, and full-stack web applications.

Bekasi, Indonesia · Open to full-time and freelance opportunities.

[Request CV](mailto:fdlnh12@gmail.com?subject=CV%20request) · [GitHub](https://github.com/Rcikaym) · [LinkedIn](https://www.linkedin.com/in/fadlanhamsyari) · [Contact me](mailto:fdlnh12@gmail.com)

## Selected achievements

- Four professional roles across software development and IT support
- Approximately 80% less manual hardware inspection time at Kemendikdasmen
- TOEIC Listening & Reading 855/990 and BNSP Junior Coder certification
- First place in LKS Web Technology in Bekasi City, followed by participation at the West Java provincial competition

## Featured projects

- [Zavora](https://zavora.life) — clinical patient portal, private client work
- PLC Manufacturing Execution System — Python and Siemens PLCs, private client work
- [NimeList](https://github.com/Rcikaym/NimeList-Frontend) — full-stack catalog
- [Project & Task Management System](https://github.com/Rcikaym/jira-wanna-be-frontend) — Kanban assessment for NodeWave

## Explore the desktop

Open files in WordPad, the Editor, or Terminal. The original files include `about.md`, `experience.log`, `projects/`, `work/`, `skills.txt`, and `contact.sh`.

## Optional files

Add an approved CV to `public/Fadlan-Hamsyari-Priyanto-CV.pdf` and an optional square photograph to `public/profile.jpg`. Rebuild to enable the download and photo. Without the PDF, Request CV opens an email draft.

## Local development

Run `npm ci` and `npm run dev`, then visit [the desktop](http://127.0.0.1:4317).

### Direct links

Append any of these queries to the local address or to the deployed portfolio once updated.

| Destination | Query |
| --- | --- |
| Career Overview | `?view=recruiter` |
| About Me | `?view=about` |
| Work Experience | `?view=experience` |
| Featured projects and archive | `?view=projects` |
| Client Projects | `?view=work` |
| Technical Skills | `?view=skills` |
| Contact Me | `?view=contact` |
| Case study in WordPad | `?project=plc-mes` |
| Case study in Internet Explorer | `?app=iexplore&project=jira-wanna-be` |
| File in Editor | `?app=editor&file=experience.log` |

The desktop keeps windows in memory. The URL identifies the current destination. A reload reopens that destination, while the older `theme`, `session` and `classic` options remain available. The welcome dismissal lasts for the browser session.

### Content and media

Edit `src/lib/content.ts` to update shared career records, skills and projects. The optional numeric `featured` field sets display order. The project slug is the stable URL identifier. Files in `work/` represent private clients. Only publish approved information.

No project screenshots or demo videos were supplied. To add approved media, place sanitized screenshots under `public/projects/<slug>/`. Set `screenshots` on the project to an array of objects with `src` (starting with `/projects/`), `alt`, `width` and `height`. The first image becomes the listing cover. Set `video` to an approved demonstration URL. The PLC diagram is rendered from text in `src/components/project-study.tsx`. Keep patient data, internal addresses and private repository links out of public files.

The [Task Management demo](https://jira-wanna-be-frontend.vercel.app) requires sign-in. An approved walkthrough video, sanitized screenshots or a safe read-only demo with sample data would let recruiters review the Kanban workflow without an account.

### Camera and Paint

Paint adds a transparent drawing layer to the live camera preview. The white page shown while the camera is off is a waiting screen. Turn on the camera to draw or capture. The color picker samples painted pixels. Switching between Camera and Paint keeps the drawing. Capture combines the video, drawing and caption into a PNG. Save any photos you want to keep before minimizing or closing Camera, which releases the stream and clears the in-memory session.

### Verification

With Node.js 22 or 24 and npm installed, run these commands from the repository root.

```sh
npm ci
npm run lint
npx tsc --noEmit
npm run check
npm run build
npm start
```

In a separate terminal, run `python tests/desktop.py` with Python Playwright and Chromium installed. For example, in a virtual environment run `python -m pip install playwright` and `python -m playwright install chromium`. The tests use Chromium’s synthetic camera stream and simulate a permission denial. They generate an A4 printout in memory and check its text when Poppler’s `pdftotext` is available. Set `SCREENSHOTS` to a destination directory to capture the viewport checks and print output. No browser automation package is required by the site.

To check the original overlap manually, open `/?app=editor` at 751 × 854. Toggle Explorer with Ctrl+B or Cmd+B, choose a file, and toggle maximize/restore. Use Ctrl+K or Cmd+K for the command palette. On a focused title bar use Alt+arrows to move and Ctrl+Alt+arrows to resize. Open Career Overview from Start to check printing and email actions.
