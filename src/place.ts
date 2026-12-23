import { EditorState, type Extension, type Text } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { MarkdownView, type TFile, type Workspace } from "obsidian";

/** Where the cursor was in a note. Lines, not offsets: a plugin that stamps a date in the note moves the offsets. */
interface Place {
	anchor: [line: number, ch: number];
	head: [line: number, ch: number];
	scroll: number;
	doc: unknown;
}

/**
 * Keeps your place in each note while Obsidian runs. A note must not jump to its top when it gets the
 * keyboard back, or when you open it again in a tab that showed another note. Only a jump to the top is
 * undone: a link, a search result or a command that moved the cursor on purpose is left alone.
 */
export class NotePlaces {
	/** The place in each open editor, with the note it showed then: one note can be open in two tabs. */
	private byEditor = new WeakMap<EditorView, { file: TFile; place: Place }>();
	/** The last place in each note, for when it opens again. */
	private byFile = new WeakMap<TFile, Place>();
	/** The note that opened last. While another one loads, its cursor is at the top: that is no place of yours. */
	private opened: TFile | null = null;
	/** When you last pressed a key or the mouse: you may move the cursor on purpose. */
	private actedAt = -Infinity;
	/** When you last pressed the mouse on something other than a tab. */
	private clickedAt = -Infinity;

	constructor(
		private workspace: Workspace,
		private cmOf: (view: MarkdownView) => EditorView | null,
		/** Also when a note opens again, not only when it gets the keyboard back. */
		private remember: () => boolean,
		private settle: (cm: EditorView) => void,
	) {}

	/** Before a key does anything: it may open another note. */
	onKeydown() {
		this.actedAt = performance.now();
		this.saveActive();
	}

	onPointerdown(e: PointerEvent) {
		this.actedAt = performance.now();
		if (!(e.target as HTMLElement | null)?.closest?.(".workspace-tab-header")) this.clickedAt = this.actedAt;
		this.saveActive();
	}

	onFocusout(target: EventTarget | null) {
		const view = this.viewOf(target);
		if (view) this.save(view);
	}

	onFocusin(target: EventTarget | null) {
		if (performance.now() - this.clickedAt < 600) return;
		const view = this.viewOf(target);
		if (view) this.restore(view, true);
	}

	onFileOpen(file: TFile | null) {
		this.opened = file;
		const view = this.workspace.getActiveViewOfType(MarkdownView);
		if (!file || view?.file !== file) return;
		// This tab showed another note since: what it knew of its own is old.
		const cm = this.cmOf(view);
		if (cm && this.byEditor.get(cm)?.file !== file) this.byEditor.delete(cm);
		this.restore(view, false);
	}

	private viewOf(el: EventTarget | null): MarkdownView | null {
		if (!(el as HTMLElement | null)?.classList?.contains("cm-content")) return null;
		let found: MarkdownView | null = null;
		this.workspace.iterateAllLeaves((l) => {
			if (l.view instanceof MarkdownView && this.cmOf(l.view)?.contentDOM === el) found = l.view;
		});
		return found;
	}

	/** Also after each key: Obsidian can keep a hotkey such as "go back" for itself. */
	saveActive() {
		const view = this.workspace.getActiveViewOfType(MarkdownView);
		if (view && this.cmOf(view)?.hasFocus) this.save(view);
	}

	private save(view: MarkdownView) {
		const cm = this.cmOf(view);
		const file = view.file;
		if (!cm || !file || (this.opened && file !== this.opened) || view.getMode() !== "source") return;
		const { doc, selection } = cm.state;
		const at = (pos: number): [number, number] => {
			const line = doc.lineAt(pos);
			return [line.number, pos - line.from];
		};
		const place: Place = { anchor: at(selection.main.anchor), head: at(selection.main.head), scroll: cm.scrollDOM.scrollTop, doc };
		this.byEditor.set(cm, { file, place });
		this.byFile.set(file, place);
	}

	/** Puts back your place if the note is at its top, now and a little later (the editor draws late). */
	private restore(view: MarkdownView, focused: boolean) {
		const cm = this.cmOf(view);
		const file = view.file;
		if (!cm || !file) return;
		const own = this.byEditor.get(cm);
		const was = own?.file === file ? own.place : this.remember() ? this.byFile.get(file) : undefined;
		const startedAt = performance.now();
		const fix = () => {
			if (this.actedAt > startedAt || view.file !== file || view.getMode() !== "source" || (focused && !cm.hasFocus)) return;
			if (was) this.putBack(cm, was);
			if (cm.hasFocus) this.settle(cm);
		};
		fix();
		for (const ms of [50, 200, 500]) cm.dom.win.setTimeout(fix, ms);
	}

	private putBack(cm: EditorView, was: Place) {
		const { doc, selection } = cm.state;
		// A link or a search result marks the line it goes to. That line can be the first one.
		if (cm.dom.querySelector(".is-flashing")) return;
		// The top: the start of the note, or of its text under the properties.
		const fm = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(\r?\n|$)/.exec(doc.toString());
		const top = fm ? fm[0].length : 0;
		const pos = ([n, ch]: [number, number]) => {
			const line = doc.line(Math.min(n, doc.lines));
			return Math.min(line.from + ch, line.to);
		};
		const head = pos(was.head);
		if (selection.main.empty && selection.main.head <= top && head > top) {
			cm.dispatch({
				selection: { anchor: pos(was.anchor), head },
				effects: was.doc === doc ? [] : EditorView.scrollIntoView(head, { y: was.scroll > 50 ? "center" : "nearest" }),
			});
		}
		if (was.doc === doc && was.scroll > 50 && cm.scrollDOM.scrollTop < 5) cm.scrollDOM.scrollTop = was.scroll;
	}
}

/** How many lines around the cursor tell where it was, and how far its line can have moved. */
const AROUND = 8;
const FAR = 200;

/** Where the line at `pos` is in the new text, found by the lines around it. Null when it is not clear. */
function samePlace(was: Text, now: Text, pos: number): number | null {
	const line = was.lineAt(pos);
	const near: [offset: number, text: string][] = [];
	for (let k = -AROUND; k <= AROUND; k++) {
		const n = line.number + k;
		if (n < 1 || n > was.lines) continue;
		const text = was.line(n).text;
		if (text.trim()) near.push([n, text]);
	}
	let best = 0;
	let by = 0;
	const score = (shift: number) => {
		let same = 0;
		// Your own line counts double: with equal lines around, it decides.
		for (const [n, text] of near) if (n + shift >= 1 && n + shift <= now.lines && now.line(n + shift).text === text) same += n === line.number ? 2 : 1;
		if (same > best) {
			best = same;
			by = shift;
		}
	};
	// The smallest move first: it wins when two places fit as well.
	for (let d = 0; d <= FAR; d++) {
		score(d);
		if (d) score(-d);
	}
	// Fewer than half of the lines are there: another text, not this one with a change.
	if (!best || best * 2 < near.length) return null;
	const to = now.line(Math.max(1, Math.min(line.number + by, now.lines)));
	return Math.min(to.from + pos - line.from, to.to);
}

/**
 * Keeps the cursor on its line when something else writes to the note: a plugin, Sync, another program.
 * Obsidian then replaces all text from the first change to the last one. With a change in the properties
 * and one lower down (a date and a history table), your line is inside that, and the cursor went to the
 * first change: the top of the note, also while you typed.
 */
export function keepCursor(): Extension {
	return EditorState.transactionFilter.of((tr) => {
		if (!tr.docChanged || tr.selection || !tr.isUserEvent("set")) return tr;
		const { anchor, head } = tr.startState.selection.main;
		let inside = false;
		tr.changes.iterChangedRanges((from, to) => {
			if ((from < head && head < to) || (from < anchor && anchor < to)) inside = true;
		});
		if (!inside) return tr;
		const was = tr.startState.doc;
		const h = samePlace(was, tr.newDoc, head);
		const a = anchor === head ? h : samePlace(was, tr.newDoc, anchor);
		return h === null || a === null ? tr : [tr, { selection: { anchor: a, head: h }, sequential: true }];
	});
}
