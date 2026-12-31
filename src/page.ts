// What a plugin page or pop-up can ask for with attributes: a grid that j k h l move through as you see it,
// tabs for H and L, and a back button for q. See README, "For plugin authors".
import { foldStep, onLine, stepInRow, type StopList } from "./lists";
import type { Actions } from "./motions";
import { type Box, type Direction, nearest } from "./jump";

// A base's cards and board are grids too: j k h l move as you see them.
const GRID = "[data-sidebar-jump-grid], .bases-cards-container, .bases-kanban-container";
const TAB = "[data-sidebar-jump-tab]";
const BACK = "[data-sidebar-jump-back]";

export type { Direction };

function boxOf(el: Element): Box {
	const r = el.getBoundingClientRect();
	return { x: r.left, y: r.top, w: r.width, h: r.height };
}

/** The closest of `others` in that direction on screen. Left and right stay on the same row. */
export function neighbour(from: Element, others: Element[], dir: Direction): Element | null {
	return others[nearest(boxOf(from), others.map(boxOf), dir, others.indexOf(from))] ?? null;
}

/** One move inside a grid. False when the cursor is not in a grid, so the key does its usual job. */
function gridMove(list: StopList, dir: Direction): boolean {
	const rows = list.rows();
	const row = rows[list.current(rows)];
	const grid = row?.closest(GRID);
	if (!row || !grid) return false;
	const cells = rows.filter((r) => grid.contains(r));
	const next = neighbour(row, cells, dir);
	if (next) {
		list.go(next);
		return true;
	}
	// Past the top or the bottom row: on to what comes before or after the grid.
	if (dir === "up" || dir === "down") {
		const edge = cells[dir === "down" ? cells.length - 1 : 0];
		const out = edge ? rows[rows.indexOf(edge) + (dir === "down" ? 1 : -1)] : undefined;
		if (out) list.go(out);
	}
	return true;
}

function visible(box: HTMLElement, selector: string): HTMLElement[] {
	return Array.from(box.querySelectorAll<HTMLElement>(selector)).filter((el) => el.isShown());
}

/** The moves for a plugin page or pop-up: rows with buttons, grids, tabs and back. */
export function pageActions(list: StopList, box: HTMLElement, madeFocusable: Set<HTMLElement>): Partial<Actions> {
	const side = (by: 1 | -1): boolean => {
		const rows = list.rows();
		return stepInRow(rows[list.current(rows)], by, madeFocusable) || gridMove(list, by > 0 ? "right" : "left");
	};
	const here = () => {
		const rows = list.rows();
		return rows[list.current(rows)];
	};
	const act: Partial<Actions> = {
		// A row that folds (aria-expanded): l opens it, h closes it or goes up to its group. A button picked with l first.
		left: () => {
			const rows = list.rows();
			const row = rows[list.current(rows)];
			return stepInRow(row, -1, madeFocusable) || gridMove(list, "left") || foldStep(list, row, -1);
		},
		right: () => foldStep(list, here(), 1) || side(1),
		vertical: (by) => {
			// Only one line of buttons (Cancel and OK in a small pop-up): j and k move along it too.
			const rows = list.rows();
			const only = rows.length === 1 ? rows[0] : undefined;
			if (only && onLine(only)) {
				for (let i = 0; i < Math.abs(by); i++) if (!stepInRow(only, by > 0 ? 1 : -1, madeFocusable)) break;
				list.current(list.rows());
				return true;
			}
			let moved = false;
			for (let i = 0; i < Math.abs(by); i++) {
				if (!gridMove(list, by > 0 ? "down" : "up")) break;
				moved = true;
			}
			return moved;
		},
	};
	const tabs = visible(box, TAB);
	if (tabs.length > 1) {
		act.tab = (by, to) => {
			const on = tabs.findIndex((t) => t.matches("[aria-current], [aria-selected='true'], .is-active"));
			const next = tabs[to ? Math.min(to, tabs.length) - 1 : (((Math.max(on, 0) + by) % tabs.length) + tabs.length) % tabs.length];
			next?.click();
			if (next?.isConnected) list.go(next);
		};
	}
	const back = visible(box, BACK)[0];
	if (back) act.back = () => back.click();
	return act;
}
