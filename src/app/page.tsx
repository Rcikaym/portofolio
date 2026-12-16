import { existsSync } from "node:fs";
import { SessionGate } from "@/components/session-gate";

export default function Home() {
  const assets = {
    cv: existsSync("public/Fadlan-Hamsyari-Priyanto-CV.pdf"),
    photo: existsSync("public/profile.jpg"),
  };
  return <SessionGate assets={assets} />;
}
