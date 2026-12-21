/**
 * meanValueTheoremQueryParameters.ts
 *
 * Sim-specific startup query parameters. This is the single place where every
 * sim-specific query parameter is declared and documented. Public-facing
 * parameters (intended for end users / sharing links) must set `public: true`.
 *
 * ── How to add a query parameter ──────────────────────────────────────────────
 * 1. Add an entry below with a `type`, `defaultValue`, and (if user-facing)
 *    `public: true`. Add `isValidValue` to bound numeric ranges.
 * 2. If it should also be user-editable at runtime, surface it as a preference
 *    in MeanValueTheoremPreferencesModel (initialize that Property from this query parameter).
 *
 * Usage: append e.g. `?predictFirst=false` to the sim URL.
 */
import { logGlobal } from "scenerystack/phet-core";
import { QueryStringMachine } from "scenerystack/query-string-machine";
import MeanValueTheoremNamespace from "../MeanValueTheoremNamespace.js";

const meanValueTheoremQueryParameters = QueryStringMachine.getAll({
  /**
   * Whether the speed graph (f′ on When It Applies) and the Reveal button wait until
   * the student commits: a marked time on Drive, an answer to "which hypothesis
   * fails?" on When It Applies. On by default: the lower graph shows where the
   * speed meets the average, which would answer the question. Turn it off for a
   * lecture demo or a review session, where the teacher wants both graphs and the
   * c values from the start; marking a time and answering still give feedback.
   */
  predictFirst: {
    type: "boolean",
    defaultValue: true,
    public: true,
  },
});

MeanValueTheoremNamespace.register("meanValueTheoremQueryParameters", meanValueTheoremQueryParameters);

// Log query parameters (for the console / PhET-iO).
logGlobal("phet.chipper.queryParameters");

export default meanValueTheoremQueryParameters;
