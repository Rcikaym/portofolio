export type XpAppId =
  | "career"
  | "terminal"
  | "editor"
  | "explorer"
  | "notepad"
  | "iexplore"
  | "camera";

export type XpWindow = {
  id: string;
  app: XpAppId;
  title: string;
  /** Virtual filesystem path for documents and Editor, or project slug for IE. */
  path?: string;
  /** Distinguishes repeated IE visits to the same destination. */
  ieVisit?: string;
  searchRequest?: number;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  minimized: boolean;
  maximized: boolean;
};

let seq = 0;
export function xpId(prefix = "w"): string {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq}`;
}
