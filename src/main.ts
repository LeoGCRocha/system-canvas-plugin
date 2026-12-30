import { App, Plugin, PluginSettingTab, Setting, requestUrl } from 'obsidian';
import { createRenderer, show } from './render';

type Settings = { server: string };

const DEFAULTS: Settings = { server: 'https://canvas.leogcrocha.site' };

export default class SystemCanvasPlugin extends Plugin {
  settings: Settings = { ...DEFAULTS };

  async onload() {
    this.settings = { ...DEFAULTS, ...(await this.loadData()) };

    // requestUrl, unlike fetch, is not stopped by CORS.
    const render = createRenderer(async (url, body) => {
      const r = await requestUrl({ url, method: 'POST', contentType: 'application/json', body, throw: false });
      return { status: r.status, text: r.text };
    });

    this.registerMarkdownCodeBlockProcessor('sdflow', async (source, el) => {
      el.textContent = 'Drawing…';
      show(el, await render(this.settings.server, source));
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
      .setDesc('The source of each sdflow block is sent here to be drawn.')
      .addText(text => text
        .setPlaceholder(DEFAULTS.server)
        .setValue(this.plugin.settings.server)
        .onChange(async value => {
          this.plugin.settings.server = value.trim() || DEFAULTS.server;
          await this.plugin.saveData(this.plugin.settings);
        }));
  }
}
