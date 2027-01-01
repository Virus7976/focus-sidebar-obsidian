// A "list" is whatever the Vim keys move through: a side bar tree (file list, outline, tags, bookmarks),
// plain rows (search results, backlinks), or the Settings window. The motions only use this interface.
import { CURRENT_SEL, foldState, JUMP, needsClick, OWN_KEYS_ATTR, OWN_KEYS_ATTR_OLD, ownsKey, sideStep } from "./jump";

/** Internal parts of Obsidian's trees. Not typed by Obsidian; every use is checked. */
export interface Tree {
	activeDom?: TreeItem | null;
	focusedItem?: TreeItem | null;
	root?: TreeItem;
	setFocusedItem?(item: TreeItem | null): void;
	setCollapseAll?(collapsed: boolean): void;
	handleRenameFocusedItem?(evt?: KeyboardEvent): void;
}
export interface TreeItem {
	selfEl?: HTMLElement;
	collapsible?: boolean;
	collapsed?: boolean;
	parent?: TreeItem;
	vChildren?: { children?: TreeItem[] };
	childrenEl?: HTMLElement;
	setCollapsed?(collapsed: boolean, animate?: boolean): unknown;
	getTitle?(): string;
}

/** How the cursor row comes into view. Set from the plugin's settings. */
export const view = { center: false };

/**
 * Bring a row into view. With "Keep the cursor in the middle" on, it scrolls smoothly so the row sits in the
 * middle of the pane, as Vim's scrolloff does. Otherwise only as far as needed.
 */
export function bringIntoView(el: Element | null | undefined) {
	if (!el) return;
	if (view.center) el.scrollIntoView({ block: "center", behavior: "smooth" });
	else el.scrollIntoView({ block: "nearest" });
}

/** A stop, so a very long list cannot hang the app. */
export const MAX_ROWS = 20000;

export interface List {
	/** The rows you can move to, top to bottom. Rows inside folded groups are left out. */
	rows(): Element[];
	/** Index of the row you are on, or -1. */
	current(rows: Element[]): number;
	/** Move to a row: mark it and show it. */
	go(row: Element): void;
	/** The text the row starts with, for f and t. */
	label(row: Element): string;
	/** A folder, a heading with children, or the first row of a settings group: what { and } stop on. */
	isGroup(row: Element, rows: Element[], i: number): boolean;
	/** The element that scrolls. */
	scroller(): HTMLElement | null;
	/** The drawn row element, for scrolling and size. */
	el(row: Element): HTMLElement | null;
	parent?(row: Element): Element | null;
	/** open: true unfolds, false folds, null toggles. */
	fold?(row: Element, open: boolean | null): void;
	foldAll?(open: boolean): void;
	/**
	 * f on a line of stops side by side: go to the next one on that line whose name passes the test, after
	 * the one you are on (fresh: from the line's start, or its end for F). False when there is none.
	 */
	findOnLine?(row: Element, test: (name: string) => boolean, dir: 1 | -1, fresh: boolean): boolean;
	/** A button above the list (the pane's icon buttons, a search's options): k from the first row goes there; gg, G and { } skip it. */
	isHead?(row: Element): boolean;
}

/** Controls that can sit above a side pane's list. */
const HEAD_CTL = ".clickable-icon, select:not(.is-measuring), button, [role='button'], .text-icon-button";

/**
 * The controls above a side pane's list: the row of icon buttons (New note, Sort, Collapse all), and in Search
 * its options and its sort. Before, only a mouse could reach them. Not the pane's header in the main area.
 */
export function headStops(container: HTMLElement, rowSel: string): HTMLElement[] {
	const first = container.querySelector(rowSel);
	return Array.from(container.querySelectorAll<HTMLElement>(HEAD_CTL)).filter(
		(el) =>
			shown(el) &&
			!(el as HTMLButtonElement).disabled &&
			!el.closest(".view-header, .tree-item, [data-sidebar-jump-ignore]") &&
			!el.parentElement?.closest(HEAD_CTL) &&
			(!first || !!(el.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING)),
	);
}

/** A tree's items are kept in a map from row element, so the list can use elements as rows. */
export class TreeList implements List {
	private byEl = new Map<Element, TreeItem>();
	constructor(
		private tree: Tree,
		private container: HTMLElement,
		private madeFocusable?: Set<HTMLElement>,
	) {}

	/** The pane's buttons above the tree, one stop per line of them. */
	private head(): HTMLElement[] {
		return byLine(headStops(this.container, ".tree-item-self"));
	}

	isHead(row: Element): boolean {
		return !this.byEl.has(row);
	}

	rows(): Element[] {
		this.byEl.clear();
		const out: Element[] = this.head();
		const walk = (items: TreeItem[] | undefined) => {
			for (const item of items ?? []) {
				if (out.length >= MAX_ROWS) return;
				if (!item.selfEl) continue;
				out.push(item.selfEl);
				this.byEl.set(item.selfEl, item);
				// Not into a folded folder, nor one whose files are not drawn (see fold).
				if (!(item.collapsible && item.collapsed) && !filesGone(item)) walk(item.vChildren?.children);
			}
		};
		walk(this.tree.root?.vChildren?.children);
		return out;
	}
	private item(row: Element): TreeItem | undefined {
		return this.byEl.get(row);
	}
	current(rows: Element[]): number {
		// On a button above the tree.
		const a = this.container.doc.activeElement;
		if (a && a !== this.container && this.container.contains(a)) {
			const i = rows.findIndex((r) => this.isHead(r) && inStop(r, a));
			if (i >= 0) return i;
		}
		const f = this.tree.focusedItem?.selfEl ?? this.tree.activeDom?.selfEl ?? this.container.querySelector(".tree-item-self.is-active");
		return f ? rows.indexOf(f) : -1;
	}
	go(row: Element) {
		const item = this.item(row);
		if (!item) {
			// Up to a button above the tree: the tree's own mark goes, so one place shows where you are.
			this.tree.setFocusedItem?.(null);
			const el = row as HTMLElement;
			const line = lineOf.get(el);
			const a = el.doc.activeElement;
			if (line && a && line.some((m) => m === a || m.contains(a))) return;
			focusStop(line ? inLine(line, a) : el, this.madeFocusable ?? new Set());
			return;
		}
		// Back down from a button: the pane takes the keyboard again, so the tree's keys work.
		const a = this.container.doc.activeElement as HTMLElement | null;
		if (a && a !== this.container && this.container.contains(a) && !a.closest(".tree-item")) {
			clearRing();
			if (!this.container.hasAttribute("tabindex")) this.container.setAttribute("tabindex", "-1");
			this.container.focus({ preventScroll: true });
		}
		this.tree.setFocusedItem?.(item);
		// Obsidian scrolls the row just into view; in the middle when that is set.
		if (view.center) bringIntoView(item.selfEl);
	}
	label(row: Element): string {
		const item = this.item(row);
		if (!item) return (lineOf.get(row) ?? [row]).map(stopName).join("  ");
		return (item.getTitle?.() ?? row.textContent ?? "").trim();
	}
	isGroup(row: Element): boolean {
		const item = this.item(row);
		return !!item?.collapsible && !!item.vChildren?.children?.length;
	}
	scroller(): HTMLElement | null {
		return this.container.querySelector<HTMLElement>(".nav-files-container, .view-content");
	}
	el(row: Element): HTMLElement | null {
		return row as HTMLElement;
	}
	parent(row: Element): Element | null {
		const p = this.item(row)?.parent;
		return p && p !== this.tree.root ? (p.selfEl ?? null) : null;
	}
	fold(row: Element, open: boolean | null) {
		const item = this.item(row);
		if (!item?.collapsible || !item.setCollapsed) return;
		// A folder Obsidian marks open but whose files are gone: its close animation ended late and took
		// them away. Close it and open it again, so the files come back.
		if (open !== false && !item.collapsed && filesGone(item)) {
			void item.setCollapsed(true, false);
			void item.setCollapsed(false, false);
			return;
		}
		const collapse = open === null ? !item.collapsed : !open;
		// No animation: Obsidian's close animation can end after you open the folder again, and then it
		// takes the files away while the folder still looks open.
		if (collapse !== item.collapsed) void item.setCollapsed(collapse, false);
	}
	/** True for a row that opens and closes (a folder). */
	isFolder(row: Element): boolean {
		return !!this.item(row)?.collapsible;
	}
	/** True for a folder whose files show (or should show). */
	isOpen(row: Element): boolean {
		const item = this.item(row);
		return !!item?.collapsible && !item.collapsed;
	}
	/** True when the folder is marked open, but its files are not drawn. */
	isBroken(row: Element): boolean {
		const item = this.item(row);
		return !!item?.collapsible && !item.collapsed && filesGone(item);
	}
	foldAll(open: boolean) {
		this.tree.setCollapseAll?.(!open);
	}
}

/** Plain rows with no tree behind them (search results, backlinks): the plugin draws its own ring. */
/** Controls under an open row that j and k stop on, as well as the rows. */
const INNER = ["button", "a[href]", "[role='button']", "input[type='checkbox']"];
export class RowList implements List {
	constructor(
		private container: HTMLElement,
		private selector: string,
		private cursor: () => Element | null,
		private setCursor: (row: HTMLElement) => void,
		private madeFocusable?: Set<HTMLElement>,
	) {}
	rows(): Element[] {
		// The rows, and the buttons a row shows when it opens (such as Right and Wrong under a word):
		// those are stops too, in page order. Buttons inside a row itself belong to that row.
		// The pane's buttons at the top (filter, sort, new; in Search its options) come first: k from the first
		// row goes up to them. Buttons side by side are one line: j and k pass it in one step, h and l move along it.
		// Plain buttons and links between and below the rows (Load more, a plugin's own button) are stops too.
		const extra = INNER.join(", ");
		const head = headStops(this.container, this.selector);
		const body = Array.from(this.container.querySelectorAll<HTMLElement>(`${this.selector}, ${extra}`)).filter((r) => {
			if (!r.isShown() || r.closest(".is-collapsed > .tree-item-children")) return false;
			if (r.matches(this.selector)) return true;
			return (
				!r.parentElement?.closest(this.selector) &&
				!(r as HTMLButtonElement).disabled &&
				!r.closest("[data-sidebar-jump-ignore], .view-header, .search-input-container, .nav-header")
			);
		});
		return byLine([...head, ...body.filter((r) => !head.includes(r))]);
	}
	isHead(row: Element): boolean {
		if (row.matches(this.selector) || row.closest(".tree-item")) return false;
		// Above the first row only: a button below the list (Load more) is part of the list.
		const first = this.container.querySelector(this.selector);
		return !first || !!(row.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING);
	}
	current(rows: Element[]): number {
		// A plugin that moves the keyboard to a row itself (Clips does, on Escape from its search box):
		// that row is where you are.
		const focused = this.container.doc.activeElement;
		const c = this.cursor();
		if (focused && focused !== c && focused !== this.container && ((focused as HTMLElement).tabIndex >= 0 || lineOf.has(focused))) {
			const i = rows.findIndex((r) => inStop(r, focused));
			if (i >= 0) {
				// Moved along a line with h or l: the cursor goes with it.
				if (lineOf.has(focused)) this.setCursor(focused as HTMLElement);
				return i;
			}
		}
		if (c) return rows.findIndex((r) => inStop(r, c));
		const active = rows.findIndex((r) => r.hasClass("is-active"));
		if (active >= 0) return active;
		// The row the plugin marks as its current one (see README, "For plugin authors").
		const own = this.container.querySelector(CURRENT_SEL);
		const marked = own ? rows.findIndex((r) => r === own || r.contains(own) || own.contains(r)) : -1;
		if (marked >= 0) return marked;
		// Nothing marked yet: just above the first row, so the first j lands on a row, not a top button.
		const first = rows.findIndex((r) => r.matches(this.selector));
		return first > 0 ? first - 1 : -1;
	}
	go(row: Element) {
		const focused = row.doc.activeElement as HTMLElement | null;
		// A line of buttons: the one under you, or the one you are on.
		const line = lineOf.get(row);
		const el = line ? inLine(line, focused) : (row as HTMLElement);
		this.setCursor(el);
		// A row the plugin made focusable (a clip card) gets the keyboard too, so its own buttons and
		// keys follow the cursor. On a row that cannot take it, the pane takes it back from the last one.
		if ((el.hasAttribute("tabindex") || line) && el.tabIndex >= 0) el.focus({ preventScroll: true });
		// A button above the list takes the keyboard, so h and l move along its line and Enter presses it.
		else if (line || this.isHead(el) || !el.matches(this.selector)) {
			if (!el.hasAttribute("tabindex")) {
				el.setAttribute("tabindex", "-1");
				this.madeFocusable?.add(el);
			}
			el.focus({ preventScroll: true });
		}
		// Any focused thing in the pane, such as a top button you went up to with k: else j would start from it again.
		else if (focused && focused !== el && focused !== this.container && this.container.contains(focused)) {
			if (!this.container.hasAttribute("tabindex")) this.container.setAttribute("tabindex", "-1");
			this.container.focus({ preventScroll: true });
		}
	}
	label(row: Element): string {
		if (this.isHead(row)) return (lineOf.get(row) ?? [row]).map(stopName).join("  ");
		return (row.getAttribute(JUMP.label) ?? row.textContent ?? "").trim();
	}
	isGroup(row: Element): boolean {
		return !!row.querySelector(".collapse-icon");
	}
	scroller(): HTMLElement | null {
		return paneScroller(this.container);
	}
	el(row: Element): HTMLElement | null {
		return row as HTMLElement;
	}
	parent(row: Element): Element | null {
		return row.parentElement?.parentElement?.closest(".tree-item")?.querySelector(":scope > .tree-item-self") ?? null;
	}
	fold(row: Element, open: boolean | null) {
		const icon = row.querySelector<HTMLElement>(".collapse-icon");
		const collapsed = !!row.parentElement?.hasClass("is-collapsed");
		if (icon && (open === null || open === collapsed)) icon.click();
	}
	/** zR and zM: open or close every group, as Obsidian's Search does with its fold button. */
	foldAll(open: boolean) {
		for (const row of Array.from(this.container.querySelectorAll<HTMLElement>(this.selector))) if (row.isShown() && this.isGroup(row)) this.fold(row, open);
	}
}

/** The Settings window: the list of tabs on the left, or the settings of the open tab on the right. */
export class SettingsList implements List {
	constructor(
		private nav: boolean,
		private root: HTMLElement,
	) {}
	rows(): Element[] {
		const sel = this.nav ? ".vertical-tab-nav-item" : ".setting-item";
		const box = this.root.querySelector(this.nav ? ".vertical-tab-header" : ".vertical-tab-content-container") ?? this.root;
		return Array.from(box.querySelectorAll<HTMLElement>(sel)).filter((r) => r.isShown());
	}
	current(rows: Element[]): number {
		const a = this.root.doc.activeElement;
		return rows.findIndex((r) => r === a || r.contains(a));
	}
	go(row: Element) {
		const el = row as HTMLElement;
		if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
		el.focus({ preventScroll: true });
		bringIntoView(el);
	}
	label(row: Element): string {
		const name = this.nav ? row : (row.querySelector(".setting-item-name") ?? row);
		return (name.textContent ?? "").trim();
	}
	isGroup(row: Element, rows: Element[], i: number): boolean {
		if (row.hasClass("setting-item-heading")) return true;
		const group = (r: Element | undefined) => r?.closest(".vertical-tab-header-group, .setting-group") ?? null;
		return i === 0 || group(rows[i - 1]) !== group(row);
	}
	scroller(): HTMLElement | null {
		return this.root.querySelector<HTMLElement>(this.nav ? ".vertical-tab-header" : ".vertical-tab-content");
	}
	el(row: Element): HTMLElement | null {
		return row as HTMLElement;
	}
}

// ---------- Any window: stops ----------

/**
 * Things you can move to and use in any window, with no setup by the plugin that made it:
 * settings rows, buttons, links, switches, text boxes, tabs. Plugin authors can add their own
 * with data-sidebar-jump-row (see README, "For plugin authors").
 */
const STOP =
	"[data-sidebar-jump-row], .setting-item, button, a[href], input:not([type='hidden']), select, textarea, .clickable-icon, .checkbox-container, " +
	"[role='button'], [role='tab'], [role='option'], [role='menuitem'], [role='link'], [role='checkbox'], [role='switch'], [role='treeitem'], [role='listitem'], [role='row'], " +
	"[tabindex]:not([tabindex='-1']), summary, .tree-item-self";
/** A stop's own parts are not stops of their own: a settings row is one stop, with its controls inside. */
const OWNER = "[data-sidebar-jump-row], .setting-item";
const RING = "sidebar-jump-stop";
/** Search and filter boxes are not stops: j would walk into them and start typing. gi and / go there. */
/** A box with its own keys, such as a grid: one stop for j and k. Its keys inside are its own. */
const BOX = "[data-sidebar-jump-box]";
const SEARCH = ".search-input-container, .setting-group-search, input[type='search']";
const TEXT_INPUT = /^(text|search|email|url|tel|password|number|date|time|datetime-local|month|week)$/;

let ringEl: HTMLElement | null = null;

/**
 * Stops side by side on one line, such as a row of filter chips: j and k see the line as one stop and go
 * to the line above or below. h and l move along it (stepInRow). Filled by StopList.rows.
 */
const lineOf = new WeakMap<Element, HTMLElement[]>();

/** The box a stop sits in, for lines: a wrapper that holds only this stop (a base's toolbar) counts as the stop. */
function lineParent(el: HTMLElement): Element | null {
	const p = el.parentElement;
	return p && p.childElementCount === 1 && !p.matches(OWNER) ? p.parentElement : p;
}

function sameLine(a: HTMLElement, b: HTMLElement): boolean {
	if (lineParent(a) !== lineParent(b) || a.matches(`${OWNER}, ${BOX}`) || b.matches(`${OWNER}, ${BOX}`)) return false;
	const x = a.getBoundingClientRect();
	const y = b.getBoundingClientRect();
	return x.height > 0 && y.height > 0 && x.top < y.bottom - 2 && y.top < x.bottom - 2;
}

/** One stop per line: the first stop of each line stands for all of it. */
function byLine(stops: HTMLElement[]): HTMLElement[] {
	const out: HTMLElement[] = [];
	let run: HTMLElement[] = [];
	const flush = () => {
		if (!run.length) return;
		if (run.length > 1) for (const m of run) lineOf.set(m, run);
		else lineOf.delete(run[0]);
		out.push(run[0]);
		run = [];
	};
	for (const stop of stops) {
		const last = run[run.length - 1];
		if (last && sameLine(last, stop)) run.push(stop);
		else {
			flush();
			run = [stop];
		}
	}
	flush();
	return out;
}

/** Give a stop the keyboard and the ring. */
export function focusStop(el: HTMLElement, madeFocusable: Set<HTMLElement>) {
	if (el.tabIndex < 0 && !el.hasAttribute("tabindex")) {
		el.setAttribute("tabindex", "-1");
		madeFocusable.add(el);
	}
	el.focus({ preventScroll: true });
	bringIntoView(el);
	pick(null);
	if (ringEl !== el) {
		ringEl?.removeClass(RING);
		ringEl = el;
	}
	el.addClass(RING);
}

/** The stop of a line to land on: the one you are on, else the one nearest across from you, else the first. */
function inLine(line: HTMLElement[], from: Element | null): HTMLElement {
	if (from && line.some((m) => m === from || m.contains(from))) return line.find((m) => m === from || m.contains(from))!;
	if (!from || from === from.doc.body) return line[0];
	const mid = (r: DOMRect) => r.left + r.width / 2;
	const x = mid(from.getBoundingClientRect());
	return line.reduce((best, m) => (Math.abs(mid(m.getBoundingClientRect()) - x) < Math.abs(mid(best.getBoundingClientRect()) - x) ? m : best));
}

/**
 * A line of buttons (such as the top buttons of a plugin pane) stands in the list as its first one. This is
 * the one you are on, which you moved to with h or l. Enter must use it, not the first.
 */
export function lineMember(row: Element): Element {
	const line = lineOf.get(row);
	const a = row.doc.activeElement;
	return (line && a && line.find((m) => m === a || m.contains(a))) || row;
}

/** True when el is on a line of stops side by side. */
export function onLine(el: Element): boolean {
	return lineOf.has(el);
}

/** The name of one stop on a line, for f. */
function stopName(m: Element): string {
	return (m.getAttribute("aria-label") ?? m.textContent ?? "").trim();
}

/** True when el is this stop, is inside it, or is on its line. */
function inStop(stop: Element, el: Element | null): boolean {
	if (!el) return false;
	return (lineOf.get(stop) ?? [stop]).some((m) => m === el || m.contains(el));
}

/**
 * The keyboard moved by itself (Tab, or the page moved it): the ring goes with it, so the ring never
 * marks one button while Enter would use another. Outside the ring's own place, nothing changes.
 */
export function ringFollows(target: Element | null) {
	if (!ringEl || !target || target === ringEl || !ringEl.isConnected || !("addClass" in target)) return;
	const el = target as HTMLElement;
	const place = ringEl.closest(".modal, .workspace-leaf-content, .vertical-tab-content-container");
	if (!place?.contains(el)) return;
	ringEl.removeClass(RING);
	ringEl = null;
	if (el.matches("button, a[href], select, [role='button'], input[type='checkbox'], .clickable-icon")) {
		ringEl = el;
		el.addClass(RING);
	}
}

/** Remove the ring from the page, for unload. */
export function clearRing() {
	ringEl?.removeClass(RING);
	ringEl = null;
}

function scrolls(el: HTMLElement): boolean {
	return el.scrollHeight > el.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(el).overflowY);
}

/**
 * The part of a pane that scrolls. Mostly .view-content, but a plugin can scroll a box inside it
 * (Spaced Writing scrolls .sw-panel-body), and then .view-content never moves.
 */
export function paneScroller(container: HTMLElement): HTMLElement {
	// The plugin says which part scrolls: no search through the pane.
	const own = container.querySelector<HTMLElement>(`[${JUMP.scroll}]`);
	if (own?.isShown()) return own;
	const content = container.querySelector<HTMLElement>(".view-content") ?? container;
	if (scrolls(content)) return content;
	return Array.from(content.querySelectorAll<HTMLElement>("*")).find(scrolls) ?? content;
}

/** On screen. SVG parts have no isShown, so they count by their size. */
function shown(el: Element): boolean {
	const h = el as HTMLElement;
	// A see-through copy that cannot be clicked (Bases measures its cards with one) is not there.
	if (el.closest("[style*='opacity: 0'][style*='pointer-events: none']")) return false;
	if (typeof h.isShown === "function") return h.isShown();
	const box = el.getBoundingClientRect();
	return box.width > 0 && box.height > 0;
}

/** True for an element you type into. */
export function isTyping(el: Element): boolean {
	// A dropdown is not typed into: j and k move on from it, Enter opens it.
	if (el.tagName === "TEXTAREA") return true;
	if (el.tagName === "INPUT") return TEXT_INPUT.test((el as HTMLInputElement).type || "text");
	return (el as HTMLElement).isContentEditable;
}

/**
 * An open folder whose files are not drawn (a late close animation took them away, see TreeList.fold).
 * A folder far off screen is not drawn at all (the list draws only rows near the view): that is not it.
 */
function filesGone(item: TreeItem): boolean {
	return !!item.childrenEl && !!item.selfEl?.isConnected && !item.childrenEl.isConnected;
}

export class StopList implements List {
	constructor(
		private root: HTMLElement,
		/** Elements this plugin gave a tabindex to, so unload can take it away again. */
		private madeFocusable: Set<HTMLElement>,
		/** More things to stop on, for a place whose rows are plain boxes (a base's rows). */
		private extra = "",
		/** Boxes that take the keyboard but hold the rows: not stops themselves (a base's table). */
		private skip = "",
		/** A side pane: buttons above its first row (a plugin's toolbar) are its head, as above the file list. */
		private headAbove = false,
	) {}

	rows(): Element[] {
		const out: HTMLElement[] = [];
		const seen = new Set<Element>();
		for (const el of Array.from(this.root.querySelectorAll<HTMLElement>(this.extra ? `${STOP}, ${this.extra}` : STOP))) {
			if (out.length >= MAX_ROWS) break;
			// A box with its own keys (a grid of emoji) is one stop. Inside it, its own keys work.
			const box = el.closest<HTMLElement>(BOX);
			if (box && this.root.contains(box)) {
				if (!seen.has(box) && shown(box)) {
					seen.add(box);
					out.push(box);
				}
				continue;
			}
			// The close X of a pop-up is skipped: Escape closes it.
			if (el.closest("[data-sidebar-jump-ignore], .modal-close-button") || (el.hasClass("modal-header-button") && el.querySelector(".lucide-x"))) continue;
			if (this.skip && el.matches(this.skip)) continue;
			if (el.closest(SEARCH) && !el.parentElement?.closest(OWNER)) continue;
			if ((el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true" || !shown(el)) continue;
			// A control inside a settings row (or a marked row) belongs to that row.
			const owner = el.parentElement?.closest<HTMLElement>(OWNER);
			const stop = owner && this.root.contains(owner) ? owner : el;
			if (seen.has(stop)) continue;
			// A stop inside another stop (an icon in a button) is part of it.
			if (stop !== el || !out.some((o) => o.contains(stop))) {
				seen.add(stop);
				out.push(stop);
			}
		}
		// The row of icon buttons at the top of a pane (as above the file list) comes first: the first j goes past
		// it to the list, and k from the first row goes up to it (see isHead).
		return byLine(out.length ? out : this.clickables());
	}
	isHead(row: Element): boolean {
		if (row.closest(".nav-header, .bases-header")) return true;
		if (!this.headAbove || row.closest(`${OWNER}, .tree-item, [role='treeitem'], [role='listitem'], [role='row']`)) return false;
		// A plugin's own toolbar: buttons before the first row of the list.
		const first = this.root.querySelector(`[data-sidebar-jump-row], .tree-item-self, [role='treeitem'], [role='listitem'], [role='row']`);
		return !!first && !!(row.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING) && !!row.closest(`${HEAD_CTL}, [tabindex]`);
	}
	/**
	 * A page with no buttons or links at all, such as a calendar made of plain boxes: the things that show
	 * a hand cursor are the things to click. Only the outer one of nested ones counts.
	 */
	private clickables(): HTMLElement[] {
		const out: HTMLElement[] = [];
		const all = Array.from(this.root.querySelectorAll<HTMLElement>("*")).slice(0, 4000);
		for (const el of all) {
			if (out.length >= MAX_ROWS) break;
			if (!shown(el) || el.closest("[data-sidebar-jump-ignore]")) continue;
			if (getComputedStyle(el).cursor !== "pointer") continue;
			if (out.some((o) => o.contains(el))) continue;
			out.push(el);
		}
		return out;
	}
	current(rows: Element[]): number {
		const a = this.root.doc.activeElement;
		let i = a && a !== this.root.doc.body ? rows.findIndex((r) => inStop(r, a)) : -1;
		if (i < 0 && ringEl) i = rows.findIndex((r) => inStop(r, ringEl));
		// Nothing picked yet: the row the plugin marks as its current one.
		if (i < 0) {
			const own = this.root.querySelector(CURRENT_SEL);
			if (own) i = rows.findIndex((r) => r === own || r.contains(own));
		}
		return i;
	}
	go(row: Element) {
		const el = row as HTMLElement;
		// Into a box with its own keys: to its picked item, else its first. The box draws its own focus.
		if (el.matches(BOX)) {
			const inner = el.querySelector<HTMLElement>('[aria-selected="true"], .is-selected') ?? el.querySelector<HTMLElement>(STOP);
			if (inner) {
				ringEl?.removeClass(RING);
				ringEl = null;
				inner.focus();
				bringIntoView(inner);
				return;
			}
		}
		// A line of stops: stay on the one you are on, else the one under you, as j and k keep the column in Vim.
		const line = lineOf.get(el);
		if (line) {
			const a = el.doc.activeElement;
			if (a && line.some((m) => m === a || m.contains(a))) return;
			focusStop(inLine(line, a), this.madeFocusable);
			return;
		}
		focusStop(el, this.madeFocusable);
	}
	findOnLine(row: Element, test: (name: string) => boolean, dir: 1 | -1, fresh: boolean): boolean {
		const line = lineOf.get(row);
		if (!line) return false;
		const a = row.doc.activeElement;
		const at = fresh ? (dir > 0 ? -1 : line.length) : line.findIndex((m) => !!a && (m === a || m.contains(a)));
		if (at < 0 && !fresh) return false;
		for (let i = at + dir; i >= 0 && i < line.length; i += dir) {
			const m = line[i];
			if (m && test(stopName(m))) {
				focusStop(m, this.madeFocusable);
				return true;
			}
		}
		return false;
	}
	label(row: Element): string {
		const own = row.getAttribute("data-sidebar-jump-label") ?? row.querySelector(".setting-item-name")?.textContent ?? row.getAttribute("aria-label");
		const line = lineOf.get(row);
		if (line && !own) return line.map(stopName).join("  ");
		const text = own ?? row.textContent ?? "";
		return (text.trim() || (row as HTMLInputElement).placeholder || row.getAttribute("title") || "").trim();
	}
	isGroup(row: Element, rows: Element[], i: number): boolean {
		if (row.hasAttribute("data-sidebar-jump-group") || row.hasClass("setting-item-heading")) return true;
		const group = (r: Element | undefined) => r?.closest("[data-sidebar-jump-group-box], .setting-group, section, details, fieldset") ?? null;
		return i === 0 || group(rows[i - 1]) !== group(row);
	}
	scroller(): HTMLElement | null {
		const own = Array.from(this.root.querySelectorAll<HTMLElement>(`[${JUMP.scroll}]`)).filter((s) => s.isShown());
		if (own.length) return own.find((s) => !!ringEl && s.contains(ringEl)) ?? own[0];
		// The nearest part that scrolls.
		let el: HTMLElement | null = (ringEl && this.root.contains(ringEl) ? ringEl : this.root.querySelector<HTMLElement>(STOP)) ?? this.root;
		while (el && el !== this.root.parentElement) {
			if (scrolls(el)) return el;
			el = el.parentElement;
		}
		// Nothing to stop on (a pop-up with only text): the part inside that scrolls.
		return Array.from(this.root.querySelectorAll<HTMLElement>("*")).find(scrolls) ?? this.root;
	}
	el(row: Element): HTMLElement | null {
		return row as HTMLElement;
	}
	/** The group row above a row: the heading of the group box it is in (see README, "For plugin authors"). */
	parent(row: Element): Element | null {
		for (let box = row.parentElement?.closest(`[${JUMP.groupBox}]`); box && this.root.contains(box); box = box.parentElement?.closest(`[${JUMP.groupBox}]`)) {
			const head = Array.from(box.querySelectorAll(`[${JUMP.group}]`)).find((h) => h.parentElement?.closest(`[${JUMP.groupBox}]`) === box);
			if (head && head !== row && !head.contains(row)) return head;
		}
		return null;
	}
	/** zo, zc, za: a row that says with aria-expanded that it folds. */
	fold(row: Element, open: boolean | null) {
		foldRow(row, open);
	}
	/** zR and zM: every row in this window that folds. */
	foldAll(open: boolean) {
		for (const row of Array.from(this.root.querySelectorAll<HTMLElement>(`[${JUMP.group}][aria-expanded], [${JUMP.row}][aria-expanded]`))) if (row.isShown()) foldRow(row, open);
	}
	/** The first text box in this window, for gi. */
	searchBox(onlySearch = false): HTMLElement | null {
		const boxes = Array.from(this.root.querySelectorAll<HTMLElement>("input, textarea")).filter((i) => isTyping(i) && i.isShown());
		const search = boxes.find((i) => i.closest(SEARCH) || /search|filter/i.test((i as HTMLInputElement).placeholder ?? ""));
		return search ?? (onlySearch ? null : (boxes[0] ?? null));
	}
}

/** m, Shift+F10 or the Menu key: open the right-click menu of a row, as a right-click on it would. */
export function openMenu(row: Element | undefined): boolean {
	let el = row as HTMLElement | undefined;
	if (!el?.isConnected) return false;
	backAfterMenu(el);
	// A property (in a note or in File properties) opens its menu from its icon, not from the row.
	const icon = (el.closest(".metadata-property") ?? el.querySelector(".metadata-property"))?.querySelector<HTMLElement>(".metadata-property-icon");
	if (icon) el = icon;
	const box = el.getBoundingClientRect();
	swallowNativeMenu(el.win);
	el.dispatchEvent(
		new MouseEvent("contextmenu", {
			bubbles: true,
			cancelable: true,
			button: 2,
			clientX: box.left + Math.min(40, box.width / 2),
			clientY: box.top + box.height / 2,
			view: el.win,
		}),
	);
	return true;
}

/**
 * The Menu key and Shift+F10 also make the browser send its own right-click a moment later, at the
 * element with the keyboard. Our menu is already open, so a second one would open over it and the
 * leftover menu would take every key. Drop that one right-click (only a real one, only for a moment).
 */
/**
 * Escape from a menu: the keyboard goes back to the row or button the menu was opened from, if it had it.
 * Obsidian would put it on the pane (or the note), and the next key would start from the top. A choice
 * in the menu that moved the keyboard elsewhere (rename, a pop-up) is left alone.
 */
function backAfterMenu(row: HTMLElement) {
	const doc = row.doc;
	const had = doc.activeElement as HTMLElement | null;
	if (!had || had === doc.body || !(had === row || row.contains(had) || had.contains(row))) return;
	const opener = rememberOpener(had);
	let seen = false;
	// Escape closed the menu (not a pick). Obsidian may then put the cursor in the note; that is lost too.
	let escaped = false;
	// Any Escape while the menu waits: Obsidian's own Escape may close the menu before this hears the key.
	const onKey = (e: KeyboardEvent) => {
		if (e.key === "Escape") escaped = true;
	};
	doc.win.addEventListener("keydown", onKey, true);
	const started = Date.now();
	const wait = window.setInterval(() => {
		const open = !!doc.body.querySelector(":scope > .menu");
		if (open) seen = true;
		if ((open || !seen) && Date.now() - started < (seen ? 600000 : 1000)) return;
		window.clearInterval(wait);
		doc.win.removeEventListener("keydown", onKey, true);
		if (!seen) {
			if (menuOpener === opener) menuOpener = null;
			return;
		}
		// A pick that sends you into a note ("Open", "Insert a heading") keeps the note. Only a keyboard left on
		// nothing, on a row that is gone, or (after Escape) in the note or on the pane around the row comes back.
		const back = () => {
			const now = doc.activeElement as HTMLElement | null;
			const el = findOpener(opener);
			if (!el) return;
			const lost = !now || now === doc.body || !now.isConnected || (now !== el && now.contains(el)) || (escaped && !!now.closest(".cm-content"));
			if (lost) el.focus({ preventScroll: true });
		};
		window.setTimeout(back, 0);
		// A view that draws its rows anew after the menu closes: once more, a moment later, on the new row.
		window.setTimeout(() => {
			back();
			if (menuOpener === opener) menuOpener = null;
		}, 250);
	}, 50);
}

/** The row a menu was opened from, kept so it can be found again after the view redraws it. */
interface Opener {
	el: HTMLElement;
	root: HTMLElement;
	tag: string;
	attrs: [string, string][];
	text: string;
}
let menuOpener: Opener | null = null;

function rememberOpener(el: HTMLElement): Opener {
	const root = el.closest<HTMLElement>(".workspace-leaf-content, .modal, .popover, .menu") ?? el.doc.body;
	const attrs = Array.from(el.attributes)
		.filter((a) => a.name.startsWith("data-") || a.name === "aria-label" || a.name === "role")
		.map((a): [string, string] => [a.name, a.value]);
	menuOpener = { el, root, tag: el.tagName, attrs, text: (el.textContent ?? "").trim().slice(0, 200) };
	return menuOpener;
}

/**
 * The opener, or the row that took its place if the view drew it anew: same tag and text, and of those the
 * one with most of the same data attributes (a view may number its rows anew each time it draws them).
 */
function findOpener(o: Opener): HTMLElement | null {
	if (o.el.isConnected) return o.el;
	if (!o.root.isConnected) return null;
	let best: HTMLElement | null = null;
	let bestScore = -1;
	for (const c of Array.from(o.root.getElementsByTagName(o.tag)) as HTMLElement[]) {
		if ((c.textContent ?? "").trim().slice(0, 200) !== o.text || !c.isShown()) continue;
		const score = o.attrs.filter(([n, v]) => c.getAttribute(n) === v).length;
		if (score > bestScore) {
			best = c;
			bestScore = score;
		}
	}
	// No text and nothing in common: not the same row.
	return best && (o.text || bestScore > 0) ? best : null;
}

/** The row the open (or just closed) menu came from, found again if it was redrawn. For Escape, see stayAfterMenu. */
export function lastMenuOpener(): HTMLElement | null {
	return menuOpener ? findOpener(menuOpener) : null;
}

/**
 * The Menu key and Shift+F10 also make the browser send its own right-click, at the element with the keyboard.
 * On Windows it can come when the key comes up, and some views get two. Drop every real right-click until
 * half a second after the key is let go (at most 3 seconds); a real mouse click after that works again.
 */
function swallowNativeMenu(win: Window) {
	const doc = win.document;
	const stop = (e: MouseEvent) => {
		if (!e.isTrusted) return;
		e.preventDefault();
		e.stopImmediatePropagation();
	};
	let soon = 0;
	const up = (e: KeyboardEvent) => {
		if (e.key !== "ContextMenu" && e.key !== "F10") return;
		win.clearTimeout(soon);
		soon = win.setTimeout(done, 500);
	};
	const done = () => {
		win.removeEventListener("contextmenu", stop, true);
		doc.removeEventListener("contextmenu", stop, true);
		win.removeEventListener("keyup", up, true);
		win.clearTimeout(timer);
		win.clearTimeout(soon);
	};
	win.addEventListener("contextmenu", stop, true);
	doc.addEventListener("contextmenu", stop, true);
	win.addEventListener("keyup", up, true);
	// m opens a menu with no key-up of the Menu key: a short wait. The Menu key extends it until 500 ms after key-up.
	soon = win.setTimeout(done, 700);
	const timer = win.setTimeout(done, 3000);
}

/** A view, or a part of one, that keeps this key for itself (data-sidebar-jump-own-keys, see README). */
export function ownedByView(el: Element | null | undefined, e: KeyboardEvent, extra?: Element | null): boolean {
	for (const start of [el, extra]) {
		if (!start || typeof start.closest !== "function") continue;
		const own = start.closest(`[${OWN_KEYS_ATTR}]`);
		if (own && ownsKey(own.getAttribute(OWN_KEYS_ATTR), e.key, e.ctrlKey, e.altKey || e.metaKey)) return true;
		const old = start.closest(`[${OWN_KEYS_ATTR_OLD}~="digits"]`);
		if (old && !e.ctrlKey && !e.altKey && !e.metaKey && /^[0-9]$/.test(e.key)) return true;
	}
	return false;
}

/**
 * Enter, o or Space on a stop: use it. A switch flips and you stay on the row. A button is pressed.
 * A dropdown opens. A text box gets the cursor (Escape leaves it again). Anything else is clicked.
 */
const CONTROL = ".checkbox-container, button, select, input:not([type='hidden']), textarea, .clickable-icon, a[href], [role='button'], [role='switch'], [role='checkbox'], .setting-delete-hotkey";
const SWITCH = ".checkbox-container, [role='switch'], [role='checkbox'], input[type='checkbox']";
const PICKED = "sidebar-jump-control";
let pickedEl: HTMLElement | null = null;

/** The buttons, switches and boxes on a row, left to right. A switch's own checkbox is part of the switch. */
export function rowControls(row: Element): HTMLElement[] {
	return Array.from(row.querySelectorAll<HTMLElement>(CONTROL)).filter(
		(c) => shown(c) && !(c as HTMLButtonElement).disabled && !c.parentElement?.closest(".checkbox-container"),
	);
}

function pick(el: HTMLElement | null) {
	pickedEl?.removeClass(PICKED);
	pickedEl = el;
	el?.addClass(PICKED);
}

/** Remove the mark from a picked control, for unload. */
export function clearPicked() {
	pick(null);
}

/**
 * l and h on a row with more than one button (a plugin row: options, hotkeys, on/off): move to the next or
 * previous one. h on the first one goes back to the row. Returns false when there is nothing to move to,
 * so h can do its other job (back a page, or to the tab list).
 */
export function stepInRow(row: Element | undefined, by: 1 | -1, madeFocusable: Set<HTMLElement>): boolean {
	if (!row) return false;
	// A line of stops (a row of chips): move along it. At its end, stay.
	const line = lineOf.get(row);
	if (line) {
		const a = row.doc.activeElement;
		const at = line.findIndex((m) => !!a && (m === a || m.contains(a)));
		const next = line[at + by];
		if (at >= 0 && next) focusStop(next, madeFocusable);
		return at >= 0;
	}
	const controls = rowControls(row);
	if (!controls.length || (controls.length === 1 && by > 0 && !row.matches(OWNER))) return false;
	const a = row.doc.activeElement;
	const at = controls.findIndex((c) => c === a || c.contains(a));
	if (at < 0 && by < 0) return false;
	if (at === 0 && by < 0) {
		pick(null);
		(row as HTMLElement).focus({ preventScroll: true });
		return true;
	}
	const next = controls[Math.min(controls.length - 1, at + by)];
	if (!next) return false;
	if (next.tabIndex < 0 && !next.hasAttribute("tabindex")) {
		next.setAttribute("tabindex", "-1");
		madeFocusable.add(next);
	}
	next.focus({ preventScroll: true });
	pick(next);
	return true;
}

/** The element that shows whether a row folds: the row itself, or its fold control. */
function foldControl(row: Element): HTMLElement | null {
	if (row.hasAttribute("aria-expanded")) return row as HTMLElement;
	return row.querySelector<HTMLElement>(`[${JUMP.fold}]`);
}

/** The fold state of a row that says it with aria-expanded, else null. */
export function rowFold(row: Element): boolean | null {
	const c = foldControl(row);
	return c ? foldState(c.getAttribute("aria-expanded")) : null;
}

/** Open (true), close (false) or flip (null) a row that folds, with a click on its fold control. */
function foldRow(row: Element, open: boolean | null) {
	const c = row.querySelector<HTMLElement>(`[${JUMP.fold}]`) ?? foldControl(row);
	if (c && needsClick(rowFold(row), open)) c.click();
}

/**
 * h and l on a plugin's row that folds (aria-expanded): l opens it, h closes it, h on a row in a group
 * goes up to the group's row. False when this is not such a row, so h and l do their other jobs.
 */
export function foldStep(list: List, row: Element | undefined, by: 1 | -1): boolean {
	if (!row) return false;
	const parent = by < 0 ? (list.parent?.(row) ?? null) : null;
	const step = sideStep(rowFold(row), by, !!parent);
	if (step === "click") foldRow(row, by > 0);
	else if (step === "parent" && parent) list.go(parent);
	return step !== null;
}

export function activate(stop: Element) {
	const el = lineMember(stop) as HTMLElement;
	// The plugin says what Enter opens: the row itself, or one element on it (see README, "For plugin authors").
	// A button picked with l still wins.
	const focus = el.doc.activeElement as HTMLElement | null;
	const onControl = !!focus && focus !== el && el.contains(focus) && rowControls(el).some((c) => c === focus || c.contains(focus));
	const target = el.hasAttribute(JUMP.open) ? el : el.querySelector<HTMLElement>(`[${JUMP.open}]`);
	if (target && !onControl) return use(target);
	// A button on a plain row (a card), picked with l: use that one, not the row.
	if (!el.matches(OWNER)) {
		const a = el.doc.activeElement as HTMLElement | null;
		const picked = a && a !== el && el.contains(a) ? rowControls(el).find((c) => c === a || c.contains(a)) : undefined;
		if (picked) return use(picked);
	}
	if (el.matches(OWNER)) {
		// A button picked with l: use that one.
		const a = el.doc.activeElement as HTMLElement | null;
		const picked = a && a !== el && el.contains(a) ? rowControls(el).find((c) => c === a || c.contains(a)) : undefined;
		if (picked) {
			use(picked);
			if (picked.matches(SWITCH) && picked.isConnected) picked.focus({ preventScroll: true });
			return;
		}
		// A row of equal choices, such as five stars: Enter goes in, and picks nothing yet.
		if (el.hasAttribute("data-sidebar-jump-step")) {
			const first = rowControls(el)[0];
			first?.focus({ preventScroll: true });
			pick(first ?? null);
			return;
		}
		// Rows that open a page, and Obsidian's own extra buttons, are clicked as a whole.
		if (el.hasClass("mod-navigable") || el.hasClass("extra-setting-button")) return el.click();
		const controls = rowControls(el);
		// The row's on/off switch first (a plugin row also has options and hotkeys buttons), else the first one.
		const control = controls.find((c) => c.matches(SWITCH)) ?? controls[0];
		if (!control) return el.click();
		use(control);
		// A switch flips and you stay on its row, so j and k go on from there.
		if (control.matches(SWITCH) && el.isConnected) el.focus({ preventScroll: true });
		return;
	}
	use(el);
}

function use(el: HTMLElement) {
	if (el.tagName === "SELECT") {
		el.focus();
		try {
			(el as HTMLSelectElement).showPicker();
		} catch {
			// Older Electron: the dropdown has focus; arrow keys change it.
		}
		return;
	}
	if (isTyping(el) || (el.tagName === "INPUT" && (el as HTMLInputElement).type === "range")) return el.focus();
	el.click();
}
