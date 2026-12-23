// Pick a side bar pane or a folder by typing, like the quick switcher.
import { FuzzySuggestModal, renderResults, setIcon, TFolder, type App, type FuzzyMatch, type WorkspaceLeaf } from "obsidian";

export interface PaneItem {
	leaf: WorkspaceLeaf;
	side: "left" | "right";
}

/** Every pane in both side bars: the file list, search, outline, and plugin panes such as Clips or Reel. */
export class PaneModal extends FuzzySuggestModal<PaneItem> {
	constructor(
		app: App,
		private panes: PaneItem[],
		private done: (p: PaneItem) => void,
	) {
		super(app);
		this.setPlaceholder("Jump to a side bar pane");
	}

	getItems() {
		return this.panes;
	}

	getItemText(p: PaneItem) {
		return p.leaf.getDisplayText();
	}

	renderSuggestion(m: FuzzyMatch<PaneItem>, el: HTMLElement) {
		row(el, m, this.getItemText(m.item), m.item.side === "left" ? "Left" : "Right", m.item.leaf.view.getIcon());
	}

	onChooseItem(p: PaneItem) {
		this.done(p);
	}
}

/** Folders by path. The Obsi apps' folders come first, since they change from the phone. */
export class FolderModal extends FuzzySuggestModal<TFolder> {
	constructor(
		app: App,
		private done: (f: TFolder) => void,
	) {
		super(app);
		this.setPlaceholder("Jump to a folder in the file list");
	}

	getItems() {
		const all = this.app.vault.getAllLoadedFiles().filter((f): f is TFolder => f instanceof TFolder && !f.isRoot());
		const obsi = (f: TFolder) => (/^Obsi(\/|$)/.test(f.path) ? 0 : 1);
		return all.sort((a, b) => obsi(a) - obsi(b) || a.path.localeCompare(b.path));
	}

	getItemText(f: TFolder) {
		return f.path;
	}

	renderSuggestion(m: FuzzyMatch<TFolder>, el: HTMLElement) {
		const notes = m.item.children.filter((c) => !(c instanceof TFolder)).length;
		row(el, m, m.item.path, notes ? String(notes) : "", /^Obsi\/[^/]+$/.test(m.item.path) ? "smartphone" : "folder");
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
