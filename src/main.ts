import type { StateEffect } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { EditorSelection, ItemView, type KeymapEventHandler, MarkdownView, Notice, Plugin, Scope, TFolder, View, WorkspaceLeaf } from "obsidian";
import { DEFAULT_SETTINGS, SidebarJumpSettingTab, SidebarJumpSettings } from "./settings";
import { HelpModal } from "./help";
import { pageActions } from "./page";
import { activate, bringIntoView, clearPicked, clearRing, foldStep, ringFollows, isTyping, lineMember, onLine, openMenu, paneScroller, rowControls, stepInRow, type List, MAX_ROWS, RowList, SettingsList, StopList, type Tree, type TreeItem, TreeList, view } from "./lists";
import { type Actions, Motions } from "./motions";
import { FolderModal, PaneModal, paneKey, type PaneItem } from "./pickers";
import { closedViews, findAgain, listedInMain, OWN_KEYS } from "./jump";
import { remember, renamePaths } from "./recent";
import { keepCursor, NotePlaces } from "./place";
import { compareVersions, WhatsNewModal } from "./whatsNew";
import { centerLine, MIDDLE_CLASS, middleLine } from "./writing";

type Side = "left" | "right";

/** Where you were before you jumped into a side bar. */
interface Spot {
	leaf: WorkspaceLeaf;
	selections: EditorSelection[] | null;
	/** The editor's own record of its scroll, so it comes back to the pixel. */
	snapshot: StateEffect<unknown> | null;
	previewScroll: number | null;
	/** The view and note then: a tab that shows something else now gets no old place put back. */
	view: View;
	file: unknown;
	/** Any other view (a drawing, a PDF, a plugin's library): the row you were on and how far it was scrolled. */
	focus: HTMLElement | null;
	focusKey: { label: string; index: number } | null;
	scrolls: [HTMLElement, number][];
}

/** The tree item drawn by a row element, or null. */
function itemOf(root: TreeItem | undefined, row: Element | null): TreeItem | null {
	if (!root || !row) return null;
	const todo = [root];
	for (let i = 0; i < todo.length && i < MAX_ROWS; i++) {
		const item = todo[i];
		if (!item) break;
		if (item.selfEl === row) return item;
		todo.push(...(item.vChildren?.children ?? []));
	}
	return null;
}

/** The CodeMirror view under a note editor. */
function cmOf(view: MarkdownView): EditorView | null {
	return (view.editor as unknown as { cm?: EditorView }).cm ?? null;
}

/**
 * Put the page's text cursor where the editor's cursor is, when it is not. The editor reads the page's
 * cursor on the next key, so a wrong one there moves you (often to the top of the note). Checked now and
 * again a little later, as the editor can draw your lines late after a leaf gets active.
 */
function fixDomCursor(cm: EditorView) {
	const fix = () => {
		if (!cm.hasFocus) return;
		const sel = cm.dom.doc.getSelection();
		if (!sel) return;
		const { anchor, head } = cm.state.selection.main;
		const posOf = (node: Node | null, offset: number) => {
			try {
				return node && cm.contentDOM.contains(node) ? cm.posAtDOM(node, offset) : -1;
			} catch {
				return -1;
			}
		};
		const inGap = (node: Node | null) => !!(node?.nodeType === 1 ? (node as Element) : node?.parentElement)?.closest(".cm-gap");
		if (!inGap(sel.anchorNode) && !inGap(sel.focusNode) && posOf(sel.anchorNode, sel.anchorOffset) === anchor && posOf(sel.focusNode, sel.focusOffset) === head) return;
		const a = cm.domAtPos(anchor);
		const h = cm.domAtPos(head);
		// Your line is not drawn (far off screen): the place would be a spacer, which is wrong too. Leave it.
		if (inGap(a.node) || inGap(h.node)) return;
		sel.setBaseAndExtent(a.node, a.offset, h.node, h.offset);
	};
	fix();
	for (const ms of [50, 200]) cm.dom.win.setTimeout(fix, ms);
}

/** Rows that j/k move through: tree items (files, headings, tags, bookmarks) and search matches. */
const ROW = ".tree-item-self, .search-result-file-match";
/** Vim keys and the arrow keys they stand for, in a plugin pane with arrow keys of its own. */
const PANE_KEYS: Record<string, string> = { j: "ArrowDown", k: "ArrowUp", h: "ArrowLeft", l: "ArrowRight", G: "End", Enter: "Enter", o: "Enter" };
const CURSOR = "sidebar-jump-cursor";
/** Things that own the keyboard while they are open. */
const OVERLAY = ".menu, .modal-container, .suggestion-container";
const SIDE_BAR = ".mod-sidedock, .workspace-drawer";

/**
 * A real menu, modal or pop-up list: shown, and not part of a pane. A plugin may leave a hidden one on
 * the page, or use the same class name inside its own view; those must not block the keys.
 */
function overlay(el: Element): boolean {
	return (el as HTMLElement).isShown?.() !== false && !el.closest(".workspace, .workspace-drawer, .status-bar");
}

/** What kind of list a pane got, in words, for Explain skipped keys. */
function kindOf(list: List): string {
	if (list instanceof TreeList) return "list of rows (Obsidian's own)";
	if (list instanceof StopList) return "buttons and links";
	return "list of rows";
}

/** Escape handlers of pick lists already wrapped (see wrapPromptEscape). */
const wrapped = new WeakSet<object>();

function overlayOpen(doc: Document, sel: string): boolean {
	return Array.from(doc.body.querySelectorAll(sel)).some(overlay);
}

/**
 * Things that float over the page but are not a modal: a plugin's corner box (a dialog on the page body,
 * such as Hours' "How was it?"), a note with buttons (Undo), and a hover preview of a link.
 */
const FLOAT = "body > [role='dialog'], .notice-container .notice, .popover.hover-popover";

/** The floating things on screen that can take the keyboard, newest last. Notes count only with a button. */
function floatsIn(doc: Document): HTMLElement[] {
	return Array.from(doc.body.querySelectorAll<HTMLElement>(FLOAT)).filter(
		// isShown() is false for a box with position: fixed (it has no offsetParent): measure it instead.
		(el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden" && !el.closest(".workspace, .modal-container") && (!el.matches(".notice") || !!el.querySelector("button, a[href], [tabindex]")),
	);
}

function inOverlay(el: Element): boolean {
	const o = el.closest(OVERLAY);
	return !!o && overlay(o);
}
/** Ctrl keys the Vim keys use: half and whole pages. */
const CTRL_KEYS = ["d", "u", "f", "b"];
/** In Settings also Ctrl+o and Ctrl+i: back and forward through the tabs you opened. */
const SETTINGS_CTRL_KEYS = [...CTRL_KEYS, "o", "i"];
const FLASH = "sidebar-jump-flash";
const FLASH_MS = 700;
const TAB_FLASH = "sidebar-jump-tab-flash";
/** On the side pane you work in with the keys: its ring stays visible even if another pane is marked active. */
const HERE = "sidebar-jump-here";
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
	/** A page in the main area you jumped to with the pane picker, and the place you came from: Escape goes back. */
	private pageBack: { leaf: WorkspaceLeaf; spot: Spot | null } | null = null;
	/** The side bar this plugin opened, so it can close it again on return. */
	private opened: Side | null = null;
	private lastSideLeaf: Record<Side, WorkspaceLeaf | null> = { left: null, right: null };
	private cursorEl: HTMLElement | null = null;
	/** The cursor row by name and place, to find it again when a plugin draws its list anew. */
	private cursorKey: { container: HTMLElement; label: string; index: number } | null = null;
	private motions = new Motions();
	/** Settings tabs you opened, for Ctrl+o and Ctrl+i. */
	private tabHistory = { ids: [] as string[], at: -1, moving: false };
	/** After a menu closes, Obsidian may briefly make the note active; keep the saved spot until then. */
	private keepSpotUntil = 0;
	/** Your place in each note. */
	private places!: NotePlaces;
	/** Side pane key scopes that hold Ctrl+d/u/f/b for the Vim keys; given back on unload. */
	private claimed = new Map<Scope, { handlers: KeymapEventHandler[]; view: View | null }>();
	/** Pages (the main window, a Settings window) already listened to. */
	private listening = new WeakSet<Document>();
	/** When a menu, modal or pop-up last closed, on the event clock. */
	private overlayClosedAt = -1;
	/** The side bar pane that is active, by Obsidian's event. The event comes a moment after the change. */
	private activeSide: WorkspaceLeaf | null = null;
	/** When the first g of gg came, for a pane with keys of its own. */
	private firstG = 0;
	private flashedAt = 0;
	/** Elements this plugin made focusable; set back on unload. */
	private madeFocusable = new Set<HTMLElement>();

	async onload() {
		await this.loadSettings();
		this.applyColor();
		this.addSettingTab(new SidebarJumpSettingTab(this.app, this));

		this.addCommand({ id: "focus-left", name: "Focus left side bar", callback: () => void this.focusSide("left") });
		this.addCommand({ id: "focus-right", name: "Focus right side bar", callback: () => void this.focusSide("right") });
		this.addCommand({ id: "toggle-left", name: "Left side bar and back", callback: () => void this.toggle("left") });
		this.addCommand({ id: "toggle-right", name: "Right side bar and back", callback: () => void this.toggle("right") });
		this.addCommand({ id: "go-back", name: "Go back to where I was", callback: () => this.goBack() });
		this.addCommand({ id: "pick-pane", name: "Jump to a pane", callback: () => this.pickPane() });
		this.addCommand({ id: "jump-popup", name: "Jump to the pop-up", callback: () => this.jumpFloat() });
		this.addCommand({ id: "pick-folder", name: "Jump to a folder in the file list", callback: () => this.pickFolder() });
		this.addCommand({
			id: "reveal-note",
			name: "Jump to this note in the file list",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file) return false;
				if (!checking) void this.revealInList(file.path);
				return true;
			},
		});
		this.addCommand({
			id: "toggle-center",
			name: "Toggle: keep the cursor in the middle",
			callback: () => {
				this.settings.centerCursor = !this.settings.centerCursor;
				void this.saveSettings();
				new Notice(this.settings.centerCursor ? "The cursor stays in the middle" : "The cursor moves freely");
			},
		});
		// The same, for the note you write in. Only there: in reading view or a side bar it is not offered.
		this.addCommand({
			id: "toggle-middle-line",
			name: "Toggle: keep the writing line in the middle",
			editorCallback: (editor) => {
				this.settings.middleLine = !this.settings.middleLine;
				void this.saveSettings();
				const cm = (editor as unknown as { cm?: EditorView }).cm;
				if (this.settings.middleLine && cm) centerLine(cm);
				new Notice(this.settings.middleLine ? "The line you write on stays in the middle" : "The writing line moves freely");
			},
		});
		this.registerEditorExtension(keepCursor());
		this.registerEditorExtension(middleLine(() => this.settings.middleLine));
		// A renamed or moved folder stays in your recent picks under its new path.
		this.registerEvent(
			this.app.vault.on("rename", (file, old) => {
				if (!(file instanceof TFolder) || !this.settings.recentFolders.length) return;
				const next = renamePaths(this.settings.recentFolders, old, file.path);
				if (next.join("\n") === this.settings.recentFolders.join("\n")) return;
				this.settings.recentFolders = next;
				void this.saveSettings();
			}),
		);
		// A new pop-out window gets the colour and the writing-line room too.
		this.registerEvent(
			this.app.workspace.on("window-open", (_, win) => {
				this.applyColor();
				this.listenIn(win.document);
			}),
		);

		this.registerEvent(
			this.app.workspace.on("active-leaf-change", (leaf) => {
				if (!leaf) return;
				const side = this.sideOf(leaf);
				this.activeSide = side ? leaf : null;
				if (!side && this.pageBack && this.pageBack.leaf !== leaf) this.pageBack = null;
				if (side) this.claimCtrlKeys(leaf);
				this.motions.reset();
				if (side) this.lastSideLeaf[side] = leaf;
				// You switched to a side pane another way (a click on its tab): show it too.
				// Ctrl+Tab or a click on the tab leaves the cursor on the page, outside the pane: then a pane
				// with keys of its own (Notebook Navigator) misses them. Put the cursor in the pane.
				if (side)
					window.setTimeout(() => {
						if (this.activeLeaf() !== leaf) return;
						const a = activeDocument.activeElement;
						if (!a || a === activeDocument.body) {
							this.focusInside(leaf);
							this.markStart(leaf);
						}
						this.flash(leaf);
					}, 0);
				// You are back in a note by other means: the saved spot is old now.
				else if (performance.now() > this.keepSpotUntil) this.spot = null;
			}),
		);
		this.registerDomEvent(this.mainDoc(), "keydown", (e) => this.onKey(e));
		// The side pane that had the keyboard last; cleared when anything else gets it.
		this.registerDomEvent(window, "focusin", (e) => {
			const t = e.target as HTMLElement | null;
			if (!t || t === activeDocument.body) return;
			this.lastFocusSide = t.closest?.(SIDE_BAR) ? this.focusedSideLeaf(t) : null;
			if (!this.lastFocusSide) this.markHere(null);
		}, { capture: true });
		// A click outside the side bars means you left them. A page that takes no focus (a plugin's library)
		// sends no focus event, so without this the keys stay with the side pane you used before.
		this.registerDomEvent(window, "pointerdown", (e) => {
			const t = e.target as HTMLElement | null;
			if (t?.closest && !t.closest(`${SIDE_BAR}, ${OVERLAY}`)) this.leaveSide();
		}, { capture: true });
		// Side pane keys first, before other plugins can stop them.
		this.registerDomEvent(window, "keydown", (e) => this.watchKey(e), { capture: true });
		this.places = new NotePlaces(this.app.workspace, cmOf, () => this.settings.rememberPlace, fixDomCursor);
		this.registerEvent(this.app.workspace.on("file-open", (file) => this.places.onFileOpen(file)));
		for (const doc of this.windowDocs()) this.listenIn(doc);
		this.watchSettings();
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
		for (const doc of this.windowDocs()) {
			doc.body.removeClass(MIDDLE_CLASS);
			doc.body.style.removeProperty(COLOR_VAR);
		}
		for (const [scope, own] of this.claimed) {
			for (const h of own.handlers) scope.unregister(h);
			if (own.view) own.view.scope = null;
		}
		this.claimed.clear();
		this.motions.reset();
		clearRing();
		clearPicked();
		this.setCursor(null);
		this.mainDoc().querySelectorAll(`.${FLASH}, .${TAB_FLASH}, .${HERE}`).forEach((el) => el.removeClasses([FLASH, TAB_FLASH, HERE]));
		for (const el of this.madeFocusable) el.removeAttribute("tabindex");
		this.madeFocusable.clear();
	}

	/**
	 * The page of the main window. Not activeDocument: that is the window you are in, and when you turn the
	 * plugin on or update it, that is the Settings window. The main window then got no keys until a restart.
	 */
	private mainDoc(): Document {
		return this.app.workspace.containerEl.doc;
	}

	/** The page of every open window: the main one and each pop-out. */
	private windowDocs(): Document[] {
		const docs = new Set<Document>([this.mainDoc()]);
		this.app.workspace.iterateAllLeaves((l) => docs.add(l.view.containerEl.doc));
		return [...docs];
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, (await this.loadData()) as Partial<SidebarJumpSettings> | null);
		// A hand-edited or old data.json: the recent lists must be lists of strings.
		const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
		this.settings.recentFolders = strings(this.settings.recentFolders);
		this.settings.recentPanes = strings(this.settings.recentPanes);
	}

	async saveSettings() {
		await this.saveData(this.settings);
		this.applyColor();
	}

	/** The highlight colour, as a CSS variable the styles read, and how rows scroll into view. */
	applyColor() {
		const s = this.settings;
		view.center = s.centerCursor;
		const color = s.highlight === "accent" ? "var(--interactive-accent)" : s.highlight === "custom" && /^#[0-9a-f]{3,8}$/i.test(s.customColor) ? s.customColor : PURPLE;
		// Every window, so a note in a pop-out window behaves the same as one in the main window.
		for (const doc of this.windowDocs()) {
			doc.body.toggleClass(MIDDLE_CLASS, s.middleLine);
			doc.body.style.setProperty(COLOR_VAR, color);
		}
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
			if (active && this.sideOf(active)) return active;
			// The keyboard was last in a side pane, and nothing took it since (after Alt+Tab, Obsidian can
			// mark a note or drawing as active while the cursor is on the bare page).
			const last = this.lastFocusSide;
			return last && last.view.containerEl.isShown() ? last : null;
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
		const view = leaf.view;
		const spot: Spot = { leaf, selections: null, snapshot: null, previewScroll: null, view, file: (view as unknown as { file?: unknown }).file ?? null, focus: null, focusKey: null, scrolls: [] };
		if (view instanceof MarkdownView) {
			if (view.getMode() === "source") {
				spot.selections = view.editor.listSelections();
				spot.snapshot = cmOf(view)?.scrollSnapshot() ?? null;
			} else {
				spot.previewScroll = view.currentMode.getScroll();
			}
		} else this.saveViewPlace(spot, view);
		this.spot = spot;
	}

	/**
	 * A view that is not a note (a drawing, a PDF, a canvas, a base, a plugin's library): what had the keyboard,
	 * the row it was on by name (the view may draw itself anew), and how far its scrolling parts were scrolled.
	 */
	private saveViewPlace(spot: Spot, view: View) {
		const box = view.containerEl;
		const a = box.doc.activeElement as HTMLElement | null;
		if (a && a !== box.doc.body && box.contains(a)) {
			spot.focus = a;
			const rows = new StopList(pageBox(view), this.madeFocusable).rows();
			const at = rows.findIndex((r) => r === a || r.contains(a));
			if (at >= 0) spot.focusKey = { label: cursorLabel(rows[at]), index: at };
		}
		// The parts that scroll: the marked one, else the ones scrolled now. A short look, not the whole tree.
		const marked = Array.from(box.querySelectorAll<HTMLElement>("[data-sidebar-jump-scroll]"));
		const parts = marked.length ? marked : Array.from(box.querySelectorAll<HTMLElement>("*")).slice(0, 3000).filter((el) => el.scrollTop > 0);
		spot.scrolls = parts.slice(0, 8).map((el) => [el, el.scrollTop]);
	}

	/** Put back what saveViewPlace kept, if the tab still shows the same view. */
	private restoreViewPlace(spot: Spot, view: View): boolean {
		if (spot.view !== view) return false;
		for (const [el, top] of spot.scrolls) if (el.isConnected && Math.abs(el.scrollTop - top) > 1) el.scrollTop = top;
		let target = spot.focus?.isConnected && view.containerEl.contains(spot.focus) ? spot.focus : null;
		if (!target && spot.focusKey) {
			const list = new StopList(pageBox(view), this.madeFocusable);
			const rows = list.rows();
			const at = findAgain(rows.map(cursorLabel), spot.focusKey);
			if (at >= 0) {
				list.go(rows[at]);
				return true;
			}
		}
		if (!target) return false;
		target.focus({ preventScroll: true });
		return true;
	}

	/**
	 * Every pane in both side bars, the plugin pages open in the main area (a library, a review), and the
	 * Obsi plugins' views that are not open yet, for the pane picker.
	 */
	private pickPane() {
		this.saveSpot();
		const panes: PaneItem[] = (["left", "right"] as const).flatMap((side) =>
			this.sideLeaves(side).map((leaf) => ({ leaf, side, shown: !this.split(side).collapsed && leaf.view.containerEl.isShown() })),
		);
		const ws = this.app.workspace;
		const active = this.activeLeaf();
		ws.iterateRootLeaves((leaf) => {
			if (listedInMain(leaf.view.getViewType())) panes.push({ leaf, side: "main", shown: leaf === active || leaf.view.containerEl.isShown() });
		});
		const open = new Set<string>();
		ws.iterateAllLeaves((l) => void open.add(l.view.getViewType()));
		const commands = (this.app as unknown as { commands?: { commands?: Record<string, unknown> } }).commands?.commands ?? {};
		for (const known of closedViews(open, (id) => id in commands)) panes.push({ leaf: null, side: "closed", shown: false, known });
		if (!panes.length) {
			new Notice("The side bars have no tabs. Open a pane, such as Outline, from the command palette.");
			return;
		}
		const recent = this.settings.rememberPicks ? this.settings.recentPanes : [];
		const back = this.spot;
		new PaneModal(this.app, panes, recent, (p) => {
			this.rememberPick("recentPanes", paneKey(p));
			void this.openPane(p, back);
		}).open();
	}

	/** Into a picked pane. A page in the main area remembers your place, so Escape there goes back to it. */
	private async openPane(p: PaneItem, back: Spot | null) {
		let leaf = p.leaf;
		if (!leaf && p.known) {
			(this.app as unknown as { commands?: { executeCommandById?(id: string): boolean } }).commands?.executeCommandById?.(p.known.command);
			// The plugin may open its view a moment later.
			for (let i = 0; i < 10 && !leaf; i++) {
				leaf = this.app.workspace.getLeavesOfType(p.known.type)[0] ?? null;
				if (!leaf) await new Promise((r) => window.setTimeout(r, 100));
			}
			if (!leaf) {
				new Notice(`${p.known.name} did not open. Is its plugin turned on?`);
				return;
			}
		}
		if (!leaf) return;
		const side = this.sideOf(leaf);
		this.pageBack = side ? null : { leaf, spot: back };
		await this.jumpTo(leaf, side);
	}

	private pickFolder() {
		this.saveSpot();
		if (!this.app.vault.getAllLoadedFiles().some((f) => f instanceof TFolder && !f.isRoot())) {
			new Notice("This vault has no folders yet. Make one in the file list.");
			return;
		}
		const recent = this.settings.rememberPicks ? this.settings.recentFolders : [];
		new FolderModal(this.app, recent, (f) => {
			this.rememberPick("recentFolders", f.path);
			void this.revealInList(f.path);
		}).open();
	}

	/** Put a pick at the top of its recent list, when Recent picks first is on. */
	private rememberPick(list: "recentFolders" | "recentPanes", key: string) {
		if (!this.settings.rememberPicks) return;
		this.settings[list] = remember(this.settings[list], key);
		void this.saveSettings();
	}

	/** Into the file list, on this file or folder. A folder opens, so you see what is in it. */
	private async revealInList(path: string) {
		const target = this.app.vault.getAbstractFileByPath(path);
		if (!target) {
			new Notice(`"${path}" was moved or deleted.`);
			return;
		}
		// A closed file list opens by itself: one key, not three.
		let leaf = this.app.workspace.getLeavesOfType("file-explorer")[0];
		if (!leaf) {
			(this.app as unknown as { commands?: { executeCommandById?(id: string): boolean } }).commands?.executeCommandById?.("file-explorer:open");
			leaf = this.app.workspace.getLeavesOfType("file-explorer")[0];
		}
		if (!leaf) {
			new Notice("The file list is turned off. Turn on Files in Settings, Core plugins.");
			return;
		}
		const side = this.sideOf(leaf);
		await this.jumpTo(leaf, side, () => {
			const view = leaf.view as unknown as { revealInFolder?(f: unknown): void; fileItems?: Record<string, TreeItem & { setCollapsed?(c: boolean): void }>; tree?: Tree };
			view.revealInFolder?.(target);
			const item = view.fileItems?.[path];
			if (target instanceof TFolder) item?.setCollapsed?.(false);
			if (item) view.tree?.setFocusedItem?.(item);
		});
	}

	/** Into one pane, remembering where you were, so Escape goes back there. */
	private async jumpTo(leaf: WorkspaceLeaf, side: Side | null, mark?: () => void) {
		this.saveSpot();
		if (side) {
			const split = this.split(side);
			if (split.collapsed) {
				split.expand();
				this.opened = side;
			}
		}
		await this.app.workspace.revealLeaf(leaf);
		this.app.workspace.setActiveLeaf(leaf, { focus: true });
		this.claimCtrlKeys(leaf);
		this.focusInside(leaf);
		if (mark) mark();
		else this.markStart(leaf);
		this.flash(leaf);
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
			new Notice(`The ${side} side bar has no tabs. Open a pane, such as Outline, from the command palette, or drag one there.`);
			return;
		}
		await this.app.workspace.revealLeaf(leaf);
		this.app.workspace.setActiveLeaf(leaf, { focus: true });
		this.claimCtrlKeys(leaf);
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
		// One flash per switch: a jump also changes the active pane, and both ask for it.
		if (el.hasClass(FLASH) && performance.now() - this.flashedAt < 300) return;
		this.flashedAt = performance.now();
		el.removeClass(FLASH);
		// Read layout so the animation starts again on a second jump.
		void el.offsetWidth;
		el.addClass(FLASH);
		window.setTimeout(() => el.removeClass(FLASH), FLASH_MS);
		// The tab too, so you see which tab you are on now.
		const tab = (leaf as unknown as { tabHeaderEl?: HTMLElement }).tabHeaderEl;
		if (tab) {
			tab.removeClass(TAB_FLASH);
			void tab.offsetWidth;
			tab.addClass(TAB_FLASH);
			window.setTimeout(() => tab.removeClass(TAB_FLASH), FLASH_MS);
		}
	}

	/**
	 * Left and right, with the note in the middle: from the note, Alt+Shift+H goes into the left side bar
	 * and Alt+Shift+L into the right one. From a side bar, the key toward the note goes back to it.
	 * The same key again in a side bar also goes back. With panes side by side, each press goes one pane on.
	 */
	async toggle(side: Side) {
		const leaf = this.focusedSideLeaf();
		const from = leaf && this.sideOf(leaf);
		const next = this.settings.stepPanes && from !== side ? this.nextPane(side, from ? null : this.activeLeaf()) : null;
		if (next) {
			this.goBack(next);
			this.flash(next);
		} else if (from) this.goBack();
		else await this.focusSide(side);
	}

	/**
	 * The pane beside `from` on that side, or null when `from` is the last one there. Without `from`, you
	 * come from a side bar: the pane closest to it. Of two panes one above the other, the one used last.
	 */
	private nextPane(to: Side, from: WorkspaceLeaf | null): WorkspaceLeaf | null {
		const doc = from?.view.containerEl.doc ?? this.mainDoc();
		const boxOf = (l: WorkspaceLeaf) => l.view.containerEl.getBoundingClientRect();
		const groupOf = (l: WorkspaceLeaf) => l.view.containerEl.closest(".workspace-tabs");
		// How far a pane is, going that way. Less than nothing: it is on the other side, or above or below.
		const a = from && boxOf(from);
		const far = (l: WorkspaceLeaf) => {
			const b = boxOf(l);
			if (to === "right") return a ? b.left - a.right : b.left;
			return a ? a.left - b.right : -b.right;
		};
		let best: WorkspaceLeaf | null = null;
		const usedAt = (l: WorkspaceLeaf) => (l as unknown as { activeTime?: number }).activeTime ?? 0;
		this.app.workspace.iterateRootLeaves((l) => {
			const el = l.view.containerEl;
			if (l === from || el.doc !== doc || !el.isShown()) return;
			if (from && (groupOf(l) === groupOf(from) || far(l) < -2)) return;
			const closer = best ? far(best) - far(l) : Infinity;
			if (closer > 2 || (closer > -2 && best && usedAt(l) > usedAt(best))) best = l;
		});
		return best;
	}

	/** Back to the place you left, or to the pane `to`. */
	goBack(to?: WorkspaceLeaf) {
		const ws = this.app.workspace;
		const spot = this.spot;
		let alive = false;
		if (spot) ws.iterateAllLeaves((l) => (alive ||= l === spot.leaf));
		const leaf = to ?? (spot && alive ? spot.leaf : ws.getMostRecentLeaf());
		this.setCursor(null);
		this.leaveSide();
		if (this.opened && this.settings.collapseOnReturn) this.split(this.opened).collapse();
		this.opened = null;
		if (!leaf) return;

		ws.setActiveLeaf(leaf, { focus: true });
		const view = leaf.view;
		// A view that takes no focus would leave the cursor in the side bar.
		const held = activeDocument.activeElement as HTMLElement | null;
		if (held?.closest(SIDE_BAR)) held.blur();
		const same = spot?.leaf === leaf && spot.view === view && spot.file === ((view as unknown as { file?: unknown }).file ?? null);
		if (view instanceof MarkdownView) {
			if (spot && same && spot.selections && view.getMode() === "source") {
				view.editor.setSelections(spot.selections);
				// Setting the selection asks the editor to scroll to the cursor.
				// The snapshot, sent after it, wins, so the view stays where you left it.
				if (spot.snapshot) cmOf(view)?.dispatch({ effects: spot.snapshot });
			} else if (spot && same && spot.previewScroll !== null) {
				view.currentMode.applyScroll(spot.previewScroll);
			}
			if (view.getMode() === "source") {
				view.editor.focus();
				// The editor can put the page's own text cursor in an empty spacer at the top, when it gets the
				// keyboard before your lines are drawn. It reads that cursor on the next key and jumps to the top
				// of the note. Once the lines are drawn, put the page's cursor on your place again.
				const cm = cmOf(view);
				if (cm) fixDomCursor(cm);
			}
		} else if (spot && same && this.restoreViewPlace(spot, view)) {
			// Back on the row, page or part of the drawing you left, scrolled as it was.
		} else if (activeDocument.activeElement === activeDocument.body) {
			// A drawing or another plugin view: give it the keyboard, as a click would, so its keys work.
			paneBox(view.containerEl)?.focus({ preventScroll: true });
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
		if (!el || !container.contains(el) || el === container || isTextBox(el)) {
			// A plugin pane that made a box of its own focusable (Notebook Navigator, for example) listens for
			// its keys there. Use that box, as a click in the pane would.
			const own = paneBox(container);
			if (own) {
				own.focus({ preventScroll: true });
				return;
			}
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
	private watchOverlays(doc: Document) {
		const observer = new MutationObserver((records) => {
			for (const r of records) {
				for (const node of Array.from(r.addedNodes)) {
					if (node.nodeType === 1 && (node as Element).matches(".modal-container")) this.wrapPromptEscape(node as HTMLElement);
				}
				for (const node of Array.from(r.removedNodes)) {
					if (node.nodeType === 1 && (node as Element).matches(OVERLAY)) this.overlayClosedAt = performance.now();
				}
			}
		});
		observer.observe(doc.body, { childList: true });
		this.register(() => observer.disconnect());
	}

	/**
	 * A pick list closes on Escape before this plugin sees the key. Wrap that Escape: in the text box it
	 * leaves the box, so j and k can move (promptKey). The next Escape closes the list, as before. Tab too.
	 */
	private wrapPromptEscape(container: HTMLElement) {
		const input = container.querySelector<HTMLInputElement>(".prompt input.prompt-input");
		if (!input) return;
		const keymap = (this.app as unknown as { keymap?: { windowScopes?: WeakMap<Window, { scope?: { keys?: { key: string | null; modifiers?: string | null; func?: (evt: KeyboardEvent, ctx: unknown) => unknown }[] } }> } }).keymap;
		const scope = keymap?.windowScopes?.get(container.win)?.scope;
		const esc = scope?.keys?.find((k) => k.key === "Escape" && !k.modifiers);
		if (!esc?.func || wrapped.has(esc)) return;
		wrapped.add(esc);
		const close = esc.func;
		esc.func = (evt: KeyboardEvent, ctx: unknown) => {
			if (this.settings.settingsKeys && input.isConnected && input.doc.activeElement === input) {
				this.promptG = false;
				input.blur();
				return false;
			}
			return close.call(scope, evt, ctx);
		};
		// Tab also leaves the box, as on a web page. The list's own Tab runs first (the quick switcher
		// fills in a name with it): only when that changed nothing does the cursor leave the box.
		const tab = scope?.keys?.find((k) => k.key === "Tab" && !k.modifiers);
		// A list with no Tab of its own: without this, Tab sends the keyboard out of the pop-up.
		if (!tab && scope && "register" in scope) {
			(scope as unknown as Scope).register([], "Tab", () => {
				if (!this.settings.settingsKeys || !input.isConnected || input.doc.activeElement !== input) return true;
				this.promptG = false;
				input.blur();
				return false;
			});
			return;
		}
		if (!tab?.func || wrapped.has(tab)) return;
		wrapped.add(tab);
		const fill = tab.func;
		tab.func = (evt: KeyboardEvent, ctx: unknown) => {
			const before = input.value;
			const result = fill.call(scope, evt, ctx);
			if (this.settings.settingsKeys && input.isConnected && input.doc.activeElement === input && input.value === before) {
				this.promptG = false;
				input.blur();
				return false;
			}
			return result;
		};
	}

	/** A key the Vim keys may want, for Explain skipped keys. */
	private explainable(e: KeyboardEvent): boolean {
		return this.settings.explainKeys && !e.altKey && !e.metaKey && !e.ctrlKey && e.key.length === 1 && e.key !== " ";
	}

	/** Explain skipped keys: say why a key in a side bar did nothing. */
	private why(e: KeyboardEvent, reason: string) {
		if (!this.explainable(e)) return;
		const el = e.target as HTMLElement;
		const where = `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""}`;
		new Notice(`Sidebar Jump skipped "${e.key}": ${reason} (focus: ${where})`, 6000);
	}

	private seenKey: KeyboardEvent | null = null;
	private capsWarnedAt = -Infinity;

	/** Caps Lock on makes j a J (and h, l switch tabs). Say so, at most once in 10 seconds. */
	private warnCaps(e: KeyboardEvent) {
		if (e.ctrlKey || e.key.length !== 1 || !/[a-z]/i.test(e.key) || !e.getModifierState?.("CapsLock")) return;
		if (performance.now() - this.capsWarnedAt < 10000) return;
		this.capsWarnedAt = performance.now();
		new Notice("Caps Lock looks on. The Vim keys read j as J, and h and l switch tabs.", 5000);
	}
	/** True while a key is being sent on to the pane (see native). */
	private dispatching = false;

	private here: HTMLElement | null = null;
	private markHere(leaf: WorkspaceLeaf | null) {
		const el = leaf?.view.containerEl ?? null;
		if (el === this.here) return;
		this.here?.removeClass(HERE);
		this.here = el;
		el?.addClass(HERE);
	}
	private lastFocusSide: WorkspaceLeaf | null = null;

	/** You are done with the side bar: keys on the bare page belong to the main area again. */
	private leaveSide() {
		this.lastFocusSide = null;
		this.markHere(null);
	}

	/** The keys are meant for a side pane: the focus or the active pane is in a side bar. */
	private sideIsActive(el: Element): boolean {
		const active = this.activeLeaf();
		return !!el.closest(SIDE_BAR) || !!(active && this.sideOf(active));
	}

	/**
	 * Keys in a side pane are taken at the window, before other plugins. A plugin that listens on the page
	 * and stops keys it does not use would otherwise block j and k here. Obsidian's own hotkeys still run
	 * first. Escape, and any key while a menu or pop-up is open, keep the normal path.
	 */
	private watchKey(e: KeyboardEvent) {
		const el = e.target as HTMLElement;
		if (typeof el?.closest !== "function" || e.key === "Escape") return;
		if (!this.focusedSideLeaf(el) || overlayOpen(el.doc, OVERLAY) || e.defaultPrevented) return;
		this.onKey(e);
		// Used: no other plugin acts on it too.
		if (e.defaultPrevented) e.stopPropagation();
	}

	private onKey(e: KeyboardEvent) {
		// Already handled at the window (see watchKey), or a key this plugin sent on to the pane.
		if (this.seenKey === e || this.dispatching) return;
		this.seenKey = e;
		if (e.isComposing || e.metaKey || e.altKey) return;
		if (e.ctrlKey && !CTRL_KEYS.includes(e.key)) return;
		if (e.defaultPrevented) return this.why(e, "another plugin or Obsidian used the key first");
		// Where the key was pressed. A menu that Escape just closed is gone from the page now.
		const el = e.target as HTMLElement;
		if (this.overlayClosedAt >= e.timeStamp && e.key === "Escape") return this.stayAfterMenu();
		if (!el.isConnected || inOverlay(el)) return this.why(e, "the focus is in a menu or pop-up");
		if (this.overlayClosedAt >= e.timeStamp) return this.why(e, "a menu just closed");
		// Pop-up suggestions keep focus in their text box, so check the page for them too.
		if (overlayOpen(activeDocument, ".suggestion-container")) return this.why(e, "a list of suggestions is open");
		// The file list has its own Escape. It runs first and makes the note active, with no cursor in it.
		// Obsidian tells plugins about that change only later, so activeSide still names the file list.
		const leaf = this.focusedSideLeaf(el) ?? (e.key === "Escape" && el === activeDocument.body ? this.activeSide : null);
		if (!leaf) {
			if (this.sideIsActive(el)) this.why(e, el.closest(SIDE_BAR) ? "the focus is in the side bar, but not in a pane" : "the side pane is active, but the focus is outside the side bar");
			return this.optedInKey(e, el);
		}

		const typing = isTextBox(el);
		if (e.key !== "Escape") this.markHere(leaf);
		// The cursor is in a side pane, but Obsidian marks another pane as active (this can happen after
		// Alt+Tab). Obsidian hides the ring then, so the keys move an invisible ring. Make the pane active,
		// and remember the note you were in, so Escape goes back there.
		if (e.key !== "Escape" && this.activeLeaf() !== leaf) {
			this.saveSpot();
			this.app.workspace.setActiveLeaf(leaf, { focus: false });
		}

		if (e.key === "Escape") {
			// A half-typed key (f, g, z, a count) is cancelled first, and nothing else happens.
			if (!typing && this.motions.cancel()) {
				e.preventDefault();
				return;
			}
			if (!this.settings.escapeReturns || el.isContentEditable) return;
			e.preventDefault();
			// First Escape leaves the text box; the next one goes back to the note.
			if (typing) this.focusInside(leaf);
			else this.goBack();
			return;
		}
		// Typing in a text box is normal: no note about it.
		if (typing || el.isContentEditable) return;
		if (!this.settings.vimKeys) return this.why(e, "Vim keys are off");
		this.warnCaps(e);
		// A tab Obsidian has not loaded yet has no list. Load it, then mark a row, so the next key works.
		const lazy = leaf as unknown as { isDeferred?: boolean; loadIfDeferred?(): Promise<void> };
		if (lazy.isDeferred && lazy.loadIfDeferred) {
			e.preventDefault();
			void lazy.loadIfDeferred().then(() => {
				this.focusInside(leaf);
				this.markStart(leaf);
			});
			return this.trace(e, leaf, "the tab was still loading. It is loaded now: press the key again");
		}
		const container = leaf.view.containerEl;
		const list = this.listFor(leaf);
		// After a click on the pane's tab, the cursor is on the page, not in the pane. A plugin pane listens
		// for keys in its own box, so put the cursor there first.
		if (list instanceof StopList && el === el.doc.body) this.focusInside(leaf);
		// A plugin pane with arrow keys of its own (Notebook Navigator, for example): j, k, h, l, G and Enter
		// use them, so you move through its list and not its buttons. A pane that ignores the arrow keys
		// gets the plugin's own moves instead.
		if (list instanceof StopList && !e.ctrlKey) {
			// gg: the pane's own Home key.
			if (e.key === "g" && this.motions.busy() && e.timeStamp - this.firstG < 1500) {
				if (this.native("Home")) {
					this.motions.reset();
					e.preventDefault();
					return;
				}
			}
			if (e.key === "g") this.firstG = e.timeStamp;
		}
		if (list instanceof StopList && !this.motions.busy() && !e.ctrlKey) {
			const arrow = PANE_KEYS[e.key];
			if (arrow && this.native(arrow)) {
				// The pane used its arrow key. If that took the cursor out of the pane (an empty Search tab
				// does), put it back and move between the pane's buttons instead.
				if (container.contains(activeDocument.activeElement)) {
					e.preventDefault();
					return this.trace(e, leaf, "moved with the pane's own arrow keys");
				}
				this.focusInside(leaf);
			}
		}
		if (this.motions.key(e, list, this.actionsFor(leaf), container)) {
			e.preventDefault();
			this.trace(e, leaf, `moved in its ${kindOf(list)} (${list.rows().length})`);
		} else this.why(e, `no move for this key here (${kindOf(list)}, ${list.rows().length})`);
	}

	/** Explain skipped keys: also say what a key did, so a report shows which pane and list got it. */
	private trace(e: KeyboardEvent, leaf: WorkspaceLeaf, what: string) {
		if (!this.explainable(e)) return;
		new Notice(`Sidebar Jump "${e.key}" in ${leaf.getDisplayText()} (${leaf.view.getViewType()}): ${what}`, 4000);
	}

	/**
	 * Ctrl+d, u, f and b are note hotkeys (delete paragraph, bold, find). Obsidian runs hotkeys before
	 * any plugin sees the key, even in a side bar where they do nothing. So the side pane's own key scope
	 * claims them: they then reach the Vim keys. Only while that pane is active; notes keep their hotkeys.
	 */
	private claimCtrlKeys(leaf: WorkspaceLeaf) {
		const view = leaf.view;
		let made: View | null = null;
		if (!view.scope) {
			view.scope = new Scope(this.app.scope);
			made = view;
		}
		const scope = view.scope;
		if (this.claimed.has(scope)) return;
		const handlers = CTRL_KEYS.map((key) =>
			scope.register(["Ctrl"], key, (evt, ctx) => {
				// Vim keys off: let the hotkey run as before.
				if (!this.settings.vimKeys) return (scope as unknown as { parent?: { handleKey?(e: KeyboardEvent, c: unknown): unknown } }).parent?.handleKey?.(evt, ctx) as boolean | undefined;
				// Matched and nothing returned: Obsidian stops looking for hotkeys and leaves the key alone.
				return undefined;
			}),
		);
		this.claimed.set(scope, { handlers, view: made });
	}

	/**
	 * Escape closed a menu (a right-click menu, for example). Over the file list, Obsidian then moves
	 * you to the note. Stay in the side bar instead, on the same row, with the saved spot kept.
	 */
	private stayAfterMenu() {
		const leaf = this.activeSide;
		if (!leaf) return;
		const view = leaf.view as unknown as { tree?: Tree };
		const row = view.tree?.focusedItem ?? null;
		this.keepSpotUntil = performance.now() + 1000;
		window.setTimeout(() => {
			if (this.activeLeaf() === leaf && leaf.view.containerEl.contains(activeDocument.activeElement)) return;
			if (this.activeLeaf() !== leaf) this.app.workspace.setActiveLeaf(leaf, { focus: true });
			this.focusInside(leaf);
			if (row) view.tree?.setFocusedItem?.(row);
		}, 0);
	}

	/**
	 * A view in the main area: one a plugin marked with data-sidebar-jump, or any page a plugin built.
	 * Notes, canvas, graph and other views with keys of their own are never touched.
	 */
	private optedInKey(e: KeyboardEvent, el: HTMLElement) {
		if (!this.settings.vimKeys) return;
		if (e.key === "Escape") {
			if (this.leaveBoxInPage(e, el)) return;
			// A page you jumped to with the pane picker: Escape goes back to where you were, as from a side bar.
			const page = this.pageBack;
			if (!page || this.activeLeaf() !== page.leaf || isTyping(el) || el.isContentEditable || !this.settings.escapeReturns) return;
			if (this.motions.cancel()) return e.preventDefault();
			e.preventDefault();
			this.pageBack = null;
			this.spot = page.spot;
			this.goBack();
			return;
		}
		if (isTyping(el)) return;
		const view = this.activeLeaf()?.view;
		const marked = view?.containerEl.querySelector<HTMLElement>("[data-sidebar-jump]") ?? (view?.containerEl.hasAttribute("data-sidebar-jump") ? view.containerEl : null);
		// The graph's settings panel (filters, groups, display, forces): its rows and switches, not the graph.
		const graphPanel = el.closest<HTMLElement>(".graph-controls:not(.is-close)");
		const box = marked ?? graphPanel ?? (view && this.settings.settingsKeys && isPluginPage(view) ? pageBox(view) : null);
		if (!box || !(el === el.doc.body || box.contains(el) || view?.containerEl.contains(el))) return;
		if (el.closest("[data-sidebar-jump-ignore], .cm-editor, canvas, iframe, webview")) return;
		const list = new StopList(box, this.madeFocusable);
		const act: Actions = {
			open: () => {
				const rows = list.rows();
				const row = rows[list.current(rows)];
				if (!row) return false;
				activate(row);
				return true;
			},
			search: () => this.focusBox(list.searchBox()),
			// Nothing to stop on (only text, such as What's new): j and k scroll it, smoothly.
			scroll: (px) => list.scroller()?.scrollBy({ top: px * 1.5, behavior: "smooth" }),
			textFirst: true,
			...pageActions(list, box, this.madeFocusable),
			menu: () => {
				const rows = list.rows();
				return openMenu(rows[list.current(rows)]);
			},
			help: () => new HelpModal(this.app).open(),
		};
		if (this.motions.key(e, list, act, box)) e.preventDefault();
	}

	/** Escape in a text box of a plugin page: leave the box and stay on its row, as in Settings. */
	private leaveBoxInPage(e: KeyboardEvent, el: HTMLElement): boolean {
		if (!isTyping(el) || el.closest(".cm-editor, [data-sidebar-jump-ignore]")) return false;
		const view = this.activeLeaf()?.view;
		if (!view?.containerEl.contains(el) || !this.settings.settingsKeys || !isPluginPage(view)) return false;
		const box = pageBox(view);
		const list = new StopList(box, this.madeFocusable);
		const row = el.closest<HTMLElement>(".setting-item, [data-sidebar-jump-row]");
		e.preventDefault();
		el.blur();
		const target = row ?? list.rows().find((r) => !isTyping(r) && !r.contains(el));
		if (target) list.go(target);
		return true;
	}

	/** The rows of a pane: its tree if it has one, else its plain rows with the plugin's own ring. */
	private listFor(leaf: WorkspaceLeaf): List {
		const container = leaf.view.containerEl;
		const tree = (leaf.view as unknown as { tree?: Tree }).tree;
		if (tree?.root && tree.setFocusedItem) return new TreeList(tree, container);
		// A plugin that marks its rows (see README, "For plugin authors"): its rows, in its own box if it marked one.
		if (container.querySelector("[data-sidebar-jump-row]")) {
			const box = container.querySelector<HTMLElement>("[data-sidebar-jump]") ?? container;
			return new StopList(box, this.madeFocusable);
		}
		// A plugin pane with no list rows: move between its buttons, links and controls instead.
		if (!container.querySelector(ROW)) {
			const stops = new StopList(container, this.madeFocusable);
			if (stops.rows().length) return stops;
		}
		return new RowList(
			container,
			ROW,
			() => this.cursorFor(container),
			(row) => this.setCursor(row),
		);
	}

	private actionsFor(leaf: WorkspaceLeaf): Actions {
		const container = leaf.view.containerEl;
		const tree = (leaf.view as unknown as { tree?: Tree }).tree;
		const list = () => this.listFor(leaf);
		const here = () => {
			const l = list();
			const rows = l.rows();
			return { l, row: rows[l.current(rows)] };
		};
		return {
			commands: () => {
				(this.app as unknown as { commands?: { executeCommandById?(id: string): boolean } }).commands?.executeCommandById?.("command-palette:open");
			},
			copyText: (row) => {
				const el = list().el(row);
				return el?.closest("[data-path]")?.getAttribute("data-path") ?? el?.querySelector("[data-path]")?.getAttribute("data-path") ?? null;
			},
			menu: () => {
				const { l, row } = here();
				if (row) return openMenu(l.el(row) ?? undefined);
				// A pane with a list of its own: the item it marks as selected.
				const picked = Array.from(container.querySelectorAll(".has-focus, [aria-selected='true'], .is-selected, [class*='-selected']"));
				return openMenu(picked[picked.length - 1]);
			},
			// The pane's own arrow keys first (they fold, unfold and open as Obsidian does).
			left: () => {
				// A folder: close it here, with no animation (see TreeList.fold). Obsidian's arrow key animates.
				const t = here();
				if (t.l instanceof TreeList && t.row && t.l.isGroup(t.row) && t.l.isOpen(t.row)) {
					t.l.fold(t.row, false);
					return true;
				}
				// A row of a plugin's list with buttons on it (a card with Copy, Star, More): h moves left along them.
				if (!(t.l instanceof TreeList) && t.row && stepInRow(t.l.el(t.row) ?? t.row, -1, this.madeFocusable)) {
					// Along a line of buttons, the cursor goes with the keyboard.
					t.l.current(t.l.rows());
					return true;
				}
				// A plugin's row that folds (aria-expanded): close it, else up to its group.
				if (t.l instanceof StopList && foldStep(t.l, t.row, -1)) return true;
				if (this.native("ArrowLeft")) return true;
				const { l, row } = here();
				if (!row) return true;
				const open = l.isGroup(row, [], 1) && !row.parentElement?.hasClass("is-collapsed");
				if (open && l.fold) l.fold(row, false);
				else {
					const p = l.parent?.(row);
					if (p) l.go(p);
				}
				return true;
			},
			right: () => {
				const t = here();
				if (t.l instanceof TreeList && t.row && (t.l.isBroken(t.row) || (t.l.isGroup(t.row) && !t.l.isOpen(t.row)))) {
					t.l.fold(t.row, true);
					return true;
				}
				if (t.l instanceof StopList && foldStep(t.l, t.row, 1)) return true;
				// The same row: l moves right along its buttons.
				const own = !(t.l instanceof TreeList) && t.row ? (t.l.el(t.row) ?? t.row) : null;
				if (own && (onLine(own) || rowControls(own).length > 1)) {
					stepInRow(own, 1, this.madeFocusable);
					t.l.current(t.l.rows());
					return true;
				}
				if (this.native("ArrowRight")) return true;
				const { l, row } = here();
				if (!row) return true;
				if (row.parentElement?.hasClass("is-collapsed") && l.fold) l.fold(row, true);
				else if (!row.querySelector(".collapse-icon")) (row as HTMLElement).click();
				return true;
			},
			open: () => {
				const { l, row: stop } = here();
				if (!stop) return false;
				const row = lineMember(stop);
				// A folder: open or close it with no animation (see TreeList.fold). A click animates.
				if (l instanceof TreeList && l.isFolder(row)) l.fold(row, null);
				else if (l instanceof StopList) activate(row);
				else if (rowControls(row).some((c) => c === row.doc.activeElement)) (row.doc.activeElement as HTMLElement).click();
				// A focused row with its own Enter (Clips puts the clip in your note): that comes first.
				else if (row === row.doc.activeElement && this.native("Enter")) return true;
				else {
					(row as HTMLElement).click();
					// A plugin may draw its list anew on the click (at once, or after it has looked
					// something up): put the cursor back on the same row.
					if (l instanceof RowList) for (const ms of [0, 300, 1500]) window.setTimeout(() => void this.cursorFor(container), ms);
				}
				return true;
			},
			tab: (by, to) => void this.cycleTab(leaf, by, to),
			back: () => this.goBack(),
			panes: () => this.pickPane(),
			folders: () => this.pickFolder(),
			search: () => this.focusSearch(container),
			rename: () => {
				if (!tree?.handleRenameFocusedItem || leaf.view.getViewType() !== "file-explorer") return false;
				tree.handleRenameFocusedItem();
				return true;
			},
			help: () => new HelpModal(this.app).open(),
			scroll: (px) => this.scroller(container).scrollBy({ top: px * 1.5, behavior: "smooth" }),
			// A plugin's list with text under its rows (Spaced Writing's checks, for example): j and k scroll
			// the text until the next stop is in view, so you can read to the bottom. Obsidian's own trees move
			// row by row as always.
			textFirst: !(this.listFor(leaf) instanceof TreeList),
		};
	}

	/**
	 * The file list, outline, tags and bookmarks have their own arrow keys.
	 * Send the arrow key to them first. True if the pane used it.
	 */
	private native(key: string): boolean {
		const ev = new KeyboardEvent("keydown", { key, code: key, bubbles: true, cancelable: true });
		// The key is for the pane, not for this plugin: Enter sent on would come back here again and again.
		this.dispatching = true;
		try {
			(activeDocument.activeElement ?? activeDocument.body).dispatchEvent(ev);
		} finally {
			this.dispatching = false;
		}
		return ev.defaultPrevented;
	}

	/** The row the pane's own arrow keys are on. */
	private nativeRow(container: HTMLElement): HTMLElement | null {
		return container.querySelector<HTMLElement>(".tree-item-self.has-focus, .search-result-file-match.has-focus");
	}

	private cursorIn(container: HTMLElement): boolean {
		return !!this.cursorEl && this.cursorEl.isConnected && container.contains(this.cursorEl);
	}

	private setCursor(row: HTMLElement | null) {
		this.cursorEl?.removeClass(CURSOR);
		this.cursorEl = row;
		this.cursorKey = null;
		if (row) {
			row.addClass(CURSOR);
			bringIntoView(row);
			const container = row.closest<HTMLElement>(".workspace-leaf-content");
			const stops = container ? this.cursorStops(container) : [];
			if (container) this.cursorKey = { container, label: cursorLabel(row), index: stops.indexOf(row) };
		}
	}

	/** Rows and buttons the drawn cursor can be on, in page order. */
	private cursorStops(container: HTMLElement): HTMLElement[] {
		return Array.from(container.querySelectorAll<HTMLElement>(`${ROW}, button, [role='button'], a[href], .clickable-icon`)).filter((r) => r.isShown());
	}

	/**
	 * The cursor row in this pane. A plugin that draws its whole list again (Spaced Writing does, when you
	 * open a row) throws the old row away: then find the new row with the same name, nearest the old place.
	 */
	private cursorFor(container: HTMLElement): HTMLElement | null {
		if (this.cursorIn(container)) return this.cursorEl;
		const key = this.cursorKey;
		if (!key || key.container !== container || !container.isConnected) return null;
		const stops = this.cursorStops(container);
		let best: HTMLElement | null = null;
		for (const [i, r] of stops.entries()) {
			if (cursorLabel(r) !== key.label) continue;
			if (!best || Math.abs(i - key.index) < Math.abs(stops.indexOf(best) - key.index)) best = r;
		}
		if (best) this.setCursor(best);
		return best;
	}

	/** Panes with no rows (a calendar, a plugin view) scroll instead. */
	private scroller(container: HTMLElement): HTMLElement {
		return paneScroller(container);
	}

	/** H and L: the next tab by `by`; gt with a count: tab number `to`. */
	private async cycleTab(leaf: WorkspaceLeaf, by: number, to?: number) {
		const side = this.sideOf(leaf);
		if (!side) return;
		const group = this.sideLeaves(side).filter((l) => l.parent === leaf.parent);
		if (group.length < 2) return;
		const i = to !== undefined ? Math.min(group.length, to) - 1 : (((group.indexOf(leaf) + by) % group.length) + group.length) % group.length;
		const next = group[i];
		if (!next) return;
		await this.app.workspace.revealLeaf(next);
		this.app.workspace.setActiveLeaf(next, { focus: true });
		this.focusInside(next);
		this.markStart(next);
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

	// ---------- Keys in the Settings window ----------

	/**
	 * Obsidian's Settings already move with j, k, h, l, gg, G, Enter and /. This adds the rest:
	 * counts, f F t T ; , , { }, M, Ctrl+d/u/f/b, z commands, and Escape that leaves the empty search box first.
	 * Settings can open in their own window, so the keys are watched in that window's page too.
	 */
	private watchSettings() {
		const setting = (this.app as unknown as { setting?: SettingsModal }).setting;
		if (!setting?.onOpen) return;
		const own = setting.onOpen;
		const listen = (doc: Document | undefined) => this.listenIn(doc);
		const guard = (where: "nav" | "content") => this.keepOutOfSearch(setting, where);
		let opening = false;
		setting.onOpen = function (this: SettingsModal) {
			opening = true;
			try {
				own.call(this);
			} finally {
				opening = false;
			}
			// The window is ready a moment after onOpen.
			window.setTimeout(() => {
				listen(setting.modalEl?.doc);
				guard("nav");
			}, 0);
		};
		this.register(() => {
			if (setting.onOpen !== own) setting.onOpen = own;
		});

		// Remember the tabs you open, for Ctrl+o (back) and Ctrl+i (forward).
		const openTab = setting.openTab;
		if (openTab) {
			const history = this.tabHistory;
			setting.openTab = function (this: SettingsModal, tab: SettingsTab) {
				// You are typing in a box (the search box filters the tabs): leave the cursor there.
				const before = setting.modalEl?.doc.activeElement as HTMLElement | null | undefined;
				const typing = !!before && isTyping(before);
				const r = openTab.call(this, tab);
				// While Settings open, the cursor goes to the tab list instead (see onOpen).
				if (!typing && !opening) guard("content");
				if (!history.moving && tab?.id && history.ids[history.at] !== tab.id) {
					history.ids.splice(history.at + 1);
					history.ids.push(tab.id);
					if (history.ids.length > 50) history.ids.shift();
					history.at = history.ids.length - 1;
				}
				return r;
			};
			this.register(() => (setting.openTab = openTab));
		}

		// Ctrl keys are app hotkeys too (Ctrl+O opens the quick switcher). Settings' own key scope is asked
		// first, so claim them there; they then reach the Vim keys. Only while Settings are open.
		const scope = setting.scope as unknown as Scope | undefined;
		if (scope?.register) {
			const handlers = [...CTRL_KEYS, "o", "i"].map((key) => scope.register(["Ctrl"], key, () => (this.settings.settingsKeys ? undefined : true)));
			this.register(() => handlers.forEach((h) => scope.unregister(h)));
		}
		// Settings already open (the plugin was just turned on or updated from them): listen there now.
		if (setting.modalEl?.isConnected) this.listenIn(setting.modalEl.doc);

		// Settings close on Escape before any plugin sees the key. Wrap that Escape: in the empty
		// search box it moves you to the list first. The next Escape closes Settings, as before.
		const esc = setting.scope?.keys?.find((k) => k.key === "Escape" && !k.modifiers);
		if (esc?.func) {
			const close = esc.func;
			esc.func = (evt: KeyboardEvent, ctx: unknown) => {
				const search = setting.searchComponent?.inputEl;
				const doc = setting.modalEl?.doc;
				if (this.settings.settingsKeys && search && doc?.activeElement === search && search.value === "") {
					const root = setting.modalEl as HTMLElement;
					const item = root.querySelector<HTMLElement>(".vertical-tab-nav-item.is-active") ?? root.querySelector<HTMLElement>(".vertical-tab-nav-item");
					if (item) {
						item.focus();
						return false;
					}
				}
				// A text box in a tab's settings: the first Escape leaves it and stays on its row.
				const active = doc?.activeElement as HTMLElement | null | undefined;
				const content = setting.modalEl?.querySelector<HTMLElement>(".vertical-tab-content-container");
				if (this.settings.settingsKeys && active && active !== search && content?.contains(active) && (isTyping(active) || active.tagName === "SELECT")) {
					const row = active.closest<HTMLElement>(".setting-item, [data-sidebar-jump-row]");
					active.blur();
					// A filter box above the list (Hotkeys) has no row: go to the first setting.
					if (row) new StopList(content, this.madeFocusable).go(row);
					else this.focusFirstSetting(setting.modalEl as HTMLElement);
					return false;
				}
				// A half-typed key (f, g, a count) is cancelled first.
				if (this.settings.settingsKeys && this.motions.cancel()) return false;
				return close.call(setting.scope, evt, ctx);
			};
			this.register(() => (esc.func = close));
		}
	}

	private listenIn(doc: Document | undefined) {
		if (!doc || this.listening.has(doc)) return;
		this.listening.add(doc);
		this.watchOverlays(doc);
		// First, and in the capture phase: the key can open another note.
		this.registerDomEvent(doc, "keydown", () => this.places.onKeydown(), { capture: true });
		this.registerDomEvent(doc, "keyup", () => this.places.saveActive(), { capture: true });
		this.registerDomEvent(doc, "pointerdown", (e) => this.places.onPointerdown(e), { capture: true });
		this.registerDomEvent(doc, "focusout", (e) => this.places.onFocusout(e.target), { capture: true });
		this.registerDomEvent(doc, "focusin", (e) => this.places.onFocusin(e.target), { capture: true });
		this.registerDomEvent(doc, "keydown", (e) => this.onPageKey(e), { capture: true });
		this.registerDomEvent(doc, "focusin", (e) => ringFollows(e.target as Element | null));
	}

	/** Keys in the Settings window and in pop-up windows (modals), in any of Obsidian's windows. */
	/**
	 * Tab in a pop-up goes round inside it, as in any dialog box. Without this, Tab after the last button
	 * sends the keyboard out of the pop-up, to the page behind it, and the keys stop working.
	 */
	private tabTrap(e: KeyboardEvent): boolean {
		if (e.key !== "Tab" || e.ctrlKey) return false;
		const doc = (e.target as HTMLElement).doc;
		if (overlayOpen(doc, ".menu, .suggestion-container")) return false;
		const modals = Array.from(doc.body.querySelectorAll<HTMLElement>(".modal-container")).filter(overlay);
		const top = modals[modals.length - 1];
		if (!top) return false;
		const box = top.querySelector<HTMLElement>(".modal") ?? top;
		const stops = Array.from(box.querySelectorAll<HTMLElement>("button, a[href], input:not([type='hidden']), select, textarea, [tabindex]:not([tabindex='-1']), [contenteditable='true']")).filter(
			(el) => !(el as HTMLButtonElement).disabled && el.getClientRects().length > 0,
		);
		if (!stops.length) return false;
		const at = stops.indexOf(doc.activeElement as HTMLElement);
		let next: HTMLElement | undefined;
		if (at < 0) next = e.shiftKey ? stops[stops.length - 1] : stops[0];
		else if (!e.shiftKey && at === stops.length - 1) next = stops[0];
		else if (e.shiftKey && at === 0) next = stops[stops.length - 1];
		if (!next) return false;
		e.preventDefault();
		next.focus();
		return true;
	}

	/** Where the keyboard was before "Jump to the pop-up", so Escape can go back there. */
	private floatFrom: HTMLElement | null = null;

	/**
	 * The keyboard into what floats over the page: a corner box first (it asks something), then the newest
	 * note with buttons, then a link preview. A pop-up window (modal) has the keyboard already.
	 */
	private jumpFloat() {
		const doc = activeDocument;
		const all = floatsIn(doc);
		const pick = all.filter((f) => f.matches("[role='dialog']")).pop() ?? all.filter((f) => f.matches(".notice")).pop() ?? all.pop();
		if (!pick) {
			new Notice("Nothing is floating over the page.");
			return;
		}
		const from = doc.activeElement as HTMLElement | null;
		this.floatFrom = from && !pick.contains(from) ? from : this.floatFrom;
		// The first stop, or the first thing in it that takes the keyboard (a row of faces is one stop).
		const FOCUSABLE = "button, a[href], input:not([type='hidden']), select, textarea, [tabindex]:not([tabindex='-1'])";
		const row = new StopList(pick, this.madeFocusable).rows()[0] as HTMLElement | undefined;
		const target = row?.matches(FOCUSABLE) ? row : (row?.querySelector<HTMLElement>(FOCUSABLE) ?? pick.querySelector<HTMLElement>(FOCUSABLE));
		if (target) target.focus({ preventScroll: true });
		else {
			pick.tabIndex = -1;
			pick.focus({ preventScroll: true });
		}
		// A note goes away by itself: the keyboard goes back with it.
		if (pick.matches(".notice")) {
			const watch = new MutationObserver(() => {
				if (pick.isConnected && pick.getClientRects().length > 0) return;
				watch.disconnect();
				if (!doc.activeElement || doc.activeElement === doc.body) this.floatBack();
			});
			watch.observe(doc.body, { childList: true, subtree: true });
			window.setTimeout(() => watch.disconnect(), 60000);
		}
	}

	/** The keyboard back to where it was before "Jump to the pop-up". */
	private floatBack() {
		const back = this.floatFrom;
		this.floatFrom = null;
		if (back?.isConnected) back.focus({ preventScroll: true });
		else this.app.workspace.getMostRecentLeaf()?.view.containerEl.focus();
	}

	/** j, k, Enter and the rest inside a floating box or note. True when the key was taken. */
	private floatKey(e: KeyboardEvent, el: HTMLElement): boolean {
		const box = el.closest<HTMLElement>(FLOAT);
		if (!box || !floatsIn(el.doc).includes(box)) return false;
		// Escape in a note or a preview: back to where you were. A box closes itself on its own Escape.
		if (e.key === "Escape") {
			if (box.matches("[role='dialog']")) return false;
			this.floatBack();
			return true;
		}
		if (isTyping(el) || el.closest("[data-sidebar-jump-ignore], [data-sidebar-jump-box]")) return false;
		// Number keys belong to the box (1 picks the first face): a count such as 3j is no use in so few stops.
		if (/^[0-9]$/.test(e.key)) return false;
		const list = new StopList(box, this.madeFocusable);
		const act: Actions = {
			open: () => {
				const rows = list.rows();
				const row = rows[list.current(rows)];
				if (!row) return false;
				activate(row);
				return true;
			},
			search: () => this.focusBox(list.searchBox()),
			scroll: (px) => list.scroller()?.scrollBy({ top: px * 1.5, behavior: "smooth" }),
			textFirst: true,
			...pageActions(list, box, this.madeFocusable),
			menu: () => {
				const rows = list.rows();
				return openMenu(rows[list.current(rows)]);
			},
		};
		return this.motions.key(e, list, act, box);
	}

	private onPageKey(e: KeyboardEvent) {
		if (this.dispatching || e.defaultPrevented || e.isComposing || e.metaKey || e.altKey) return;
		if (this.menuKey(e) || this.suggestKey(e)) return;
		if (this.promptKey(e)) {
			e.preventDefault();
			e.stopImmediatePropagation();
			return;
		}
		if (e.ctrlKey && !SETTINGS_CTRL_KEYS.includes(e.key)) return;
		if (!this.settings.settingsKeys) return;
		if (this.tabTrap(e)) return;
		const el = e.target as HTMLElement;
		const doc = el.doc;
		// Pop-up lists (the command palette, link suggestions) and menus keep their own keys.
		if (overlayOpen(doc, ".menu, .suggestion-container")) return;
		// In a floating box or note (see FLOAT): its stops, like a pop-up's.
		if (this.floatKey(e, el)) {
			e.preventDefault();
			e.stopPropagation();
			return;
		}
		// Escape is left to the window (the wrapped Settings Escape, or the modal closing).
		if (e.key === "Escape" || isTyping(el) || el.closest("[data-sidebar-jump-ignore], [data-sidebar-jump-box]")) return;
		this.warnCaps(e);

		const setting = (this.app as unknown as { setting?: SettingsModal }).setting;
		const settingsRoot = setting?.modalEl;
		const modals = Array.from(doc.body.querySelectorAll<HTMLElement>(".modal-container")).filter((m) => (!settingsRoot || !m.contains(settingsRoot)) && overlay(m));
		const top = modals[modals.length - 1];
		// No pop-up over it: Settings (in their own window, or over the app).
		if (!top) {
			if (setting && settingsRoot?.isConnected && settingsRoot.doc === doc && (settingsRoot.contains(el) || el === doc.body)) this.settingsKey(e, el, setting, settingsRoot);
			return;
		}
		const topModal = top.querySelector<HTMLElement>(".modal") ?? top;
		// Focus is on the page or inside the top pop-up. Keys in a pop-up under it are not ours.
		if (el !== doc.body && !top.contains(el)) return;

		const list = new StopList(topModal, this.madeFocusable);
		const act: Actions = {
			open: () => {
				const rows = list.rows();
				const row = rows[list.current(rows)];
				if (!row) return false;
				activate(row);
				return true;
			},
			search: () => this.focusBox(list.searchBox()),
			// Nothing to stop on (only text, such as What's new): j and k scroll it, smoothly.
			scroll: (px) => list.scroller()?.scrollBy({ top: px * 1.5, behavior: "smooth" }),
			textFirst: true,
			...pageActions(list, topModal, this.madeFocusable),
			menu: () => {
				const rows = list.rows();
				return openMenu(rows[list.current(rows)]);
			},
		};
		if (this.motions.key(e, list, act, topModal)) {
			e.preventDefault();
			e.stopPropagation();
		}
	}

	/**
	 * A menu (right-click menus, and plugin menus such as a list of synonyms) moves with the arrow keys.
	 * j, k, h and l do the same, through the menu's own arrow-key handlers. Works even while a note has the cursor.
	 */
	private menuKey(e: KeyboardEvent): boolean {
		const arrow = ({ j: "ArrowDown", k: "ArrowUp", h: "ArrowLeft", l: "ArrowRight" } as Record<string, string>)[e.key];
		if (!arrow || e.ctrlKey || e.shiftKey || !this.settings.vimKeys) return false;
		const doc = (e.target as HTMLElement).doc;
		if (!overlayOpen(doc, ".menu")) return false;
		return this.scopeArrow(e, arrow);
	}

	/**
	 * A pick list (the command palette, the quick switcher, a template's list of choices, link suggestions)
	 * keeps the cursor in its text box, so plain j and k must type. Ctrl+j and Ctrl+k move down and up.
	 */
	private suggestKey(e: KeyboardEvent): boolean {
		if (!e.ctrlKey || e.shiftKey || !this.settings.vimKeys) return false;
		const arrow = ({ j: "ArrowDown", k: "ArrowUp" } as Record<string, string>)[e.key];
		if (!arrow || !overlayOpen((e.target as HTMLElement).doc, ".suggestion-container, .prompt")) return false;
		return this.scopeArrow(e, arrow);
	}

	/**
	 * A pick list in a pop-up (the command palette, the quick switcher, a plugin's list of choices) has a
	 * text box. Escape or Tab leaves the box. Then j and k move, gg and G go to the top and the end, Ctrl+d and
	 * Ctrl+u move half a page, and Enter picks. i, a or / goes back to the box. The next Escape closes it.
	 */
	private promptKey(e: KeyboardEvent): boolean {
		if (!this.settings.settingsKeys || e.shiftKey && e.key !== "G") return false;
		const el = e.target as HTMLElement;
		const doc = el.doc;
		const prompts = Array.from(doc.body.querySelectorAll<HTMLElement>(".prompt")).filter(overlay);
		const prompt = prompts[prompts.length - 1];
		const input = prompt?.querySelector<HTMLInputElement>("input.prompt-input");
		if (!prompt || !input) return false;
		// In the box, keys type. Escape out of it is in wrapPromptEscape.
		if (el === input) return false;
		// Focus left the box: on the page, or on the list itself.
		if (el !== doc.body && !prompt.contains(el)) return false;
		if (isTyping(el)) return false;
		const k = e.ctrlKey ? "ctrl+" + e.key : e.key;
		if (k === "g") {
			if (!this.promptG) {
				this.promptG = true;
				return true;
			}
			this.promptG = false;
			return this.scopeArrow(e, "Home");
		}
		this.promptG = false;
		if (k === "i" || k === "a" || k === "/") {
			input.focus();
			return true;
		}
		const to = ({ j: "ArrowDown", k: "ArrowUp", G: "End", "ctrl+d": "PageDown", "ctrl+u": "PageUp" } as Record<string, string>)[k];
		if (!to) return false;
		this.scopeArrow(e, to);
		return true;
	}
	private promptG = false;

	/** Run the arrow-key handler of the top key scope (the open menu or pick list). */
	private scopeArrow(e: KeyboardEvent, arrow: string): boolean {
		const doc = (e.target as HTMLElement).doc;
		const keymap = (this.app as unknown as { keymap?: { windowScopes?: WeakMap<Window, { scope?: { keys?: { key: string | null; modifiers?: string | null; func?: (evt: KeyboardEvent, ctx: unknown) => unknown }[] } }> } }).keymap;
		const top = keymap?.windowScopes?.get(doc.win)?.scope;
		const handler = top?.keys?.find((k) => k.key === arrow && !k.modifiers);
		if (!handler?.func) return false;
		e.preventDefault();
		e.stopPropagation();
		handler.func.call(top, e, { key: arrow, vkey: arrow, modifiers: "" });
		return true;
	}

	/** Open the tab `by` steps away in the list of tabs, and go into it. */
	private settingsNextTab(setting: SettingsModal, root: HTMLElement, by: number) {
		const items = new SettingsList(true, root).rows() as HTMLElement[];
		const at = items.findIndex((i) => i.hasClass("is-active"));
		const next = items[Math.min(items.length - 1, Math.max(0, at + by))];
		if (!next || next === items[at]) return;
		next.click();
		this.afterTabChange(setting, root);
	}

	private settingsHistory(setting: SettingsModal, by: number) {
		const h = this.tabHistory;
		const at = h.at + by;
		const id = h.ids[at];
		if (!id || !setting.openTabById) return;
		h.moving = true;
		try {
			if (setting.openTabById(id)) h.at = at;
		} finally {
			h.moving = false;
		}
		if (setting.modalEl) this.afterTabChange(setting, setting.modalEl);
	}

	/** After H, L, Ctrl+o or Ctrl+i: the cursor goes into the new tab, to its first setting. */
	private afterTabChange(setting: SettingsModal, root: HTMLElement) {
		// Obsidian moves the cursor itself a moment after a tab change, so come after it.
		window.setTimeout(() => this.focusFirstSetting(root), 60);
	}

	private focusFirstSetting(root: HTMLElement): boolean {
		const content = root.querySelector<HTMLElement>(".vertical-tab-content-container");
		if (!content) return false;
		const list = new StopList(content, this.madeFocusable);
		const first = list.rows().find((r) => !isTyping(r as HTMLElement));
		if (!first) return false;
		list.go(first);
		return true;
	}

	/**
	 * Settings and some tabs (Hotkeys, Community plugins) put the cursor in their search box when they open.
	 * Unless "Search boxes take the cursor" is on, move it to the tab list or the first setting instead.
	 * Obsidian focuses the box a little later, so look a few times. A click or a key from you stops this.
	 */
	private keepOutOfSearch(setting: SettingsModal, where: "nav" | "content") {
		if (!this.settings.settingsKeys || this.settings.focusSearch) return;
		const root = setting.modalEl;
		if (!root) return;
		const doc = root.doc;
		let yours = false;
		const mark = () => (yours = true);
		doc.addEventListener("pointerdown", mark, true);
		doc.addEventListener("keydown", mark, true);
		const fix = () => {
			const a = doc.activeElement as HTMLElement | null;
			if (yours || !a || !root.contains(a) || !(isTyping(a) || a.closest(".search-input-container, .setting-group-search"))) return;
			a.blur();
			if (where === "content" && this.focusFirstSetting(root)) return;
			root.querySelector<HTMLElement>(".vertical-tab-nav-item.is-active")?.focus();
		};
		// The first time Settings open after Obsidian starts, they are slow: keep looking for a while.
		const times = [0, 50, 150, 300, 500, 800, 1200, 1800];
		times.forEach((ms) => window.setTimeout(fix, ms));
		window.setTimeout(() => {
			doc.removeEventListener("pointerdown", mark, true);
			doc.removeEventListener("keydown", mark, true);
		}, 1900);
	}

	private focusBox(box: HTMLElement | null): boolean {
		if (!box) return false;
		box.focus();
		if (box.tagName === "INPUT") (box as HTMLInputElement).select();
		return true;
	}

	private settingsKey(e: KeyboardEvent, el: HTMLElement, setting: SettingsModal, root: HTMLElement) {
		const nav = !!el.closest(".vertical-tab-header");
		const content = root.querySelector<HTMLElement>(".vertical-tab-content-container");
		if (!nav && !content?.contains(el) && el !== el.doc.body) return;
		const search = () => this.focusBox(setting.searchComponent?.inputEl ?? null);
		const done = () => {
			e.preventDefault();
			e.stopPropagation();
		};

		// Ctrl+o / Ctrl+i: the tab you were on before / after, like Back and Forward in a browser.
		if (e.ctrlKey && (e.key === "o" || e.key === "i")) {
			done();
			this.settingsHistory(setting, e.key === "o" ? -1 : 1);
			return;
		}
		// H / L: the tab above / below in the list, from anywhere in Settings.
		if ((e.key === "H" || e.key === "L") && !this.motions.busy()) {
			done();
			this.settingsNextTab(setting, root, e.key === "H" ? -1 : 1);
			return;
		}

		if (nav) {
			// Enter, l or Space on a tab: open it and go in, to its first setting.
			const item = el.closest<HTMLElement>(".vertical-tab-nav-item");
			if (item && (e.key === "Enter" || e.key === "l" || e.key === " ") && !this.motions.busy()) {
				done();
				if (!item.hasClass("is-active")) item.click();
				this.afterTabChange(setting, root);
				return;
			}
			// The tab list: Obsidian handles j, k, h, gg, G and / itself; add the rest.
			const own = ["j", "k", "h", "G", "/", "ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Tab"];
			if (own.includes(e.key) && !this.motions.busy()) return;
			if (this.motions.key(e, new SettingsList(true, root), { search, back: () => setting.close?.() }, root)) {
				e.preventDefault();
				e.stopPropagation();
			}
			return;
		}

		// The settings of a tab: every row, button and switch, from wherever you are, even on a control.
		if (!content || e.key === "Tab" || e.key.startsWith("Arrow")) return;
		const list = new StopList(content, this.madeFocusable);
		const act: Actions = {
			open: () => {
				const rows = list.rows();
				const row = rows[list.current(rows)];
				if (!row) return false;
				const tab = root.querySelector(".vertical-tab-nav-item.is-active");
				activate(row);
				// A button that opened another tab (a plugin's options): go to its first setting.
				if (root.querySelector(".vertical-tab-nav-item.is-active") !== tab) this.afterTabChange(setting, root);
				return true;
			},
			// h: back along the buttons of the row, else back a page in a sub-page, else to the list of tabs.
			left: () => {
				const rows = list.rows();
				if (stepInRow(rows[list.current(rows)], -1, this.madeFocusable)) return true;
				if (setting.pageStack?.length) setting.onHistoryBack?.();
				else setting.focusSidebar?.();
				return true;
			},
			// l: the next button on the row.
			right: () => {
				const rows = list.rows();
				stepInRow(rows[list.current(rows)], 1, this.madeFocusable);
				return true;
			},
			// q: close Settings, back to your note.
			back: () => setting.close?.(),
			// /: the search box of Settings. gi: the tab's own search box (installed plugins, hotkeys), if it has one.
			search,
			searchHere: () => this.focusBox(list.searchBox(true)) || search(),
			menu: () => {
				const rows = list.rows();
				return openMenu(rows[list.current(rows)]);
			},
		};
		if (this.motions.key(e, list, act, root)) {
			e.preventDefault();
			e.stopPropagation();
		}
	}
}

interface SettingsTab {
	id?: string;
}

/** Internal parts of the Settings window. Not typed by Obsidian; every use is checked. */
interface SettingsModal {
	onOpen?: () => void;
	scope?: { keys?: { key: string | null; modifiers: string | null; func?: (evt: KeyboardEvent, ctx: unknown) => unknown }[] };
	modalEl?: HTMLElement;
	searchComponent?: { inputEl: HTMLInputElement };
	pageStack?: unknown[];
	openTab?: (tab: SettingsTab) => unknown;
	close?(): void;
	openTabById?(id: string): unknown;
	onHistoryBack?(): void;
	focusSidebar?(): void;
}

function pageBox(view: View): HTMLElement {
	return view instanceof ItemView ? view.contentEl : view.containerEl;
}

/** A row's name, to find it again after a redraw. The word or file name, without the label beside it. */
function cursorLabel(el: Element): string {
	return (el.querySelector(".tree-item-inner, .search-result-file-title") ?? el).textContent?.trim() ?? "";
}

/** Views with keys of their own (OWN_KEYS, in jump.ts): notes, drawings, graphs, files, web pages. The Vim keys stay out of them. */

/**
 * A page a plugin built in the main area, such as a library, a calendar or a list: the Vim keys work there
 * with no setup. Views with keys of their own are left alone, and so is a page that is mostly one drawing area.
 */
function isPluginPage(view: View): boolean {
	if (OWN_KEYS.has(view.getViewType())) return false;
	const box = pageBox(view);
	if (box.querySelector(".cm-editor, iframe, webview")) return false;
	const area = box.clientWidth * box.clientHeight;
	for (const c of Array.from(box.querySelectorAll<HTMLCanvasElement>("canvas"))) if (c.clientWidth * c.clientHeight > area / 2) return false;
	return true;
}

/** The main box of a plugin pane, if the plugin made one focusable: it fills most of the pane and is not a control. */
function paneBox(container: HTMLElement): HTMLElement | null {
	const area = container.clientWidth * container.clientHeight;
	if (!area) return null;
	for (const el of Array.from(container.querySelectorAll<HTMLElement>("[tabindex]"))) {
		if (el.matches("button, a, input, select, textarea, [role='button'], .clickable-icon, .tree-item-self")) continue;
		if (el.clientWidth * el.clientHeight >= area * 0.4) return el;
	}
	return null;
}
