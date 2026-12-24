// Pick a side bar pane or a folder by typing, like the quick switcher.
import { FuzzySuggestModal, renderResults, setIcon, TFolder, type App, type FuzzyMatch, type WorkspaceLeaf } from "obsidian";
import { recentFirst } from "./recent";
import type { KnownView } from "./jump";

/** A pane's key in the recent list: its kind, such as "outline" or a plugin's view. */
export function paneKey(p: PaneItem): string {
	return p.leaf?.view.getViewType() ?? p.known?.type ?? "";
}

export interface PaneItem {
	/** Null for a view that is not open yet: picking it opens it with its plugin's command. */
	leaf: WorkspaceLeaf | null;
	/** A side bar, the main area (a plugin's page, such as a library), or not open. */
	side: "left" | "right" | "main" | "closed";
	/** The tab you see in that side bar now. */
	shown: boolean;
	known?: KnownView;
}

const WHERE: Record<PaneItem["side"], string> = { left: "Left", right: "Right", main: "Tab", closed: "Not open" };

/** Every pane in both side bars, plugin pages in the main area, and the Obsi plugins' views not open yet. */
export class PaneModal extends FuzzySuggestModal<PaneItem> {
	constructor(
		app: App,
		private panes: PaneItem[],
		private recent: string[],
		private done: (p: PaneItem) => void,
	) {
		super(app);
		this.setPlaceholder("Jump to a pane or a plugin page");
		this.emptyStateText = "No pane by that name. Open it from the command palette first.";
		this.setInstructions([
			{ command: "↑↓", purpose: "to navigate" },
			{ command: "↵", purpose: "to jump in" },
			{ command: "esc", purpose: "to dismiss" },
		]);
	}

	getItems() {
		// Your last pick is first, so Enter on an empty box goes back to it.
		return recentFirst(this.panes, paneKey, this.recent);
	}

	getItemText(p: PaneItem) {
		return p.leaf?.getDisplayText() ?? p.known?.name ?? "";
	}

	renderSuggestion(m: FuzzyMatch<PaneItem>, el: HTMLElement) {
		const where = WHERE[m.item.side];
		row(el, m, this.getItemText(m.item), m.item.shown ? `${where}, shown` : where, m.item.leaf?.view.getIcon() ?? m.item.known?.icon ?? "layout");
	}

	onChooseItem(p: PaneItem) {
		this.done(p);
	}
}

/** Folders by path. Your last picks come first, then the Obsi apps' folders, since they change from the phone. */
export class FolderModal extends FuzzySuggestModal<TFolder> {
	constructor(
		app: App,
		private recent: string[],
		private done: (f: TFolder) => void,
	) {
		super(app);
		this.setPlaceholder("Jump to a folder in the file list");
		this.emptyStateText = "No folder by that name. Try fewer letters.";
		this.setInstructions([
			{ command: "↑↓", purpose: "to navigate" },
			{ command: "↵", purpose: "to show it in the file list" },
			{ command: "esc", purpose: "to dismiss" },
		]);
	}

	getItems() {
		const all = this.app.vault.getAllLoadedFiles().filter((f): f is TFolder => f instanceof TFolder && !f.isRoot());
		const obsi = (f: TFolder) => (/^Obsi(\/|$)/.test(f.path) ? 0 : 1);
		// Your last picks first, then the Obsi folders, then the rest by path.
		return recentFirst(
			all.sort((a, b) => obsi(a) - obsi(b) || a.path.localeCompare(b.path)),
			(f) => f.path,
			this.recent,
		);
	}

	getItemText(f: TFolder) {
		return f.path;
	}

	renderSuggestion(m: FuzzyMatch<TFolder>, el: HTMLElement) {
		// What is in it, in words: a bare number does not say files or folders.
		const files = m.item.children.filter((c) => !(c instanceof TFolder)).length;
		const folders = m.item.children.length - files;
		const count = (n: number, one: string) => (n ? `${n} ${one}${n === 1 ? "" : "s"}` : "");
		const note = [count(files, "file"), count(folders, "folder")].filter(Boolean).join(", ") || "Empty";
		row(el, m, m.item.path, note, /^Obsi\/[^/]+$/.test(m.item.path) ? "smartphone" : "folder");
	}

	onChooseItem(f: TFolder) {
		this.done(f);
	}
}

/** The quick switcher's row: the name with the typed letters marked, a note and an icon on the right. */
function row<T>(el: HTMLElement, m: FuzzyMatch<T>, text: string, note: string, icon: string) {
	el.addClass("mod-complex");
	const content = el.createDiv({ cls: "suggestion-content" });
	renderResults(content.createDiv({ cls: "suggestion-title" }), text, m.match);
	const aux = el.createDiv({ cls: "suggestion-aux" });
	if (note) aux.createEl("kbd", { cls: "suggestion-hotkey", text: note });
	setIcon(aux.createSpan({ cls: "suggestion-flair" }), icon);
}
