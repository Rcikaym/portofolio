type Context = CanvasRenderingContext2D;

export function layoutCaption(text: string, width: number, height: number, position: number,
  face: string, size: number, bold: boolean, italic: boolean, color: string) {
  if (!text.trim() || !width || !height) return null;
  const measure = document.createElement("canvas").getContext("2d")!;
  const font = `${italic ? "italic " : ""}${bold ? "bold " : ""}${size}px "${face}", sans-serif`;
  measure.font = font;
  const lines: string[] = [];
  const segments = typeof Intl.Segmenter === "function" ?
    new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/(\s+)/)) {
      if (line && measure.measureText(line + word).width > width - 24) {
        lines.push(line.trimEnd());
        line = "";
      }
      if (!line && !word.trim()) continue;
      for (const ch of segments ? Array.from(segments.segment(word), s => s.segment) : Array.from(word)) {
        if (line && measure.measureText(line + ch).width > width - 24) {
          lines.push(line);
          line = "";
        }
        line += ch;
      }
    }
    lines.push(line.trimEnd());
  }
  const leading = size * 1.35;
  const natural = leading * lines.length + 16;
  const fit = Math.min(1, height / natural);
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
  return { render, top, bar, fit };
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
