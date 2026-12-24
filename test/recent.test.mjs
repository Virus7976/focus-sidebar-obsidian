import { test } from "node:test";
import assert from "node:assert/strict";
import { remember, recentFirst, renamePaths, RECENT_MAX } from "../test-out/recent.mjs";

test("remember puts the pick first and drops its old place", () => {
	assert.deepEqual(remember(["a", "b", "c"], "c"), ["c", "a", "b"]);
	assert.deepEqual(remember([], "a"), ["a"]);
});

test("remember keeps at most RECENT_MAX picks", () => {
	const many = Array.from({ length: RECENT_MAX }, (_, i) => `f${i}`);
	const out = remember(many, "new");
	assert.equal(out.length, RECENT_MAX);
	assert.equal(out[0], "new");
	assert.ok(!out.includes(`f${RECENT_MAX - 1}`));
});

test("remember ignores an empty key", () => {
	assert.deepEqual(remember(["a"], ""), ["a"]);
});

test("recentFirst puts recent items first, newest first, rest in order", () => {
	const items = ["Obsi/Tube", "Daily", "Projects", "Zeta"];
	assert.deepEqual(recentFirst(items, (x) => x, ["Zeta", "Daily"]), ["Zeta", "Daily", "Obsi/Tube", "Projects"]);
});

test("recentFirst skips recent keys that have no item", () => {
	assert.deepEqual(recentFirst(["a", "b"], (x) => x, ["gone", "b"]), ["b", "a"]);
});

test("recentFirst with no recent picks keeps the order", () => {
	assert.deepEqual(recentFirst(["b", "a"], (x) => x, []), ["b", "a"]);
});

test("renamePaths follows a renamed folder and the folders inside it", () => {
	assert.deepEqual(renamePaths(["Old", "Old/Sub", "Older", "Other"], "Old", "New"), ["New", "New/Sub", "Older", "Other"]);
});

test("renamePaths keeps one copy when the new path is already there", () => {
	assert.deepEqual(renamePaths(["A", "B"], "A", "B"), ["B"]);
});

test("restoreRecent keeps picks made since the clear, then the old list, capped", async () => {
	const { restoreRecent } = await import("../test-out/recent.mjs");
	assert.deepEqual(restoreRecent([], ["a", "b"]), ["a", "b"]);
	assert.deepEqual(restoreRecent(["c", "a"], ["a", "b"]), ["c", "a", "b"]);
	assert.equal(restoreRecent(["x"], ["1", "2", "3", "4", "5", "6", "7", "8"]).length, RECENT_MAX);
});
