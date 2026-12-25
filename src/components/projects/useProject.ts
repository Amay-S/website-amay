import { useSyncExternalStore } from "react";
import { site } from "@/lib/site";

const IDS = site.projects.map((p) => p.id);
let current = IDS[0];

/** The address decides which project is open, so links, Back and Forward all work by themselves. */
function read() {
  const hash = decodeURIComponent(location.hash);
  if (!hash) current = IDS[0];
  else if (hash.startsWith("#projects/") && IDS.includes(hash.slice(10))) current = hash.slice(10);
  return current; // any other section: keep the project that was open
}
function subscribe(go: () => void) {
  addEventListener("hashchange", go);
  addEventListener("popstate", go);
  return () => {
    removeEventListener("hashchange", go);
    removeEventListener("popstate", go);
  };
}
export const useProject = () => useSyncExternalStore(subscribe, read, () => IDS[0]);
