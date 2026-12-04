/**
 * Setup checklist progress — required steps only.
 * Unknown is never counted complete. Upgrade is optional and excluded.
 */

import { REQUIRED_SETUP_STEP_COUNT } from "./dashboard-tabs";

export type SetupProgressInput = {
  /** true | false | null(unknown) for each required step, length may vary. */
  requiredCompletions: Array<boolean | null>;
};

export type SetupProgress = {
  completed: number;
  required: number;
  /** Always "n of required" — unknown does not shrink the denominator. */
  labelParts: { completed: number; required: number };
};

export function buildSetupProgress(input: SetupProgressInput): SetupProgress {
  const required = REQUIRED_SETUP_STEP_COUNT;
  const slots = input.requiredCompletions.slice(0, required);
  while (slots.length < required) slots.push(null);
  const completed = slots.filter((v) => v === true).length;
  return {
    completed,
    required,
    labelParts: { completed, required },
  };
}
