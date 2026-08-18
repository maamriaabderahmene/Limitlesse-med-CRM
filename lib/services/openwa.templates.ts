import { openwa } from './openwa.client';

export interface TemplateInput {
  name: string;
  body: string;
  header?: string;
  footer?: string;
  varsSchema?: Record<string, { required: boolean; default?: string }>;
  category?: 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';
  language?: string;
}

export interface Template extends TemplateInput {
  id: string;
  sessionId: string;
  isActive?: boolean;
  usageCount?: number;
  createdAt: string;
  updatedAt: string;
}

export const TemplateService = {
  async create(sessionId: string, template: TemplateInput): Promise<Template> {
    return openwa.post<Template>(`/sessions/${sessionId}/templates`, template as any);
  },

  async list(sessionId: string): Promise<Template[]> {
    return openwa.get<Template[]>(`/sessions/${sessionId}/templates`);
  },

  async get(sessionId: string, templateId: string): Promise<Template> {
    return openwa.get<Template>(`/sessions/${sessionId}/templates/${templateId}`);
  },

  async update(sessionId: string, templateId: string, template: Partial<TemplateInput>): Promise<Template> {
    return openwa.put<Template>(`/sessions/${sessionId}/templates/${templateId}`, template as any);
  },

  async delete(sessionId: string, templateId: string): Promise<void> {
    return openwa.delete(`/sessions/${sessionId}/templates/${templateId}`);
  },
};
