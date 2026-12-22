type Context = CanvasRenderingContext2D;

export function layoutCaption(text: string, width: number, height: number, position: number,
  face: string, size: number, bold: boolean, italic: boolean, color: string) {
  if (!text.trim() || !width || !height) return null;
  const measure = document.createElement("canvas").getContext("2d")!;
  const segments = typeof Intl.Segmenter === "function" ?
    new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  const paragraphs = text.split("\n").map(p => p.split(/(\s+)/));
  const available = Math.max(1, width - 56);

  function wrap(px: number) {
    const font = `${italic ? "italic " : ""}${bold ? "bold " : ""}${px}px "${face}", sans-serif`;
    measure.font = font;
    const lines: string[] = [];
    for (const words of paragraphs) {
      let line = "";
      for (const word of words) {
        if (measure.measureText(line + word).width <= available) {
          line += word;
          continue;
        }
        if (line.trim()) lines.push(line.trimEnd());
        line = "";
        if (!word.trim()) continue;
        const chars = segments ? Array.from(segments.segment(word), s => s.segment) : Array.from(word);
        for (const ch of chars) {
          if (line && measure.measureText(line + ch).width > available) {
            lines.push(line);
            line = "";
          }
          line += ch;
        }
      }
      lines.push(line.trimEnd());
    }
    const leading = px * 1.35;
    return { font, lines, leading, natural: leading * lines.length + 16, px };
  }

  // Reflow before shrinking. Exceptionally dense text stays scrollable in the editor.
  const limit = height * .34;
  let best = wrap(size);
  if (best.natural > limit) {
    let low = Math.min(12, size), high = size - 1;
    best = wrap(low);
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const candidate = wrap(mid);
      if (candidate.natural <= limit) {
        best = candidate;
        low = mid + 1;
      } else high = mid - 1;
    }
  }
  const { font, leading, lines, natural, px } = best;
  const fit = Math.min(1, limit / natural);
  const bar = natural * fit;
  const top = Math.max(0, Math.min(height - bar, position * height - bar / 2));
  function render(ctx: Context) {
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,.58)";
    ctx.fillRect(0, top, width, bar);
    ctx.translate(width / 2, top);
    ctx.scale(fit, fit);
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    lines.forEach((line, i) => ctx.fillText(line, 0, 8 + leading * (i + 0.5), width - 20));
    ctx.restore();
  }
  return { render, top, bar, fit, font, leading, px };
}

// CSS object-fit: cover with a centered transform, expressed in source pixels.
// Zoom affects the lens. Artwork and type stay in viewfinder coordinates.
export function compose(video: HTMLVideoElement, mirror: boolean, zoom: number,
  art: HTMLCanvasElement | null, caption: ReturnType<typeof layoutCaption>) {
  const { width: w, height: h } = video.parentElement!.getBoundingClientRect();
  if (!w || !h || !video.videoWidth || !video.videoHeight || video.readyState < 2) return;
  const ratio = Math.min(video.videoWidth / w, video.videoHeight / h);
  const sw = w * ratio / zoom, sh = h * ratio / zoom;
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(w * ratio));
  out.height = Math.max(1, Math.round(h * ratio));
  const ctx = out.getContext("2d")!;
  ctx.save();
  if (mirror) {
    ctx.translate(out.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, (video.videoWidth - sw) / 2, (video.videoHeight - sh) / 2,
    sw, sh, 0, 0, out.width, out.height);
  ctx.restore();
  if (art) {
    ctx.drawImage(art, 0, 0, out.width, out.height);
    ctx.scale(out.width / w, out.height / h);
    caption?.render(ctx);
  }
  return out;
}
