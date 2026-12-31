# XP Camera and Paint review

## What changed

| Previously | Now |
| --- | --- |
| The finder cropped the image but export used the entire stream. Zoom changed with the tool. | Export takes the centered source rectangle visible under CSS cover. Mirror and 1×, 1.5× or 2× zoom affect the lens consistently. The PNG keeps the cropped frame's native dimensions even when zoomed. |
| Switching away from Paint could burn invisible edits into a plain photo. | Camera captures just the lens. Paint composites the visible drawing and caption. Switching back restores both. |
| Canvas size could lag the window. Repeated resizing copied previously scaled pixels. | A ResizeObserver follows the drawing area, including fractional sizes. Restores use the last completed layer. Screen coordinates scale with the viewfinder. A change of aspect ratio can move the subject under a drawing. |
| Caption text was single-line, pinned to the bottom and styled differently on export. | Both renderers use the same measured lines, type and full-width translucent strip. The default center is 74% down. Drag with Text selected or use the slider. Reset position returns to 74%. Clear caption is independent of drawing history. |
| Switching alternated facing modes and stopped the previous stream before requesting another. | After permission, labeled inputs are selectable by ID. Acquisition failures retain a working stream. A generation counter rejects late responses. Quality preferences use ideal constraints. The actual dimensions come from the video. |
| Minimizing destroyed the session. Identical frames could be deleted together. | Camera state survives minimization. The gallery tracks individual PNG blobs by ID, revokes URLs on removal, eviction and close, and offers preview, navigation, save and delete. |

## Design and limits

- Camera starts only from a user action. No audio track, network transfer of media, persistent storage or sound effect is used. A hidden tab, page exit, loss of active XP window, minimize or explicit stop releases tracks. Returning to the app requires another deliberate start. Closing ends the session.
- Paint is an annotation layer over a live feed. Mirror and zoom leave marks and captions in screen-relative positions. The magnifier and tapping the viewfinder with it selected cycle zoom. The zoom readout resets it. Drawing double clicks cannot flip the video.
- History stores up to 21 completed layer states subject to 24 million total pixels. Large surfaces have fewer undo steps. A backing surface is limited to 12 million pixels. Resize and cancellation discard an unfinished gesture. One press and drag is one operation. Ctrl/Cmd+Z undoes, Shift with that shortcut redoes, and Ctrl+Y also redoes. Text fields retain native editing.
- Captions accept up to 240 UTF-16 units. Select Text while live and type directly on the strip. Drag the left grip or use the position slider. Enter adds a line. Done, closing Fonts, clicking outside or Cmd/Ctrl+Enter commits. Escape restores the previous text, formatting and position. Click a committed strip with Text selected to reopen it. Clear removes the caption and retains style preferences. An empty placeholder never enters the PNG.
- The old docked editor reduced the visible crop. The new Fonts toolbar floats opposite the strip. It can scroll internally on short images. The textarea handles native selection, undo and composition. Native line breaking during input can vary by platform. The committed preview and PNG share canvas measurement and rendering. The selected point on the slider is clamped visually so the whole strip stays in frame.
- A two-line 72px caption previously occupied almost the whole 291 × 657 preview. The renderer wraps long words by grapheme where supported and searches down to 12px (or the smaller preferred size) within 34% of the actual finder height. Extremely dense text scales further as a whole. The toolbar warns about tiny print and the editable field remains scrollable. Shorten dense captions for legibility. Enlarging the finder restores the preferred size when it fits.
- View → Photo-ready view commits edits and removes handles, secondary camera settings and flash without resizing the image. The palette, gallery, timer and shutoff remain available. Exit, Escape or selecting a tool resumes normal use. Escape first dismisses the open menu or photo dialog.
- Long device labels have a bounded selector. Stream size and session count share a column. The two-column toolbox switches to two horizontal rows on narrow windows, with a compact brush grid at 300px and below. Short windows scroll within Camera to reach controls and the gallery.
- The old interval decremented on each callback, allowing late ticks to accumulate. The timer now recomputes the remaining seconds from a monotonic deadline. Browser blur, changing modes, new device or resolution requests, manual cancellation and stream teardown cancel the timer. A blocked main thread can still delay the shutter itself.
- A request that never resolved could previously leave startup pending indefinitely. The request now expires after 20 seconds. A stream without usable frames has a separate 12-second timeout. Both invalidate the session and suggest recovery. Choose a lower preferred resolution before retrying. The original virtual camera stall was not reproduced on hardware.
- An OS can block simultaneous access to two cameras. If switching fails, turn off Camera and retry. Camera names, supported modes and permission handling depend on the browser. A browser permission prompt may outlive the window. Late streams are immediately stopped.

## Test coverage

Run the production build locally with `npm run build` and `npm start`, then run `python tests/desktop.py`. The test runner requires Python Playwright and Chromium. With Playwright WebKit installed, set `TEST_WEBKIT=1` to include its layout checks. The simulated device uses a generated 640 × 480 frame with separate horizontal and vertical gradients and an asymmetric blue marker. Decoded PNG dimensions and pixel values are checked independently of the application renderer.

- Chromium exercises permission errors, retries, one and multiple devices, failed and overlapping switches, disconnection, pending permission on close, quality requests, countdown cancellation, gallery eviction, identical frames and URL cleanup.
- Paint checks include all twelve tools, stationary spray, foreground and shape fill, erasing, clear, undo and redo, pointer cancellation, resize during a shape, maximize and restore, minimizing, caption dragging, text formatting, Unicode wrapping and plain versus painted exports.
- Portrait sizes are 240 × 400, 280 × 568, 291 × 657, 320 × 568, 375 × 667, 390 × 844, 414 × 896, 430 × 932, 751 × 854 and 768 × 1024. Landscape sizes are 568 × 320, 844 × 390 and 932 × 430. Desktop sizes are 1024 × 768, 1280 × 720, 1440 × 900 and 1920 × 1080.

## Results on the feature branch

The local production build passed lint, TypeScript, all seven project checks and the build command. The test input contained only generated imagery. No hardware footage was collected.

| Browser | Scope | Result |
| --- | --- | --- |
| Chromium 156 | Full camera suite, PNG sampling and all 17 sizes at DPR 1, 2 and 3 | Passed |
| WebKitGTK 2.54.3 | GTK WebView with a synthetic stream, multiline caption, 17 layouts at DPR 1 and a decoded gallery thumbnail | Passed |
| Firefox ESR 153.8 | WebDriver BiDi with the same synthetic stream, caption, layout checks and gallery image at DPR 1 | Passed |

The WebKitGTK and Firefox checks used local browser harnesses with the shared media and layout scripts from `tests/camera.py`. The full history, race and pixel suite ran in Chromium. Apple Safari, actual sensor switching, physical touch and stylus hardware, and OS permission sheets still need independent review.

The five-second countdown with an induced 1.45-second main-thread stall reached PNG encoding at 5.005 seconds. The ten-second test reached encoding at 10.003 seconds. These samples measure software timing, not sensor latency. The suite also checks disabled capture, late grants after an accelerated request timeout, rapid on/off while switching, repeated gallery deletion, URL cleanup and empty sessions on reopen. This is bounded stress coverage, not an extended memory profile.

Synthetic Chromium tests compared window, video, drawing and control rectangles across editing and Photo-ready transitions. They exercised 240-unit text, Arabic, CJK, emoji, URLs, the slider, dragging to both extremes, cancellation, re-editing, rapid orientation changes and reduced keyboard space. Separate Chromium probes passed multiline clipboard input, simulated IME composition and 150% visual viewport scaling. Physical keyboards, actual browser menu zoom and platform-specific font fallback merit manual checks. The caption session recorded no browser console warnings. Local Linux harnesses reported missing system bus or audio services.

Visual review used generated gradients at 1280 × 820, 291 × 657, 240 × 400 and 844 × 390. It exposed a wrapped session count and squeezed brush buttons at 240px. Both were corrected and reviewed again.

Additional testing caught a subpixel mismatch with flex sizing, a stale drag target during rotation and a flash triggered by deleting the newest photo. The rendering code now uses fractional bounds, the drag target scales with the overlay, and only a successful new capture triggers feedback. The responsive test waits for the XP frame and the backing canvas to catch up with viewport changes.

## Implementation map

- `src/components/xp/camera.tsx` coordinates Camera and Paint controls, caption positioning, keys and timer.
- `src/components/xp/use-camera.ts` owns permission requests, devices, resolution changes and teardown.
- `src/components/xp/composition.ts` computes the visible video crop and lays out caption lines for both renderers.
- `src/components/xp/use-paint.ts` owns the backing canvas, gesture state, history and drawing operations.
- `src/components/xp/gallery.tsx` manages session photos, the viewer and object URLs.
- `src/components/xp/desktop.tsx`, `src/components/xp/window-frame.tsx` and `src/app/xp.css` provide a larger initial Camera window, active-window state, session retention and responsive XP styling.
- `tests/desktop.py` runs the new `tests/camera.py` checks alongside the existing suite. `.gitignore` excludes Python caches. `README.md` describes the controls and privacy policy.

## Mobile framing and lens checks

The original flexible finder changed shape as tools and gallery items took up space. Mobile now sizes the visible image from the selected ratio and available space. The centered crop drives both the video and PNG. The dark margins are outside the exported image. Choose the format before drawing because changing aspect ratio rescales the artwork.

Flip releases the previous stream before requesting the opposite facing mode on phones that allow only one active lens. If the browser rejects facing mode or returns the wrong camera, the app tries a matching device ID when available. It attempts to restore the previous camera on failure. Device support and site permission still govern access.

Synthetic tests with a 360 × 640 portrait stream produced 360 × 270, 360 × 480 and 360 × 640 PNGs for 4:3, 3:4 and Story. Chromium exercised both modes and WebKitGTK exercised Paint with an exclusive rear camera simulation.

On a physical iPhone in Safari, grant camera access and confirm the preview changes when covering each lens in turn after Flip. Repeat with the device selector. Compare all three crops to downloaded PNGs, including a caption and an edge mark. Rotate the phone, capture again with the gallery open and verify the crop stays stable. Turn the camera off during a switch and check that the privacy indicator clears.

## MacBook Safari review

Use the branch preview with `/?app=camera`. Point the webcam at a nonpersonal test card with distinguishable left and right edges. Do not save or upload photos, record the screen or attach webcam images to a report.

1. Confirm the light stays off until Turn on camera. Deny access, check the recovery message, allow the site in Safari settings and retry. Confirm no microphone prompt.
2. Check the negotiated dimensions for Standard, HD and Full HD. If available, select an external or virtual camera, then unplug it. Check recovery and whether the previous camera remains usable on a failed switch.
3. With a 640 × 480 feed if available, resize Paint near 711 × 610. Mark the card edges, use mirror and each zoom, and compare the in-memory preview of each capture to the finder at shutter time. Check for stretching, incorrect edges and exported controls.
4. Enter “Hai ChatGPT!!!” and a second line. Try a large font, bold and italic. Drag to both edges, adjust by keyboard and reset. Change tools, resize, maximize and restore. Check Undo, Redo and separate clear actions. Confirm plain Camera captures exclude Paint.
5. Try 291 × 657 and 568 × 320 in Responsive Design Mode. Check reachability, scrolling and palette selection. Confirm the 3, 5 and 10 second countdowns and cancellation. Capture identical frames, delete one and check navigation.
6. Minimize during a countdown, switch apps and hide the browser tab. Verify the light turns off and that restoring requires manual activation. Check retained edits and photos. Close and reopen to verify an empty gallery. Close during a permission prompt and confirm no camera remains active after resolving it.

7. While editing, confirm that the finder edges and marks stay fixed. Paste Indonesian, emoji and a URL. Test an IME, text undo, Enter, Cmd+Enter, Escape and reopening by clicking the caption. Try 72px on two lines at 291 × 657. Enlarge the window and check that the selected size returns. Clear, finish and verify a clean capture.
8. Choose View → Photo-ready view. Verify the XP chrome, tools, palette, shutoff and camera indicator remain. Check framing from a phone without saving personal footage. Press Escape to return. Confirm the drawing, caption, gallery, zoom and device settings survived.
9. Try Safari page zoom and a virtual camera at Full HD. If startup stalls, wait for recovery, choose HD and retry. Time the shutter with a stopwatch. Switch away and back during countdown and confirm there is no delayed photo.
