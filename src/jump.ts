// Pure parts of the plugin-author contract and of "go back": no Obsidian, no page. Tested in test/jump.test.mjs.

/** The attributes a plugin puts on its markup (see README, "For plugin authors"). */
export const JUMP = {
	row: "data-sidebar-jump-row",
	open: "data-sidebar-jump-open",
	scroll: "data-sidebar-jump-scroll",
	current: "data-sidebar-jump-current",
	fold: "data-sidebar-jump-fold",
	group: "data-sidebar-jump-group",
	groupBox: "data-sidebar-jump-group-box",
	label: "data-sidebar-jump-label",
} as const;

/** The row a view marks as its own current one: the contract mark, or aria-current on a contract row. */
export const CURRENT_SEL = `[${JUMP.current}], [${JUMP.row}][aria-current]:not([aria-current='false'])`;

/** aria-expanded as a state: true open, false closed, null for a row that does not fold. */
export function foldState(value: string | null | undefined): boolean | null {
	return value === "true" ? true : value === "false" ? false : null;
}

/**
 * h and l on a row that folds. l opens a closed one; h closes an open one, else goes up to its group.
 * "click" means: press the fold control. "parent": go to the group row. null: not this row's job.
 */
export function sideStep(state: boolean | null, by: 1 | -1, hasParent: boolean): "click" | "parent" | null {
	if (by > 0) return state === false ? "click" : null;
	if (state === true) return "click";
	return hasParent ? "parent" : null;
}

/** True when a fold control must be pressed to reach `open` (null: toggle). */
export function needsClick(state: boolean | null, open: boolean | null): boolean {
	if (state === null) return false;
	return open === null || open !== state;
}

/**
 * A row you were on, found again after the view drew itself anew: the row with the same name nearest its
 * old place. -1 when no row has that name.
 */
export function findAgain(labels: string[], key: { label: string; index: number }): number {
	let best = -1;
	for (let i = 0; i < labels.length; i++) {
		if (labels[i] !== key.label) continue;
		if (best < 0 || Math.abs(i - key.index) < Math.abs(best - key.index)) best = i;
	}
	return best;
}

/** A plugin view that is not open, listed in the pane picker by the command that opens it. */
export interface KnownView {
	type: string;
	name: string;
	command: string;
	icon: string;
}

/** The views of the Obsi plugins. They open with their own command, so they land where their plugin puts them. */
export const KNOWN_VIEWS: KnownView[] = [
	{ type: "clips-library", name: "Clips library", command: "clips:open-library", icon: "library" },
	{ type: "clips-panel", name: "Clips search", command: "clips:open-panel", icon: "search" },
	{ type: "reel-view", name: "Reel library", command: "reel:open-view", icon: "film" },
	{ type: "spaced-writing-panel", name: "Spaced Writing", command: "spaced-writing:start-session", icon: "pen-line" },
	{ type: "hours-today", name: "Hours today", command: "hours:open-today", icon: "clock" },
	{ type: "hours-review", name: "Hours review", command: "hours:open-review", icon: "calendar-range" },
];

/** The known views to offer: not open now, and their plugin is on (its command exists). */
export function closedViews(openTypes: Set<string>, hasCommand: (id: string) => boolean, known: KnownView[] = KNOWN_VIEWS): KnownView[] {
	return known.filter((k) => !openTypes.has(k.type) && hasCommand(k.command));
}

/** Views with keys of their own, or that are notes: the pane picker lists them only in a side bar. */
export const OWN_KEYS = new Set(["markdown", "canvas", "graph", "localgraph", "pdf", "image", "audio", "video", "empty", "webviewer", "bases", "excalidraw", "kanban", "release-notes"]);

/** A main-area tab the pane picker lists: a plugin's page, such as a library, not a note or a drawing. */
export function listedInMain(type: string): boolean {
	return !OWN_KEYS.has(type);
}

/** A box on the page or on a canvas: left, top, width and height. */
export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

export type Direction = "up" | "down" | "left" | "right";

/**
 * The closest box in that direction from `from`, as an index into `boxes`, or -1. Left and right stay on the same
 * row; up and down take the next row first, then the one most in line. `skip` is the index of `from` itself.
 */
export function nearest(from: Box, boxes: Box[], dir: Direction, skip = -1): number {
	const vertical = dir === "up" || dir === "down";
	const sign = dir === "down" || dir === "right" ? 1 : -1;
	let best = -1;
	let bestScore = Infinity;
	boxes.forEach((b, i) => {
		if (i === skip) return;
		const dx = b.x + b.w / 2 - (from.x + from.w / 2);
		const dy = b.y + b.h / 2 - (from.y + from.h / 2);
		const sameRow = b.y < from.y + from.h - 2 && b.y + b.h > from.y + 2;
		if (vertical ? sameRow || sign * dy <= 0 : !sameRow || sign * dx <= 2) return;
		const score = vertical ? Math.abs(dy) * 1000 + Math.abs(dx) : Math.abs(dx);
		if (score < bestScore) {
			bestScore = score;
			best = i;
		}
	});
	return best;
}

/** Where a tab lands when it moves `by` places in a row of `count` tabs: never past either end. */
export function movedIndex(count: number, at: number, by: number): number {
	return Math.max(0, Math.min(count - 1, at + by));
}

/** The attribute a view puts on itself (or any part of itself) to keep keys from Sidebar Jump. See README. */
export const OWN_KEYS_ATTR = "data-sidebar-jump-own-keys";
/** The older, narrower form: data-sidebar-jump-keys="digits". */
export const OWN_KEYS_ATTR_OLD = "data-sidebar-jump-keys";

/** Keys Sidebar Jump keeps even in a view that owns every plain key: next and previous tab, the command line, the way out. */
const KEPT = ["H", "L", ":", "Escape"];

/**
 * Does a view that set data-sidebar-jump-own-keys to `value` keep this key for itself?
 * Empty value: every plain key, except H, L, : and Escape. Otherwise a space-separated list: key names
 * ("j", "Enter", "G"), "digits" for 0 to 9, and "ctrl+d" style names for keys with Ctrl.
 * A key with Alt or the Windows key is never kept.
 */
export function ownsKey(value: string | null | undefined, key: string, ctrl = false, alt = false): boolean {
	if (value == null || alt) return false;
	const tokens = value.trim().split(/\s+/).filter(Boolean);
	if (!tokens.length) return !ctrl && !KEPT.includes(key);
	const name = ctrl ? "ctrl+" + key.toLowerCase() : key;
	return tokens.some((t) => t === name || (!ctrl && t === "digits" && /^[0-9]$/.test(key)));
}

/** The parts of an element propertyEscapeTarget reads, so it can be tested without a page. */
export interface PropertyEl {
	closest(selector: string): PropertyEl | null;
	querySelectorAll(selector: string): ArrayLike<PropertyEl>;
}

/**
 * Escape in a property's text box (its name, its value, its tags), in File properties or a note: where the
 * keyboard goes. A tags box goes to its last tag, so h and l go on along the tags; any other box goes to its
 * property's row, as Obsidian's own second Escape does. Escape on a tag goes to the row too (Obsidian would
 * put the cursor back in the tags box). Null when the element is not part of a property.
 */
export function propertyEscapeTarget<T extends PropertyEl>(box: T): T | null {
	const row = box.closest(".metadata-property");
	if (!row || !box.closest(".metadata-container")) return null;
	if (box.closest(".multi-select-pill")) return row as T;
	const tags = box.closest(".multi-select-container");
	const pills = tags ? tags.querySelectorAll(".multi-select-pill") : [];
	return (pills.length ? pills[pills.length - 1] : row) as T;
}
