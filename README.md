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

Open [Camera](https://porto-fadlan.vercel.app/?app=camera) and choose **Turn on camera**. The app requests video only. It processes frames locally, with no upload or persistent photo storage. Resolution settings are preferences. The readout shows the actual stream dimensions. The gallery shows each cropped PNG's dimensions in its preview. Capture immediately or set a 3, 5 or 10 second timer. The gallery keeps the newest 12 photos. Save downloads a PNG to your device.

On phones, choose **4:3** for a wide photo, **3:4** for a portrait (default) or **Story 9:16** for vertical social posts. **Flip** switches between front and rear cameras. The front camera starts mirrored and the rear camera starts unmirrored. Both remember mirror changes during the session. Scroll inside Camera for additional settings and the gallery.

Camera mode captures the visible video alone. Paint mode adds the transparent drawing and caption layers. Turn on the camera to draw. The magnifier cycles through 1×, 1.5× and 2× lens zoom. The artwork remains in viewfinder coordinates. Use the zoom readout to reset and the mirror button or M to flip the video. Select Text to type on the image. Drag the left grip or use the position slider. Done or Cmd/Ctrl+Enter commits, and Escape cancels the edit. View → Photo-ready view hides editing controls until Exit or Escape. Text color starts white and is separate from the drawing foreground. Switch the palette to Background to fill shapes. The picker samples painted pixels. Use Undo and Redo or Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z for drawing history. Clear drawing and Clear caption act separately.

Turning off Camera, minimizing, switching XP apps or hiding the browser tab releases the camera. Restart it manually. The gallery, drawing and caption remain in memory until you close Camera or leave the page. See the [MacBook review checklist](CAMERA-QA.md#macbook-safari-review) before merging.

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

In a separate terminal, run `python tests/desktop.py` with Python Playwright and Chromium installed. For example, in a virtual environment run `python -m pip install playwright` and `python -m playwright install chromium`. Camera checks use Chromium’s synthetic device and generated canvas streams. They test permission and device races, PNG composition, drawing history and 17 viewports at three pixel densities. They generate an A4 printout in memory and check its text when Poppler’s `pdftotext` is available. Set `SCREENSHOTS` to a destination directory to capture the viewport checks and print output. No browser automation package is required by the site.

To check the original overlap manually, open `/?app=editor` at 751 × 854. Toggle Explorer with Ctrl+B or Cmd+B, choose a file, and toggle maximize/restore. Use Ctrl+K or Cmd+K for the command palette. On a focused title bar use Alt+arrows to move and Ctrl+Alt+arrows to resize. Open Career Overview from Start to check printing and email actions.
