import assert from "node:assert/strict";
import test from "node:test";
import {
  canInviteProjectFreelancer,
  getProjectAssignmentResponseStatus,
  hasAcceptedProjectAssignments,
} from "../src/lib/project-assignment-workflow";

test("freelancers can accept or decline an outstanding project invitation once", () => {
  assert.equal(getProjectAssignmentResponseStatus("invited", "planning", "accept"), "assigned");
  assert.equal(getProjectAssignmentResponseStatus("invited", "planning", "decline"), "declined");
  assert.equal(getProjectAssignmentResponseStatus("assigned", "planning", "accept"), null);
  assert.equal(getProjectAssignmentResponseStatus("declined", "planning", "decline"), null);
});

test("accepting expires when the project has started but declining remains available", () => {
  assert.equal(getProjectAssignmentResponseStatus("invited", "in_progress", "accept"), null);
  assert.equal(getProjectAssignmentResponseStatus("invited", "in_progress", "decline"), "declined");
  assert.equal(getProjectAssignmentResponseStatus("invited", "completed", "accept"), null);
});

test("administrators can invite or reinvite only during project planning", () => {
  assert.equal(canInviteProjectFreelancer("planning", null), true);
  assert.equal(canInviteProjectFreelancer("planning", "declined"), true);
  assert.equal(canInviteProjectFreelancer("planning", "invited"), false);
  assert.equal(canInviteProjectFreelancer("planning", "assigned"), false);
  assert.equal(canInviteProjectFreelancer("in_progress", "declined"), false);
});

test("task assignments require every selected freelancer to have accepted the project", () => {
  assert.equal(hasAcceptedProjectAssignments(["a", "b"], ["b", "a"]), true);
  assert.equal(hasAcceptedProjectAssignments(["a", "b"], ["a"]), false);
  assert.equal(hasAcceptedProjectAssignments(["a"], ["a", "b"]), false);
  assert.equal(hasAcceptedProjectAssignments(["a", "a"], ["a"]), false);
  assert.equal(hasAcceptedProjectAssignments([], []), false);
});
