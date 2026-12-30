import { App, MarkdownRenderChild, Plugin, PluginSettingTab, Setting } from 'obsidian';
import { frameUrl, showDiagram } from './frame';

type Settings = { server: string };

const DEFAULTS: Settings = { server: 'https://canvas.leogcrocha.site' };

export default class SystemCanvasPlugin extends Plugin {
  settings: Settings = { ...DEFAULTS };

  async onload() {
    this.settings = { ...DEFAULTS, ...(await this.loadData()) };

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

    this.addSettingTab(new SystemCanvasSettings(this.app, this));
  }
}

class SystemCanvasSettings extends PluginSettingTab {
  constructor(app: App, private plugin: SystemCanvasPlugin) {
    super(app, plugin);
  }

  display() {
    this.containerEl.empty();
    new Setting(this.containerEl)
      .setName('Server address')
      .setDesc('Each sdflow block shows this site, which draws it.')
      .addText(text => text
        .setPlaceholder(DEFAULTS.server)
        .setValue(this.plugin.settings.server)
        .onChange(async value => {
          this.plugin.settings.server = value.trim() || DEFAULTS.server;
          await this.plugin.saveData(this.plugin.settings);
        }));
  }
}
