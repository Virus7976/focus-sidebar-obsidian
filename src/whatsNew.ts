// What's new: the CHANGELOG, in a small window. It opens once after an update (it can be turned off).
import { Component, MarkdownRenderer, Modal, Notice } from "obsidian";
import CHANGELOG from "../CHANGELOG.md";
import type SidebarJumpPlugin from "./main";

export function compareVersions(a: string, b: string): number {
	const x = a.split(".").map(Number);
	const y = b.split(".").map(Number);
	for (let i = 0; i < Math.max(x.length, y.length); i++) {
		const d = (x[i] ?? 0) - (y[i] ?? 0);
		if (d) return Math.sign(d);
	}
	return 0;
}

export class WhatsNewModal extends Modal {
	/** Owns what the markdown renderer makes; unloaded when the window closes. */
	private part = new Component();

	constructor(
		private plugin: SidebarJumpPlugin,
		private since = "",
	) {
		super(plugin.app);
	}

	onOpen() {
		this.setTitle("What's new");
		const { contentEl } = this;
		const now = this.plugin.manifest.version;
		contentEl.createEl("p", { text: this.since ? `Sidebar Jump is now ${now}. Here is what changed since ${this.since}.` : `Sidebar Jump ${now}.` });
		// The file's first line is its own title; the window already has one.
		const body = CHANGELOG.replace(/^# [^\n]*\n/, "");
		this.part.load();
		void MarkdownRenderer.render(this.app, body, contentEl.createDiv(), "", this.part);
		if (this.plugin.settings.showWhatsNew) {
			const off = contentEl.createDiv({ cls: "modal-button-container" }).createEl("button", { text: "Do not open this after updates" });
			off.addEventListener("click", () => {
				this.plugin.settings.showWhatsNew = false;
				void this.plugin.saveSettings();
				off.remove();
				new Notice("Turn it on again in Settings, Sidebar Jump");
			});
		}
	}

	onClose() {
		this.part.unload();
		this.contentEl.empty();
	}
}
