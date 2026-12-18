"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as PaintPointerEvent } from "react";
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
import NextImage from "next/image";

/* ---------- Camera: on-device webcam viewfinder + snapshots ----------
 * Everything stays in this browser: shots live in memory for the session,
 * nothing is uploaded. The permission prompt appears only after the user
 * presses "Turn on camera". */

type FacingMode = "user" | "environment";

type PaintTool = { id: string; label: string; hint: string; Icon: LucideIcon };

const PAINT_TOOLS: PaintTool[] = [
  { id: "pencil", label: "Pencil", hint: "Draws a free-form line one pixel wide.", Icon: Pencil },
  { id: "brush", label: "Brush", hint: "Draws with a brush.", Icon: Paintbrush },
  { id: "airbrush", label: "Airbrush", hint: "Draws with an airbrush.", Icon: SprayCan },
  { id: "eraser", label: "Eraser", hint: "Erases back to the live picture.", Icon: Eraser },
  { id: "fill", label: "Fill With Color", hint: "Fills an enclosed area with color.", Icon: PaintBucket },
  { id: "picker", label: "Pick Color", hint: "Picks a color from the drawing layer.", Icon: Pipette },
  { id: "magnifier", label: "Magnifier", hint: "Zooms the live picture in and out.", Icon: ZoomIn },
  { id: "text", label: "Text", hint: "Adds a caption, burned into captures.", Icon: Type },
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

type DrawPoint = { x: number; y: number };

export function CameraApp() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<"off" | "live" | "denied" | "unsupported">("off");
  const [facing, setFacing] = useState<FacingMode>("user");
  const [shots, setShots] = useState<string[]>([]);
  const [view, setView] = useState<"camera" | "paint">("camera");
  const [tool, setTool] = useState("pencil");
  const [fg, setFg] = useState("#000000");
  const [bg, setBg] = useState("#FFFFFF");
  const [caption, setCaption] = useState("");
  const [fontFamily, setFontFamily] = useState("Arial");
  const [fontSize, setFontSize] = useState(18);
  const [fontBold, setFontBold] = useState(false);
  const [fontItalic, setFontItalic] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [mirrored, setMirrored] = useState(true);
  const [brushSize, setBrushSize] = useState(7);
  const drawRef = useRef<HTMLCanvasElement | null>(null);
  const savedArt = useRef<string | null>(null);
  const snapRef = useRef<HTMLCanvasElement | null>(null);
  const strokeRef = useRef<{
    drawing: boolean;
    lastX: number;
    lastY: number;
    startX: number;
    startY: number;
  }>({ drawing: false, lastX: 0, lastY: 0, startX: 0, startY: 0 });

  // A pending permission request may resolve after closing or switching cameras.
  const request = useRef(0);
  const stop = useCallback(() => {
    request.current += 1;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // Release the camera when the window closes.
  useEffect(() => stop, [stop]);

  const enable = useCallback(
    async (mode: FacingMode) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus("unsupported");
        return;
      }
      stop();
      const token = request.current;
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: mode },
          audio: false,
        });
        if (token !== request.current) {
          s.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = s;
        if (videoRef.current) videoRef.current.srcObject = s;
        setStatus("live");
      } catch {
        if (token === request.current) setStatus("denied");
      }
    },
    [stop],
  );

  // Re-attaches the live stream whenever a video node mounts — the camera
  // and paint views each render their own <video>, only one at a time.
  const attachVideo = useCallback((node: HTMLVideoElement | null) => {
    videoRef.current = node;
    if (node && streamRef.current) node.srcObject = streamRef.current;
  }, []);

  const capture = useCallback(async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    // What-you-see-is-what-you-save: mirror the snapshot too when enabled.
    ctx.save();
    if (mirrored) {
      ctx.translate(c.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, 0, 0);
    ctx.restore();
    // Paint layer on top of the feed (visible canvas, or saved snapshot).
    const art = drawRef.current;
    if (art && art.width > 1 && art.height > 1) {
      ctx.drawImage(art, 0, 0, c.width, c.height);
    } else if (savedArt.current) {
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const im = new Image();
          im.onload = () => resolve(im);
          im.onerror = () => reject(new Error("art load failed"));
          im.src = savedArt.current as string;
        });
        ctx.drawImage(img, 0, 0, c.width, c.height);
      } catch {
        /* art unavailable — ship the bare frame */
      }
    }
    const text = caption.trim();
    if (text) {
      const fs = Math.max(8, fontSize);
      ctx.font = `${fontItalic ? "italic " : ""}${fontBold ? "bold " : ""}${fs}px ${fontFamily}, sans-serif`;
      const pad = Math.round(fs * 0.6);
      const tw = ctx.measureText(text).width;
      const barH = fs + pad * 2;
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, c.height - barH, tw + pad * 2, barH);
      ctx.fillStyle = fg;
      ctx.textBaseline = "top";
      ctx.fillText(text, pad, c.height - barH + pad);
    }
    setShots((prev) => [c.toDataURL("image/png"), ...prev].slice(0, 12));
  }, [caption, fg, fontBold, fontFamily, fontItalic, fontSize, mirrored]);

  const switchCamera = useCallback(() => {
    const next: FacingMode = facing === "user" ? "environment" : "user";
    setFacing(next);
    void enable(next);
  }, [enable, facing]);

  /* Mirror is deliberately discreet: no dedicated button. Toggle by
   * double-clicking the preview/canvas, clicking the dimensions readout,
   * or pressing M while focus is inside this window. */
  const rootRef = useRef<HTMLDivElement | null>(null);
  const toggleMirror = useCallback(() => setMirrored((m) => !m), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() !== "m") return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (!rootRef.current?.contains(document.activeElement)) return;
      e.preventDefault();
      setMirrored((m) => !m);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const focusRoot = useCallback(() => {
    rootRef.current?.focus({ preventScroll: true });
  }, []);

  /* ---------- Paint drawing engine: transparent layer over the feed ---------- */

  const isShapeTool = (id: string) =>
    id === "line" || id === "rect" || id === "ellipse" || id === "roundrect";

  // Sizes the visible drawing canvas to its wrapper (crisp on hidpi),
  // preserving existing strokes across resizes.
  const fitDrawCanvas = (node: HTMLCanvasElement) => {
    const wrap = node.parentElement;
    const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
    const w = wrap?.clientWidth ?? 0;
    const h = wrap?.clientHeight ?? 0;
    if (w < 2 || h < 2) return null;
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    const ctx = node.getContext("2d");
    if (!ctx) return null;
    if (node.width !== bw || node.height !== bh) {
      let prev: HTMLCanvasElement | null = null;
      if (node.width > 0 && node.height > 0) {
        prev = document.createElement("canvas");
        prev.width = node.width;
        prev.height = node.height;
        prev.getContext("2d")?.drawImage(node, 0, 0);
      }
      node.width = bw;
      node.height = bh;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (prev) ctx.drawImage(prev, 0, 0, w, h);
    } else {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    return { ctx, w, h, dpr };
  };

  // Mounted afresh each time Paint mode opens: size it and restore strokes
  // saved when leaving Paint mode.
  const drawAttach = useCallback((node: HTMLCanvasElement | null) => {
    drawRef.current = node;
    if (!node) return;
    fitDrawCanvas(node);
    const saved = savedArt.current;
    if (saved) {
      savedArt.current = null;
      const img = new Image();
      img.onload = () => {
        const fit = fitDrawCanvas(node);
        if (fit) fit.ctx.drawImage(img, 0, 0, fit.w, fit.h);
      };
      img.src = saved;
    }
  }, []);

  const snapshotDraw = () => {
    const node = drawRef.current;
    if (!node || node.width < 2) return;
    let snap = snapRef.current;
    if (!snap) {
      snap = document.createElement("canvas");
      snapRef.current = snap;
    }
    snap.width = node.width;
    snap.height = node.height;
    snap.getContext("2d")?.drawImage(node, 0, 0);
  };

  const restoreDraw = () => {
    const node = drawRef.current;
    const snap = snapRef.current;
    if (!node || !snap || snap.width < 2) return;
    const fit = fitDrawCanvas(node);
    if (!fit) return;
    // Replace the last preview, including pixels that were transparent.
    fit.ctx.clearRect(0, 0, fit.w, fit.h);
    fit.ctx.drawImage(snap, 0, 0, fit.w, fit.h);
  };

  const paintStroke = (
    ctx: CanvasRenderingContext2D,
    color: string,
    width: number,
    composite: GlobalCompositeOperation,
    from: DrawPoint,
    to: DrawPoint,
  ) => {
    ctx.save();
    ctx.globalCompositeOperation = composite;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
  };

  const sprayPaint = (ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) => {
    ctx.save();
    ctx.fillStyle = color;
    const n = 12 + radius * 4;
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * radius;
      ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5, 1.5);
    }
    ctx.restore();
  };

  const paintShape = (ctx: CanvasRenderingContext2D, kind: string, a: DrawPoint, b: DrawPoint) => {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    const w = Math.abs(a.x - b.x);
    const h = Math.abs(a.y - b.y);
    ctx.save();
    ctx.strokeStyle = fg;
    ctx.lineWidth = Math.max(2, brushSize);
    ctx.beginPath();
    if (kind === "line") {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    } else if (kind === "ellipse") {
      ctx.ellipse(x + w / 2, y + h / 2, Math.max(0.5, w / 2), Math.max(0.5, h / 2), 0, 0, Math.PI * 2);
    } else if (kind === "roundrect") {
      const r = Math.min(12, w / 4, h / 4);
      const withRound = ctx as CanvasRenderingContext2D & {
        roundRect?: (x: number, y: number, w: number, h: number, r: number) => void;
      };
      if (typeof withRound.roundRect === "function") withRound.roundRect(x, y, w, h, r);
      else ctx.rect(x, y, w, h);
    } else {
      ctx.rect(x, y, w, h);
    }
    ctx.stroke();
    ctx.restore();
  };

  const floodFill = (
    ctx: CanvasRenderingContext2D,
    bw: number,
    bh: number,
    sx: number,
    sy: number,
    hex: string,
  ) => {
    const img = ctx.getImageData(0, 0, bw, bh);
    const d = img.data;
    const fr = parseInt(hex.slice(1, 3), 16);
    const fgC = parseInt(hex.slice(3, 5), 16);
    const fb = parseInt(hex.slice(5, 7), 16);
    const at = (x: number, y: number) => (y * bw + x) * 4;
    if (sx < 0 || sy < 0 || sx >= bw || sy >= bh) return;
    const si = at(sx, sy);
    const tr = d[si];
    const tg = d[si + 1];
    const tb = d[si + 2];
    const ta = d[si + 3];
    const tol = 48;
    const isTarget = (i: number) =>
      Math.abs(d[i] - tr) <= tol &&
      Math.abs(d[i + 1] - tg) <= tol &&
      Math.abs(d[i + 2] - tb) <= tol &&
      Math.abs(d[i + 3] - ta) <= tol;
    if (Math.abs(tr - fr) <= tol && Math.abs(tg - fgC) <= tol && Math.abs(tb - fb) <= tol && ta > 200) {
      return;
    }
    // Mark pixels when queued. Each pixel is visited at most once, even
    // when several neighbours lead to it on a large transparent canvas.
    const stack = new Uint32Array(bw * bh);
    let size = 0;
    const enqueue = (i: number) => {
      if (!isTarget(i)) return;
      d[i] = fr;
      d[i + 1] = fgC;
      d[i + 2] = fb;
      d[i + 3] = 255;
      stack[size++] = i;
    };
    enqueue(si);
    const stride = bw * 4;
    while (size > 0) {
      const i = stack[--size];
      const column = i % stride;
      if (column > 0) enqueue(i - 4);
      if (column + 4 < stride) enqueue(i + 4);
      if (i >= stride) enqueue(i - stride);
      if (i + stride < d.length) enqueue(i + stride);
    }
    ctx.putImageData(img, 0, 0);
  };

  const pickColor = (ctx: CanvasRenderingContext2D, bw: number, bh: number, sx: number, sy: number) => {
    const x = Math.min(bw - 1, Math.max(0, sx));
    const y = Math.min(bh - 1, Math.max(0, sy));
    const px = ctx.getImageData(x, y, 1, 1).data;
    if (px[3] < 16) return;
    const toHex = (v: number) => v.toString(16).padStart(2, "0");
    setFg(`#${toHex(px[0])}${toHex(px[1])}${toHex(px[2])}`);
  };

  const drawPos = (e: PaintPointerEvent<HTMLCanvasElement>): DrawPoint => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onDrawDown = (e: PaintPointerEvent<HTMLCanvasElement>) => {
    if (!live || e.button !== 0 || tool === "text" || tool === "magnifier") return;
    e.preventDefault();
    const node = drawRef.current;
    if (!node) return;
    const fit = fitDrawCanvas(node);
    if (!fit) return;
    try {
      node.setPointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
    const p = drawPos(e);
    if (tool === "fill") {
      floodFill(
        fit.ctx,
        node.width,
        node.height,
        Math.floor(p.x * fit.dpr),
        Math.floor(p.y * fit.dpr),
        fg,
      );
      return;
    }
    if (tool === "picker") {
      pickColor(
        fit.ctx,
        node.width,
        node.height,
        Math.floor(p.x * fit.dpr),
        Math.floor(p.y * fit.dpr),
      );
      return;
    }
    snapshotDraw();
    strokeRef.current = { drawing: true, lastX: p.x, lastY: p.y, startX: p.x, startY: p.y };
    if (tool === "airbrush") sprayPaint(fit.ctx, p.x, p.y, brushSize, fg);
  };

  const onDrawMove = (e: PaintPointerEvent<HTMLCanvasElement>) => {
    const s = strokeRef.current;
    if (!s.drawing || !live) return;
    e.preventDefault();
    const node = drawRef.current;
    if (!node) return;
    const fit = fitDrawCanvas(node);
    if (!fit) return;
    const p = drawPos(e);
    if (isShapeTool(tool)) {
      restoreDraw();
      paintShape(fit.ctx, tool, { x: s.startX, y: s.startY }, p);
      return;
    }
    if (tool === "airbrush") {
      sprayPaint(fit.ctx, p.x, p.y, brushSize, fg);
      s.lastX = p.x;
      s.lastY = p.y;
      return;
    }
    const width = tool === "eraser" ? brushSize * 2 : tool === "brush" ? brushSize : 2;
    paintStroke(fit.ctx, fg, width, tool === "eraser" ? "destination-out" : "source-over", { x: s.lastX, y: s.lastY }, p);
    s.lastX = p.x;
    s.lastY = p.y;
  };

  const endStroke = (e: PaintPointerEvent<HTMLCanvasElement>) => {
    const s = strokeRef.current;
    if (!s.drawing) return;
    s.drawing = false;
    if (isShapeTool(tool) && live) {
      const node = drawRef.current;
      if (!node) return;
      const fit = fitDrawCanvas(node);
      if (!fit) return;
      const p = drawPos(e);
      restoreDraw();
      paintShape(fit.ctx, tool, { x: s.startX, y: s.startY }, p);
    }
  };

  const clearDrawing = () => {
    const node = drawRef.current;
    if (node) {
      const fit = fitDrawCanvas(node);
      fit?.ctx.clearRect(0, 0, fit.w, fit.h);
    }
    savedArt.current = null;
  };

  // Drawings survive mode switches via a saved snapshot (no remount loss).
  const goPaint = () => setView("paint");
  const goCamera = () => {
    const node = drawRef.current;
    if (node && node.width > 1) {
      try {
        savedArt.current = node.toDataURL("image/png");
      } catch {
        savedArt.current = null;
      }
    }
    setView("camera");
  };

  const live = status === "live";
  const activeTool = PAINT_TOOLS.find((t) => t.id === tool) ?? PAINT_TOOLS[0];
  const zoomed = view === "paint" && tool === "magnifier" && live;
  const camVideoClass = ["xp-cam__video", live ? "" : "is-hidden", mirrored ? "is-mirror" : ""]
    .filter(Boolean)
    .join(" ");
  const paintVideoClass = ["xp-paint__video", zoomed ? "is-zoom" : "", mirrored ? "is-mirror" : ""]
    .filter(Boolean)
    .join(" ");

  const videoEl = (className: string) => (
    <video
      ref={attachVideo}
      className={className}
      autoPlay
      playsInline
      muted
      aria-label="Camera preview"
      title={mirrored ? "Mirror is on — double-click for true view" : "Mirror is off — double-click for selfie view"}
      onDoubleClick={toggleMirror}
      onLoadedMetadata={(e) => {
        const v = e.currentTarget;
        setDims({ w: v.videoWidth, h: v.videoHeight });
      }}
    />
  );

  const offStates = () => (
    <>
      {status === "off" ? (
        <>
          <p className="xp-cam__nosignal">No signal</p>
          <button type="button" className="cmd" onClick={() => void enable(facing)}>
            Turn on camera
          </button>
          <p className="xp-cam__note">
            Uses your webcam on this device only. Nothing is uploaded.
          </p>
        </>
      ) : null}
      {status === "denied" ? (
        <>
          <p className="xp-cam__nosignal">Camera blocked</p>
          <p className="xp-cam__note">
            Access was denied. Allow the camera in the browser prompt,
            then try again.
          </p>
          <button type="button" className="cmd" onClick={() => void enable(facing)}>
            Try again
          </button>
        </>
      ) : null}
      {status === "unsupported" ? (
        <p className="xp-cam__note">This browser can’t access a camera.</p>
      ) : null}
    </>
  );

  const strip = (compact = false) =>
    shots.length > 0 ? (
      <div
        className={compact ? "xp-cam__strip is-compact" : "xp-cam__strip"}
        role="list"
        aria-label="Captured photos"
      >
        {shots.map((src, i) => (
          <figure key={`${i}-${src.slice(-16)}`} className="xp-cam__shot" role="listitem">
            <NextImage unoptimized width={96} height={54} src={src} alt={`Capture ${shots.length - i}`} />
            <figcaption>
              <a href={src} download={`capture-${shots.length - i}.png`}>
                Save
              </a>
              <button
                type="button"
                onClick={() => setShots((prev) => prev.filter((s) => s !== src))}
              >
                Delete
              </button>
            </figcaption>
          </figure>
        ))}
      </div>
    ) : null;

  if (view === "paint") {
    return (
      <div
        className="xp-paint xp-mode-swap"
        ref={rootRef}
        tabIndex={-1}
        onPointerDown={focusRoot}
      >
        <div className="xp-paint__main">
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
                  onClick={() => setTool(t.id)}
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
          <div
            className="xp-paint__canvaswrap"
            onDoubleClick={toggleMirror}
            title={mirrored ? "Mirror is on — double-click for true view" : "Mirror is off — double-click for selfie view"}
          >
            {live
              ? videoEl(paintVideoClass)
              : (
                <div className="xp-cam__off" role="status">
                  {offStates()}
                </div>
              )}
            <canvas
              ref={drawAttach}
              className={live ? "xp-paint__draw is-live" : "xp-paint__draw"}
              role="img"
              aria-label={live
                ? `Drawing layer. ${activeTool.label} selected. ${activeTool.hint}`
                : "Drawing layer. Turn on the camera to draw."}
              onPointerDown={onDrawDown}
              onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setCursor(`${Math.round(e.clientX - r.left)},${Math.round(e.clientY - r.top)}`);
                onDrawMove(e);
              }}
              onPointerLeave={() => setCursor(null)}
              onPointerUp={endStroke}
              onPointerCancel={endStroke}
            />
            {tool === "text" ? (
              <div className="xp-paint__fonts" role="toolbar" aria-label="Fonts">
                <p className="xp-paint__fonts-title">
                  <span>Fonts</span>
                  <button type="button" aria-label="Close fonts toolbar" onClick={() => setTool("pencil")}>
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
              </div>
            ) : null}
            {live && tool === "text" && caption.trim() ? (
              <p
                className="xp-paint__caption"
                style={{
                  color: fg,
                  fontFamily: `${fontFamily}, sans-serif`,
                  fontSize: Math.max(12, Math.min(28, fontSize)),
                  fontWeight: fontBold ? 700 : 400,
                  fontStyle: fontItalic ? "italic" : "normal",
                }}
              >
                {caption.trim()}
              </p>
            ) : null}
            <span className="xp-paint__handle xp-paint__handle--e" aria-hidden="true" />
            <span className="xp-paint__handle xp-paint__handle--s" aria-hidden="true" />
            <span className="xp-paint__handle xp-paint__handle--se" aria-hidden="true" />
          </div>
        </div>
        {tool === "text" ? (
          <div className="xp-paint__captionbar">
            <label htmlFor="xp-paint-caption">Caption</label>
            <input
              id="xp-paint-caption"
              value={caption}
              onChange={(e) => setCaption(e.target.value.slice(0, 80))}
              placeholder="Burned into captures…"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        ) : null}
        <div className="xp-paint__colors">
          <div className="xp-paint__colorbox" aria-label={`Foreground ${fg}, background ${bg}`}>
            <span className="xp-paint__colorbg" style={{ background: bg }} />
            <span className="xp-paint__colorfg" style={{ background: fg }} />
          </div>
          <div className="xp-paint__swatches" role="group" aria-label="Color palette">
            {PAINT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className="xp-paint__swatch"
                style={{ background: c }}
                title={`${c} — click for foreground, right-click for background`}
                aria-label={`Use ${c} as foreground color`}
                onClick={() => setFg(c)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setBg(c);
                }}
              />
            ))}
          </div>
          <div className="xp-paint__capture">
            <button type="button" className="cmd" disabled={!live} onClick={() => void capture()}>
              Capture
            </button>
            <button type="button" className="cmd" disabled={!live} onClick={switchCamera}>
              Switch
            </button>
            <button type="button" className="cmd" onClick={clearDrawing}>
              Clear
            </button>
          </div>
        </div>
        {strip(true)}
          <div className="xp-paint__status">
          <span className="xp-paint__hint">{activeTool.hint}</span>
          <span className="xp-paint__coords" aria-live="polite">
            {cursor ?? (dims ? `${dims.w}×${dims.h}` : "—")}
          </span>
          <button
            type="button"
            className="xp-paint__dims"
            onClick={toggleMirror}
            title={mirrored ? "Mirror is on — click for true view" : "Mirror is off — click for selfie view"}
            aria-label="Toggle mirror"
          >
            ⇋
          </button>
          <button type="button" className="xp-paint__modebtn" onClick={goCamera}>
            Camera mode
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="xp-cam xp-mode-swap"
      ref={rootRef}
      tabIndex={-1}
      onPointerDown={focusRoot}
    >
      <div className="xp-cam__finder">
        {videoEl(camVideoClass)}
        {!live ? (
          <div className="xp-cam__off" role="status">
            {offStates()}
          </div>
        ) : null}
      </div>
      <div className="xp-cam__toolbar" role="toolbar" aria-label="Camera controls">
        <button type="button" className="cmd" disabled={!live} onClick={() => void capture()}>
          Capture
        </button>
        <button type="button" className="cmd" disabled={!live} onClick={switchCamera}>
          Switch camera
        </button>
        <span className="xp-cam__count" aria-live="polite">
          {shots.length === 0
            ? "no photos yet"
            : `${shots.length} photo${shots.length === 1 ? "" : "s"} · session only`}
        </span>
        <button type="button" className="cmd" onClick={goPaint}>
          Paint mode
        </button>
      </div>
      {strip()}
    </div>
  );
}
