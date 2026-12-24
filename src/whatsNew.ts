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

/** The sections newer than `since`, and the one not released yet. Everything when nothing is newer. */
export function sectionsSince(body: string, since: string): string {
	if (!since) return body;
	const parts = body.split(/^(?=## )/m);
	const newer = parts.filter((p) => {
		const v = /^## (\d+(?:\.\d+)*)/.exec(p)?.[1];
		return p.startsWith("## ") && (!v || compareVersions(v, since) > 0);
	});
	return newer.length ? newer.join("") : body;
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
		// After an update: only what is new to you. One click shows the rest.
		const shown = sectionsSince(body, this.since);
		this.part.load();
		const text = contentEl.createDiv();
		void MarkdownRenderer.render(this.app, shown, text, "", this.part);
		const buttons = contentEl.createDiv({ cls: "modal-button-container" });
		if (shown !== body) {
			const all = buttons.createEl("button", { text: "Show every version" });
			all.addEventListener("click", () => {
				text.empty();
				void MarkdownRenderer.render(this.app, body, text, "", this.part);
				all.remove();
			});
		}
		if (this.plugin.settings.showWhatsNew) {
			const off = buttons.createEl("button", { text: "Do not open this after updates" });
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
