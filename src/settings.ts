import { App, PluginSettingTab, Setting } from 'obsidian';
import JsonRenderPlugin from './main';

export interface JsonRenderSettings {
  mySetting: string;
}

export const DEFAULT_SETTINGS: JsonRenderSettings = {
  mySetting: 'default',
};

export class JsonRenderSettingTab extends PluginSettingTab {
  plugin: JsonRenderPlugin;

  constructor(app: App, plugin: JsonRenderPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;

    containerEl.empty();

    new Setting(containerEl)
      .setName('Settings #1')
      .setDesc("It's a secret")
      .addText((text) =>
        text
          .setPlaceholder('Enter your secret')
          .setValue(this.plugin.settings.mySetting)
          .onChange(async (value) => {
            this.plugin.settings.mySetting = value;
            await this.plugin.saveSettings();
          }),
      );
  }
}
