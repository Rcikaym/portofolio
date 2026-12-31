"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Eraser,
  Ellipse,
  Minus,
  PaintBucket,
  Paintbrush,
  Pencil,
  Pipette,
  SprayCan,
  Square,
  Squircle,
  Type,
  ZoomIn,
  type LucideIcon,
} from "lucide-react";
import { useCamera } from "./use-camera";
import { usePaint } from "./use-paint";
import { compose, layoutCaption } from "./composition";
import { Gallery, usePhotos } from "./gallery";

/* ---------- Camera: on-device webcam viewfinder + snapshots ----------
 * Everything stays in this browser: shots live in memory for the session,
 * nothing is uploaded. The permission prompt appears only after the user
 * presses "Turn on camera". */



type PaintTool = { id: string; label: string; hint: string; Icon: LucideIcon };

const PAINT_TOOLS: PaintTool[] = [
  { id: "pencil", label: "Pencil", hint: "Draws a fine free-form line.", Icon: Pencil },
  { id: "brush", label: "Brush", hint: "Draws with a brush.", Icon: Paintbrush },
  { id: "airbrush", label: "Airbrush", hint: "Draws with an airbrush.", Icon: SprayCan },
  { id: "eraser", label: "Eraser", hint: "Erases back to the live picture.", Icon: Eraser },
  { id: "fill", label: "Fill With Color", hint: "Fills an enclosed area with color.", Icon: PaintBucket },
  { id: "picker", label: "Pick Color", hint: "Picks a color from the drawing layer.", Icon: Pipette },
  { id: "magnifier", label: "Magnifier", hint: "Tap the picture to cycle 1×, 1.5× and 2×.", Icon: ZoomIn },
  { id: "text", label: "Text", hint: "Drag the caption or use the position slider.", Icon: Type },
  { id: "line", label: "Line", hint: "Draws a straight line.", Icon: Minus },
  { id: "rect", label: "Rectangle", hint: "Draws a rectangle.", Icon: Square },
  { id: "ellipse", label: "Ellipse", hint: "Draws an ellipse.", Icon: Ellipse },
  { id: "roundrect", label: "Rounded Rectangle", hint: "Draws a rounded rectangle.", Icon: Squircle },
];

const PAINT_COLORS = [
  "#000000", "#404040", "#7F7F7F", "#BFBFBF", "#880015", "#ED1C24", "#FF7F27",
  "#FFC90E", "#FFF200", "#22B14C", "#00A2E8", "#3F48CC", "#A349A4", "#FFFFFF",
  "#333333", "#666666", "#4C0000", "#990000", "#CC6600", "#808000", "#006600",
  "#003366", "#202060", "#660066", "#F5F4EA", "#E8A33D", "#B5E61D", "#99D9EA",
];

const BRUSH_SIZES = [3, 7, 12];

export function CameraApp({ active }: { active: boolean }) {
  const { video: videoRef, streamRef, generation, ...cam } = useCamera(active);
  const gallery = usePhotos();
  const [format, setFormat] = useState("3:4");
  const [paint, setPaint] = useState(false);
  const [photo, setPhoto] = useState(false);
  const [menu, setMenu] = useState(false);
  const [tool, setTool] = useState("pencil");
  const [fg, setFg] = useState("#000000");
  const [bg, setBg] = useState("#FFFFFF");
  const [background, setBackground] = useState(false);
  const [filled, setFilled] = useState(false);
  const [caption, setCaption] = useState("");
  const [color, setColor] = useState("#FFFFFF");
  const [position, setPosition] = useState(.74);
  const drag = useRef<{ id: number; offset: number } | null>(null);
  const [fontFamily, setFontFamily] = useState("Arial");
  const [fontSize, setFontSize] = useState(18);
  const [fontBold, setFontBold] = useState(false);
  const [fontItalic, setFontItalic] = useState(false);
  const [original, setOriginal] = useState<{
    caption: string; color: string; position: number; fontFamily: string;
    fontSize: number; fontBold: boolean; fontItalic: boolean;
  } | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [mirror, setMirror] = useState({ user: true, environment: false });
  const mirrored = mirror[cam.facing];
  const [brushSize, setBrushSize] = useState(7);
  const [zoom, setZoom] = useState(1);
  const [delay, setDelay] = useState(0);
  const [count, setCount] = useState(0);
  const countdown = useRef<number | undefined>(undefined);

  const captionRef = useRef<HTMLCanvasElement>(null);
  const text = paint && tool === "text";
  const live = cam.live && active;
  const available = live && !cam.pending && !gallery.busy;
  const { drawRef, ...art } = usePaint(live && paint && !photo, tool, brushSize, fg, setFg, filled ? bg : null);
  const { w, h, scale } = art.size;
  const activeTool = PAINT_TOOLS.find(t => t.id === tool)!;
  const layout = useMemo(() => layoutCaption(caption, w, h, position, fontFamily, fontSize,
    fontBold, fontItalic, color), [caption, w, h, position, fontFamily, fontSize, fontBold, fontItalic, color]);
  if (!live && original) setOriginal(null);
  useEffect(() => {
    if (!active || (!photo && !menu)) return;
    function escape(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (menu) setMenu(false);
      else setPhoto(false);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [active, menu, photo]);

  const editing = text && live && !!original;
  const strip = layout ?? (editing ? layoutCaption("Type a caption…", w, h, position,
    fontFamily, fontSize, fontBold, fontItalic, color) : null);
  function edit() {
    setOriginal({ caption, color, position, fontFamily, fontSize, fontBold, fontItalic });
  }
  const done = () => setOriginal(null);
  useEffect(() => {
    if (!original) return;
    function outside(e: PointerEvent) {
      if (!(e.target as Element).closest(".xp-caption-strip, .xp-paint__fonts, .xp-paint__swatches, .xp-ink, .xp-titlebar, .xp-resize")) done();
    }
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [original]);
  useLayoutEffect(() => {
    const c = captionRef.current;
    if (!c || !layout) return;
    const ctx = c.getContext("2d")!;
    ctx.setTransform(c.width / w, 0, 0, c.height / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    layout.render(ctx);
  }, [layout, w, h, scale, paint, live]);

  const cancel = useCallback(() => {
    window.clearTimeout(countdown.current);
    countdown.current = undefined;
    setCount(0);
  }, []);
  useEffect(() => {
    if (!live) return;
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("blur", cancel);
      cancel();
    };
  }, [live, cancel]);

  function capture() {
    const video = videoRef.current;
    if (!available || document.hidden || !video || !streamRef.current?.active) return;
    const frame = compose(video, mirrored, zoom, paint ? drawRef.current : null, layout);
    if (frame) gallery.save(frame);
  }
  const timedCapture = useRef(capture);
  useLayoutEffect(() => { timedCapture.current = capture; });
  function shutter() {
    if (countdown.current !== undefined) return cancel();
    if (!delay) return capture();
    const token = generation.current;
    const deadline = performance.now() + delay * 1000;
    function tick() {
      if (token !== generation.current || document.hidden) return cancel();
      const remaining = deadline - performance.now();
      if (remaining <= 0) {
        cancel();
        timedCapture.current();
        return;
      }
      const seconds = Math.ceil(remaining / 1000);
      setCount(seconds);
      countdown.current = window.setTimeout(tick, remaining - (seconds - 1) * 1000);
    }
    tick();
  }
  const toggleMirror = () => setMirror(m => ({ ...m, [cam.facing]: !m[cam.facing] }));
  const cycleZoom = () => setZoom(z => z === 2 ? 1 : z + .5);
  const changeTool = (id: string) => {
    setPhoto(false);
    if (id === "text" && live) edit();
    else done();
    setTool(id);
    setBackground(false);
    if (id === "magnifier") cycleZoom();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (editing && !e.nativeEvent.isComposing && (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey)))) {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") {
        setCaption(original.caption);
        setPosition(original.position);
        setColor(original.color);
        setFontFamily(original.fontFamily);
        setFontSize(original.fontSize);
        setFontBold(original.fontBold);
        setFontItalic(original.fontItalic);
      }
      done();
      return;
    }
    if (!active || e.altKey || (e.target as HTMLElement).closest("textarea,input,select,dialog,[contenteditable]")) return;
    const key = e.key.toLowerCase();
    if (e.metaKey || e.ctrlKey) {
      if (!paint || (key !== "z" && key !== "y")) return;
      e.preventDefault();
      art.travel(key === "y" || e.shiftKey ? 1 : -1);
    } else if (key === "m") toggleMirror();
  };
  const controls = (
    <div className="xp-cam__toolbar" role="group" aria-label="Camera controls">
      <button className="cmd" disabled={!available && !count} onClick={shutter}>{count ? "Cancel timer" : "Capture"}</button>
      <select aria-label="Capture timer" value={delay} disabled={!!count} onChange={e => setDelay(+e.target.value)}>
        {[0, 3, 5, 10].map(n => <option key={n} value={n}>{n ? n + " sec" : "Timer off"}</option>)}
      </select>
      {(live || cam.pending || cam.starting) && <button className="cmd" onClick={() => { done(); cancel(); cam.stop(); }}>Turn off camera</button>}
      <button className="cmd" onClick={() => { done(); cancel(); setPaint(!paint); }}>{paint ? "Camera mode" : "Paint mode"}</button>
      <div className="xp-camera-settings">
        <select aria-label="Preferred resolution" title="Preferred resolution, if available" value={cam.quality}
          disabled={cam.pending || cam.starting} onChange={e => {
            cancel();
            if (live) void cam.enable(cam.device, +e.target.value);
            else cam.setQuality(+e.target.value);
          }}>
          <option value="480">Standard</option><option value="720">HD</option><option value="1080">Full HD</option>
        </select>
        {cam.devices.length > 1 ? <select aria-label="Switch camera" value={cam.device}
          onChange={e => { cancel(); void cam.enable(e.target.value); }}>
          {cam.devices.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Camera ${i + 1}`}</option>)}
        </select> : <button className="cmd" disabled>{live ? "No other cameras" : "Switch camera"}</button>}
        <button className="cmd" onClick={toggleMirror} aria-label="Toggle mirror" aria-pressed={mirrored} title="Toggle mirror (M)">
          ⇋ {mirrored ? "Mirrored" : "Normal"}
        </button>
        <button className="cmd" onClick={() => setZoom(1)} disabled={zoom === 1} aria-label="Reset zoom">{zoom}×</button>
      </div>
      <div className="xp-camera-info">
        <span role="status">{cam.pending ? "Requesting camera…" : cam.starting ? "Starting camera…" : live ? cam.dimensions : "Camera off"}</span>
        <span title="Only the newest 12 photos are kept until Camera closes." className="xp-cam__count">{gallery.photos.length}/12 · session only</span>
      </div>
      {live && cam.error && <span role="alert">{cam.error}</span>}
      <span className="sr-only" role="status">{gallery.message}</span>
    </div>
  );

  return (
    <>
    <div className="xp-menubar xp-camera-menu">
      <span>File</span><span>Edit</span>
      <div onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false); }}>
        <button aria-expanded={menu} onClick={e => { e.currentTarget.focus(); setMenu(!menu); }}>View</button>
        {menu && <button className="xp-camera-view" aria-pressed={photo}
          onMouseDown={e => e.preventDefault()}
          onClick={() => { done(); setPhoto(!photo); setMenu(false); }}>Photo-ready view</button>}
      </div>
      <span>Image</span><span>Help</span>
      {photo && <button className="xp-camera-exit" aria-label="Exit photo-ready view"
        onClick={() => setPhoto(false)}>Exit</button>}
    </div>
    <div data-format={format} data-photo={photo && live} className={paint ? "xp-paint xp-mode-swap" : "xp-cam xp-mode-swap"} tabIndex={-1} onKeyDown={onKey}>
      <div className="xp-camera-mobile" role="group" aria-label="Mobile camera">
        {["4:3", "3:4", "9:16"].map(value => (
          <button key={value} className="cmd" aria-pressed={format === value}
            onClick={() => { cancel(); setFormat(value); }}>{value === "9:16" ? "Story 9:16" : value}</button>
        ))}
        <button className="cmd" aria-label="Flip camera" disabled={!live || cam.pending}
          onClick={() => { cancel(); void cam.flip(); }}>⇄ Flip</button>
      </div>
      <div className={paint ? "xp-paint__main" : "xp-cam__main"}>
        {paint && (
          <div className="xp-paint__side">
            <div className="xp-paint__tools" role="toolbar" aria-label="Paint toolbox">
              {PAINT_TOOLS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={tool === t.id ? "xp-paint__tool is-active" : "xp-paint__tool"}
                  title={`${t.label} — ${t.hint}`}
                  aria-label={t.label}
                  aria-pressed={tool === t.id}
                  onClick={() => changeTool(t.id)}
                >
                  <t.Icon size={15} strokeWidth={2} aria-hidden="true" />
                </button>
              ))}
            </div>
            <div className="xp-paint__options" role="group" aria-label="Brush size">
              {BRUSH_SIZES.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={brushSize === s ? "xp-paint__size is-active" : "xp-paint__size"}
                  aria-pressed={brushSize === s}
                  aria-label={`Brush size ${s} pixels`}
                  title={`${s}px brush`}
                  onClick={() => setBrushSize(s)}
                >
                  <span style={{ width: Math.min(18, s + 4), height: Math.min(18, s + 4) }} />
                </button>
              ))}
            </div>
          </div>

        )}
        <div className={paint ? "xp-paint__canvaswrap" : "xp-cam__finder"}>
          <video ref={videoRef} className={paint ? "xp-paint__video" : "xp-cam__video"}
            muted playsInline autoPlay aria-label="Camera preview"
            style={{ transform: `scale(${mirrored ? -zoom : zoom}, ${zoom})` }}
            onPlaying={cam.ready} onLoadedData={cam.ready} onResize={cam.ready}
            onError={() => cam.stop("Preview failed. Reconnect the camera and retry.")}
            title={mirrored ? "Mirror is on — double-click for true view" : "Mirror is off — double-click for selfie view"}
            onDoubleClick={paint ? undefined : toggleMirror} />
          {!live && <div className="xp-cam__off" role="status">
            <p className="xp-cam__nosignal">{cam.error ? cam.error.split(". ")[0] : cam.pending ? "Requesting permission…" : cam.starting ? "Starting camera…" : "No signal"}</p>
            {!cam.pending && !cam.starting && <button className="cmd" onClick={() => void cam.enable()}>
              {cam.error ? "Try again" : "Turn on camera"}
            </button>}
            <p className="xp-cam__note">{cam.error ? cam.error.split(". ").slice(1).join(". ") : "Uses your webcam on this device only. Nothing is uploaded."}</p>
          </div>}
          <canvas ref={drawRef} className={live && paint ? "xp-paint__draw is-live" : "xp-paint__draw"}
            style={{ visibility: live && paint ? "visible" : "hidden" }}
            role="img" aria-label={`Drawing layer. ${activeTool.label} selected. ${activeTool.hint}`}
            onPointerDown={e => { e.currentTarget.closest<HTMLElement>(".xp-paint")?.focus({preventScroll:true}); art.down(e); }}
            onPointerMove={e => {
              const r = e.currentTarget.getBoundingClientRect();
              setCursor(`${Math.round(e.clientX - r.left)},${Math.round(e.clientY - r.top)}`);
              art.move(e);
            }}
            onClick={!photo && tool === "magnifier" ? cycleZoom : undefined}
            onPointerLeave={() => setCursor(null)} onPointerUp={art.up}
            onPointerCancel={art.cancelPointer} onLostPointerCapture={art.cancelPointer} />
          {live && paint && layout && <canvas className="xp-paint__caption" ref={captionRef}
            style={{ visibility: editing ? "hidden" : "visible" }} width={Math.round(w * scale)}
            height={Math.round(h * scale)} role="img" aria-label={caption}>{caption}</canvas>}
          {!photo && live && text && strip && <>
            <div className="xp-caption-strip" style={{ top: strip.top, height: strip.bar }}>
              {editing ? <>
                <textarea autoFocus aria-label="Caption" dir="auto" maxLength={240} value={caption}
                  style={{ font: strip.font, lineHeight: `${strip.leading}px`, color }}
                  placeholder="Type a caption…" onChange={e => setCaption(e.target.value)} />
                <div className="xp-caption-drag" aria-hidden="true"
                  onPointerDown={e => {
                    if (!e.isPrimary || e.button !== 0) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    drag.current = { id: e.pointerId, offset: e.clientY - e.currentTarget.getBoundingClientRect().top - strip.bar / 2 };
                  }}
                  onPointerMove={e => {
                    if (drag.current?.id !== e.pointerId) return;
                    const y = e.clientY - e.currentTarget.parentElement!.parentElement!.getBoundingClientRect().top - drag.current.offset;
                    setPosition(Math.min(h - strip.bar / 2, Math.max(strip.bar / 2, y)) / h);
                  }}
                  onLostPointerCapture={() => { drag.current = null; }}>↕</div>
              </> : <button aria-label="Edit caption" onClick={edit} />}
            </div>
            {editing &&
              <div className="xp-paint__fonts" style={{
                top: position >= .5 ? 4 : "auto", bottom: position < .5 ? 4 : "auto",
                maxHeight: Math.max(strip.top, h - strip.top - strip.bar) - 6,
              }} role="toolbar" aria-label="Fonts">
                <p className="xp-paint__fonts-title">
                  <span>Fonts</span>
                  <span role="status">{strip.fit < 1 ? "Tiny print · shorten text" : strip.px < fontSize ? `Fitted to ${strip.px}px` : ""}</span>
                  <button type="button" aria-label="Close fonts toolbar" onClick={done}>
                    ✕
                  </button>
                </p>
                <div className="xp-paint__fonts-row">
                  <label className="sr-only" htmlFor="xp-paint-font">Font</label>
                  <select
                    id="xp-paint-font"
                    value={fontFamily}
                    onChange={(e) => setFontFamily(e.target.value)}
                  >
                    {["Arial", "Tahoma", "Times New Roman", "Courier New"].map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                  <label className="sr-only" htmlFor="xp-paint-fontsize">Font size</label>
                  <select
                    id="xp-paint-fontsize"
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                  >
                    {[8, 10, 12, 14, 18, 24, 36, 48, 72].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={fontBold ? "is-on" : ""}
                    aria-pressed={fontBold}
                    aria-label="Bold"
                    title="Bold"
                    onClick={() => setFontBold((v) => !v)}
                  >
                    B
                  </button>
                  <button
                    type="button"
                    className={fontItalic ? "is-on" : ""}
                    aria-pressed={fontItalic}
                    aria-label="Italic"
                    title="Italic"
                    onClick={() => setFontItalic((v) => !v)}
                  >
                    I
                  </button>
                </div>
                <div className="xp-paint__captionbar">
                  <input type="range" aria-label="Caption position" min={0} max={100}
                    value={Math.round(position * 100)} onChange={e => setPosition(+e.target.value / 100)} />
                  <button aria-label="Reset position" title="Reset position" onClick={() => setPosition(.74)}>Reset</button>
                  <button aria-label="Clear caption" title="Clear caption" onClick={() => setCaption("")}>Clear</button>
                  <button onClick={done}>Done</button>
                </div>
              </div>
            }
          </>}
          {paint && <>
            <span className="xp-paint__handle xp-paint__handle--e" aria-hidden="true" />
            <span className="xp-paint__handle xp-paint__handle--s" aria-hidden="true" />
            <span className="xp-paint__handle xp-paint__handle--se" aria-hidden="true" />
          </>}
          {!!count && <strong className="xp-countdown" role="status">{count}</strong>}
          {gallery.lastCapture > 0 && <div key={gallery.lastCapture} className="xp-flash" />}
        </div>
      </div>
      {controls}
      {paint && <>
        <div className="xp-paint__colors">
          <button className="cmd xp-ink" aria-pressed={background} onClick={() => setBackground(!background)}>
            {background ? "Background" : text ? "Text color" : "Foreground"}
          </button>
          <div className="xp-paint__colorbox" aria-label={`Foreground ${text ? color : fg}, background ${bg}`}>
            <span className="xp-paint__colorbg" style={{ background: bg }} />
            <span className="xp-paint__colorfg" style={{ background: text ? color : fg }} />
          </div>
          <div className="xp-paint__swatches" role="group" aria-label="Color palette">
            {PAINT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className="xp-paint__swatch"
                style={{ background: c }}
                aria-pressed={c === (background ? bg : text ? color : fg).toUpperCase()}
                title={`${c} — click for foreground, right-click for background`}
                aria-label={`Use ${c} as ${background ? "background" : "foreground"} color`}
                onClick={() => background ? setBg(c) : text ? setColor(c) : setFg(c)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setBg(c);
                }}
              />
            ))}
          </div>

          <label><input type="checkbox" checked={filled} onChange={e => setFilled(e.target.checked)} /> Fill shapes with background</label>
          <button className="cmd" disabled={!art.steps.undo} onClick={() => art.travel(-1)}>Undo</button>
          <button className="cmd" disabled={!art.steps.redo} onClick={() => art.travel(1)}>Redo</button>
          <button className="cmd" onClick={art.clear}>Clear drawing</button>
        </div>
        <div className="xp-paint__status">
          <span className="xp-paint__hint">{photo ? "Photo-ready view · Press Esc to exit" : activeTool.hint}</span>
          <span className="xp-paint__coords">{cursor ?? cam.dimensions}</span>
        </div>
      </>}
      <Gallery photos={gallery.photos} remove={gallery.remove} />
    </div>
    </>
  );
}
