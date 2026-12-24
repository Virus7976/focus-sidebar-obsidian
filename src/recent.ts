// Your last picks in the pane and folder pickers, newest first, so the one you want is often already marked.
// Plain lists of strings: no Obsidian here, so it runs under node --test.

/** How many picks each list keeps. */
export const RECENT_MAX = 8;

/** The list with `key` moved (or added) to the front, at most `max` long. */
export function remember(list: readonly string[], key: string, max = RECENT_MAX): string[] {
	if (!key) return list.slice(0, max);
	return [key, ...list.filter((k) => k !== key)].slice(0, max);
}

/**
 * The items with recent ones first, newest first; the rest keep their order.
 * A recent key with no item (a deleted folder, a closed pane) is skipped.
 */
export function recentFirst<T>(items: readonly T[], keyOf: (item: T) => string, recent: readonly string[]): T[] {
	const rank = new Map(recent.map((k, i) => [k, i]));
	const front: T[] = [];
	const rest: T[] = [];
	for (const item of items) (rank.has(keyOf(item)) ? front : rest).push(item);
	front.sort((a, b) => (rank.get(keyOf(a)) ?? 0) - (rank.get(keyOf(b)) ?? 0));
	return [...front, ...rest];
}

/** After a folder is renamed or moved: its path and the paths inside it follow. */
export function renamePaths(list: readonly string[], from: string, to: string): string[] {
	if (!from || from === to) return list.slice();
	const out = list.map((p) => (p === from ? to : p.startsWith(from + "/") ? to + p.slice(from.length) : p));
	// The new path may already be in the list: keep its first place only.
	return out.filter((p, i) => out.indexOf(p) === i);
}

/**
 * Undo of Forget recent picks: the old list comes back behind any picks made since it was cleared,
 * so a pick made while the Undo notice was up is not lost.
 */
export function restoreRecent(now: readonly string[], was: readonly string[], max = RECENT_MAX): string[] {
	return [...new Set([...now, ...was])].slice(0, max);
}
