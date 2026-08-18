import { openwa } from './openwa.client';

export const CatalogService = {
  async list(sessionId: string) {
    return openwa.get(`/sessions/${sessionId}/catalog`);
  },
  async getProducts(sessionId: string, limit = 50) {
    return openwa.get(`/sessions/${sessionId}/catalog/products?limit=${limit}`);
  },
  async getProduct(sessionId: string, productId: string) {
    return openwa.get(`/sessions/${sessionId}/catalog/products/${productId}`);
  },
};
