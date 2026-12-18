import { useCallback, useEffect, useRef, useState } from "react";
import { profile } from "@/lib/content";

export function useCopyEmail() {
  const [copyState, setCopyState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copyEmail = useCallback(async (email: string = profile.email) => {
    window.clearTimeout(timer.current);
    setCopyState("loading");
    try {
      await navigator.clipboard.writeText(email);
      setCopyState("success");
      timer.current = window.setTimeout(() => setCopyState("idle"), 2500);
    } catch {
      setCopyState("error");
    }
  }, []);
  return { copyEmail, copyState, copied: copyState === "success" };
}

export function CopyEmail() {
  const { copyEmail, copied, copyState } = useCopyEmail();
  return (
    <>
      <button type="button" className="portfolio-button" onClick={() => void copyEmail()}>
        {copied ? "Copied" : "Copy email"}
      </button>
      <span role="status" className={copyState === "error" ? "copy-error" : "sr-only"}>
        {copied ? "Email address copied." : copyState === "error" ? `Copy blocked. Select ${profile.email} to copy it manually.` : ""}
      </span>
    </>
  );
}
