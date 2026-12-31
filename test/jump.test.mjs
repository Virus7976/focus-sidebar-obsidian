import { test } from "node:test";
import assert from "node:assert/strict";
import { closedViews, findAgain, foldState, KNOWN_VIEWS, listedInMain, movedIndex, nearest, needsClick, sideStep } from "../test-out/jump.mjs";

test("foldState reads aria-expanded", () => {
	assert.equal(foldState("true"), true);
	assert.equal(foldState("false"), false);
	assert.equal(foldState(null), null);
	assert.equal(foldState("mixed"), null);
});

test("sideStep: l opens a closed row and leaves the rest alone", () => {
	assert.equal(sideStep(false, 1, true), "click");
	assert.equal(sideStep(true, 1, true), null);
	assert.equal(sideStep(null, 1, true), null);
});

test("sideStep: h closes an open row, else goes up to its group", () => {
	assert.equal(sideStep(true, -1, true), "click");
	assert.equal(sideStep(false, -1, true), "parent");
	assert.equal(sideStep(null, -1, true), "parent");
	assert.equal(sideStep(null, -1, false), null);
	assert.equal(sideStep(false, -1, false), null);
});

test("needsClick only when the state must change", () => {
	assert.equal(needsClick(true, true), false);
	assert.equal(needsClick(true, false), true);
	assert.equal(needsClick(false, true), true);
	assert.equal(needsClick(false, null), true);
	assert.equal(needsClick(null, null), false);
});

test("findAgain picks the same name nearest the old place", () => {
	assert.equal(findAgain(["a", "b", "a", "c", "a"], { label: "a", index: 3 }), 2);
	assert.equal(findAgain(["a", "b", "a"], { label: "a", index: 0 }), 0);
	assert.equal(findAgain(["x", "y"], { label: "a", index: 0 }), -1);
	assert.equal(findAgain([], { label: "a", index: 0 }), -1);
});

test("closedViews lists only views not open whose plugin is on", () => {
	const on = new Set(["clips:open-library", "reel:open-view"]);
	const out = closedViews(new Set(["reel-view"]), (id) => on.has(id));
	assert.deepEqual(
		out.map((k) => k.type),
		["clips-library"],
	);
});

test("every known view has a name, a command with a plugin id, and a type", () => {
	for (const k of KNOWN_VIEWS) {
		assert.ok(k.name && k.type && k.icon);
		assert.match(k.command, /^[a-z-]+:[a-z-]+$/);
	}
	assert.equal(new Set(KNOWN_VIEWS.map((k) => k.type)).size, KNOWN_VIEWS.length);
});

test("listedInMain keeps notes and drawings out, plugin pages in", () => {
	assert.equal(listedInMain("markdown"), false);
	assert.equal(listedInMain("excalidraw"), false);
	assert.equal(listedInMain("empty"), false);
	assert.equal(listedInMain("reel-view"), true);
	assert.equal(listedInMain("hours-review"), true);
});

// Three canvas cards in a row, and one under the first: A B C / D.
const A = { x: 0, y: 0, w: 100, h: 50 };
const B = { x: 200, y: 0, w: 100, h: 50 };
const C = { x: 400, y: 0, w: 100, h: 50 };
const D = { x: 20, y: 200, w: 100, h: 50 };
const CARDS = [A, B, C, D];

test("nearest: left and right stay on the row, nearest first", () => {
	assert.equal(nearest(A, CARDS, "right", 0), 1);
	assert.equal(nearest(B, CARDS, "right", 1), 2);
	assert.equal(nearest(C, CARDS, "left", 2), 1);
	assert.equal(nearest(A, CARDS, "left", 0), -1);
});

test("nearest: down and up take the next row, then the one most in line", () => {
	assert.equal(nearest(B, CARDS, "down", 1), 3);
	assert.equal(nearest(D, CARDS, "up", 3), 0);
	assert.equal(nearest(D, CARDS, "down", 3), -1);
});

test("nearest never picks the card you are on", () => {
	assert.equal(nearest(A, [A], "right", 0), -1);
	assert.equal(nearest(A, [A, { ...A }], "down", 0), -1);
});

test("movedIndex stops at both ends of the tab bar", () => {
	assert.equal(movedIndex(3, 0, -1), 0);
	assert.equal(movedIndex(3, 2, 1), 2);
	assert.equal(movedIndex(3, 1, 1), 2);
	assert.equal(movedIndex(3, 1, -1), 0);
});
