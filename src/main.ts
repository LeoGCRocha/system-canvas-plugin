import { App, MarkdownRenderChild, Plugin, PluginSettingTab, Setting, type SettingDefinitionItem } from 'obsidian';
import { FIGURES, showFigure } from './figures';
import { frameUrl, showDiagram } from './frame';

type Settings = { server: string };

export const DEFAULTS: Settings = { server: 'https://canvas.leogcrocha.site' };

export default class SystemCanvasPlugin extends Plugin {
  settings: Settings = { ...DEFAULTS };

  async onload() {
    this.settings = { ...DEFAULTS, ...((await this.loadData()) as Partial<Settings> | null) };

    this.registerMarkdownCodeBlockProcessor('sdflow', async (source, el, ctx) => {
      const { server } = this.settings;
      // The child unloads with the block, so a closed note leaves no listener behind.
      const child = new MarkdownRenderChild(el);
      ctx.addChild(child);
      try {
        child.register(showDiagram(el, await frameUrl(server, source), server));
      } catch {
        el.textContent = `The server address "${server}" is not a web address. Fix it in the plugin settings.`;
      }
    });

    for (const [language, draw] of Object.entries(FIGURES)) {
      this.registerMarkdownCodeBlockProcessor(language, (source, el) => showFigure(el, draw, source));
    }

    this.addSettingTab(new SystemCanvasSettings(this.app, this));
  }
}

const SERVER = { name: 'Server address', desc: 'Each sdflow block shows this site, which draws it.' };

export class SystemCanvasSettings extends PluginSettingTab {
  constructor(app: App, private plugin: SystemCanvasPlugin) {
    super(app, plugin);
  }

  /** Obsidian 1.13 and later draws the tab from this, and finds it in the settings search. */
  getSettingDefinitions(): SettingDefinitionItem[] {
    return [{ ...SERVER, control: { type: 'text', key: 'server', placeholder: DEFAULTS.server } }];
  }

  async setControlValue(_key: string, value: unknown) {
    this.plugin.settings.server = String(value).trim() || DEFAULTS.server;
    await this.plugin.saveData(this.plugin.settings);
  }

  /** Obsidian before 1.13 draws the tab from this. */
  display() {
    this.containerEl.empty();
    new Setting(this.containerEl)
      .setName(SERVER.name)
      .setDesc(SERVER.desc)
      .addText(text => text
        .setPlaceholder(DEFAULTS.server)
        .setValue(this.plugin.settings.server)
        .onChange(value => this.setControlValue('server', value)));
  }
}
