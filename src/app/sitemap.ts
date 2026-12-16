import type { MetadataRoute } from "next";
import { profile } from "@/lib/content";

export default function sitemap(): MetadataRoute.Sitemap {
  // XP windows are shareable states of the same canonical document.
  return [{ url: `${profile.url}/` }];
}
