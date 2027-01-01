// Suggested keys, the same way as Clips and Spaced Writing: no default hotkeys (the store asks for none),
// but one button that gives each command its suggested key. A key another command uses is skipped.
import { Platform, type App, type Hotkey, type Modifier, type Plugin } from "obsidian";

/** Internal parts of App that Obsidian does not type. */
interface HotkeyManager {
	customKeys?: Record<string, Hotkey[]>;
	defaultKeys?: Record<string, Hotkey[]>;
	setHotkeys?(id: string, keys: Hotkey[]): void;
	save?(): Promise<void> | void;
	bake?(): void;
}

/** h is left and l is right, as in Vim. */
export const SUGGESTED: { id: string; keys: Hotkey[]; what: string }[] = [
	{ id: "toggle-left", keys: [{ modifiers: ["Alt", "Shift"], key: "H" }], what: "Left side bar and back" },
	{ id: "toggle-right", keys: [{ modifiers: ["Alt", "Shift"], key: "L" }], what: "Right side bar and back" },
	// A notice's Undo or a corner box ("How was it?") has no other way in from a note: give it a key too.
	{ id: "jump-popup", keys: [{ modifiers: ["Alt", "Shift"], key: "O" }], what: "Jump to the pop-up" },
];

function manager(app: App): HotkeyManager | undefined {
	return (app as App & { hotkeyManager?: HotkeyManager }).hotkeyManager;
}

/** "Alt+Shift+H", or "⌥⇧H" on a Mac. */
export function keyText(h: Hotkey): string {
	const mac: Record<string, string> = { Mod: "⌘", Meta: "⌘", Ctrl: "⌃", Alt: "⌥", Shift: "⇧" };
	const pc: Record<string, string> = { Mod: "Ctrl", Meta: "Win", Ctrl: "Ctrl", Alt: "Alt", Shift: "Shift" };
	const key = h.key.length === 1 ? h.key.toUpperCase() : h.key;
	return Platform.isMacOS ? h.modifiers.map((m) => mac[m] ?? m).join("") + key : [...h.modifiers.map((m) => pc[m] ?? m), key].join("+");
}

/** The key set for one of this plugin's commands in Settings, Hotkeys, as text. Empty if none. */
export function keyLabel(plugin: Plugin, id: string): string {
	const hm = manager(plugin.app);
	const full = `${plugin.manifest.id}:${id}`;
	const k = (hm?.customKeys?.[full] ?? hm?.defaultKeys?.[full] ?? [])[0];
	return k ? keyText(k) : "";
}

/** Gives each command without a key its suggested key. Returns how many were set. */
export async function applySuggested(plugin: Plugin): Promise<number> {
	const hm = manager(plugin.app);
	if (!hm?.setHotkeys) return 0;
	const mine = `${plugin.manifest.id}:`;
	const sig = (h: Hotkey) => [...h.modifiers].map((m: Modifier) => (m === "Mod" ? (Platform.isMacOS ? "Meta" : "Ctrl") : m)).sort().join("+") + "+" + h.key.toUpperCase();
	const taken = new Set<string>();
	for (const map of [hm.customKeys, hm.defaultKeys]) {
		for (const [id, keys] of Object.entries(map ?? {})) {
			if (!Array.isArray(keys)) continue;
			if (map === hm.defaultKeys && hm.customKeys && id in hm.customKeys) continue;
			for (const h of keys) taken.add(sig(h));
		}
	}
	let n = 0;
	for (const a of SUGGESTED) {
		const full = mine + a.id;
		if ((hm.customKeys?.[full] ?? []).length > 0) continue;
		const keys = a.keys.filter((h) => !taken.has(sig(h)));
		if (!keys.length) continue;
		hm.setHotkeys(full, keys);
		for (const h of keys) taken.add(sig(h));
		n++;
	}
	await hm.save?.();
	hm.bake?.();
	return n;
}
