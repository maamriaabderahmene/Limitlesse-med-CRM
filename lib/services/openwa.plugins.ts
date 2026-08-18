import { openwa } from './openwa.client';

export interface PluginConfig {
  [key: string]: unknown;
}

export const PluginsService = {
  async list() {
    return openwa.get<any[]>('/plugins');
  },

  async install(pluginId: string) {
    return openwa.post('/plugins/install', { pluginId });
  },

  async installFromUrl(url: string) {
    return openwa.post('/plugins/install-url', { url });
  },

  async getCatalog() {
    return openwa.get<any[]>('/plugins/catalog');
  },

  async get(pluginId: string) {
    return openwa.get(`/plugins/${pluginId}`);
  },

  async uninstall(pluginId: string) {
    return openwa.delete(`/plugins/${pluginId}`);
  },

  async enable(pluginId: string) {
    return openwa.post(`/plugins/${pluginId}/enable`);
  },

  async disable(pluginId: string) {
    return openwa.post(`/plugins/${pluginId}/disable`);
  },

  async updateConfig(pluginId: string, config: PluginConfig) {
    return openwa.put(`/plugins/${pluginId}/config`, config);
  },

  async getConfigUI(pluginId: string) {
    return openwa.get(`/plugins/${pluginId}/config-ui`);
  },

  async updateSessionConfig(pluginId: string, sessionId: string, config: PluginConfig) {
    return openwa.put(`/plugins/${pluginId}/config/${sessionId}`, config);
  },

  async updateSessions(pluginId: string, sessionIds: string[]) {
    return openwa.put(`/plugins/${pluginId}/sessions`, { sessionIds });
  },

  async checkForUpdates(pluginId: string) {
    return openwa.post(`/plugins/${pluginId}/update`);
  },

  async getHealth(pluginId: string) {
    return openwa.get(`/plugins/${pluginId}/health`);
  },
};
