import type { StateEffect } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { EditorSelection, MarkdownView, Notice, Plugin, View, WorkspaceLeaf } from "obsidian";
import { DEFAULT_SETTINGS, SidebarJumpSettingTab, SidebarJumpSettings } from "./settings";
import { compareVersions, WhatsNewModal } from "./whatsNew";

type Side = "left" | "right";

/** Where you were before you jumped into a side bar. */
interface Spot {
	leaf: WorkspaceLeaf;
	selections: EditorSelection[] | null;
	/** The editor's own record of its scroll, so it comes back to the pixel. */
	snapshot: StateEffect<unknown> | null;
	previewScroll: number | null;
}

/** Internal part of the file list that Obsidian does not type. Checked before each use. */
interface Tree {
	activeDom?: TreeItem | null;
	focusedItem?: TreeItem | null;
	root?: TreeItem;
	setFocusedItem?(item: TreeItem): void;
}
interface TreeItem {
	selfEl?: HTMLElement;
	vChildren?: { children?: TreeItem[] };
}

/** The tree item drawn by a row element, or null. */
function itemOf(root: TreeItem | undefined, row: Element | null): TreeItem | null {
	if (!root || !row) return null;
	const todo = [root];
	for (let i = 0; i < todo.length && i < MAX_ROWS; i++) {
		const item = todo[i];
		if (item.selfEl === row) return item;
		todo.push(...(item.vChildren?.children ?? []));
	}
	return null;
}

/** The CodeMirror view under a note editor. */
function cmOf(view: MarkdownView): EditorView | null {
	return (view.editor as unknown as { cm?: EditorView }).cm ?? null;
}

/** Rows that j/k move through: tree items (files, headings, tags, bookmarks) and search matches. */
const ROW = ".tree-item-self, .search-result-file-match";
const CURSOR = "sidebar-jump-cursor";
/** Things that own the keyboard while they are open. */
const OVERLAY = ".menu, .modal-container, .suggestion-container";
const SIDE_BAR = ".mod-sidedock, .workspace-drawer";
/** gg must be two presses of g inside this time. */
const DOUBLE_KEY_MS = 600;
/** A stop for gg and G, so a very long list cannot hang the app. */
const MAX_ROWS = 20000;
const FLASH = "sidebar-jump-flash";
const FLASH_MS = 700;
const COLOR_VAR = "--sidebar-jump-color";
/** Obsidian's own purple, the default accent. */
const PURPLE = "#8a5cf5";

/** By tag name: works in every window and every Obsidian version. */
function isTextBox(el: Element): boolean {
	return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT";
}

export default class SidebarJumpPlugin extends Plugin {
	settings: SidebarJumpSettings = { ...DEFAULT_SETTINGS };
	private spot: Spot | null = null;
	/** The side bar this plugin opened, so it can close it again on return. */
	private opened: Side | null = null;
	private lastSideLeaf: Record<Side, WorkspaceLeaf | null> = { left: null, right: null };
	private cursorEl: HTMLElement | null = null;
	private lastG = 0;
	/** When a menu, modal or pop-up last closed, on the event clock. */
	private overlayClosedAt = -1;
	/** The side bar pane that is active, by Obsidian's event. The event comes a moment after the change. */
	private activeSide: WorkspaceLeaf | null = null;
	/** Elements this plugin made focusable; set back on unload. */
	private madeFocusable = new Set<HTMLElement>();

	async onload() {
		await this.loadSettings();
		this.applyColor();
		this.addSettingTab(new SidebarJumpSettingTab(this.app, this));

		this.addCommand({ id: "focus-left", name: "Focus left side bar", callback: () => void this.focusSide("left") });
		this.addCommand({ id: "focus-right", name: "Focus right side bar", callback: () => void this.focusSide("right") });
		this.addCommand({ id: "toggle-left", name: "Toggle focus: left side bar / back", callback: () => void this.toggle("left") });
		this.addCommand({ id: "toggle-right", name: "Toggle focus: right side bar / back", callback: () => void this.toggle("right") });
		this.addCommand({ id: "go-back", name: "Go back to where I was", callback: () => this.goBack() });

		this.registerEvent(
			this.app.workspace.on("active-leaf-change", (leaf) => {
				if (!leaf) return;
				const side = this.sideOf(leaf);
				this.activeSide = side ? leaf : null;
				if (side) this.lastSideLeaf[side] = leaf;
				// You are back in a note by other means: the saved spot is old now.
				else this.spot = null;
			}),
		);
		this.registerDomEvent(activeDocument, "keydown", (e) => this.onKey(e));
		this.watchOverlays();
		this.app.workspace.onLayoutReady(() => void this.whatsNewAfterUpdate());
	}

	/** After an update, show what changed, once. Not on a fresh install. */
	private async whatsNewAfterUpdate() {
		const now = this.manifest.version;
		const was = this.settings.seenVersion;
		if (was === now) return;
		this.settings.seenVersion = now;
		await this.saveSettings();
		if (was && this.settings.showWhatsNew && compareVersions(now, was) > 0) new WhatsNewModal(this, was).open();
	}

	onunload() {
		activeDocument.body.style.removeProperty(COLOR_VAR);
		this.setCursor(null);
		activeDocument.querySelectorAll(`.${FLASH}`).forEach((el) => el.removeClass(FLASH));
		for (const el of this.madeFocusable) el.removeAttribute("tabindex");
		this.madeFocusable.clear();
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, (await this.loadData()) as Partial<SidebarJumpSettings> | null);
	}

	async saveSettings() {
		await this.saveData(this.settings);
		this.applyColor();
	}

	/** The highlight colour, as a CSS variable the styles read. */
	applyColor() {
		const s = this.settings;
		const color = s.highlight === "accent" ? "var(--interactive-accent)" : s.highlight === "custom" && /^#[0-9a-f]{3,8}$/i.test(s.customColor) ? s.customColor : PURPLE;
		activeDocument.body.style.setProperty(COLOR_VAR, color);
	}

	// ---------- Jump in and back ----------

	private split(side: Side) {
		return side === "left" ? this.app.workspace.leftSplit : this.app.workspace.rightSplit;
	}

	private sideOf(leaf: WorkspaceLeaf): Side | null {
		const root = leaf.getRoot();
		if (root === this.app.workspace.leftSplit) return "left";
		if (root === this.app.workspace.rightSplit) return "right";
		return null;
	}

	private sideLeaves(side: Side): WorkspaceLeaf[] {
		const out: WorkspaceLeaf[] = [];
		this.app.workspace.iterateAllLeaves((leaf) => {
			if (this.sideOf(leaf) === side) out.push(leaf);
		});
		return out;
	}

	/** The side bar leaf that holds the focus (or el), if any. Cheap for keys typed in a note. */
	private focusedSideLeaf(el: Element | null = activeDocument.activeElement): WorkspaceLeaf | null {
		// The file list and some other panes keep focus on the page body and take keys as the active pane.
		if (!el || el === activeDocument.body) {
			const active = this.activeLeaf();
			return active && this.sideOf(active) ? active : null;
		}
		if (!el.closest(SIDE_BAR)) return null;
		for (const side of ["left", "right"] as const) {
			for (const leaf of this.sideLeaves(side)) {
				if (leaf.view.containerEl.contains(el)) return leaf;
			}
		}
		return null;
	}

	private activeLeaf(): WorkspaceLeaf | null {
		return this.app.workspace.getActiveViewOfType(View)?.leaf ?? null;
	}

	private saveSpot() {
		const active = this.activeLeaf();
		// Already in a side bar: keep the spot from before.
		if (active && this.sideOf(active)) return;
		const leaf = active ?? this.app.workspace.getMostRecentLeaf();
		if (!leaf) return;
		const spot: Spot = { leaf, selections: null, snapshot: null, previewScroll: null };
		const view = leaf.view;
		if (view instanceof MarkdownView) {
			if (view.getMode() === "source") {
				spot.selections = view.editor.listSelections();
				spot.snapshot = cmOf(view)?.scrollSnapshot() ?? null;
			} else {
				spot.previewScroll = view.currentMode.getScroll();
			}
		}
		this.spot = spot;
	}

	async focusSide(side: Side) {
		this.saveSpot();
		const split = this.split(side);
		if (split.collapsed) {
			split.expand();
			this.opened = side;
		}
		const leaves = this.sideLeaves(side);
		const last = this.lastSideLeaf[side];
		const leaf =
			(last && leaves.includes(last) && last.view.containerEl.isShown() ? last : null) ??
			leaves.find((l) => l.view.containerEl.isShown()) ??
			leaves[0];
		if (!leaf) {
			new Notice(`The ${side} side bar has no tabs.`);
			return;
		}
		await this.app.workspace.revealLeaf(leaf);
		this.app.workspace.setActiveLeaf(leaf, { focus: true });
		this.focusInside(leaf);
		this.markStart(leaf);
		this.flash(leaf);
	}

	/**
	 * Mark a row at once, so you see where you are before the first key.
	 * The file list marks the open note, the outline the heading you are in.
	 * Other lists mark their first row on the first key.
	 */
	private markStart(leaf: WorkspaceLeaf) {
		const view = leaf.view as unknown as { tree?: Tree; activeDom?: TreeItem | null };
		const tree = view.tree;
		if (!tree?.setFocusedItem) return;
		// The open note or heading first, where you just came from. Else the row you left last time.
		const active = leaf.view.containerEl.querySelector(".tree-item-self.is-active");
		const start = view.activeDom ?? tree.activeDom ?? itemOf(tree.root, active) ?? tree.focusedItem;
		if (start && (start !== tree.focusedItem || !this.nativeRow(leaf.view.containerEl))) tree.setFocusedItem(start);
	}

	/** A short flash, so you see where the keyboard went. It does not stay. */
	private flash(leaf: WorkspaceLeaf) {
		if (!this.settings.flash) return;
		const el = leaf.view.containerEl;
		el.removeClass(FLASH);
		// Read layout so the animation starts again on a second jump.
		void el.offsetWidth;
		el.addClass(FLASH);
		window.setTimeout(() => el.removeClass(FLASH), FLASH_MS);
	}

	async toggle(side: Side) {
		const leaf = this.focusedSideLeaf();
		if (leaf && this.sideOf(leaf) === side) this.goBack();
		else await this.focusSide(side);
	}

	goBack() {
		const ws = this.app.workspace;
		const spot = this.spot;
		let alive = false;
		if (spot) ws.iterateAllLeaves((l) => (alive ||= l === spot.leaf));
		const leaf = spot && alive ? spot.leaf : ws.getMostRecentLeaf();
		this.setCursor(null);
		if (this.opened && this.settings.collapseOnReturn) this.split(this.opened).collapse();
		this.opened = null;
		if (!leaf) return;

		ws.setActiveLeaf(leaf, { focus: true });
		const view = leaf.view;
		if (view instanceof MarkdownView) {
			if (spot?.leaf === leaf && spot.selections && view.getMode() === "source") {
				view.editor.setSelections(spot.selections);
				// Setting the selection asks the editor to scroll to the cursor.
				// The snapshot, sent after it, wins, so the view stays where you left it.
				if (spot.snapshot) cmOf(view)?.dispatch({ effects: spot.snapshot });
			} else if (spot?.leaf === leaf && spot.previewScroll !== null) {
				view.currentMode.applyScroll(spot.previewScroll);
			}
			if (view.getMode() === "source") view.editor.focus();
		}
		this.spot = null;
	}

	/**
	 * Give the pane keyboard focus, out of any text box, so the Vim keys work.
	 * The Search tab puts focus in its box when it opens; press / to go back there.
	 */
	private focusInside(leaf: WorkspaceLeaf) {
		const container = leaf.view.containerEl;
		const el = activeDocument.activeElement;
		if (!el || !container.contains(el) || isTextBox(el)) {
			if (!container.hasAttribute("tabindex")) {
				container.setAttribute("tabindex", "-1");
				this.madeFocusable.add(container);
			}
			container.focus({ preventScroll: true });
		}
	}

	// ---------- Keys inside a side bar ----------

	/**
	 * Obsidian closes a menu on Escape before this plugin sees the key, and leaves no mark.
	 * So note when one closes: an Escape that closed a menu must not also jump away.
	 * Only the page's direct children are watched; menus and modals are added there.
	 */
	private watchOverlays() {
		const observer = new MutationObserver((records) => {
			for (const r of records) {
				for (const node of Array.from(r.removedNodes)) {
					if (node.nodeType === 1 && (node as Element).matches(OVERLAY)) this.overlayClosedAt = performance.now();
				}
			}
		});
		observer.observe(activeDocument.body, { childList: true });
		this.register(() => observer.disconnect());
	}

	private onKey(e: KeyboardEvent) {
		if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
		// Where the key was pressed. A menu that Escape just closed is gone from the page now.
		const el = e.target as HTMLElement;
		if (!el.isConnected || el.closest(OVERLAY) || this.overlayClosedAt >= e.timeStamp) return;
		// Pop-up suggestions keep focus in their text box, so check the page for them too.
		if (activeDocument.body.querySelector(".suggestion-container")) return;
		// The file list has its own Escape. It runs first and makes the note active, with no cursor in it.
		// Obsidian tells plugins about that change only later, so activeSide still names the file list.
		const leaf = this.focusedSideLeaf(el) ?? (e.key === "Escape" && el === activeDocument.body ? this.activeSide : null);
		if (!leaf) return;

		const typing = isTextBox(el);

		if (e.key === "Escape") {
			if (!this.settings.escapeReturns || el.isContentEditable) return;
			e.preventDefault();
			// First Escape leaves the text box; the next one goes back to the note.
			if (typing) this.focusInside(leaf);
			else this.goBack();
			return;
		}
		if (typing || el.isContentEditable || !this.settings.vimKeys) return;
		if (this.vimKey(e.key, leaf)) e.preventDefault();
	}

	/** Returns true when the key did something. */
	private vimKey(key: string, leaf: WorkspaceLeaf): boolean {
		const container = leaf.view.containerEl;
		if (key !== "g") this.lastG = 0;
		switch (key) {
			case "j":
				return this.native("ArrowDown") || this.move(container, 1);
			case "k":
				return this.native("ArrowUp") || this.move(container, -1);
			case "g": {
				const now = Date.now();
				if (now - this.lastG < DOUBLE_KEY_MS) {
					this.lastG = 0;
					return this.nativeEdge(container, "ArrowUp") || this.edge(container, "top");
				}
				this.lastG = now;
				return true;
			}
			case "G":
				return this.nativeEdge(container, "ArrowDown") || this.edge(container, "bottom");
			case "h":
				return this.native("ArrowLeft") || !!this.nativeRow(container) || this.collapseOrParent(container);
			case "l":
				return this.native("ArrowRight") || !!this.nativeRow(container) || this.expandOrChild(container);
			case "Enter":
			case "o": {
				const row = this.nativeRow(container) ?? (this.cursorIn(container) ? this.cursorEl : null);
				if (!row) return false;
				row.click();
				return true;
			}
			case "H":
				void this.cycleTab(leaf, -1);
				return true;
			case "L":
				void this.cycleTab(leaf, 1);
				return true;
			case "/":
				return this.focusSearch(container);
			case "q":
				this.goBack();
				return true;
		}
		return false;
	}

	/**
	 * The file list, outline, tags and bookmarks have their own arrow keys.
	 * Send the arrow key to them first. True if the pane used it.
	 */
	private native(key: string): boolean {
		const ev = new KeyboardEvent("keydown", { key, code: key, bubbles: true, cancelable: true });
		(activeDocument.activeElement ?? activeDocument.body).dispatchEvent(ev);
		return ev.defaultPrevented;
	}

	/** The row the pane's own arrow keys are on. */
	private nativeRow(container: HTMLElement): HTMLElement | null {
		return container.querySelector<HTMLElement>(".tree-item-self.has-focus, .search-result-file-match.has-focus");
	}

	/** Top or bottom with the pane's own arrow keys: press the arrow until the row stops moving. */
	private nativeEdge(container: HTMLElement, key: "ArrowUp" | "ArrowDown"): boolean {
		if (!this.native(key)) return false;
		let row = this.nativeRow(container);
		for (let i = 0; i < MAX_ROWS; i++) {
			this.native(key);
			const next = this.nativeRow(container);
			if (next === row) break;
			row = next;
		}
		return true;
	}

	private rows(container: HTMLElement): HTMLElement[] {
		// Folded groups can keep their rows in the page; skip those.
		return Array.from(container.querySelectorAll<HTMLElement>(ROW)).filter((r) => r.isShown() && !r.closest(".is-collapsed > .tree-item-children"));
	}

	private cursorIn(container: HTMLElement): boolean {
		return !!this.cursorEl && this.cursorEl.isConnected && container.contains(this.cursorEl);
	}

	private setCursor(row: HTMLElement | null) {
		this.cursorEl?.removeClass(CURSOR);
		this.cursorEl = row;
		if (row) {
			row.addClass(CURSOR);
			row.scrollIntoView({ block: "nearest" });
		}
	}

	/** Panes with no rows (a calendar, a plugin view) scroll instead. */
	private scroller(container: HTMLElement): HTMLElement {
		return container.querySelector<HTMLElement>(".view-content") ?? container;
	}

	private move(container: HTMLElement, by: number): boolean {
		const rows = this.rows(container);
		if (!rows.length) {
			this.scroller(container).scrollBy({ top: by * 40 });
			return true;
		}
		const at = this.cursorIn(container) ? rows.indexOf(this.cursorEl as HTMLElement) : -1;
		// The first press shows the marker on the open file's row, or the first row.
		const active = rows.findIndex((r) => r.hasClass("is-active"));
		const next = at < 0 ? Math.max(active, 0) : Math.min(rows.length - 1, Math.max(0, at + by));
		this.setCursor(rows[next] ?? null);
		return true;
	}

	private edge(container: HTMLElement, where: "top" | "bottom"): boolean {
		const scroller = this.scroller(container);
		const rows = this.rows(container);
		if (rows.length) this.setCursor((where === "top" ? rows[0] : rows[rows.length - 1]) ?? null);
		else scroller.scrollTop = where === "top" ? 0 : scroller.scrollHeight;
		return true;
	}

	/** The fold arrow of the cursor row, if the row can fold. */
	private foldIcon(row: HTMLElement): HTMLElement | null {
		return row.querySelector<HTMLElement>(".collapse-icon");
	}

	private collapseOrParent(container: HTMLElement): boolean {
		if (!this.cursorIn(container)) return this.move(container, 1);
		const row = this.cursorEl as HTMLElement;
		const item = row.parentElement;
		const icon = this.foldIcon(row);
		if (icon && item && !item.hasClass("is-collapsed")) {
			icon.click();
			return true;
		}
		const parentRow = item?.parentElement?.closest(".tree-item")?.querySelector<HTMLElement>(":scope > .tree-item-self");
		if (parentRow && container.contains(parentRow)) this.setCursor(parentRow);
		return true;
	}

	private expandOrChild(container: HTMLElement): boolean {
		if (!this.cursorIn(container)) return this.move(container, 1);
		const row = this.cursorEl as HTMLElement;
		const icon = this.foldIcon(row);
		if (!icon) return true;
		if (row.parentElement?.hasClass("is-collapsed")) icon.click();
		else this.move(container, 1);
		return true;
	}

	private async cycleTab(leaf: WorkspaceLeaf, by: number) {
		const side = this.sideOf(leaf);
		if (!side) return;
		const group = this.sideLeaves(side).filter((l) => l.parent === leaf.parent);
		if (group.length < 2) return;
		const next = group[(group.indexOf(leaf) + by + group.length) % group.length];
		if (!next) return;
		await this.app.workspace.revealLeaf(next);
		this.app.workspace.setActiveLeaf(next, { focus: true });
		this.focusInside(next);
		this.flash(next);
	}

	private focusSearch(container: HTMLElement): boolean {
		const input = Array.from(container.querySelectorAll<HTMLInputElement>("input[type='search'], input[type='text'], input:not([type])")).find((i) =>
			i.isShown(),
		);
		if (!input) return false;
		input.focus();
		input.select();
		return true;
	}
}
