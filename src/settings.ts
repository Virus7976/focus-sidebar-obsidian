import { Notice, PluginSettingTab, type App, type SettingDefinition, type SettingDefinitionItem } from "obsidian";
import { applySuggested, keyLabel, keyText, SUGGESTED } from "./keys";
import type SidebarJumpPlugin from "./main";
import { WhatsNewModal } from "./whatsNew";

export interface SidebarJumpSettings {
	escapeReturns: boolean;
	vimKeys: boolean;
	collapseOnReturn: boolean;
	flash: boolean;
	showWhatsNew: boolean;
	/** The last version that ran, for What's new. Not shown in settings. */
	seenVersion: string;
}

export const DEFAULT_SETTINGS: SidebarJumpSettings = {
	escapeReturns: true,
	vimKeys: true,
	collapseOnReturn: false,
	flash: true,
	showWhatsNew: true,
	seenVersion: "",
};

type Toggles = Exclude<keyof SidebarJumpSettings, "seenVersion">;

export class SidebarJumpSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private plugin: SidebarJumpPlugin,
	) {
		super(app, plugin);
	}

	getControlValue(key: string): unknown {
		return this.plugin.settings[key as Toggles];
	}

	async setControlValue(key: string, value: unknown) {
		this.plugin.settings[key as Toggles] = value === true;
		await this.plugin.saveSettings();
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const toggle = (name: string, desc: string, key: Toggles): SettingDefinition => ({ name, desc, control: { type: "toggle", key } });

		return [
			{
				type: "group",
				items: [{ name: "What's new", desc: "What changed in each version.", action: () => new WhatsNewModal(this.plugin).open() }],
			},
			{
				type: "group",
				items: [
					toggle(
						"Escape goes back",
						"In a side bar, Escape takes you back to your note. In a text box, the first Escape leaves the box and the next one goes back.",
						"escapeReturns",
					),
					toggle("Close the side bar on return", "If the side bar was closed before you jumped in, close it again when you go back.", "collapseOnReturn"),
					toggle("Flash the pane when you jump in", "A short flash shows which side bar pane has the keyboard. It fades at once.", "flash"),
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
								heading: "In a side bar",
								items: [
									toggle(
										"Vim keys",
										"j and k move, h and l fold and unfold, gg and G go to the top and bottom, Enter or o opens, H and L change tabs, / goes to search, q goes back. Arrow keys always work.",
										"vimKeys",
									),
								],
							},
						],
					},
				],
			},
			{
				type: "group",
				items: [toggle("Show what's new after an update", "Open the list of changes once after each update.", "showWhatsNew")],
			},
		];
	}
}
