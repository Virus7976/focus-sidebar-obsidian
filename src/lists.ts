// A "list" is whatever the Vim keys move through: a side bar tree (file list, outline, tags, bookmarks),
// plain rows (search results, backlinks), or the Settings window. The motions only use this interface.

/** Internal parts of Obsidian's trees. Not typed by Obsidian; every use is checked. */
export interface Tree {
	activeDom?: TreeItem | null;
	focusedItem?: TreeItem | null;
	root?: TreeItem;
	setFocusedItem?(item: TreeItem | null): void;
	setCollapseAll?(collapsed: boolean): void;
	handleRenameFocusedItem?(): void;
}
export interface TreeItem {
	selfEl?: HTMLElement;
	collapsible?: boolean;
	collapsed?: boolean;
	parent?: TreeItem;
	vChildren?: { children?: TreeItem[] };
	setCollapsed?(collapsed: boolean, check?: boolean): unknown;
	getTitle?(): string;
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
}

/** A tree's items are kept in a map from row element, so the list can use elements as rows. */
export class TreeList implements List {
	private byEl = new Map<Element, TreeItem>();
	constructor(
		private tree: Tree,
		private container: HTMLElement,
	) {}

	rows(): Element[] {
		this.byEl.clear();
		const out: Element[] = [];
		const walk = (items: TreeItem[] | undefined) => {
			for (const item of items ?? []) {
				if (out.length >= MAX_ROWS) return;
				if (!item.selfEl) continue;
				out.push(item.selfEl);
				this.byEl.set(item.selfEl, item);
				if (!(item.collapsible && item.collapsed)) walk(item.vChildren?.children);
			}
		};
		walk(this.tree.root?.vChildren?.children);
		return out;
	}
	private item(row: Element): TreeItem | undefined {
		return this.byEl.get(row);
	}
	current(rows: Element[]): number {
		const f = this.tree.focusedItem?.selfEl ?? this.tree.activeDom?.selfEl ?? this.container.querySelector(".tree-item-self.is-active");
		return f ? rows.indexOf(f) : -1;
	}
	go(row: Element) {
		const item = this.item(row);
		if (item) this.tree.setFocusedItem?.(item);
	}
	label(row: Element): string {
		const item = this.item(row);
		return (item?.getTitle?.() ?? row.textContent ?? "").trim();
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
		const collapse = open === null ? !item.collapsed : !open;
		if (collapse !== item.collapsed) void item.setCollapsed(collapse, true);
	}
	foldAll(open: boolean) {
		this.tree.setCollapseAll?.(!open);
	}
}

/** Plain rows with no tree behind them (search results, backlinks): the plugin draws its own ring. */
export class RowList implements List {
	constructor(
		private container: HTMLElement,
		private selector: string,
		private cursor: () => Element | null,
		private setCursor: (row: HTMLElement) => void,
	) {}
	rows(): Element[] {
		// Folded groups can keep their rows in the page; skip those.
		return Array.from(this.container.querySelectorAll<HTMLElement>(this.selector)).filter((r) => r.isShown() && !r.closest(".is-collapsed > .tree-item-children"));
	}
	current(rows: Element[]): number {
		const c = this.cursor();
		if (c) return rows.indexOf(c);
		return rows.findIndex((r) => r.hasClass("is-active"));
	}
	go(row: Element) {
		this.setCursor(row as HTMLElement);
	}
	label(row: Element): string {
		return (row.textContent ?? "").trim();
	}
	isGroup(row: Element): boolean {
		return !!row.querySelector(".collapse-icon");
	}
	scroller(): HTMLElement | null {
		return this.container.querySelector<HTMLElement>(".view-content") ?? this.container;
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
		el.scrollIntoView({ block: "nearest" });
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
