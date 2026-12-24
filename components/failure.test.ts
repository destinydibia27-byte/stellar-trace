import { expect, test } from "vitest";
import { mockFailedReport as mock } from "../tests/mocks/txReport";
import { findFailure } from "./failure";

test("uses failureStepId when it matches a step", () => {
  expect(findFailure(mock)?.label).toBe("Failure point");
});
test("falls back to the deepest failed step", () => {
  const root = mock.steps[0];
  const report = { ...mock, failureStepId: undefined, steps: [root, { ...root, id: "step-2", depth: 1 }] };
  expect(findFailure(report)).toEqual({ stepId: "step-2", label: "Deepest failed step" });
});
test("marks nothing on success", () => {
  expect(findFailure({ ...mock, status: "success" })).toBeNull();
});
