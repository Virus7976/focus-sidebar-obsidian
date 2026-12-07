import { PluginSettingTab, type App, type SettingDefinitionItem } from "obsidian";
import type SidebarJumpPlugin from "./main";

export interface SidebarJumpSettings {
	escapeReturns: boolean;
	vimKeys: boolean;
	collapseOnReturn: boolean;
	flash: boolean;
}

export const DEFAULT_SETTINGS: SidebarJumpSettings = {
	escapeReturns: true,
	vimKeys: true,
	collapseOnReturn: false,
	flash: true,
};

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
		this.plugin.settings[key as keyof SidebarJumpSettings] = value === true;
		await this.plugin.saveSettings();
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const toggle = (name: string, desc: string, key: keyof SidebarJumpSettings) => ({ name, desc, control: { type: "toggle" as const, key } });
		return [
			{
				type: "group",
				items: [
					toggle(
						"Escape goes back",
						"In a side bar, Escape takes you back to your note. In a text box, the first Escape leaves the box and the next one goes back.",
						"escapeReturns",
					),
					toggle(
						"Vim keys in side bars",
						"j and k move, h and l fold and unfold, gg and G go to the top and bottom, Enter or o opens, H and L change tabs, / goes to search, q goes back.",
						"vimKeys",
					),
					toggle("Close the side bar on return", "If the side bar was closed before you jumped in, close it again when you go back.", "collapseOnReturn"),
					toggle("Flash the pane when you jump in", "A short flash shows which side bar pane has the keyboard. It fades at once.", "flash"),
				],
			},
		];
	}
}
