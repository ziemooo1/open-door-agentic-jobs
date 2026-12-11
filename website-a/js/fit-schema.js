// The fit check's input schema, shared by the page's site actions and the bridge, so
// both give the model the same arguments. Built from the fixed lists in data/jobs.js.
import {
  GERMAN_LEVELS, LICENCES, TRAININGS, EXPERIENCE, SHIFTS, LOCATIONS,
} from "./jobs.js";

const listOf = (values, description) => ({
  type: "array",
  items: { type: "string", enum: Object.keys(values) },
  maxItems: Object.keys(values).length,
  description,
});

export const FIT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    german: {
      type: "string",
      enum: Object.keys(GERMAN_LEVELS),
      description: "The job seeker's German level (CEFR). \"none\" if they speak no German yet. Leave out if unknown.",
    },
    licences: listOf(LICENCES, "Licences and certificates the job seeker has."),
    training: {
      type: "string",
      enum: ["none", ...Object.keys(TRAININGS)],
      description: "Completed vocational training, if any. Leave out if unknown.",
    },
    experience: listOf(EXPERIENCE, "Kinds of work the job seeker has done before."),
    shifts: listOf(SHIFTS, "Shift patterns the job seeker can work. Leave out if any."),
    hours: {
      type: "string",
      enum: ["full-time", "part-time"],
      description: "Full-time or part-time. Leave out if either.",
    },
    locations: listOf(LOCATIONS, "Places the job seeker can reach. Leave out if any."),
  },
};
