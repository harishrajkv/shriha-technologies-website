import assert from "node:assert/strict";
import test from "node:test";
import {
  getAllowedProjectStatusTransitions,
  getProjectStatusTransitionBlocker,
  type ProjectLifecycleStatus,
} from "../src/lib/project-workflow";

const assignments = [{ status: "assigned" }];
const noDeliverables: Parameters<typeof getProjectStatusTransitionBlocker>[3] = [];
const now = new Date("2026-10-30T12:00:00.000Z");

function deliverable(
  id: string,
  status: string,
  overrides: Partial<Parameters<typeof getProjectStatusTransitionBlocker>[3][number]> = {},
) {
  return {
    id,
    name: "Implementation summary",
    submittedById: "freelancer-1",
    status,
    submittedAt: now,
    ...overrides,
  };
}

function blocker(
  current: string,
  next: ProjectLifecycleStatus,
  projectAssignments = assignments,
  deliverables: Parameters<typeof getProjectStatusTransitionBlocker>[3] = noDeliverables,
) {
  return getProjectStatusTransitionBlocker(current, next, projectAssignments, deliverables);
}

test("project status transitions only move forward or return for requested changes", () => {
  assert.deepEqual(getAllowedProjectStatusTransitions("planning"), ["in_progress"]);
  assert.deepEqual(getAllowedProjectStatusTransitions("in_progress"), ["review"]);
  assert.deepEqual(getAllowedProjectStatusTransitions("review"), ["in_progress", "completed"]);
  assert.deepEqual(getAllowedProjectStatusTransitions("completed"), []);
  assert.deepEqual(getAllowedProjectStatusTransitions("unknown"), []);
  assert.deepEqual(getAllowedProjectStatusTransitions("constructor"), []);
  assert.notEqual(blocker("planning", "completed"), null);
});

test("a project needs an assignment before starting", () => {
  assert.equal(blocker("planning", "in_progress", []), "Assign at least one freelancer before starting the project.");
  assert.equal(
    blocker("planning", "in_progress", [{ status: "invited" }]),
    "Assign at least one freelancer before starting the project.",
  );
  assert.equal(blocker("planning", "in_progress"), null);
});

test("a project enters review only when current work is ready", () => {
  assert.notEqual(blocker("in_progress", "review"), null);
  assert.notEqual(
    blocker("in_progress", "review", assignments, [deliverable("d1", "changes_requested")]),
    null,
  );
  assert.equal(
    blocker("in_progress", "review", assignments, [
      deliverable("d1", "approved"),
      deliverable("d2", "submitted", { name: "Deployment notes" }),
    ]),
    null,
  );
  assert.equal(
    blocker("in_progress", "review", assignments, [deliverable("d1", "approved")]),
    null,
  );
});

test("a project cannot enter client review until every task is complete", () => {
  assert.equal(
    getProjectStatusTransitionBlocker("in_progress", "review", assignments, [], [
      { status: "completed" },
      { status: "in_progress" },
    ]),
    "Complete all project tasks before moving the project to client review.",
  );
  assert.equal(
    getProjectStatusTransitionBlocker("in_progress", "review", assignments, [], [
      { status: "completed" },
    ]),
    "Current work must be submitted and requested changes resolved before client review.",
  );
});

test("a project closes only when each freelancer's latest work item is approved", () => {
  assert.notEqual(
    blocker("review", "completed", assignments, [deliverable("d1", "submitted")]),
    null,
  );
  assert.equal(
    blocker("review", "completed", assignments, [
      deliverable("d1", "changes_requested"),
      deliverable("d2", "approved", { submittedAt: new Date(now.getTime() + 1000) }),
    ]),
    null,
  );
  assert.notEqual(
    blocker("review", "completed", assignments, [
      deliverable("d1", "approved"),
      deliverable("d2", "changes_requested", { name: "Deployment notes" }),
    ]),
    null,
  );
});

test("a review can return to progress only after the client requests changes", () => {
  assert.notEqual(blocker("review", "in_progress"), null);
  assert.equal(
    blocker("review", "in_progress", assignments, [deliverable("d1", "changes_requested")]),
    null,
  );
});

test("newer resubmissions replace older decisions for lifecycle checks", () => {
  assert.equal(
    blocker("review", "completed", assignments, [
      deliverable("d1", "changes_requested"),
      deliverable("d2", "approved", { submittedAt: new Date(now.getTime() + 1000) }),
    ]),
    null,
  );
  assert.equal(
    blocker("review", "completed", assignments, [
      deliverable("d1", "changes_requested"),
      deliverable("d2", "superseded", { submittedAt: new Date(now.getTime() + 2000) }),
    ]),
    "All current deliverables must be approved before project closure.",
  );
});
