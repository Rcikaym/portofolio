"use client";

import { createContext, useContext } from "react";
import { profile } from "@/lib/content";
import type { XpAppId } from "./xp/xp-types";

export const PortfolioAssets = createContext({ cv: false, photo: false });
export const DesktopLaunch = createContext<((app: XpAppId, path?: string) => void) | null>(null);

export function CvAction() {
  const { cv } = useContext(PortfolioAssets);
  return cv ? (
    <a className="portfolio-button" href="/Fadlan-Hamsyari-Priyanto-CV.pdf" download>Download CV</a>
  ) : (
    <a className="portfolio-button" href={`mailto:${profile.email}?subject=CV%20request`}
      title="Request a copy of my CV by email">Request CV</a>
  );
}
