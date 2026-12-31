// ? in a side bar: every key, in one small window.
import { App, Modal } from "obsidian";

const KEYS: [string, string][] = [
	["j  k", "Down, up. 5j goes down 5 rows."],
	["h  l", "Fold, unfold. h on a closed row goes to its folder. l on a note opens it."],
	["Enter  o  Space", "Open the row. In Settings and pop-ups: use the switch, button or box on the row."],
	["gg  G", "First row, last row. 5G goes to row 5."],
	["f  F  + a letter", "Next, previous row with a word that starts with that letter (\"2026-12-08_school\" has s)"],
	["t  T  + a letter", "The row just before that one"],
	[";  ,", "Do the last f, F, t or T again: ; the same way, , the other way"],
	["''", "Back to the row before the last jump (gg, G, f, ;, {, }, M, a page). Again: forward again."],
	["yy", "Copy the row: a file's path, else its name"],
	[":", "The command palette"],
	["}  {", "Next, previous folder (open or closed), or heading with sub-headings"],
	["-", "Up to the folder this row is in"],
	["m  Shift+F10", "The right-click menu of the row. In a menu: j k move, l opens a sub-menu, h goes back, Enter uses it."],
	["gm", "The pane's own menu, as its More options button shows"],
	["K", "Preview the row's note. K again: into the preview. Escape closes it."],
	["k on the first row", "Up to the pane's buttons (New note, Sort, Collapse all; in Search its options). h l move along them, Enter presses one."],
	["M", "The row in the middle of what you see"],
	["Ctrl+d  Ctrl+u", "Half a page down, up"],
	["Ctrl+f  Ctrl+b", "A whole page down, up"],
	["zz  zt  zb", "Scroll so the row is in the middle, at the top, at the bottom"],
	["zo  zc  za", "Unfold, fold, toggle this row"],
	["zR  zM", "Unfold all, fold all"],
	["H  L  gt  gT", "Previous, next tab in this side bar. 2gt goes to tab 2."],
	["gp", "Jump to any pane or plugin page by typing its name (Clips, Reel library, Outline...)"],
	["gf", "Jump to a folder in the file list by typing. Obsi app folders come first."],
	["/  gi", "The search box of this pane or window. In Settings: gi is the tab's own search box, / is the top one."],
	["r", "Rename (file list). Enter or Escape ends it, and you stay on the row."],
	["q  Escape", "Back to your note. Escape first cancels a half-typed key, like f or g."],
	["?", "This list"],
	["In a grid: h j k l", "Left, down, up, right, as you see it"],
	["Buttons side by side: j k  h l", "A line of buttons (chips in a pop-up) is one row: j k go to the line below, above; h l move along it. f + a letter goes to the button with that name."],
	["In a plugin page: H  L  q", "Previous tab, next tab, back (where the plugin has them)"],
	["Settings: H  L", "The tab above, below"],
	["Settings: Ctrl+o  Ctrl+i", "Back to the tab you were on before, forward again"],
	["Settings: l  h", "The next, previous button on a row (options, hotkeys, on/off). Enter uses it."],
	["Settings: h", "Back a page, then to the tab list"],
	["Settings: q", "Close Settings"],
	["Canvas: h j k l", "Pick the card beside the one picked. Enter types in it, m opens its menu, Escape lets go."],
	["Base: j k  Enter  m", "Move through the rows or cards, open the row's note, its menu. k from the first row goes to the toolbar."],
	["Tab bar, ribbon, status bar", "From Jump to a pane (gp), or their own commands. h l move, Enter uses it or goes into the tab, m its menu. Tab bar: x closes the tab, < > move it. Escape goes back."],
	["Menu key on a property", "Its menu: type, copy, remove"],
];

export class HelpModal extends Modal {
	constructor(app: App) {
		super(app);
	}

	onOpen() {
		this.setTitle("Sidebar Jump keys");
		const table = this.contentEl.createEl("table", { cls: "sidebar-jump-help" });
		for (const [keys, what] of KEYS) {
			const tr = table.createEl("tr");
			tr.createEl("td").createEl("kbd", { text: keys });
			tr.createEl("td", { text: what });
		}
	}

	onClose() {
		this.contentEl.empty();
	}
}
