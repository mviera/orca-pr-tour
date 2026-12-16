import { assert, test } from "orca/testing";
import type { QueueItem } from "./protocol";
import { readSettings } from "./settings";
import { createWorkerState, queueStateOf } from "./worker-state";

const item = (key: string, repo: string, over: Partial<QueueItem> = {}): QueueItem => ({
  key,
  repo,
  number: 1,
  title: "t",
  author: "sam",
  url: "u",
  lane: "user",
  draft: false,
  additions: 1,
  deletions: 1,
  changedFiles: 1,
  headSha: "h",
  status: "ready",
  risk: "medium",
  riskSummary: null,
  newSinceYourReview: false,
  ownedFiles: null,
  manualReason: null,
  error: null,
  hasClone: true,
  requestedAt: 1_000,
  team: null,
  position: null,
  repoLabel: "",
  tour: null,
  pendingComments: 0,
  ...over,
});

function stateWith(items: QueueItem[]) {
  const state = createWorkerState(readSettings({}), 0);
  for (const i of items) {
    state.tracked.set(i.key, { item: i, branch: "b", clone: null, auto: true });
    state.repos.set(i.repo, { repo: i.repo, optIn: true, hasClone: i.hasClone, pending: 1 });
  }
  return state;
}

const keys = (items: readonly QueueItem[]) => items.map((i) => i.key).sort();

test("lists only PRs of repositories with a clone in Orca", () => {
  const state = stateWith([
    item("a/one#1", "a/one"),
    item("x/elsewhere#2", "x/elsewhere", { hasClone: false, manualReason: "No local clone in Orca" }),
  ]);
  const shown = queueStateOf(state);
  assert.deepEqual(keys([...shown.queue, ...shown.notQueued]), ["a/one#1"]);
});

test("lists only the focused workspace's repository when one is focused", () => {
  const state = stateWith([item("a/one#1", "a/one"), item("a/two#2", "a/two")]);
  assert.deepEqual(keys(queueStateOf(state).queue), ["a/one#1", "a/two#2"]);
  state.focusRepo = "a/two";
  const shown = queueStateOf(state);
  assert.deepEqual(keys(shown.queue), ["a/two#2"]);
  assert.deepEqual(shown.repos.map((r) => r.repo), ["a/two"]);
});

test("lists no PRs while the focused workspace is not a GitHub repository", () => {
  const state = stateWith([item("a/one#1", "a/one")]);
  state.focusRepo = "";
  const shown = queueStateOf(state);
  assert.deepEqual(keys([...shown.queue, ...shown.notQueued]), []);
  assert.deepEqual(shown.repos, []);
});
