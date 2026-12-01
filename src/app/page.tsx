import { Hero } from "@/components/sections/Hero";
import { About } from "@/components/sections/About";
import { TechMarquee } from "@/components/sections/TechMarquee";
import { Projects } from "@/components/sections/Projects";
import { Skills } from "@/components/sections/Skills";
import { Journey } from "@/components/sections/Journey";
import { Certificates } from "@/components/sections/Certificates";
import { Contact } from "@/components/sections/Contact";
import { Footer } from "@/components/sections/Footer";
import { person, site, contact } from "@/data/content";
import { isPlaceholder } from "@/lib/utils";
import { LiveBuild } from "@/effects/liveBuild/LiveBuild";

export default function Home() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: person.fullName,
    alternateName: person.nickname,
    jobTitle: person.role,
    url: site.url,
    address: { "@type": "PostalAddress", addressLocality: "Lucena City", addressCountry: "PH" },
    alumniOf: { "@type": "CollegeOrUniversity", name: "Manuel S. Enverga University Foundation" },
    sameAs: [contact.github, contact.linkedin].filter((u) => !isPlaceholder(u)),
  };

  return (
    <>
      <main id="main" tabIndex={-1}>
        <Hero />
        <About />
        <TechMarquee />
        <Projects />
        <Skills />
        <Journey />
        <Certificates />
        <Contact />
      </main>
      <Footer />
      <LiveBuild />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
