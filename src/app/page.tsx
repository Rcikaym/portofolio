import { existsSync } from "node:fs";
import { profile, skills } from "@/lib/content";
import { SessionGate } from "@/components/session-gate";

export default function Home() {
  const assets = {
    cv: existsSync("public/Fadlan-Hamsyari-Priyanto-CV.pdf"),
    photo: existsSync("public/profile.jpg"),
  };
  const person = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.fullName,
    jobTitle: profile.role,
    url: profile.url,
    sameAs: [profile.github, profile.linkedin],
    knowsAbout: skills,
    homeLocation: { "@type": "Place", name: profile.location },
  };

  return (
    <>
      <script type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, "\\u003c") }} />
      <SessionGate assets={assets} />
    </>
  );
}
