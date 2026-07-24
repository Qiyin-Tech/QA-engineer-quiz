import assert from "node:assert/strict";

const API_URL = process.env.API_URL ?? "http://localhost:3000/api";

async function json(path, init = {}) {
  const response = await fetch(`${API_URL}${path}`, init);
  const body = await response.json();
  return { response, body };
}

const reset = await json("/test/reset", { method: "POST" });
assert.equal(reset.response.status, 200);

const list = await json("/tasks?page=1&pageSize=5", {
  headers: { "X-Test-User-Id": "producer-lin" },
});
assert.equal(list.response.status, 200);
assert.equal(list.body.data.length, 5);
assert.equal(list.body.meta.total, 9);

const claim = await json("/tasks/task-001/claim", {
  method: "POST",
  headers: { "X-Test-User-Id": "producer-lin" },
});
assert.equal(claim.response.status, 200);
assert.equal(claim.body.data.status, "IN_PROGRESS");

const submit = await json("/tasks/task-001/submit", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-Test-User-Id": "producer-lin",
  },
  body: JSON.stringify({
    lyrics: "沿着海岸线向前，晚风把城市灯火写成温柔的诗篇。",
    audioUrl: "https://audio.example.com/coastline-final.mp3",
  }),
});
assert.equal(submit.response.status, 200);
assert.equal(submit.body.data.status, "IN_REVIEW");

const review = await json("/tasks/task-001/review", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-Test-User-Id": "reviewer-zhou",
  },
  body: JSON.stringify({ decision: "APPROVE" }),
});
assert.equal(review.response.status, 200);
assert.equal(review.body.data.status, "APPROVED");

await json("/test/reset", { method: "POST" });
console.log("Smoke verification passed: reset, list, claim, submit, and review.");
