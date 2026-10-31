import assert from "node:assert/strict";
import test from "node:test";
import {
  getAdminTaskReviewStatus,
  getFreelancerTaskStatus,
  getProjectMilestoneStatus,
  getProjectTaskStatus,
} from "../src/lib/project-task-workflow";

test("freelancers can start assigned or change-requested work and submit active work", () => {
  assert.equal(getFreelancerTaskStatus("assigned", "start"), "in_progress");
  assert.equal(getFreelancerTaskStatus("changes_requested", "start"), "in_progress");
  assert.equal(getFreelancerTaskStatus("in_progress", "submit"), "submitted");
  assert.equal(getFreelancerTaskStatus("submitted", "submit"), null);
  assert.equal(getFreelancerTaskStatus("completed", "start"), null);
});

test("administrator review only decides submitted task assignments", () => {
  assert.equal(getAdminTaskReviewStatus("submitted", "approve"), "completed");
  assert.equal(getAdminTaskReviewStatus("submitted", "request_changes"), "changes_requested");
  assert.equal(getAdminTaskReviewStatus("in_progress", "approve"), null);
});

test("task progress aggregates assignment states without hiding unfinished work", () => {
  assert.equal(getProjectTaskStatus([]), "pending");
  assert.equal(getProjectTaskStatus(["assigned", "assigned"]), "pending");
  assert.equal(getProjectTaskStatus(["submitted", "completed"]), "submitted");
  assert.equal(getProjectTaskStatus(["submitted", "in_progress"]), "in_progress");
  assert.equal(getProjectTaskStatus(["completed", "completed"]), "completed");
});

test("milestones complete only after every task is complete", () => {
  assert.equal(getProjectMilestoneStatus([]), "pending");
  assert.equal(getProjectMilestoneStatus(["pending", "pending"]), "pending");
  assert.equal(getProjectMilestoneStatus(["completed", "in_progress"]), "in_progress");
  assert.equal(getProjectMilestoneStatus(["completed", "completed"]), "completed");
});
