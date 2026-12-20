import test from "node:test";
import assert from "node:assert/strict";

import {
  cosineSimilarity,
  calculateBM25,
  calculateRRF,
} from "../lib/search/vector-utils.js";
import {
  calculatePrecisionAtK,
  calculateRecallAtK,
  calculateReciprocalRank,
} from "../lib/search/evaluation-metrics.js";
import { getQueryVectorDemo } from "../lib/search/embedder.js";

test("cosineSimilarity: identical vectors = 1, orthogonal = 0", () => {
  assert.equal(cosineSimilarity([1, 0], [1, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
});

test("cosineSimilarity: dimension mismatch throws", () => {
  assert.throws(() => cosineSimilarity([1, 0], [1, 0, 0]));
});

test("calculateBM25: ranks document containing query term first", () => {
  const ranked = calculateBM25("cây nhị phân", [
    { id: "a", text: "cây nhị phân tìm kiếm" },
    { id: "b", text: "thuật toán sắp xếp" },
  ]);

  assert.equal(ranked[0].id, "a");
  assert.ok(ranked[0].score > ranked[1].score);
});

test("calculateRRF: merges BM25 and vector ranks", () => {
  const result = calculateRRF(
    [{ id: "a" }, { id: "b" }],
    [{ id: "a" }, { id: "c" }],
    60
  );

  assert.equal(result.length, 3);
  assert.equal(result[0].id, "a");
  assert.ok(result[0].rrfScore > result[1].rrfScore);
});

test("evaluation metrics: precision/recall/MRR", () => {
  const retrieved = ["a", "b", "c"];
  const relevant = ["b"];

  assert.equal(calculatePrecisionAtK(retrieved, relevant, 3), 0.3333);
  assert.equal(calculateRecallAtK(retrieved, relevant, 3), 1);
  assert.equal(calculateReciprocalRank(retrieved, relevant), 0.5);
});

test("getQueryVectorDemo: always returns a 4-dimension vector", () => {
  for (const query of ["rag", "cây nhị phân", "học máy", "không xác định"]) {
    assert.equal(getQueryVectorDemo(query).length, 4);
  }
});
