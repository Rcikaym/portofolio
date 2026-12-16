"use client";

import { useEffect, useRef, useState } from "react";
import {
  isFullWord,
  longestRole,
  startState,
  typeStep,
  typedText,
  type TypeState,
} from "@/lib/type-role";

export function HelloType() {
  const [state, setState] = useState<TypeState>(startState);

  const greeting = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let current = startState();
    let timer: number;
    let visible = false;

    function schedule() {
      window.clearTimeout(timer);
      if (motion.matches || !visible || document.hidden) return;
      const { next, wait } = typeStep(current);
      timer = window.setTimeout(() => {
        current = next;
        setState(next);
        schedule();
      }, wait);
    }
    function onMotion() {
      if (motion.matches) {
        current = startState();
        setState(current);
      }
      schedule();
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    });
    observer.observe(greeting.current!);
    motion.addEventListener("change", onMotion);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      motion.removeEventListener("change", onMotion);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, []);

  const busy = !isFullWord(state);

  return (
    <div ref={greeting} className="greeting">
      <span className="sr-only">Hello. I&apos;m Fadlan.</span>
      <span className="hello" aria-hidden="true">
        <span className="hello__sizer">Hello. I&apos;m {longestRole()}▮</span>
        <span className="hello__live">
          Hello. I&apos;m {typedText(state)}{"\u2060"}<span className={busy ? "caret is-busy" : "caret"}>▮</span>
        </span>
      </span>
    </div>
  );
}
