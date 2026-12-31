// Vim motions on any List: counts, f/F/t/T with ; and , , { and }, gg/G, Ctrl+d/u, z commands.
// Keys that need a second key (f, g, z) show a small hint, and Escape cancels them before anything else.
import type { List } from "./lists";

/** What the place the keys work in can do, besides moving. Missing ones are skipped. */
export interface Actions {
	/** j and k where the rows are not one under another (a grid). `by` counts rows down. True if done. */
	vertical?(by: number): boolean;
	/** h, l, Enter: the pane's own behaviour first. Return true if done. */
	left?(): boolean;
	right?(): boolean;
	open?(): boolean;
	/** H/L, gt/gT. `to` is a 1-based tab number for 3gt. */
	tab?(by: number, to?: number): void;
	back?(): void;
	/** / and gi: the search box. */
	search?(): boolean;
	/** gi, where it differs from /: the search box nearest to you (in Settings, the tab's own). */
	searchHere?(): boolean;
	rename?(): boolean;
	help?(): void;
	/** m, Shift+F10 or the Menu key: the right-click menu of the row. */
	menu?(): boolean;
	/** Pop-ups and plugin pages: text between the stops scrolls before the cursor jumps to a far stop. */
	textFirst?: boolean;
	/** j/k when the pane has no rows: scroll instead. */
	scroll?(px: number): void;
	/** :, as in vim's command line: Obsidian's command palette. */
	commands?(): void;
	/** gp: pick a side bar pane by typing. */
	panes?(): void;
	/** gf: pick a folder by typing. */
	folders?(): void;
	/** yy: the text to copy for a row (a file's path). Missing: the row's name. */
	copyText?(row: Element): string | null;
	/** gm: the pane's own menu (its options, such as sort or show more context). */
	paneMenu?(): boolean;
	/** K: a preview of the row's note, as hovering over it with Ctrl does. Again: into the preview. */
	preview?(): boolean;
}

/** gg, zz and the others: the second key must come in this time. */
const SECOND_KEY_MS = 1500;
const HINT = "sidebar-jump-hint";

type Pending = "f" | "F" | "t" | "T" | "g" | "z" | "'" | "y" | null;

/** Where a name has a word start: its first letter, and a letter after a space, _ - . / ( or a digit. */
function wordStarts(name: string, char: string): boolean {
	const s = name.toLowerCase();
	for (let i = 0; i < s.length; i++) {
		if (s[i] !== char) continue;
		if (i === 0) return true;
		const before = s[i - 1] ?? "";
		if (/[\s_\-./()[\]]/.test(before) || (/\d/.test(before) && !/\d/.test(char))) return true;
	}
	return false;
}

export class Motions {
	private count = "";
	private pending: Pending = null;
	private pendingAt = 0;
	private lastFind: { char: string; dir: 1 | -1; till: boolean } | null = null;
	/** The row before the last jump (gg, G, f, ;, {, }, M, a page), for '' as in vim. */
	private lastSpot: { list: unknown; label: string; index: number } | null = null;
	private hintEl: HTMLElement | null = null;
	private hintTimer = 0;

	/** Forget a half-typed key, for example when focus leaves. */
	reset() {
		this.count = "";
		this.pending = null;
		this.hint(null);
	}

	/** True while a count or a first key (f, g, z) waits for more. */
	busy(): boolean {
		return this.count !== "" || this.pending !== null;
	}

	/** Escape: true if it only cancelled something half typed. */
	cancel(): boolean {
		const had = this.count !== "" || this.pending !== null;
		this.reset();
		return had;
	}

	/** Returns true when the key was used. */
	key(e: KeyboardEvent, list: List, act: Actions, host: HTMLElement): boolean {
		const key = e.key;
		if (key === "Shift" || key === "Control" || key === "Alt" || key === "Meta") return false;
		// A key half typed in one place (f in the file list) does not carry over to another (Settings).
		if (this.host && host !== this.host && this.busy()) this.reset();
		this.host = host;
		if (this.pending && performance.now() - this.pendingAt > SECOND_KEY_MS && !"fFtT".includes(this.pending)) this.pending = null;
		const n = this.count ? Math.min(Number(this.count), 9999) : 1;
		const hasCount = this.count !== "";

		const pending = this.pending;
		if (pending) {
			this.pending = null;
			this.count = "";
			this.hint(null);
			if ("fFtT".includes(pending)) {
				if (key.length !== 1) return true; // any other key just cancels
				const dir: 1 | -1 = pending === "f" || pending === "t" ? 1 : -1;
				const find = { char: key.toLowerCase(), dir, till: pending === "t" || pending === "T" };
				this.lastFind = find;
				return this.jump(list, () => this.find(list, find.char, find.dir, find.till, n));
			}
			if (pending === "'") {
				if (key === "'" || key === "`") return this.back(list);
				return true;
			}
			if (pending === "y") {
				if (key === "y") return this.copy(list, act);
				return this.key(e, list, act, host);
			}
			if (pending === "g") return this.afterG(key, list, act, n, hasCount) || this.key(e, list, act, host);
			if (pending === "z") return this.afterZ(key, list) || this.key(e, list, act, host);
		}

		if (key === "ContextMenu" || (key === "F10" && e.shiftKey)) {
			this.count = "";
			this.hint(null);
			return act.menu?.() ?? false;
		}

		if (e.ctrlKey) {
			if (key === "d" || key === "u") return this.jump(list, () => this.page(list, key === "d" ? 0.5 : -0.5, n, act));
			if (key === "f" || key === "b") return this.jump(list, () => this.page(list, key === "f" ? 1 : -1, n, act));
			return false;
		}

		if (/^[1-9]$/.test(key) || (key === "0" && this.count)) {
			this.count += key;
			this.hint(this.count);
			return true;
		}
		this.count = "";
		this.hint(null);

		switch (key) {
			case "j":
				return act.vertical?.(n) || this.step(list, n, act);
			case "k":
				return act.vertical?.(-n) || this.step(list, -n, act);
			case "G":
				return this.jump(list, () => this.goIndex(list, hasCount ? n - 1 : Infinity, hasCount ? undefined : act));
			case "f":
			case "F":
			case "t":
			case "T":
				return this.wait(key, `${key}  type a letter`);
			case ";":
			case ",": {
				const f = this.lastFind;
				if (!f) {
					this.flashHint("No f yet: press f and a letter first");
					return true;
				}
				return this.jump(list, () => this.find(list, f.char, key === ";" ? f.dir : (-f.dir as 1 | -1), f.till, n));
			}
			case "}":
				return this.jump(list, () => this.group(list, 1, n));
			case "{":
				return this.jump(list, () => this.group(list, -1, n));
			case "M":
				return this.jump(list, () => this.middle(list));
			case "'":
			case "`":
				return this.wait("'", "'  then ' to jump back");
			case "y":
				return this.wait("y", "y  then y to copy the name");
			case ":":
				if (!act.commands) return false;
				act.commands();
				return true;
			case "g":
				return this.wait("g", "g  then g, i, t, T, m (menu), p (pane) or f (folder)");
			case "z":
				return this.wait("z", "z  then z t b, o c a, R M");
			case "h":
				return act.left?.() ?? false;
			case "l":
				return act.right?.() ?? false;
			case "-":
				return this.toParent(list);
			case "m":
				return act.menu?.() ?? false;
			case "Enter":
			case "o":
			case " ":
				return act.open?.() ?? false;
			case "H":
				if (!act.tab) return false;
				act.tab(-n);
				return true;
			case "L":
				if (!act.tab) return false;
				act.tab(n);
				return true;
			case "/":
				return act.search?.() ?? false;
			case "r":
				return act.rename?.() ?? false;
			case "q":
				if (!act.back) return false;
				act.back();
				return true;
			case "K":
				return act.preview?.() ?? false;
			case "?":
				if (!act.help) return false;
				act.help();
				return true;
		}
		return false;
	}

	private host: HTMLElement | null = null;

	private wait(p: Exclude<Pending, null>, text: string): boolean {
		this.pending = p;
		this.pendingAt = performance.now();
		this.hint((this.count ? this.count + " " : "") + text);
		return true;
	}

	/** Remember the row you are on, then make the jump. '' comes back here. */
	private jump(list: List, move: () => boolean | void): boolean {
		const rows = list.rows();
		const at = list.current(rows);
		const row = rows[at];
		const spot = row ? { list: list.constructor, label: list.label(row), index: at } : null;
		move();
		const after = list.rows();
		const moved = after[list.current(after)];
		if (spot && moved !== row) this.lastSpot = spot;
		return true;
	}

	/** '' or ``: back to the row before the last jump. Again: forward again, as in vim. */
	private back(list: List): boolean {
		const spot = this.lastSpot;
		if (!spot || spot.list !== list.constructor) {
			this.flashHint("No jump to go back to");
			return true;
		}
		const rows = list.rows();
		// The same name nearest the old place; else the old place.
		let best = -1;
		rows.forEach((r, i) => {
			if (list.label(r) === spot.label && (best < 0 || Math.abs(i - spot.index) < Math.abs(best - spot.index))) best = i;
		});
		const row = rows[best >= 0 ? best : Math.min(spot.index, rows.length - 1)];
		if (!row) return true;
		return this.jump(list, () => list.go(row));
	}

	/** yy: copy the row's path (a file) or name, as Vimium copies the address. */
	private copy(list: List, act: Actions): boolean {
		const rows = list.rows();
		const row = rows[list.current(rows)];
		if (!row) return true;
		const text = act.copyText?.(row) ?? list.label(row);
		if (!text) return true;
		void navigator.clipboard.writeText(text).then(
			() => this.flashHint(`Copied: ${text.length > 40 ? text.slice(0, 40) + "…" : text}`),
			() => this.flashHint("Could not copy"),
		);
		return true;
	}

	private afterG(key: string, list: List, act: Actions, n: number, hasCount: boolean): boolean {
		if (key === "g") return this.jump(list, () => this.goIndex(list, hasCount ? n - 1 : 0, hasCount ? undefined : act));
		// gi: the search box of this window, as in vim's "go to insert".
		if (key === "i") return act.searchHere?.() ?? act.search?.() ?? false;
		if (key === "p" && act.panes) {
			act.panes();
			return true;
		}
		if (key === "f" && act.folders) {
			act.folders();
			return true;
		}
		if (key === "m" && act.paneMenu) return act.paneMenu();
		if ((key === "t" || key === "T") && act.tab) {
			if (key === "t" && hasCount) act.tab(0, n);
			else act.tab(key === "t" ? n : -n);
			return true;
		}
		return false;
	}

	private afterZ(key: string, list: List): boolean {
		const rows = list.rows();
		const at = list.current(rows);
		const row = rows[at];
		switch (key) {
			case "z":
			case "t":
			case "b":
			case ".": {
				const el = row && list.el(row);
				el?.scrollIntoView({ block: key === "t" ? "start" : key === "b" ? "end" : "center" });
				return true;
			}
			case "o":
			case "c":
			case "a": {
				if (!row || !list.fold) return true;
				// zc on a row that does not fold folds the group it is in, as in vim.
				const target = key !== "o" && !list.isGroup(row, rows, at) ? (list.parent?.(row) ?? row) : row;
				list.fold(target, key === "o" ? true : key === "c" ? false : null);
				if (target !== row) list.go(target);
				return true;
			}
			case "R":
			case "M": {
				list.foldAll?.(key === "R");
				// After folding all, stay on the top-level row that holds the one you were on.
				let top = row;
				for (let p = top && list.parent?.(top); p; p = list.parent?.(p)) top = p;
				if (top) list.go(top);
				return true;
			}
		}
		return false;
	}

	private step(list: List, by: number, act: Actions): boolean {
		const rows = list.rows();
		if (!rows.length) {
			act.scroll?.(by * 40);
			return !!act.scroll;
		}
		const at = list.current(rows);
		// The first key marks the row you are on, so you see where you start: the first row of the list, past
		// the pane's buttons above it (k goes up to those).
		const first = Math.max(0, rows.findIndex((r) => !isHeadRow(list, r)));
		const next = at < 0 ? first : Math.min(rows.length - 1, Math.max(0, at + by));
		const row = rows[next];
		// Text between the stops (a pop-up such as What's new, with one button at the end): scroll the text
		// smoothly until the next stop comes into view, and do not jump over it.
		if (act.textFirst && act.scroll && this.textFirst(list, row, by, next === at)) {
			act.scroll(by * 40);
			return true;
		}
		if (row) list.go(row);
		return true;
	}

	/** True when the next stop is well out of view (or there is none), and the text can still scroll that way. */
	private textFirst(list: List, row: Element | undefined, by: number, stuck: boolean): boolean {
		const s = list.scroller();
		if (!s || s.scrollHeight <= s.clientHeight + 4) return false;
		const canScroll = by > 0 ? s.scrollTop + s.clientHeight < s.scrollHeight - 2 : s.scrollTop > 0;
		if (!canScroll) return false;
		if (stuck || !row) return true;
		const el = list.el(row);
		if (!el) return true;
		const box = s.getBoundingClientRect();
		const r = el.getBoundingClientRect();
		// A row just past the edge (the next one in a list) is not far: move to it as usual.
		return by > 0 ? r.top > box.bottom + 24 : r.bottom < box.top - 24;
	}

	private goIndex(list: List, i: number, act?: Actions): boolean {
		const rows = bodyRows(list);
		const row = rows[Math.min(rows.length - 1, Math.max(0, i))];
		// Text with few stops (What's new): gg and G go to the top and the bottom of the text. The cursor goes to
		// the first or last stop only if it is in that end of the text.
		const s = act?.textFirst ? list.scroller() : null;
		if (s && s.scrollHeight > s.clientHeight + 4) {
			const top = i === 0;
			const el = row && list.el(row);
			if (el) {
				const at = el.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop;
				// go(), not focus(): a plugin list (Spaced Writing) shows a drawn cursor, not the focus.
				if (top ? at < s.clientHeight : at > s.scrollHeight - s.clientHeight) list.go(row);
			}
			this.edgeScroll(list, top ? "top" : "bottom");
			return true;
		}
		if (row) list.go(row);
		else this.edgeScroll(list, i === 0 ? "top" : "bottom");
		return true;
	}

	private edgeScroll(list: List, where: "top" | "bottom") {
		const s = list.scroller();
		s?.scrollTo({ top: where === "top" ? 0 : s.scrollHeight, behavior: "smooth" });
	}

	/**
	 * f, F, t, T: the next row with a word that starts with the letter: the name's first letter, or a letter
	 * after a space, _, -, a dot or a date ("2026-12-08_school" has s). At the end it wraps to the top
	 * (F: from the top to the bottom), like typing a letter in a file manager. t and T stop one row short.
	 */
	private find(list: List, char: string, dir: 1 | -1, till: boolean, n: number) {
		const rows = list.rows();
		const len = rows.length;
		if (!len) return;
		const test = (name: string) => wordStarts(name, char);
		// The pane's buttons above its list are not names to find (New note would catch every n).
		const matches = (i: number) => {
			const row = rows[i];
			return !!row && !isHeadRow(list, row) && test(list.label(row));
		};
		let at = list.current(rows);
		// On a line of chips: first the next chip on the same line whose name matches.
		const here = rows[at];
		if (!till && n === 1 && here && list.findOnLine?.(here, test, dir, false)) return;
		if (at < 0) at = dir > 0 ? -1 : len;
		// With t, a match right next to you is skipped, so ; moves on instead of standing still.
		let from = till && matches((at + dir + len) % len) ? (at + dir + len) % len : at;
		let target = -1;
		for (let k = 0; k < n; k++) {
			let found = -1;
			for (let step = 1; step <= len; step++) {
				const i = (((from + dir * step) % len) + len) % len;
				if (matches(i)) {
					found = i;
					break;
				}
			}
			if (found < 0) break;
			target = found;
			from = found;
		}
		if (target < 0) {
			this.flashHint(`No name has a word that starts with "${char}"`);
			return;
		}
		const dest = till ? (((target - dir) % len) + len) % len : target;
		const row = rows[dest];
		// A line of chips: the chip whose name matched, not the one under you.
		if (row && !(!till && list.findOnLine?.(row, test, dir, true))) list.go(row);
	}

	private group(list: List, dir: 1 | -1, n: number): boolean {
		const rows = bodyRows(list);
		let at = list.current(rows);
		for (let k = 0; k < n; k++) {
			let i = at + dir;
			while (i >= 0 && i < rows.length && !list.isGroup(rows[i], rows, i)) i += dir;
			if (i < 0 || i >= rows.length) {
				// No more groups: go to the first or last row, as vim does at the ends.
				at = dir > 0 ? rows.length - 1 : 0;
				break;
			}
			at = i;
		}
		const row = rows[at];
		if (row) list.go(row);
		return true;
	}

	private toParent(list: List): boolean {
		const rows = list.rows();
		const row = rows[list.current(rows)];
		const p = row && list.parent?.(row);
		if (p) list.go(p);
		return true;
	}

	/** M: the row in the middle of what you see. */
	private middle(list: List): boolean {
		const s = list.scroller();
		const rows = list.rows();
		if (!s || !rows.length) return true;
		const box = s.getBoundingClientRect();
		const mid = box.top + box.height / 2;
		let best: Element | null = null;
		let dist = Infinity;
		for (const r of rows) {
			const el = list.el(r);
			if (!el?.isConnected) continue;
			const b = el.getBoundingClientRect();
			if (!b.height) continue;
			const d = Math.abs(b.top + b.height / 2 - mid);
			if (d < dist) {
				dist = d;
				best = r;
			}
		}
		if (best) list.go(best);
		return true;
	}

	/** Ctrl+d / Ctrl+u half a page, Ctrl+f / Ctrl+b a whole page, in rows. */
	private page(list: List, pages: number, n: number, act?: Actions): boolean {
		const s = list.scroller();
		const rows = list.rows();
		// Text with few stops: a page of text, not a jump to the next stop.
		const far = act?.textFirst && rows.length ? this.textFirst(list, rows[list.current(rows) + Math.sign(pages)], Math.sign(pages), false) : false;
		if (!rows.length || far) {
			if (s) s.scrollBy({ top: pages * s.clientHeight * n, behavior: "smooth" });
			return true;
		}
		const at = Math.max(0, list.current(rows));
		const rowEl = list.el(rows[at]);
		const h = rowEl?.offsetHeight || 28;
		const per = Math.max(1, Math.floor(((s?.clientHeight ?? 400) / h) * Math.abs(pages)));
		const next = Math.min(rows.length - 1, Math.max(0, at + Math.sign(pages) * per * n));
		const row = rows[next];
		if (row) list.go(row);
		return true;
	}

	private hint(text: string | null) {
		window.clearTimeout(this.hintTimer);
		if (!text || !this.host) {
			this.hintEl?.remove();
			this.hintEl = null;
			return;
		}
		if (!this.hintEl || this.hintEl.parentElement !== this.host) {
			this.hintEl?.remove();
			this.hintEl = this.host.createDiv({ cls: HINT });
		}
		this.hintEl.setText(text);
		// Obsidian's status bar floats over the bottom of the right side bar: the hint goes above it.
		const el = this.hintEl;
		el.setCssProps({ bottom: "" });
		const bar = el.doc.querySelector(".status-bar");
		if (bar) {
			const b = bar.getBoundingClientRect();
			const h = el.getBoundingClientRect();
			const pane = this.host.getBoundingClientRect();
			if (b.height > 0 && h.bottom > b.top && h.top < b.bottom && h.right > b.left && h.left < b.right) el.setCssProps({ bottom: `${Math.ceil(pane.bottom - b.top) + 8}px` });
		}
	}

	private flashHint(text: string) {
		this.hint(text);
		this.hintTimer = window.setTimeout(() => this.hint(null), 1400);
	}

	/** Remove the hint from the page, for unload. */
	destroy() {
		this.reset();
	}
}

/**
 * The rows of a list without the pane's icon buttons at the top (as above the file list). gg, G, a count and
 * { } go to rows, as in the file list. k from the first row can still go up to the buttons.
 */
function bodyRows(list: List): Element[] {
	const rows = list.rows();
	const body = rows.filter((r) => !isHeadRow(list, r));
	return body.length ? body : rows;
}

function isHeadRow(list: List, row: Element): boolean {
	return list.isHead ? list.isHead(row) : !!row.closest(".nav-header");
}
