import type * as THREE from "three";
import type { DemoScene } from "./kit";

type Create = (shared: Record<string, THREE.IUniform>) => DemoScene;

/** The 3D of each project and section, downloaded only when it is opened or comes near. */
export const DEMOS: Record<string, () => Promise<Create>> = {
  about: () => import("./about").then((m) => m.createAbout),
  experience: () => import("./career").then((m) => m.createCareer),
  skills: () => import("./skills").then((m) => m.createSkills),
  credentials: () => import("./honours").then((m) => m.createHonours),
  contact: () => import("./launch").then((m) => m.createLaunch),
  "pmo-tracker": () => import("./pmo").then((m) => m.createPmo),
  "campaign-studio": () => import("./campaign").then((m) => m.createCampaign),
  "medical-doc-analyzer": () => import("./medical").then((m) => m.createMedical),
  "compliance-chatbot": () => import("./chatbot").then((m) => m.createChatbot),
  "obesity-projection": () => import("./obesity").then((m) => m.createObesity),
  "etl-pipeline": () => import("./pipeline").then((m) => m.createPipeline),
  "tmu-guide": () => import("./guide").then((m) => m.createGuide),
};
