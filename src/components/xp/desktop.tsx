"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DesktopLaunch } from "../portfolio-actions";
import { CareerOverview } from "./career";
import { WindowFrame } from "./window-frame";
import { Taskbar } from "./taskbar";
import {
  CameraApp,
  ContactApp,
  ExplorerApp,
  IExploreApp,
  LogViewApp,
  TerminalApp,
  WordPadApp,
} from "./apps";
import { IdeWorkspace } from "@/components/ide-workspace";
import { HOME, profile } from "@/lib/content";
import { defaultOpen } from "@/lib/shell";
import { xpId, type XpAppId, type XpWindow } from "./xp-types";
import {
  displayNameForPath,
  docKindForPath,
  docTitleForPath,
  windowIconKey,
} from "./app-defs";
import { xpIcon, type XpIconKey } from "./xp-icons";

export type XpInitial = "welcome" | "terminal" | "editor";

const BOOT_KEY = "rcikaym-xp-boot";

function cascade(n: number) {
  return { x: 130 + n * 30, y: 32 + n * 26, w: 720, h: 540 };
}

function makeWindow(app: XpAppId, path: string | undefined, z: number, n: number, small: boolean): XpWindow {
  const c = cascade(n % 6);
  const base: XpWindow = {
    id: xpId(),
    app,
    title: "Window",
    x: c.x,
    y: c.y,
    w: c.w,
    h: c.h,
    z,
    minimized: false,
    maximized: small,
  };
  switch (app) {
    case "career":
      return { ...base, title: "Career Overview", w: 780, h: 720,
        x: Math.max(128, (window.innerWidth - 780) / 2), y: 24 };
    case "terminal":
      return { ...base, title: "Terminal — fadlan@rcikaym" };
    case "editor":
      return { ...base, title: "Editor — fadlan workspace" };
    case "explorer":
      return { ...base, title: "My Computer — fadlan", path: path ?? HOME };
    case "notepad": {
      const target = path ?? defaultOpen();
      if (target === defaultOpen()) return { ...base, title: docTitleForPath(target), path: target, w: 708, h: 632, x: Math.max(128, (window.innerWidth - 708) / 2), y: Math.max(16, (window.innerHeight - 670) / 2) };
      return {
        ...base,
        title: docTitleForPath(target),
        path: target,
        w: 520,
        h: 420,
      };
    }
    case "iexplore":
      return { ...base, title: "Internet Explorer — Projects" };
    case "camera":
      return {
        ...base,
        title: "Camera",
        w: 560,
        h: 480,
      };
  }
}

const ICONS: { app: XpAppId; label: string; icon: XpIconKey; path?: string }[] = [
  { app: "explorer", label: "My Computer", icon: "myComputer" },
  { app: "career", label: "Career Overview", icon: "about" },
  { app: "terminal", label: "Terminal", icon: "terminal" },
  { app: "editor", label: "Editor", icon: "editor" },
  { app: "notepad", label: "About Me", icon: "document", path: `${HOME}/about.md` },
  { app: "notepad", label: "Work Experience", icon: "log", path: `${HOME}/experience.log` },
  { app: "iexplore", label: "Internet Explorer — Projects", icon: "iexplore" },
  { app: "notepad", label: "Technical Skills", icon: "document", path: `${HOME}/skills.txt` },
  { app: "camera", label: "Camera", icon: "camera" },
  { app: "notepad", label: "Contact Me", icon: "contact", path: `${HOME}/contact.sh` },
];

export function XpDesktop({ initial = "welcome" }: { initial?: XpInitial }) {
  const [windows, setWindows] = useState<XpWindow[]>(() => {
    let z = 10;
    const n = () => {
      z += 1;
      return z;
    };
    const narrow =
      typeof window !== "undefined" ? window.innerWidth < 800 || window.innerHeight < 540 : false;
    if (initial === "terminal") {
      return [
        makeWindow("terminal", undefined, n(), 0, narrow),
        makeWindow("notepad", defaultOpen(), n(), 1, narrow),
      ];
    }
    if (initial === "editor") {
      return [makeWindow("editor", undefined, n(), 0, narrow)];
    }
    return [makeWindow("notepad", defaultOpen(), n(), 0, narrow)];
  });
  const activeId = windows.reduce<XpWindow | undefined>((top, w) =>
    !w.minimized && (!top || w.z > top.z) ? w : top, undefined)?.id ?? null;
  const [startOpen, setStartOpen] = useState(false);
  const [booted, setBooted] = useState(() => {
    try {
      return (
        typeof window !== "undefined" &&
        sessionStorage.getItem(BOOT_KEY) === "1"
      );
    } catch {
      return false;
    }
  });
  const [stage, setStage] = useState(() => ({ w: window.innerWidth, h: window.innerHeight - 38 }));
  const stageRef = useRef<HTMLDivElement>(null);
  const zRef = useRef(12);
  const small = stage.w < 800 || stage.h < 500;

  const launch = useCallback(
    (app: XpAppId, path?: string) => {
      const win = makeWindow(app, path, ++zRef.current, windows.length, small);
      setWindows((prev) => {
        const found = prev.find((w) => w.app === app && w.path === win.path);
        if (!found) return [...prev, win];
        return prev.map((w) => w === found ? { ...w, minimized: false, z: win.z } : w);
      });
    },
    [windows.length, small],
  );

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      if (w && h) setStage({ w, h });
    });
    observer.observe(stageRef.current!);
    return () => observer.disconnect();
  }, []);

  // boot overlay (XP loader, skippable, reduced-motion aware)
  useEffect(() => {
    if (booted) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = window.setTimeout(
      () => {
        setBooted(true);
        try {
          sessionStorage.setItem(BOOT_KEY, "1");
        } catch {
          /* private mode */
        }
      },
      reduce ? 300 : 1900,
    );
    return () => window.clearTimeout(t);
  }, [booted]);

  const focus = useCallback((id: string) => {
    const z = ++zRef.current;
    setWindows((prev) => prev.map((w) => w.id === id ? { ...w, minimized: false, z } : w));
  }, []);
  const toggleMax = useCallback((id: string) => {
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, maximized: !w.maximized } : w)),
    );
  }, []);
  const minimize = useCallback((id: string) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, minimized: true } : w)));
  }, []);
  const close = useCallback((id: string) => {
    setWindows((prev) => prev.filter((w) => w.id !== id));
  }, []);

  const openFile = useCallback(
    (path: string) => {
      launch("notepad", path);
    },
    [launch],
  );

  const showChooser = useCallback(() => {
    setStartOpen(false);
    launch("notepad", defaultOpen());
  }, [launch]);

  const powerOff = useCallback(() => {
    setStartOpen(false);
    setWindows([]);
    try {
      sessionStorage.removeItem(BOOT_KEY);
    } catch {
      /* private mode */
    }
    setBooted(false);
  }, []);

  useEffect(() => {
    if (!activeId && booted) document.querySelector<HTMLButtonElement>(".xp-start")?.focus();
  }, [activeId, booted]);

  return (
    <DesktopLaunch value={launch}>
    <div className="xp-root" data-testid="xp-desktop">
      <div className="xp-wallpaper" aria-hidden="true" />
      <a className="skip" href="#xp-tasks" style={{ zIndex: 9999 }}>
        skip to taskbar
      </a>

      <div className="xp-stage" ref={stageRef}>
        <div className="xp-icons" role="toolbar" aria-label="Desktop icons">
          {ICONS.map((icon) => (
            <button
              key={`${icon.app}-${icon.label}`}
              type="button"
              className="xp-icon"
              onClick={() => launch(icon.app, icon.path)}
              aria-label={`Open ${icon.label}`}
              title={icon.path ? displayNameForPath(icon.path) : icon.label}
            >
              <span className="xp-icon__glyph" aria-hidden="true">
                <img src={xpIcon(icon.icon)} alt="" width={32} height={32} draggable={false} />
              </span>
              {icon.label}
            </button>
          ))}
        </div>

        {windows.map((w) => {
          const docKind = w.app === "notepad" ? docKindForPath(w.path ?? "") : null;
          return (
          <WindowFrame
            key={w.id}
            win={w}
            active={w.id === activeId}
            maxBounds={stage}
            iconUrl={xpIcon(windowIconKey(w))}
            onFocus={focus}
            onToggleMax={toggleMax}
            onMinimize={minimize}
            onClose={close}
            menu={
              w.app === "career" || w.app === "editor" || w.app === "iexplore" ? undefined : w.app === "camera" ? (
                <>
                  <span>File</span>
                  <span>Edit</span>
                  <span>View</span>
                  <span>Image</span>
                  <span>Help</span>
                </>
              ) : w.app === "explorer" ? (
                <>
                  <span>File</span>
                  <span>Edit</span>
                  <span>View</span>
                  <span>Favorites</span>
                  <span>Tools</span>
                  <span>Help</span>
                </>
              ) : docKind === "wordpad" ? (
                <>
                  <span>File</span>
                  <span>Edit</span>
                  <span>View</span>
                  <span>Insert</span>
                  <span>Format</span>
                  <span>Help</span>
                </>
              ) : docKind === "logview" ? (
                <>
                  <span>File</span>
                  <span>View</span>
                  <span>Tools</span>
                  <span>Help</span>
                </>
              ) : (
                <>
                  <span>File</span>
                  <span>Edit</span>
                  <span>View</span>
                  <span>Help</span>
                </>
              )
            }
            status={
              <>
                <span className="xp-statusbar__grow">
                  {w.app === "career" ? profile.fullName : w.app === "explorer"
                    ? `${(w.path ?? HOME).replace(HOME, "My Computer › fadlan")}`
                    : w.app === "terminal"
                      ? `${profile.user}@${profile.host}`
                      : w.app === "iexplore"
                        ? "Done"
                        : w.app === "camera"
                          ? "Preview"
                          : displayNameForPath(w.path ?? "")}
                </span>
                <span>{profile.handle}</span>
              </>
            }
          >
            {w.app === "career" && <CareerOverview onOpen={openFile} onReturn={() => close(w.id)} />}
            {w.app === "terminal" ? <TerminalApp onOpenFile={openFile} /> : null}
            {w.app === "editor" ? (
              <div style={{ height: "100%", minHeight: 0 }}>
                <IdeWorkspace />
              </div>
            ) : null}
            {w.app === "explorer" ? (
              <ExplorerApp path={w.path ?? HOME} onOpenFile={openFile} />
            ) : null}
            {w.app === "notepad" && docKind === "wordpad" ? (
              <WordPadApp path={w.path ?? defaultOpen()} onOpenFile={openFile} />
            ) : null}
            {w.app === "notepad" && docKind === "logview" ? (
              <LogViewApp path={w.path ?? defaultOpen()} onOpenFile={openFile} />
            ) : null}
            {w.app === "notepad" && docKind === "shell" ? <ContactApp /> : null}
            {w.app === "iexplore" ? <IExploreApp onOpenFile={openFile} /> : null}
            {w.app === "camera" ? <CameraApp /> : null}
          </WindowFrame>
          );
        })}
      </div>

      <div id="xp-tasks">
        <Taskbar
          windows={windows}
          activeId={activeId}
          startOpen={startOpen}
          onToggleStart={() => setStartOpen((v) => !v)}
          onFocus={focus}
          onLaunch={launch}
          onCloseStart={() => setStartOpen(false)}
          onShowChooser={showChooser}
          onPowerOff={powerOff}
        />
      </div>

      {!booted ? (
        <div
          className="xp-boot"
          role="status"
          aria-label="Welcome to fadlanxp"
          onClick={() => {
            setBooted(true);
            try {
              sessionStorage.setItem(BOOT_KEY, "1");
            } catch {
              /* private mode */
            }
          }}
          onKeyDown={() => {
            setBooted(true);
            try {
              sessionStorage.setItem(BOOT_KEY, "1");
            } catch {
              /* private mode */
            }
          }}
          tabIndex={0}
        >
          <p className="xp-boot__brand">
            fadlan<sup>xp</sup> <span>Professional</span>
          </p>
          <p className="xp-boot__logo">
            welcome
            <span className="xp-boot__dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </p>
          <p className="xp-boot__hint">click anywhere or press any key to enter</p>
          <button
            type="button"
            className="xp-boot__skip"
            onClick={(e) => {
              e.stopPropagation();
              setBooted(true);
              try {
                sessionStorage.setItem(BOOT_KEY, "1");
              } catch {
                /* private mode */
              }
            }}
          >
            Skip
          </button>
        </div>
      ) : null}
    </div>
    </DesktopLaunch>
  );
}
