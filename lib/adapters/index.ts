import type { ActorSpec } from "../types";
import { LinkedInAdapter } from "./linkedin";
import { IndeedAdapter } from "./indeed";
import { GlassdoorAdapter } from "./glassdoor";
import { GoogleJobsAdapter } from "./google";
import { MultiSourceAdapter } from "./multi";
import { CompanyCareersAdapter } from "./careers";

export { fillJob } from "./normalize";

export const ACTOR_REGISTRY: ActorSpec[] = [
  LinkedInAdapter,
  IndeedAdapter,
  GlassdoorAdapter,
  GoogleJobsAdapter,
  MultiSourceAdapter,
  CompanyCareersAdapter,
];

export function getActor(key: string): ActorSpec | null {
  return ACTOR_REGISTRY.find((a) => a.key === key) ?? null;
}

export function getEnabledActors(keys?: string[]): ActorSpec[] {
  if (!keys) return ACTOR_REGISTRY.filter((a) => a.enabled);
  return ACTOR_REGISTRY.filter((a) => keys.includes(a.key) && a.actorId);
}
