import { z } from 'zod';

// === Pagination ===
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).optional(),
});

// === Session Schemas ===
export const sessionConfigSchema = z.object({
  phoneNumber: z.string().optional(),
  readIncomingMessages: z.boolean().optional(),
  readStatus: z.boolean().optional(),
  alwaysOnline: z.boolean().optional(),
  syncFullHistory: z.boolean().optional(),
  webhookUrl: z.string().url().optional(),
  webhookEvents: z.array(z.string()).optional(),
  markOnline: z.boolean().optional(),
  browser: z.string().optional(),
  userAgent: z.string().optional(),
  proxyUrl: z.string().optional(),
});

export const createSessionSchema = z.object({
  name: z.string().min(1).max(100),
  config: sessionConfigSchema.optional(),
});

export const listSessionsSchema = paginationSchema.extend({
  status: z.string().optional(),
  search: z.string().optional(),
});

export const getSessionSchema = z.object({
  id: z.string().min(1),
});

export const deleteSessionSchema = z.object({
  id: z.string().min(1),
});

export const startSessionSchema = z.object({
  id: z.string().min(1),
});

export const stopSessionSchema = z.object({
  id: z.string().min(1),
});

export const forceKillSessionSchema = z.object({
  id: z.string().min(1),
});

export const getSessionQRSchema = z.object({
  id: z.string().min(1),
});

export const pairingCodeSchema = z.object({
  id: z.string().min(1),
  phoneNumber: z.string().min(1),
});

export const getSessionGroupsSchema = paginationSchema.extend({
  id: z.string().min(1),
  search: z.string().optional(),
});

export const getSessionChatsSchema = paginationSchema.extend({
  id: z.string().min(1),
  search: z.string().optional(),
  unreadOnly: z.coerce.boolean().optional(),
  isGroup: z.coerce.boolean().optional(),
  label: z.string().optional(),
});

export const markChatReadSchema = z.object({
  id: z.string().min(1),
  chatId: z.string().min(1),
});

export const markChatUnreadSchema = z.object({
  id: z.string().min(1),
  chatId: z.string().min(1),
});

export const deleteChatSchema = z.object({
  id: z.string().min(1),
  chatId: z.string().min(1),
});

export const typingSchema = z.object({
  id: z.string().min(1),
  chatId: z.string().min(1),
  state: z.enum(['typing', 'recording', 'paused', 'stopped']),
});

export const sessionStatsOverviewSchema = z.object({});

// === Message Schemas ===
export const getMessagesSchema = paginationSchema.extend({
  sessionId: z.string().min(1),
  chatId: z.string().optional(),
  type: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const sendTextSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  text: z.string().min(1).max(65536),
  quotedMessageId: z.string().optional(),
  linkPreview: z.boolean().optional(),
  mentions: z.array(z.string()).optional(),
});

export const sendTemplateSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  templateName: z.string().min(1),
  vars: z.record(z.string()).optional(),
  language: z.string().optional(),
  components: z.array(z.object({
    type: z.string(),
    parameters: z.array(z.object({
      type: z.string(),
      text: z.string().optional(),
      image: z.object({ link: z.string(), caption: z.string().optional() }).optional(),
      video: z.object({ link: z.string(), caption: z.string().optional() }).optional(),
      document: z.object({ link: z.string(), filename: z.string(), caption: z.string().optional() }).optional(),
      payload: z.string().optional(),
    })),
  })).optional(),
  quotedMessageId: z.string().optional(),
});

export const sendImageSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  url: z.string().url(),
  caption: z.string().max(1024).optional(),
  quotedMessageId: z.string().optional(),
  mentions: z.array(z.string()).optional(),
});

export const sendVideoSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  url: z.string().url(),
  caption: z.string().max(1024).optional(),
  quotedMessageId: z.string().optional(),
  mentions: z.array(z.string()).optional(),
});

export const sendAudioSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  url: z.string().url(),
  quotedMessageId: z.string().optional(),
});

export const sendDocumentSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  url: z.string().url(),
  filename: z.string().min(1),
  caption: z.string().max(1024).optional(),
  quotedMessageId: z.string().optional(),
});

export const sendLocationSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  name: z.string().optional(),
  address: z.string().optional(),
  quotedMessageId: z.string().optional(),
});

export const sendContactSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  name: z.string().min(1),
  phone: z.string().min(1),
  vcard: z.string().optional(),
  quotedMessageId: z.string().optional(),
});

export const sendStickerSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  url: z.string().url(),
  quotedMessageId: z.string().optional(),
});

export const sendProductSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  productId: z.string().min(1),
  catalogId: z.string().optional(),
  quotedMessageId: z.string().optional(),
});

export const sendCatalogSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  catalogId: z.string().optional(),
  productSections: z.array(z.object({
    title: z.string(),
    productIds: z.array(z.string()),
  })).optional(),
  quotedMessageId: z.string().optional(),
});

export const replyMessageSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  text: z.string().min(1),
  quotedMessageId: z.string().min(1),
  mentions: z.array(z.string()).optional(),
});

export const forwardMessageSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  messageId: z.string().min(1),
});

export const reactToMessageSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  messageId: z.string().min(1),
  emoji: z.string().min(1).max(10),
});

export const chatHistorySchema = paginationSchema.extend({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const messageReactionsSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  msgId: z.string().min(1),
});

export const deleteMessageSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  messageId: z.string().min(1),
  deleteFor: z.enum(['everyone', 'sender']).optional(),
});

export const sendBulkSchema = z.object({
  sessionId: z.string().min(1),
  messages: z.array(z.object({
    chatId: z.string().min(1),
    type: z.enum(['text', 'image', 'video', 'audio', 'document', 'template']),
    content: z.record(z.unknown()),
  })).min(1).max(100),
  options: z.object({
    delayBetweenMessages: z.number().int().min(100).optional(),
    randomizeDelay: z.boolean().optional(),
    stopOnError: z.boolean().optional(),
  }).optional(),
});

export const batchStatusSchema = z.object({
  sessionId: z.string().min(1),
  batchId: z.string().min(1),
});

export const cancelBatchSchema = z.object({
  sessionId: z.string().min(1),
  batchId: z.string().min(1),
});

// === Webhook Schemas ===
export const createWebhookSchema = z.object({
  sessionId: z.string().min(1),
  url: z.string().url(),
  events: z.array(z.string()).min(1),
  enabled: z.boolean().optional(),
  description: z.string().optional(),
  headers: z.record(z.string()).optional(),
});

export const listWebhooksSchema = z.object({
  sessionId: z.string().min(1),
});

export const getWebhookSchema = z.object({
  sessionId: z.string().min(1),
  id: z.string().min(1),
});

export const updateWebhookSchema = z.object({
  sessionId: z.string().min(1),
  id: z.string().min(1),
  url: z.string().url().optional(),
  events: z.array(z.string()).optional(),
  enabled: z.boolean().optional(),
  description: z.string().optional(),
  headers: z.record(z.string()).optional(),
});

export const deleteWebhookSchema = z.object({
  sessionId: z.string().min(1),
  id: z.string().min(1),
});

export const testWebhookSchema = z.object({
  sessionId: z.string().min(1),
  id: z.string().min(1),
});

export const deliveryFailuresSchema = paginationSchema.extend({
  webhookId: z.string().optional(),
});

export const listAllWebhooksSchema = paginationSchema.extend({
  sessionId: z.string().optional(),
  enabled: z.coerce.boolean().optional(),
});

// === Contact Schemas ===
export const listContactsSchema = paginationSchema.extend({
  sessionId: z.string().min(1),
  search: z.string().optional(),
  label: z.string().optional(),
  isBusiness: z.coerce.boolean().optional(),
});

export const getContactSchema = z.object({
  sessionId: z.string().min(1),
  contactId: z.string().min(1),
});

export const checkNumberSchema = z.object({
  sessionId: z.string().min(1),
  number: z.string().min(1),
});

export const profilePictureSchema = z.object({
  sessionId: z.string().min(1),
  contactId: z.string().min(1),
});

export const resolvePhoneSchema = z.object({
  sessionId: z.string().min(1),
  contactId: z.string().min(1),
});

export const blockContactSchema = z.object({
  sessionId: z.string().min(1),
  contactId: z.string().min(1),
});

export const unblockContactSchema = z.object({
  sessionId: z.string().min(1),
  contactId: z.string().min(1),
});

// === Group Schemas ===
export const listGroupsSchema = paginationSchema.extend({
  sessionId: z.string().min(1),
  search: z.string().optional(),
});

export const createGroupSchema = z.object({
  sessionId: z.string().min(1),
  name: z.string().min(1).max(100),
  participants: z.array(z.string()).min(1),
});

export const getGroupSchema = z.object({
  sessionId: z.string().min(1),
  groupId: z.string().min(1),
});

export const addParticipantsSchema = z.object({
  sessionId: z.string().min(1),
  groupId: z.string().min(1),
  participants: z.array(z.string()).min(1),
});

export const removeParticipantsSchema = z.object({
  sessionId: z.string().min(1),
  groupId: z.string().min(1),
  participants: z.array(z.string()).min(1),
});

export const promoteParticipantSchema = z.object({
  sessionId: z.string().min(1),
  groupId: z.string().min(1),
  participantId: z.string().min(1),
});

export const demoteParticipantSchema = z.object({
  sessionId: z.string().min(1),
  groupId: z.string().min(1),
  participantId: z.string().min(1),
});

export const changeSubjectSchema = z.object({
  sessionId: z.string().min(1),
  groupId: z.string().min(1),
  subject: z.string().min(1).max(100),
});

export const changeDescriptionSchema = z.object({
  sessionId: z.string().min(1),
  groupId: z.string().min(1),
  description: z.string().max(500),
});

export const leaveGroupSchema = z.object({
  sessionId: z.string().min(1),
  groupId: z.string().min(1),
});

export const inviteCodeSchema = z.object({
  sessionId: z.string().min(1),
  groupId: z.string().min(1),
});

export const revokeInviteCodeSchema = z.object({
  sessionId: z.string().min(1),
  groupId: z.string().min(1),
});

// === Label Schemas ===
export const listLabelsSchema = z.object({
  sessionId: z.string().min(1),
});

export const getLabelSchema = z.object({
  sessionId: z.string().min(1),
  labelId: z.string().min(1),
});

export const chatLabelsSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
});

export const addLabelSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  labelId: z.string().min(1),
});

export const removeLabelSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  labelId: z.string().min(1),
});

// === Channel Schemas ===
export const listChannelsSchema = z.object({
  sessionId: z.string().min(1),
});

export const getChannelSchema = z.object({
  sessionId: z.string().min(1),
  channelId: z.string().min(1),
});

export const unsubscribeChannelSchema = z.object({
  sessionId: z.string().min(1),
  channelId: z.string().min(1),
});

export const channelMessagesSchema = paginationSchema.extend({
  sessionId: z.string().min(1),
  channelId: z.string().min(1),
});

export const subscribeChannelSchema = z.object({
  sessionId: z.string().min(1),
  channelId: z.string().min(1),
});

// === Status Schemas ===
export const listStatusSchema = z.object({
  sessionId: z.string().min(1),
});

export const contactStatusSchema = z.object({
  sessionId: z.string().min(1),
  contactId: z.string().min(1),
});

export const sendTextStatusSchema = z.object({
  sessionId: z.string().min(1),
  text: z.string().min(1).max(700),
  backgroundColor: z.string().optional(),
  font: z.number().int().min(0).max(9).optional(),
});

export const sendImageStatusSchema = z.object({
  sessionId: z.string().min(1),
  url: z.string().url(),
  caption: z.string().max(1024).optional(),
});

export const sendVideoStatusSchema = z.object({
  sessionId: z.string().min(1),
  url: z.string().url(),
  caption: z.string().max(1024).optional(),
});

export const deleteStatusSchema = z.object({
  sessionId: z.string().min(1),
  statusId: z.string().min(1),
});

// === Catalog Schemas ===
export const catalogInfoSchema = z.object({
  sessionId: z.string().min(1),
});

export const listProductsSchema = z.object({
  sessionId: z.string().min(1),
});

export const getProductSchema = z.object({
  sessionId: z.string().min(1),
  productId: z.string().min(1),
});

// === Template Schemas ===
export const createTemplateSchema = z.object({
  sessionId: z.string().min(1),
  name: z.string().min(1).max(100),
  body: z.string().min(1).max(1024),
  header: z.string().max(200).optional(),
  footer: z.string().max(200).optional(),
  buttons: z.array(z.object({
    type: z.enum(['url', 'phone', 'quickReply']),
    text: z.string().min(1),
    url: z.string().url().optional(),
    phoneNumber: z.string().optional(),
    id: z.string().optional(),
  })).optional(),
  category: z.string().optional(),
  language: z.string().optional(),
});

export const listTemplatesSchema = z.object({
  sessionId: z.string().min(1),
});

export const getTemplateSchema = z.object({
  sessionId: z.string().min(1),
  id: z.string().min(1),
});

export const updateTemplateSchema = z.object({
  sessionId: z.string().min(1),
  id: z.string().min(1),
  name: z.string().max(100).optional(),
  body: z.string().max(1024).optional(),
  header: z.string().max(200).optional(),
  footer: z.string().max(200).optional(),
  buttons: z.array(z.object({
    type: z.enum(['url', 'phone', 'quickReply']),
    text: z.string().min(1),
    url: z.string().url().optional(),
    phoneNumber: z.string().optional(),
    id: z.string().optional(),
  })).optional(),
  category: z.string().optional(),
  language: z.string().optional(),
});

export const deleteTemplateSchema = z.object({
  sessionId: z.string().min(1),
  id: z.string().min(1),
});

// === Plugin Schemas ===
export const listPluginsSchema = z.object({});

export const installPluginSchema = z.object({
  name: z.string().min(1),
  source: z.string().optional(),
  config: z.record(z.unknown()).optional(),
  sessions: z.array(z.string()).optional(),
});

export const installPluginUrlSchema = z.object({
  url: z.string().url(),
  config: z.record(z.unknown()).optional(),
  sessions: z.array(z.string()).optional(),
});

export const pluginCatalogSchema = z.object({});

export const getPluginSchema = z.object({
  id: z.string().min(1),
});

export const uninstallPluginSchema = z.object({
  id: z.string().min(1),
});

export const enablePluginSchema = z.object({
  id: z.string().min(1),
});

export const disablePluginSchema = z.object({
  id: z.string().min(1),
});

export const updatePluginConfigSchema = z.object({
  id: z.string().min(1),
  config: z.record(z.unknown()),
});

export const pluginConfigUISchema = z.object({
  id: z.string().min(1),
});

export const perSessionPluginConfigSchema = z.object({
  id: z.string().min(1),
  sessionId: z.string().min(1),
  config: z.record(z.unknown()),
});

export const setPluginSessionsSchema = z.object({
  id: z.string().min(1),
  sessions: z.array(z.string()),
});

export const updatePluginSchema = z.object({
  id: z.string().min(1),
});

export const pluginHealthSchema = z.object({
  id: z.string().min(1),
});

// === Infra Schemas ===
export const infraStatusSchema = z.object({});
export const availableEnginesSchema = z.object({});
export const currentEngineSchema = z.object({});
export const getInfraConfigSchema = z.object({});
export const saveInfraConfigSchema = z.object({
  config: z.record(z.unknown()),
});
export const restartServerSchema = z.object({});
export const infraHealthSchema = z.object({});
export const exportDataSchema = z.object({});
export const importDataSchema = z.object({
  data: z.record(z.unknown()),
  overwrite: z.boolean().optional(),
});
export const storageFileCountSchema = z.object({});
export const exportStorageSchema = z.object({});
export const importStorageSchema = z.object({
  url: z.string().url(),
  overwrite: z.boolean().optional(),
});

// === Stats Schemas ===
export const overallStatsSchema = z.object({});
export const messageStatsSchema = z.object({});
export const sessionStatsSchema = z.object({
  sessionId: z.string().min(1),
});

// === Auth Schemas ===
export const createApiKeySchema = z.object({
  name: z.string().min(1).max(100),
  permissions: z.array(z.string()).optional(),
  expiresAt: z.string().optional(),
});

export const listApiKeysSchema = z.object({});

export const getApiKeySchema = z.object({
  id: z.string().min(1),
});

export const updateApiKeySchema = z.object({
  id: z.string().min(1),
  name: z.string().max(100).optional(),
  permissions: z.array(z.string()).optional(),
  enabled: z.boolean().optional(),
  expiresAt: z.string().optional(),
});

export const deleteApiKeySchema = z.object({
  id: z.string().min(1),
});

export const revokeApiKeySchema = z.object({
  id: z.string().min(1),
});

export const validateApiKeySchema = z.object({});

// === Audit Schemas ===
export const auditLogsSchema = paginationSchema.extend({
  action: z.string().optional(),
  resource: z.string().optional(),
  actor: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

// === Health Schemas ===
export const healthSchema = z.object({});
export const livenessSchema = z.object({});
export const readinessSchema = z.object({});

// === Settings Schemas ===
export const getSettingsSchema = z.object({});
export const updateSettingsSchema = z.object({
  settings: z.record(z.unknown()),
});

// === Additional endpoint validators (prompt 01) ===
export const updateSessionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(100).optional(),
  config: sessionConfigSchema.partial().optional(),
});

export const sessionQuerySchema = paginationSchema.extend({
  status: z.string().optional(),
  search: z.string().optional(),
});

export const sendMediaSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  type: z.enum(['image', 'video', 'audio', 'document', 'sticker']),
  url: z.string().url(),
  caption: z.string().max(1024).optional(),
  filename: z.string().min(1).optional(),
  quotedMessageId: z.string().optional(),
  mentions: z.array(z.string()).optional(),
});

export const contactQuerySchema = paginationSchema.extend({
  sessionId: z.string().min(1),
  search: z.string().optional(),
  label: z.string().optional(),
  isBusiness: z.coerce.boolean().optional(),
  isBlocked: z.coerce.boolean().optional(),
});

export const updateGroupSchema = z.object({
  sessionId: z.string().min(1),
  groupId: z.string().min(1),
  subject: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
});

export const participantActionSchema = z.object({
  sessionId: z.string().min(1),
  groupId: z.string().min(1),
  action: z.enum(['add', 'remove', 'promote', 'demote']),
  participants: z.array(z.string()).min(1),
});

export const webhookFiltersSchema = z.object({
  sessionId: z.string().min(1),
  events: z.array(z.string()).min(1).optional(),
  chatId: z.string().optional(),
  fromMe: z.boolean().optional(),
  contains: z.string().optional(),
});

export const createCampaignSchema = z.object({
  sessionId: z.string().min(1),
  name: z.string().min(1).max(120),
  templateName: z.string().min(1).optional(),
  audience: z.object({
    chatIds: z.array(z.string()).min(1),
  }),
  scheduledAt: z.string().optional(),
  message: z.record(z.unknown()).optional(),
});

export const campaignQuerySchema = paginationSchema.extend({
  sessionId: z.string().min(1),
  status: z.string().optional(),
  search: z.string().optional(),
});

export const labelActionSchema = z.object({
  sessionId: z.string().min(1),
  chatId: z.string().min(1),
  labelId: z.string().min(1),
  action: z.enum(['add', 'remove']),
});

export const channelSubscribeSchema = z.object({
  sessionId: z.string().min(1),
  inviteCode: z.string().min(1),
});

export const sendStatusSchema = z.object({
  sessionId: z.string().min(1),
  type: z.enum(['text', 'image', 'video']),
  text: z.string().min(1).max(700).optional(),
  url: z.string().url().optional(),
  caption: z.string().max(1024).optional(),
  backgroundColor: z.string().optional(),
  font: z.number().int().min(0).max(9).optional(),
});

// === Inferred TypeScript types ===
export type CreateSessionInput = z.infer<typeof createSessionSchema>;
export type UpdateSessionInput = z.infer<typeof updateSessionSchema>;
export type SessionQueryInput = z.infer<typeof sessionQuerySchema>;

export type SendTextInput = z.infer<typeof sendTextSchema>;
export type SendTemplateInput = z.infer<typeof sendTemplateSchema>;
export type SendMediaInput = z.infer<typeof sendMediaSchema>;
export type SendBulkInput = z.infer<typeof sendBulkSchema>;
export type ReplyMessageInput = z.infer<typeof replyMessageSchema>;
export type ForwardMessageInput = z.infer<typeof forwardMessageSchema>;
export type ReactToMessageInput = z.infer<typeof reactToMessageSchema>;
export type DeleteMessageInput = z.infer<typeof deleteMessageSchema>;

export type ContactQueryInput = z.infer<typeof contactQuerySchema>;
export type BlockContactInput = z.infer<typeof blockContactSchema>;

export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;
export type ParticipantActionInput = z.infer<typeof participantActionSchema>;

export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;

export type CreateWebhookInput = z.infer<typeof createWebhookSchema>;
export type UpdateWebhookInput = z.infer<typeof updateWebhookSchema>;
export type WebhookFiltersInput = z.infer<typeof webhookFiltersSchema>;

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;
export type CampaignQueryInput = z.infer<typeof campaignQuerySchema>;

export type LabelActionInput = z.infer<typeof labelActionSchema>;

export type ChannelSubscribeInput = z.infer<typeof channelSubscribeSchema>;

export type SendStatusInput = z.infer<typeof sendStatusSchema>;

