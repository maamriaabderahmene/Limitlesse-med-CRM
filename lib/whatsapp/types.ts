export enum SessionStatus {
  CREATED = 'CREATED',
  STARTING = 'STARTING',
  QR_READY = 'QR_READY',
  PAIRING_CODE_READY = 'PAIRING_CODE_READY',
  CONNECTING = 'CONNECTING',
  READY = 'READY',
  ERROR = 'ERROR',
  DISCONNECTED = 'DISCONNECTED',
}

export enum MessageType {
  TEXT = 'text',
  IMAGE = 'image',
  VIDEO = 'video',
  AUDIO = 'audio',
  DOCUMENT = 'document',
  LOCATION = 'location',
  CONTACT = 'contact',
  STICKER = 'sticker',
  PRODUCT = 'product',
  TEMPLATE = 'template',
  CATALOG = 'catalog',
  REACTION = 'reaction',
  BUTTONS = 'buttons',
  LIST = 'list',
  ORDER = 'order',
  INVOICE = 'invoice',
  POLL = 'poll',
  PROTOCOL = 'protocol',
  SYSTEM = 'system',
  UNKNOWN = 'unknown',
}

export enum Direction {
  INBOUND = 'inbound',
  OUTBOUND = 'outbound',
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  offset?: number;
}

// === Session Types ===
export interface Session {
  id: string;
  name: string;
  status: SessionStatus;
  phone?: string;
  pushName?: string;
  profilePicture?: string;
  platform?: string;
  isOnline?: boolean;
  lastSeen?: string;
  connectedAt?: string;
  lastActive?: string;
  lastError?: string;
  qrCode?: string;
  pairingCode?: string;
  config?: SessionConfig;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface SessionConfig {
  phoneNumber?: string;
  readIncomingMessages?: boolean;
  readStatus?: boolean;
  alwaysOnline?: boolean;
  syncFullHistory?: boolean;
  webhookUrl?: string;
  webhookEvents?: string[];
  markOnline?: boolean;
  browser?: string;
  userAgent?: string;
  proxyUrl?: string;
}

export interface CreateSessionRequest {
  name: string;
  config?: SessionConfig;
}

export interface ListSessionsParams extends PaginationParams {
  status?: SessionStatus;
  search?: string;
}

export interface StartSessionResponse {
  id: string;
  status: string;
  message: string;
}

export interface StopSessionResponse {
  id: string;
  status: string;
  message: string;
}

export interface ForceKillResponse {
  id: string;
  message: string;
}

export interface QRResponse {
  qrCode: string;
  status: string;
}

export interface PairingCodeResponse {
  pairingCode: string;
  status: string;
}

// === Message Types ===
export interface Message {
  id: string;
  sessionId: string;
  chatId: string;
  from: string;
  to: string;
  text?: string;
  type: MessageType;
  direction: Direction;
  timestamp: number;
  status?: MessageStatus;
  quotedMessageId?: string;
  quotedMessage?: Message;
  forwarded?: boolean;
  forwardingScore?: number;
  mediaUrl?: string;
  mediaMimeType?: string;
  mediaSize?: number;
  mediaFilename?: string;
  caption?: string;
  location?: LocationInfo;
  contact?: ContactInfo;
  reaction?: string;
  reactionMessageId?: string;
  contextInfo?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

export type MessageStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed';

export interface LocationInfo {
  latitude: number;
  longitude: number;
  name?: string;
  address?: string;
}

export interface ContactInfo {
  name: string;
  phone: string;
  vcard?: string;
}

export interface SendTextRequest {
  chatId: string;
  text: string;
  quotedMessageId?: string;
  linkPreview?: boolean;
  mentions?: string[];
}

export interface SendTemplateRequest {
  chatId: string;
  templateName: string;
  vars?: Record<string, string>;
  language?: string;
  components?: TemplateComponent[];
  quotedMessageId?: string;
}

export interface TemplateComponent {
  type: string;
  parameters: TemplateParameter[];
}

export interface TemplateParameter {
  type: string;
  text?: string;
  image?: MediaParam;
  video?: MediaParam;
  document?: DocumentParam;
  payload?: string;
}

export interface MediaParam {
  link: string;
  caption?: string;
}

export interface DocumentParam {
  link: string;
  filename: string;
  caption?: string;
}

export interface MediaMessageRequest {
  chatId: string;
  url: string;
  caption?: string;
  quotedMessageId?: string;
  mentions?: string[];
}

export interface DocumentMessageRequest {
  chatId: string;
  url: string;
  filename: string;
  caption?: string;
  quotedMessageId?: string;
}

export interface LocationMessageRequest {
  chatId: string;
  latitude: number;
  longitude: number;
  name?: string;
  address?: string;
  quotedMessageId?: string;
}

export interface ContactMessageRequest {
  chatId: string;
  name: string;
  phone: string;
  vcard?: string;
  quotedMessageId?: string;
}

export interface StickerMessageRequest {
  chatId: string;
  url: string;
  quotedMessageId?: string;
}

export interface ProductMessageRequest {
  chatId: string;
  productId: string;
  catalogId?: string;
  quotedMessageId?: string;
}

export interface CatalogMessageRequest {
  chatId: string;
  catalogId?: string;
  productSections?: ProductSection[];
  quotedMessageId?: string;
}

export interface ProductSection {
  title: string;
  productIds: string[];
}

export interface ReplyMessageRequest {
  chatId: string;
  text: string;
  quotedMessageId: string;
  mentions?: string[];
}

export interface ForwardMessageRequest {
  chatId: string;
  messageId: string;
}

export interface ReactToMessageRequest {
  chatId: string;
  messageId: string;
  emoji: string;
}

export interface DeleteMessageRequest {
  chatId: string;
  messageId: string;
  deleteFor?: 'everyone' | 'sender';
}

export interface BulkMessageItem {
  chatId: string;
  type: 'text' | 'image' | 'video' | 'audio' | 'document' | 'template';
  content: Record<string, unknown>;
}

export interface BulkMessageOptions {
  delayBetweenMessages?: number;
  randomizeDelay?: boolean;
  stopOnError?: boolean;
}

export interface SendBulkRequest {
  messages: BulkMessageItem[];
  options?: BulkMessageOptions;
}

export interface BatchStatusResponse {
  batchId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  total: number;
  sent: number;
  failed: number;
  errors?: BatchError[];
  createdAt: string;
  updatedAt: string;
}

export interface BatchError {
  index: number;
  chatId: string;
  error: string;
}

export interface ChatHistoryParams extends PaginationParams {
  startDate?: string;
  endDate?: string;
}

export interface MessageReactionsResponse {
  messageId: string;
  reactions: MessageReaction[];
}

export interface MessageReaction {
  emoji: string;
  count: number;
  participants: string[];
}

// === Webhook Types ===
export interface Webhook {
  id: string;
  sessionId: string;
  url: string;
  events: string[];
  enabled: boolean;
  description?: string;
  headers?: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWebhookRequest {
  url: string;
  events: string[];
  enabled?: boolean;
  description?: string;
  headers?: Record<string, string>;
}

export interface UpdateWebhookRequest {
  url?: string;
  events?: string[];
  enabled?: boolean;
  description?: string;
  headers?: Record<string, string>;
}

export interface WebhookTestResponse {
  success: boolean;
  statusCode?: number;
  message?: string;
}

export interface DeliveryFailure {
  id: string;
  webhookId: string;
  event: string;
  payload: Record<string, unknown>;
  attempts: number;
  lastAttempt: string;
  error: string;
  nextRetry?: string;
  createdAt: string;
}

export interface ListAllWebhooksParams extends PaginationParams {
  sessionId?: string;
  enabled?: boolean;
}

// === Webhook Event Types ===
export type WebhookEventType =
  | 'message'
  | 'message.ack'
  | 'message.reaction'
  | 'message.delete'
  | 'session.status'
  | 'session.qr'
  | 'group.join'
  | 'group.leave'
  | 'group.update'
  | 'presence.update'
  | 'contact.update'
  | 'call'
  | 'label';

export interface WebhookPayload {
  event: WebhookEventType;
  sessionId: string;
  timestamp: number;
  data: Record<string, unknown>;
}

// === Contact Types ===
export interface Contact {
  id: string;
  sessionId: string;
  number: string;
  name?: string;
  pushName?: string;
  shortName?: string;
  profilePicture?: string;
  about?: string;
  isBusiness?: boolean;
  isGroup?: boolean;
  isMe?: boolean;
  isMyContact?: boolean;
  isWAContact?: boolean;
  labels?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CheckNumberResponse {
  number: string;
  registered: boolean;
  jid?: string;
  name?: string;
  pushName?: string;
}

export interface ProfilePictureResponse {
  profilePicture: string;
}

export interface ResolvePhoneResponse {
  number: string;
  jid: string;
  name?: string;
}

export interface ListContactsParams extends PaginationParams {
  search?: string;
  label?: string;
  isBusiness?: boolean;
}

// === Group Types ===
export interface Group {
  id: string;
  sessionId: string;
  name: string;
  subject: string;
  subjectOwner?: string;
  subjectTime?: number;
  description?: string;
  descriptionOwner?: string;
  descriptionTime?: number;
  participants: GroupParticipant[];
  participantCount: number;
  creation?: number;
  owner?: string;
  inviteCode?: string;
  isReadOnly?: boolean;
  isAnnouncement?: boolean;
  isRestrict?: boolean;
  ephemeralDuration?: number;
  createdAt: string;
  updatedAt: string;
}

export interface GroupParticipant {
  id: string;
  isAdmin: boolean;
  isSuperAdmin?: boolean;
  name?: string;
  pushName?: string;
}

export interface CreateGroupRequest {
  name: string;
  participants: string[];
}

export interface ModifyParticipantsRequest {
  participants: string[];
}

export interface PromoteDemoteRequest {
  participantId: string;
}

export interface ChangeSubjectRequest {
  subject: string;
}

export interface ChangeDescriptionRequest {
  description: string;
}

export interface InviteCodeResponse {
  inviteCode: string;
  groupId: string;
}

export interface ListGroupsParams extends PaginationParams {
  search?: string;
}

// === Label Types ===
export interface Label {
  id: string;
  sessionId: string;
  name: string;
  color?: string;
  predefinedId?: number;
  count?: number;
  createdAt: string;
  updatedAt: string;
}

export interface AddLabelRequest {
  labelId: string;
}

export interface ChatLabelsResponse {
  chatId: string;
  labels: Label[];
}

// === Channel Types ===
export interface Channel {
  id: string;
  sessionId: string;
  name: string;
  type: 'newsletter' | 'broadcast' | 'announcement';
  description?: string;
  subscriberCount?: number;
  messages?: number;
  picture?: string;
  isSubscribed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SubscribeChannelRequest {
  channelId: string;
}

export interface ChannelMessagesParams extends PaginationParams {
  startDate?: string;
}

// === Status Types ===
export interface Status {
  id: string;
  sessionId: string;
  from: string;
  text?: string;
  type: 'text' | 'image' | 'video' | 'audio';
  mediaUrl?: string;
  caption?: string;
  timestamp: number;
  read: boolean;
  viewers?: string[];
  status: 'sent' | 'delivered' | 'read';
  createdAt: string;
}

export interface SendTextStatusRequest {
  text: string;
  backgroundColor?: string;
  font?: number;
}

export interface SendMediaStatusRequest {
  url: string;
  caption?: string;
}

export interface ContactStatusResponse {
  contact: string;
  statuses: Status[];
}

// === Catalog Types ===
export interface CatalogInfo {
  id: string;
  sessionId: string;
  catalogId?: string;
  businessName?: string;
  products: Product[];
  totalProducts: number;
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  price?: string;
  currency?: string;
  imageUrls?: string[];
  availability?: string;
  url?: string;
  retailerId?: string;
  createdAt: string;
  updatedAt: string;
}

// === Template Types ===
export interface Template {
  id: string;
  sessionId: string;
  name: string;
  body: string;
  header?: string;
  footer?: string;
  buttons?: TemplateButton[];
  category?: string;
  language?: string;
  status?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TemplateButton {
  type: 'url' | 'phone' | 'quickReply';
  text: string;
  url?: string;
  phoneNumber?: string;
  id?: string;
}

export interface CreateTemplateRequest {
  name: string;
  body: string;
  header?: string;
  footer?: string;
  buttons?: TemplateButton[];
  category?: string;
  language?: string;
}

export interface UpdateTemplateRequest {
  name?: string;
  body?: string;
  header?: string;
  footer?: string;
  buttons?: TemplateButton[];
  category?: string;
  language?: string;
}

// === Plugin Types ===
export interface Plugin {
  id: string;
  name: string;
  version: string;
  description?: string;
  author?: string;
  enabled: boolean;
  installed: boolean;
  config?: Record<string, unknown>;
  sessions?: string[];
  permissions?: string[];
  homepage?: string;
  license?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InstallPluginRequest {
  name: string;
  source?: string;
  config?: Record<string, unknown>;
  sessions?: string[];
}

export interface InstallPluginFromUrlRequest {
  url: string;
  config?: Record<string, unknown>;
  sessions?: string[];
}

export interface UpdatePluginConfigRequest {
  config: Record<string, unknown>;
}

export interface PluginConfigUI {
  fields: PluginConfigField[];
}

export interface PluginConfigField {
  key: string;
  label: string;
  type: 'text' | 'number' | 'boolean' | 'select' | 'password';
  required?: boolean;
  defaultValue?: unknown;
  options?: { label: string; value: string }[];
  description?: string;
}

export interface PluginSessionConfigRequest {
  config: Record<string, unknown>;
}

export interface SetPluginSessionsRequest {
  sessions: string[];
}

export interface PluginHealthResponse {
  id: string;
  healthy: boolean;
  lastCheck: string;
  message?: string;
  metrics?: Record<string, number>;
}

export interface PluginCatalogEntry {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  homepage?: string;
  license?: string;
}

// === Infrastructure Types ===
export interface InfraStatus {
  status: string;
  version: string;
  uptime: number;
  memory: MemoryInfo;
  cpu: CPUInfo;
  storage: StorageInfo;
  engines: EngineInfo[];
}

export interface MemoryInfo {
  total: number;
  used: number;
  free: number;
  usagePercent: number;
}

export interface CPUInfo {
  cores: number;
  load: number[];
  usagePercent: number;
}

export interface StorageInfo {
  total: number;
  used: number;
  free: number;
  usagePercent: number;
}

export interface EngineInfo {
  name: string;
  version: string;
  running: boolean;
  uptime: number;
}

export interface AvailableEngine {
  name: string;
  version: string;
  description?: string;
}

export interface CurrentEngine {
  name: string;
  version: string;
}

export interface InfraConfig {
  engine?: string;
  logLevel?: string;
  maxFileSize?: number;
  corsOrigins?: string[];
  rateLimit?: RateLimitConfig;
  [key: string]: unknown;
}

export interface RateLimitConfig {
  enabled: boolean;
  maxRequests: number;
  windowMs: number;
}

export interface SaveInfraConfigRequest {
  config: InfraConfig;
}

export interface InfraHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  uptime: number;
  memory: MemoryInfo;
  cpu: CPUInfo;
  storage: StorageInfo;
  lastCheck: string;
}

export interface ExportDataResponse {
  data: Record<string, unknown>;
  exportedAt: string;
  version: string;
}

export interface ImportDataRequest {
  data: Record<string, unknown>;
  overwrite?: boolean;
}

export interface StorageFileCountResponse {
  totalFiles: number;
  totalSize: number;
  buckets: Record<string, { files: number; size: number }>;
}

export interface ExportStorageResponse {
  downloadUrl: string;
  expiresAt: string;
}

export interface ImportStorageRequest {
  url: string;
  overwrite?: boolean;
}

// === Stats Types ===
export interface OverallStats {
  totalSessions: number;
  activeSessions: number;
  totalMessages: number;
  messagesToday: number;
  totalContacts: number;
  totalGroups: number;
  storageUsed: number;
  uptime: number;
}

export interface MessageStats {
  total: number;
  sent: number;
  received: number;
  failed: number;
  byType: Record<string, number>;
  byDay: { date: string; count: number }[];
  byHour: { hour: number; count: number }[];
  period?: string;
}

export interface SessionStats {
  sessionId: string;
  sessionName: string;
  messagesSent: number;
  messagesReceived: number;
  messagesFailed: number;
  contactsCount: number;
  groupsCount: number;
  uptime: number;
  lastActive: string;
  status: SessionStatus;
}

// === Auth / API Key Types ===
export interface ApiKey {
  id: string;
  name: string;
  key: string;
  prefix: string;
  permissions: string[];
  enabled: boolean;
  lastUsed?: string;
  expiresAt?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateApiKeyRequest {
  name: string;
  permissions?: string[];
  expiresAt?: string;
}

export interface UpdateApiKeyRequest {
  name?: string;
  permissions?: string[];
  enabled?: boolean;
  expiresAt?: string;
}

export interface ValidateApiKeyResponse {
  valid: boolean;
  keyId?: string;
  permissions?: string[];
  name?: string;
}

// === Audit Types ===
export interface AuditLog {
  id: string;
  action: string;
  resource: string;
  resourceId?: string;
  actor: string;
  actorType?: string;
  details?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
  timestamp: string;
  createdAt: string;
}

export interface AuditLogsParams extends PaginationParams {
  action?: string;
  resource?: string;
  actor?: string;
  startDate?: string;
  endDate?: string;
}

// === Health Types ===
export interface HealthCheckResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  version: string;
  uptime: number;
  timestamp: string;
  checks: HealthCheck[];
}

export interface HealthCheck {
  name: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  message?: string;
  duration?: number;
}

export interface LivenessResponse {
  status: 'alive';
  timestamp: string;
}

export interface ReadinessResponse {
  status: 'ready' | 'not ready';
  timestamp: string;
  checks: HealthCheck[];
}

// === Settings Types ===
export interface Settings {
  logLevel?: string;
  maxFileSize?: number;
  rateLimit?: RateLimitConfig;
  defaultSessionConfig?: SessionConfig;
  webhookRetryCount?: number;
  webhookRetryDelay?: number;
  pluginsEnabled?: boolean;
  mediaStorage?: string;
  allowedOrigins?: string[];
  [key: string]: unknown;
}

export interface UpdateSettingsRequest {
  settings: Partial<Settings>;
}

// === Typing ===
export interface TypingRequest {
  chatId: string;
  state: 'typing' | 'recording' | 'paused' | 'stopped';
}

// === Chat Types ===
export interface Chat {
  id: string;
  sessionId: string;
  name?: string;
  pushName?: string;
  unreadCount: number;
  lastMessage?: Message;
  lastMessageTime?: number;
  isGroup: boolean;
  isReadOnly?: boolean;
  isArchived?: boolean;
  isPinned?: boolean;
  pinnedAt?: number;
  labels?: string[];
  muteExpiration?: number;
  ephemeralDuration?: number;
  timestamp: number;
}

export interface ListChatsParams extends PaginationParams {
  search?: string;
  unreadOnly?: boolean;
  isGroup?: boolean;
  label?: string;
}

// === Session Stats Overview ===
export interface SessionStatsOverview {
  totalSessions: number;
  connectedSessions: number;
  disconnectedSessions: number;
  errorSessions: number;
  messagesToday: number;
  activeChats: number;
}
