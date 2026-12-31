import { Notice, PluginSettingTab, ButtonComponent, type App, type SettingDefinition, type SettingDefinitionItem } from "obsidian";
import { applySuggested, keyLabel, keyText, SUGGESTED } from "./keys";
import type SidebarJumpPlugin from "./main";
import { WhatsNewModal } from "./whatsNew";
import { restoreRecent } from "./recent";

export interface SidebarJumpSettings {
	escapeReturns: boolean;
	vimKeys: boolean;
	settingsKeys: boolean;
	/** Let Settings put the cursor in a search box by itself. Off: only gi or / does. */
	focusSearch: boolean;
	/** Show a note when a key in a side bar is skipped, and why. For bug reports. */
	explainKeys: boolean;
	/** Scroll so the cursor row stays in the middle of the pane, smoothly (like Vim's scrolloff). */
	centerCursor: boolean;
	/** In the note you write in: keep the cursor line in the middle of the screen (typewriter scrolling). */
	middleLine: boolean;
	/** Open a note again at the place you left it, not at its top. */
	rememberPlace: boolean;
	collapseOnReturn: boolean;
	/** With panes side by side, the toggle keys go to the next pane first, then to the side bar. */
	stepPanes: boolean;
	flash: boolean;
	showWhatsNew: boolean;
	/** purple: Obsidian's purple. accent: the theme's accent. custom: customColor. */
	highlight: "purple" | "accent" | "custom";
	customColor: string;
	/** The pane and folder pickers list your last picks first. */
	rememberPicks: boolean;
	/** Folder paths you last picked, newest first. Not shown in settings. */
	recentFolders: string[];
	/** Pane kinds (view types) you last picked, newest first. Not shown in settings. */
	recentPanes: string[];
	/** The last version that ran, for What's new. Not shown in settings. */
	seenVersion: string;
}

export const DEFAULT_SETTINGS: SidebarJumpSettings = {
	escapeReturns: true,
	vimKeys: true,
	settingsKeys: true,
	focusSearch: false,
	explainKeys: false,
	centerCursor: false,
	middleLine: false,
	rememberPlace: true,
	collapseOnReturn: false,
	stepPanes: true,
	flash: true,
	showWhatsNew: true,
	highlight: "purple",
	customColor: "#8a5cf5",
	rememberPicks: true,
	recentFolders: [],
	recentPanes: [],
	seenVersion: "",
};

type Toggles = Exclude<keyof SidebarJumpSettings, "seenVersion" | "highlight" | "customColor" | "recentFolders" | "recentPanes">;

export class SidebarJumpSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private plugin: SidebarJumpPlugin,
	) {
		super(app, plugin);
	}

	getControlValue(key: string): unknown {
		return this.plugin.settings[key as keyof SidebarJumpSettings];
	}

	async setControlValue(key: string, value: unknown) {
		const s = this.plugin.settings;
		if (key === "highlight") s.highlight = value === "accent" || value === "custom" ? value : "purple";
		else if (key === "customColor") s.customColor = typeof value === "string" ? value : s.customColor;
		else s[key as Toggles] = value === true;
		await this.plugin.saveSettings();
		// The colour picker shows only for a custom colour; Forget recent picks only while they are kept.
		if (key === "highlight" || key === "rememberPicks") this.update();
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const toggle = (name: string, desc: string, key: Toggles): SettingDefinition => ({ name, desc, control: { type: "toggle", key } });
		const s = this.plugin.settings;
		const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

		return [
			{
				type: "group",
				items: [{ name: "What's new", desc: `You have ${this.plugin.manifest.version}. What changed in each version.`, action: () => new WhatsNewModal(this.plugin).open() }],
			},
			{
				type: "group",
				items: [
					toggle(
						"Escape goes back",
						"In a side bar, Escape takes you back to your note. In a text box, the first Escape leaves the box and the next one goes back.",
						"escapeReturns",
					),
					toggle(
						"Go through panes side by side",
						"With two or more panes side by side, the two toggle keys go one pane left or right, then into the side bar. Off: they go straight into the side bar. The Focus side bar commands always go straight.",
						"stepPanes",
					),
					toggle("Close the side bar on return", "If the side bar was closed before you jumped in, close it again when you go back.", "collapseOnReturn"),
					toggle(
						"Recent picks first",
						"The pane and folder lists put the ones you picked last at the top, so Enter on an empty box goes back there.",
						"rememberPicks",
					),
					{
						name: "Forget recent picks",
						desc: `Clears the list of recent picks. Now: ${count(s.recentFolders.length, "folder")}, ${count(s.recentPanes.length, "pane")}.`,
						visible: () => s.rememberPicks,
						disabled: () => !s.recentFolders.length && !s.recentPanes.length,
						action: () => this.forgetPicks(),
					},
					toggle("Flash the pane when you jump in", "A short flash shows which side bar pane has the keyboard. It fades at once.", "flash"),
					{
						name: "Highlight colour",
						desc: "The colour of the flash and of the ring on the row you are on.",
						control: {
							type: "dropdown",
							key: "highlight",
							options: { purple: "Obsidian purple", accent: "My theme's accent colour", custom: "Pick a colour" },
						},
					},
					{
						name: "Colour",
						desc: "Your highlight colour.",
						visible: () => this.plugin.settings.highlight === "custom",
						control: { type: "color", key: "customColor" },
					},
				],
			},
			{
				type: "group",
				items: [
					{
						type: "page",
						name: "Keys",
						desc: "Keys to jump in and back, and Vim keys inside side bars.",
						displayValue: () => keyLabel(this.plugin, "toggle-left") || "No keys",
						// With no key for either side, the plugin cannot be used from the keyboard.
						status: () => (SUGGESTED.every((a) => !keyLabel(this.plugin, a.id)) ? "warning" : null),
						items: [
							{
								type: "group",
								heading: "Jump",
								items: [
									...SUGGESTED.map((a) => ({
										name: a.what,
										desc: `Suggested: ${a.keys.map(keyText).join(", ")}. Now: ${keyLabel(this.plugin, a.id) || "no key"}.`,
									})),
									// The pickers have no suggested key; say what they have now and the side bar key.
									...[
										["pick-pane", "Jump to a pane", "gp"],
										["pick-folder", "Jump to a folder in the file list", "gf"],
										["reveal-note", "Jump to this note in the file list", ""],
										["jump-popup", "Jump to the pop-up", ""],
										["jump-tab-bar", "Jump to the tab bar", "gp, Tab bar"],
										["jump-ribbon", "Jump to the ribbon", "gp, Ribbon"],
										["jump-status-bar", "Jump to the status bar", "gp, Status bar"],
										["preview-link", "Preview the link under the cursor", "K"],
									].map(([id, name, inside]) => ({
										name,
										desc: `Now: ${keyLabel(this.plugin, id) || "no key, set one in Settings, Hotkeys"}.${inside ? ` In a side bar: ${inside}.` : ""}`,
									})),
									{
										name: "Use suggested keys",
										desc: "Gives each command without a key its suggested key. A key another command uses is skipped. Change any key in Settings, Hotkeys.",
										action: () =>
											void applySuggested(this.plugin).then((n) => {
												new Notice(n ? `Set ${n} ${n === 1 ? "key" : "keys"}` : "Each command already has a key, or its key is in use.");
												this.update();
											}),
									},
								],
							},
							{
								type: "group",
								heading: "Vim keys",
								items: [
									toggle(
										"Vim keys",
										"j and k move, h and l fold and unfold, f and a letter jumps to a name, { and } jump between folders, Enter opens. Press ? in a side bar for all the keys. Arrow keys always work.",
										"vimKeys",
									),
									toggle(
										"Vim keys in Settings, pop-ups and plugin pages",
										"In Settings, in pop-up windows and in pages that plugins make, j and k move to every setting, button and switch. Enter or Space uses it, gi goes to the search box, f and a letter jumps by name. Escape leaves a text box first.",
										"settingsKeys",
									),
									toggle(
										"Keep the cursor in the middle",
										"When j, k or another key moves the cursor, the list scrolls smoothly so the row stays in the middle of the pane, not at the bottom edge. To turn it on and off with a key, give the command \"Toggle: keep the cursor in the middle\" a hotkey.",
										"centerCursor",
									),
									toggle(
										"Keep the writing line in the middle",
										"In the note you write in: as you type or move the cursor with the keyboard, the note scrolls so your line stays in the middle of the screen. A mouse click leaves the page where it is. To turn it on and off with a key, give the command \"Toggle: keep the writing line in the middle\" a hotkey.",
										"middleLine",
									),
									toggle(
										"Remember my place in each note",
										"When you open a note again, the cursor is where you left it, not at the top. Your places are kept until you close Obsidian. A link to a heading still goes to that heading.",
										"rememberPlace",
									),
									toggle(
										"Search boxes take the cursor",
										"Off: when Settings or a tab opens, the cursor goes to the list, not to the search box. Press gi or / to go to the search box. On: Obsidian puts the cursor in the search box, as before.",
										"focusSearch",
									),
								],
							},
						],
					},
				],
			},
			{
				type: "group",
				items: [
					toggle("Show what's new after an update", "Open the list of changes once after each update.", "showWhatsNew"),
					toggle(
						"Explain skipped keys",
						"For a bug report. When a Vim key in a side bar does nothing, a short note tells you why. Turn it off again when you are done.",
						"explainKeys",
					),
				],
			},
		];
	}

	/** Clear both recent lists, with Undo in the note, since a list of eight is quick to lose and slow to rebuild. */
	private forgetPicks() {
		const s = this.plugin.settings;
		const was = { folders: s.recentFolders, panes: s.recentPanes };
		s.recentFolders = [];
		s.recentPanes = [];
		void this.plugin.saveSettings();
		this.update();
		let notice: Notice | null = null;
		const msg = createFragment((f) => {
			f.createSpan({ text: "Recent picks cleared. " });
			new ButtonComponent(f.createSpan()).setButtonText("Undo").onClick(() => {
				s.recentFolders = restoreRecent(s.recentFolders, was.folders);
				s.recentPanes = restoreRecent(s.recentPanes, was.panes);
				void this.plugin.saveSettings();
				this.update();
				notice?.hide();
			});
		});
		notice = new Notice(msg, 8000);
	}
}
