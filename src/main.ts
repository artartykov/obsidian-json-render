import { Editor, MarkdownView, MarkdownFileInfo, Modal, Notice, Plugin } from 'obsidian';
import { DEFAULT_SETTINGS, JsonRenderSettings, JsonRenderSettingTab } from './settings';

export default class JsonRenderPlugin extends Plugin {
  settings!: JsonRenderSettings;

  async onload() {
    await this.loadSettings();

    this.addRibbonIcon('dice', 'Sample', (_evt: MouseEvent) => {
      new Notice('This is a notice!');
    });

    const statusBarItemEl = this.addStatusBarItem();
    statusBarItemEl.setText('Status bar text');

    this.addCommand({
      id: 'open-modal-simple',
      name: 'Open modal (simple)',
      callback: () => {
        new JsonRenderModal(this.app).open();
      },
    });
    this.addCommand({
      id: 'replace-selected',
      name: 'Replace selected content',
      editorCallback: (editor: Editor, _ctx: MarkdownView | MarkdownFileInfo) => {
        editor.replaceSelection('Sample editor command');
      },
    });
    this.addCommand({
      id: 'open-modal-complex',
      name: 'Open modal (complex)',
      checkCallback: (checking: boolean) => {
        const markdownView = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (markdownView) {
          if (!checking) {
            new JsonRenderModal(this.app).open();
          }

          return true;
        }
        return false;
      },
    });

    this.addSettingTab(new JsonRenderSettingTab(this.app, this));

    this.registerDomEvent(activeDocument, 'click', (_evt: MouseEvent) => {
      new Notice('Click');
    });
  }

  onunload() {}

  async loadSettings() {
    this.settings = Object.assign(
      {},
      DEFAULT_SETTINGS,
      (await this.loadData()) as Partial<JsonRenderSettings>,
    );
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}

class JsonRenderModal extends Modal {
  onOpen() {
    const { contentEl } = this;
    contentEl.setText('Woah!');
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }
}
