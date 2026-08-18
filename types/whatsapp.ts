export type TemplateType = 'text' | 'image' | 'video' | 'document' | 'audio';

export interface TextTemplate {
  id: string;
  type: 'text';
  name: string;
  body: string;
  header?: string;
  footer?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MediaTemplate {
  id: string;
  type: 'image' | 'video' | 'document' | 'audio';
  name: string;
  body: string;
  mediaUrl: string;
  mediaFileName?: string;
  caption?: string;
  createdAt: string;
  updatedAt: string;
}

export type WhatsAppTemplate = TextTemplate | MediaTemplate;

export interface TemplateCreateInput {
  name: string;
  type: TemplateType;
  body: string;
  header?: string;
  footer?: string;
  mediaUrl?: string;
  mediaFileName?: string;
  caption?: string;
}

export interface SendResult {
  success: boolean;
  messageId?: string;
  error?: string;
}
