// Preset milestone templates. Weights are the share of the estimated hours each step gets.
// "after" lists the steps (by index) that must be finished first. Weight 0 = milestone.
import type { AssignmentType, CwTask } from "./types";

interface Step {
  name: string;
  w: number;
  after?: number[];
}

export const TEMPLATES: Record<AssignmentType, Step[]> = {
  essay: [
    { name: "Choose the question / research focus", w: 0.05 },
    { name: "Find academic sources", w: 0.12, after: [0] },
    { name: "Read sources and take notes", w: 0.18, after: [1] },
    { name: "Plan the essay outline", w: 0.08, after: [2] },
    { name: "Draft the introduction", w: 0.07, after: [3] },
    { name: "Write the main body", w: 0.28, after: [3] },
    { name: "Write the conclusion", w: 0.06, after: [5] },
    { name: "Add references", w: 0.06, after: [5] },
    { name: "Proofread and edit", w: 0.1, after: [4, 5, 6, 7] },
    { name: "Submit", w: 0, after: [8] },
  ],
  report: [
    { name: "Understand the brief", w: 0.05 },
    { name: "Research and gather data", w: 0.2, after: [0] },
    { name: "Analyse the findings", w: 0.2, after: [1] },
    { name: "Plan the structure", w: 0.08, after: [2] },
    { name: "Write the sections", w: 0.3, after: [3] },
    { name: "Charts, tables and appendices", w: 0.07, after: [2] },
    { name: "Write the summary", w: 0.05, after: [4] },
    { name: "Proofread", w: 0.05, after: [4, 5, 6] },
    { name: "Submit", w: 0, after: [7] },
  ],
  coursework: [
    { name: "Read the brief and mark scheme", w: 0.05 },
    { name: "Plan the project", w: 0.1, after: [0] },
    { name: "Research", w: 0.2, after: [1] },
    { name: "Produce the main work", w: 0.4, after: [2] },
    { name: "Evaluate and write up", w: 0.15, after: [3] },
    { name: "Final checks against the mark scheme", w: 0.1, after: [4] },
    { name: "Submit", w: 0, after: [5] },
  ],
  presentation: [
    { name: "Research the topic", w: 0.25 },
    { name: "Plan the storyline", w: 0.15, after: [0] },
    { name: "Build the slides", w: 0.3, after: [1] },
    { name: "Write speaker notes", w: 0.1, after: [2] },
    { name: "Rehearse", w: 0.2, after: [2, 3] },
    { name: "Present", w: 0, after: [4] },
  ],
  research: [
    { name: "Define the research question", w: 0.07 },
    { name: "Literature review", w: 0.2, after: [0] },
    { name: "Plan the method", w: 0.1, after: [1] },
    { name: "Collect data", w: 0.2, after: [2] },
    { name: "Analyse results", w: 0.15, after: [3] },
    { name: "Write up", w: 0.23, after: [4] },
    { name: "Proofread", w: 0.05, after: [5] },
    { name: "Submit", w: 0, after: [6] },
  ],
  dissertation: [
    { name: "Choose topic and question", w: 0.04 },
    { name: "Write the proposal", w: 0.06, after: [0] },
    { name: "Literature review", w: 0.18, after: [1] },
    { name: "Methodology", w: 0.1, after: [2] },
    { name: "Collect data", w: 0.17, after: [3] },
    { name: "Analyse data", w: 0.12, after: [4] },
    { name: "Write the main chapters", w: 0.2, after: [5] },
    { name: "Introduction and conclusion", w: 0.05, after: [6] },
    { name: "References and formatting", w: 0.04, after: [6] },
    { name: "Proofread and final edit", w: 0.04, after: [7, 8] },
    { name: "Submit", w: 0, after: [9] },
  ],
  group: [
    { name: "Kick-off: agree roles and deadlines", w: 0.08 },
    { name: "Research my part", w: 0.22, after: [0] },
    { name: "Produce my section", w: 0.35, after: [1] },
    { name: "Combine and edit together", w: 0.15, after: [2] },
    { name: "Review or rehearse as a team", w: 0.15, after: [3] },
    { name: "Final check", w: 0.05, after: [4] },
    { name: "Submit", w: 0, after: [5] },
  ],
  other: [
    { name: "Plan", w: 0.2 },
    { name: "Do the work", w: 0.6, after: [0] },
    { name: "Review and polish", w: 0.2, after: [1] },
    { name: "Submit", w: 0, after: [2] },
  ],
};

export const DEFAULT_HOURS: Record<AssignmentType, number> = {
  essay: 12,
  report: 10,
  coursework: 15,
  presentation: 6,
  research: 20,
  dissertation: 100,
  group: 10,
  other: 5,
};

/** Rough guide: about 4 hours per 1,000 words for an essay including research and editing. */
export function hoursForWords(words: number) {
  return Math.max(1, Math.round((words / 1000) * 4 * 2) / 2);
}

/** Builds the task list for a template, splitting the estimate into quarter-hour steps. */
export function buildTasks(type: AssignmentType, estHours: number, newId: () => string): CwTask[] {
  const steps = TEMPLATES[type];
  const ids = steps.map(() => newId());
  const est = Math.max(0, Number.isFinite(estHours) ? estHours : 0);
  return steps.map((s, i) => ({
    id: ids[i],
    name: s.name,
    estHours: s.w === 0 ? 0 : Math.max(0.25, Math.round(est * s.w * 4) / 4),
    targetDate: "",
    done: false,
    doneAt: null,
    priority: 2,
    dependsOn: (s.after ?? []).map((k) => ids[k]),
    ownerId: null,
  }));
}
