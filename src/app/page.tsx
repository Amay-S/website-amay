import About from "@/components/About";
import Contact from "@/components/Contact";
import Credentials from "@/components/Credentials";
import Experience from "@/components/Experience";
import Footer from "@/components/Footer";
import Hero from "@/components/Hero";
import HowIShip from "@/components/HowIShip";
import Impact from "@/components/Impact";
import Navbar from "@/components/Navbar";
import Projects from "@/components/projects/Projects";
import RevealObserver from "@/components/RevealObserver";
import Skills from "@/components/Skills";
import DebugPanel from "@/components/DebugPanel";
import SceneLayer from "@/three/SceneLayer";

export default function Home() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-fg focus:shadow-lg"
      >
        Skip to content
      </a>
      <div aria-hidden className="bg-grain pointer-events-none fixed inset-0 z-[70]" />
      <SceneLayer />
      <Navbar />
      <main id="main">
        <Hero />
        <HowIShip />
        <Impact />
        <About />
        <Experience />
        <Projects />
        <Skills />
        <Credentials />
        <Contact />
      </main>
      <Footer />
      <RevealObserver />
      <DebugPanel />
    </>
  );
}
