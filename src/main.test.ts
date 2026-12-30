import { describe, expect, it, vi } from 'vitest';
import SystemCanvasPlugin, { DEFAULTS, SystemCanvasSettings } from './main';

vi.mock('obsidian', () => ({
  MarkdownRenderChild: class {},
  Plugin: class {},
  PluginSettingTab: class { constructor(public app: unknown, public plugin: unknown) {} },
  Setting: class {},
}));

describe('the settings', () => {
  const open = () => {
    const plugin = { settings: { ...DEFAULTS }, saveData: vi.fn() } as unknown as SystemCanvasPlugin;
    return { plugin, tab: new SystemCanvasSettings({} as never, plugin) };
  };

  it('are declared, so Obsidian can search them', () => {
    expect(open().tab.getSettingDefinitions()).toMatchObject([{ name: 'Server address', control: { type: 'text', key: 'server' } }]);
  });

  it('save the server address, and fall back to the website when emptied', async () => {
    const { plugin, tab } = open();
    await tab.setControlValue('server', ' https://x.test ');
    expect(plugin.settings.server).toBe('https://x.test');
    await tab.setControlValue('server', '  ');
    expect(plugin.settings.server).toBe(DEFAULTS.server);
    expect(plugin.saveData).toHaveBeenCalledTimes(2);
  });
});
