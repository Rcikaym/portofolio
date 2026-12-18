"use client";

import Image from "next/image";
import { useEffect, useState, useRef, type PointerEvent as RPE, type ReactNode } from "react";
import type { XpWindow } from "./xp-types";

type Props = {
  win: XpWindow;
  active: boolean;
  children: ReactNode;
  menu?: ReactNode;
  status?: ReactNode;
  iconUrl?: string;
  onFocus: (id: string) => void;
  onToggleMax: (id: string) => void;
  onMinimize: (id: string) => void;
  onClose: (id: string) => void;
  maxBounds: { w: number; h: number };
};

export function WindowFrame({
  win,
  active,
  children,
  menu,
  status,
  iconUrl,
  onFocus,
  onToggleMax,
  onMinimize,
  onClose,
  maxBounds,
}: Props) {
  const frame = useRef<HTMLElement>(null);
  const [rect, setRect] = useState(() => ({ x: win.x, y: win.y, w: win.w, h: win.h }));
  const drag = useRef<{ sx: number; sy: number; start: typeof rect; resize: boolean } | null>(null);
  const bounds = maxBounds;

  function fit(box: typeof rect) {
    const margin = bounds.w < 800 || bounds.h < 500 ? 12 : 0;
    const w = Math.min(Math.max(300, box.w), bounds.w - margin);
    const h = Math.min(Math.max(260, box.h), bounds.h - margin);
    return { w, h, x: Math.max(0, Math.min(box.x, bounds.w - w)),
      y: Math.max(0, Math.min(box.y, bounds.h - h)) };
  }

  const visible = fit(rect);
  const { x, y, w, h } = win.maximized ? { x: 0, y: 0, ...bounds } : visible;
  const style = { left: x, top: y, width: w, height: h, zIndex: win.z };

  useEffect(() => {
    const el = frame.current;
    if (active && el && !el.contains(document.activeElement)) {
      (el.querySelector<HTMLElement>(".xp-term__input") ?? el).focus({ preventScroll: true });
    }
  }, [active, win.z]);

  const down = (e: RPE<HTMLDivElement>, resize = false) => {
    if (win.maximized || e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    drag.current = { sx: e.clientX, sy: e.clientY, start: visible, resize };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  function update(start: typeof rect, dx: number, dy: number, resize: boolean) {
    setRect(fit(resize ? {
      ...start, w: Math.min(start.w + dx, bounds.w - start.x),
      h: Math.min(start.h + dy, bounds.h - start.y),
    } : { ...start, x: start.x + dx, y: start.y + dy }));
  }
  const move = (e: RPE<HTMLDivElement>) => {
    const d = drag.current;
    if (d && !win.maximized) update(d.start, e.clientX - d.sx, e.clientY - d.sy, d.resize);
  };
  const up = () => { drag.current = null; };

  return (
    <section
      ref={frame}
      tabIndex={-1}
      hidden={win.minimized}
      onFocus={() => { if (!active) onFocus(win.id); }}
      className={
        win.maximized
          ? active
            ? "xp-win is-max is-active"
            : "xp-win is-max"
          : active
            ? "xp-win is-active"
            : "xp-win"
      }
      style={style}
      data-active={active ? "true" : undefined}
      aria-label={win.title}
      onPointerDown={() => { if (!active) onFocus(win.id); }}
    >
      <div
        className="xp-titlebar"
        tabIndex={0}
        role="group"
        aria-label="Window title. Alt and arrows to move, add Control to resize."
        onKeyDown={(event) => {
          if (!event.altKey || !event.key.startsWith("Arrow")) return;
          event.preventDefault();
          const step = event.shiftKey ? 24 : 8;
          const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
          const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
          if (win.maximized) onToggleMax(win.id);
          update(visible, dx, dy, event.ctrlKey);
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onDoubleClick={(e) => { if (!(e.target as HTMLElement).closest("button")) onToggleMax(win.id); }}
      >
        {iconUrl ? (
          <Image unoptimized
            src={iconUrl}
            alt=""
            width={16}
            height={16}
            draggable={false}
            className="xp-titlebar__icon"
          />
        ) : null}
        <span className="xp-titlebar__text">{win.title}</span>
        <div
          className="xp-titlebar__btns"
          role="group"
          aria-label={`${win.title} window controls`}
        >
          <button
            type="button"
            className="xp-tbtn"
            aria-label={`Minimize ${win.title}`}
            onClick={() => onMinimize(win.id)}
          >
            _
          </button>
          <button
            type="button"
            className="xp-tbtn"
            aria-label={win.maximized ? `Restore ${win.title}` : `Maximize ${win.title}`}
            onClick={() => onToggleMax(win.id)}
          >
            ▢
          </button>
          <button
            type="button"
            className="xp-tbtn xp-tbtn--close"
            aria-label={`Close ${win.title}`}
            onClick={() => onClose(win.id)}
          >
            ✕
          </button>
        </div>
      </div>
      {menu ? <div className="xp-menubar">{menu}</div> : null}
      <div className="xp-win-body">{win.minimized && win.app === "camera" ? null : children}</div>
      {status ? <div className="xp-statusbar">{status}</div> : null}
      {!win.maximized && (
        <div className="xp-resize" aria-hidden="true"
          onPointerDown={(e) => down(e, true)} onPointerMove={move}
          onPointerUp={up} onPointerCancel={up} />
      )}
    </section>
  );
}
