"use client";

import { type ComponentType, useEffect, useRef } from "react";
import { plural, site } from "@/lib/site";
import { Section } from "../ui";
import AnswerDesk from "./AnswerDesk";
import CampaignDesk from "./CampaignDesk";
import CampusDesk from "./CampusDesk";
import CaseStudy from "./CaseStudy";
import ForecastDesk from "./ForecastDesk";
import PipelineDesk from "./PipelineDesk";
import ScanDesk from "./ScanDesk";
import Selector from "./Selector";
import SprintBoard from "./SprintBoard";
import { useProject } from "./useProject";

const projects = site.projects;

/** The interactive concept of each project. Only the open one is mounted, and only its 3D exists. */
const DEMOS: Record<string, ComponentType> = {
  "pmo-tracker": SprintBoard,
  "campaign-studio": CampaignDesk,
  "medical-doc-analyzer": ScanDesk,
  "compliance-chatbot": AnswerDesk,
  "obesity-projection": ForecastDesk,
  "etl-pipeline": PipelineDesk,
  "tmu-guide": CampusDesk,
};

/** A 3D selector and one open case study. All seven are in the page's HTML; the closed ones are hidden. */
export default function Projects() {
  const active = useProject();
  const shown = useRef<string | null>(null);

  // A hidden case study cannot be scrolled to, so go there once it is open
  useEffect(() => {
    const first = shown.current === null, changed = shown.current !== active;
    shown.current = active;
    if (!changed || decodeURIComponent(location.hash) !== `#projects/${active}`) return;
    document.getElementById(`projects/${active}`)?.scrollIntoView({ behavior: first ? "instant" : "auto" });
  }, [active]);

  return (
    <Section
      id="projects"
      eyebrow="Selected work"
      title="Projects"
      intro={`${plural(projects.length, "project")}, from internal platforms built at Finomics to AWS, AI, and data engineering work.`}
    >
      <Selector projects={projects} active={active} />
      {projects.map((p, i) => (
        <CaseStudy key={p.id} project={p} open={p.id === active} next={projects[(i + 1) % projects.length]} Demo={DEMOS[p.id]} />
      ))}
    </Section>
  );
}
