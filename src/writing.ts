import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

/** The body class while the line you write on stays in the middle. It adds room under the last line. */
export const MIDDLE_CLASS = "sidebar-jump-middle-line";

/**
 * Keep the line you write on in the middle of the note, as a typewriter does. It follows the keyboard:
 * typing and moving the cursor. A click or a drag with the mouse leaves the page where it is.
 */
export function middleLine(on: () => boolean): Extension {
	return EditorView.updateListener.of((u) => {
		if (!on() || !u.view.hasFocus || (!u.selectionSet && !u.docChanged)) return;
		if (u.transactions.some((t) => t.isUserEvent("select.pointer"))) return;
		const view = u.view;
		const head = u.state.selection.main.head;
		// Not inside an update: CodeMirror does not allow a new change there.
		activeWindow.requestAnimationFrame(() => {
			if (view.state.selection.main.head === head) centerLine(view);
		});
	});
}

/** Scroll so the cursor line is in the middle now. */
export function centerLine(view: EditorView) {
	view.dispatch({ effects: EditorView.scrollIntoView(view.state.selection.main.head, { y: "center" }) });
}
