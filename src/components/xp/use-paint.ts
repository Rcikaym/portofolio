import { useCallback, useLayoutEffect, useRef, useState, type PointerEvent as PaintPointerEvent } from "react";

type DrawPoint = { x: number; y: number };
type Layer = HTMLCanvasElement | null;
type Stroke = { id: number; start: DrawPoint; last: DrawPoint; timer?: number };

export function usePaint(enabled: boolean, tool: string, brushSize: number, fg: string,
  setFg: (color: string) => void, fill: string | null) {
  const drawRef = useRef<HTMLCanvasElement>(null);
  const stroke = useRef<Stroke | null>(null);
  const history = useRef<{ layers: Layer[]; index: number }>({ layers: [null], index: 0 });
  const [steps, setSteps] = useState({ undo: false, redo: false });
  const [size, setSize] = useState({ w: 0, h: 0, scale: 1 });

  // Always restore from a completed operation, never a previously resized preview.
  const restore = useCallback(() => {
    const c = drawRef.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const layer = history.current.layers[history.current.index];
    ctx.save();
    ctx.resetTransform();
    ctx.clearRect(0, 0, c.width, c.height);
    if (layer) ctx.drawImage(layer, 0, 0, c.width, c.height);
    ctx.restore();
  }, []);

  const cancel = useCallback(() => {
    const s = stroke.current;
    if (!s) return;
    stroke.current = null;
    clearInterval(s.timer);
    const c = drawRef.current;
    if (c?.hasPointerCapture(s.id)) c.releasePointerCapture(s.id);
    restore();
  }, [restore]);

  useLayoutEffect(() => () => cancel(), [enabled, tool, cancel]);
  useLayoutEffect(() => {
    const c = drawRef.current!;
    const fit = () => {
      const w = c.clientWidth, h = c.clientHeight;
      if (!w || !h) return;
      const scale = Math.min(devicePixelRatio || 1, Math.sqrt(12_000_000 / (w * h)));
      const width = Math.round(w * scale), height = Math.round(h * scale);
      if (c.width !== width || c.height !== height) {
        cancel();
        c.width = width;
        c.height = height;
        restore();
      }
      c.getContext("2d")!.setTransform(width / w, 0, 0, height / h, 0, 0);
      setSize(old => old.w === w && old.h === h && old.scale === scale ? old : { w, h, scale });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(c);
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
      cancel();
    };
  }, [restore, cancel]);

  function commit(clear = false) {
    const c = drawRef.current!;
    const h = history.current;
    const layer = clear ? null : document.createElement("canvas");
    if (layer) {
      layer.width = c.width;
      layer.height = c.height;
      layer.getContext("2d")!.drawImage(c, 0, 0);
    }
    h.layers.splice(h.index + 1, Infinity, layer);
    // Limit both count and approximate RGBA memory on high-DPI displays.
    let pixels = 0;
    for (let i = h.layers.length - 1; i >= 0; i--) {
      const l = h.layers[i];
      if (l) pixels += l.width * l.height;
      if (pixels > 24_000_000 || h.layers.length - i > 21) {
        h.layers.splice(0, i + 1);
        break;
      }
    }
    h.index = h.layers.length - 1;
    setSteps({ undo: h.index > 0, redo: false });
    if (clear) restore();
  }

  function travel(delta: number) {
    cancel();
    const h = history.current;
    h.index = Math.max(0, Math.min(h.layers.length - 1, h.index + delta));
    restore();
    setSteps({ undo: h.index > 0, redo: h.index < h.layers.length - 1 });
  }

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
    if (from.x === to.x && from.y === to.y) {
      ctx.arc(to.x, to.y, width / 2, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
      return;
    }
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
    if (fill && kind !== "line") { ctx.fillStyle = fill; ctx.fill(); }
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

  type Event = PaintPointerEvent<HTMLCanvasElement>;
  function point(e: Event) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function draw(p: DrawPoint) {
    const s = stroke.current;
    if (!s) return;
    const ctx = drawRef.current!.getContext("2d")!;
    if (["line", "rect", "ellipse", "roundrect"].includes(tool)) {
      restore();
      paintShape(ctx, tool, s.start, p);
    } else if (tool === "airbrush") {
      sprayPaint(ctx, p.x, p.y, brushSize, fg);
    } else {
      const width = tool === "eraser" ? brushSize * 2 : tool === "brush" ? brushSize : 2;
      paintStroke(ctx, fg, width, tool === "eraser" ? "destination-out" : "source-over", s.last, p);
    }
    s.last = p;
  }

  function down(e: Event) {
    if (!enabled || !e.isPrimary || stroke.current || e.button !== 0 || tool === "text" || tool === "magnifier") return;
    e.preventDefault();
    const c = e.currentTarget;
    const p = point(e);
    const ctx = c.getContext("2d")!;
    const x = Math.floor(p.x * c.width / c.clientWidth), y = Math.floor(p.y * c.height / c.clientHeight);
    if (tool === "picker") return pickColor(ctx, c.width, c.height, x, y);
    if (tool === "fill") {
      floodFill(ctx, c.width, c.height, x, y, fg);
      commit();
      return;
    }
    c.setPointerCapture(e.pointerId);
    const s: Stroke = { id: e.pointerId, last: p, start: p };
    stroke.current = s;
    draw(p);
    if (tool === "airbrush") s.timer = window.setInterval(() => draw(s.last), 45);
  }

  function move(e: Event) {
    if (stroke.current?.id === e.pointerId) draw(point(e));
  }

  function up(e: Event) {
    if (stroke.current?.id !== e.pointerId) return;
    move(e);
    clearInterval(stroke.current.timer);
    stroke.current = null;
    commit();
  }

  return { drawRef, size, steps, travel, down, move, up,
    clear: () => { cancel(); commit(true); },
    cancelPointer: (e: Event) => { if (stroke.current?.id === e.pointerId) cancel(); } };
}
