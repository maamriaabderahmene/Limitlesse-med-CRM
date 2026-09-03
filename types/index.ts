// ============================================================
// LimitlesseMed CRM — Shared TypeScript Types & Interfaces
// ============================================================

export enum Role {
  ADMIN = 'ADMIN',
  CC = 'CC',
  COMMERCIAL = 'COMMERCIAL',
}

export enum BusinessStatus {
  UNTREATED = 'UNTREATED',
  IN_PROGRESS = 'IN_PROGRESS',
  TREATED = 'TREATED',
  CLIENT = 'CLIENT',
  ARCHIVED = 'ARCHIVED',
}

export enum NoResponseReason {
  OUT_OF_COVERAGE = 'OUT_OF_COVERAGE',
  NOT_RESPONDING = 'NOT_RESPONDING',
  HUNG_UP = 'HUNG_UP',
  OTHER = 'OTHER',
}

export enum BusinessExistence {
  EXISTS = 'EXISTS',
  WRONG_NUMBER = 'WRONG_NUMBER',
  WRONG_BUSINESS = 'WRONG_BUSINESS',
}

export enum ActivityMatch {
  SAME_ACTIVITY = 'SAME_ACTIVITY',
  DIFFERENT_ACTIVITY = 'DIFFERENT_ACTIVITY',
}

export enum WhatsAppSessionStatus {
  STOPPED = 'stopped',
  STARTING = 'starting',
  CONNECTED = 'connected',
  DISCONNECTED = 'disconnected',
  ERROR = 'error',
}

export enum WhatsAppMessageStatus {
  PENDING = 'pending',
  SENT = 'sent',
  DELIVERED = 'delivered',
  READ = 'read',
  FAILED = 'failed',
}

export enum QueueMessageStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  SENT = 'SENT',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export enum HistoryMessageStatus {
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export enum ContactType {
  CLIENT = 'CLIENT',
  BUSINESS = 'BUSINESS',
}

export interface IAgentWhatsAppSession {
  _id: string;
  agentId: string;
  openwaSessionId: string;
  name: string;
  phoneNumber: string | null;
  pushName: string | null;
  status: WhatsAppSessionStatus;
  qrCode: string | null;
  connectedAt: Date | null;
  lastActiveAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IWhatsAppMessageLog {
  _id: string;
  agentId: string;
  sessionId: string;
  recipientType: 'client' | 'business' | 'bulk';
  recipientId: string;
  recipientPhone: string;
  templateId: string | null;
  templateName: string | null;
  messageBody: string;
  status: WhatsAppMessageStatus;
  openwaMessageId: string | null;
  batchId: string | null;
  errorMessage: string | null;
  sentAt: Date | null;
  createdAt: Date;
}

export interface IWhatsAppConversation {
  _id: string;
  sessionId: string;
  chatId: string;
  name: string;
  pushName: string | null;
  lastMessage: {
    text: string;
    timestamp: Date;
    fromMe: boolean;
  } | null;
  unreadCount: number;
  status: 'active' | 'archived';
  lastActivityAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IWhatsAppMessage {
  _id: string;
  conversationId: string;
  sessionId: string;
  chatId: string;
  fromMe: boolean;
  body: string;
  messageType: 'text' | 'image' | 'video' | 'document' | 'audio' | 'sticker' | 'location';
  mediaUrl: string | null;
  mediaCaption: string | null;
  mediaMimeType: string | null;
  fileName: string | null;
  quotedMessageId: string | null;
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed';
  openwaMessageId: string | null;
  timestamp: Date;
  createdAt: Date;
}

export enum AuditAction {
  IMPORT = 'IMPORT',
  ASSIGN = 'ASSIGN',
  CALL_LOG = 'CALL_LOG',
  COMMENT_CREATE = 'COMMENT_CREATE',
  NOTE_CREATE = 'NOTE_CREATE',
  NOTE_UPDATE = 'NOTE_UPDATE',
  NOTE_DELETE = 'NOTE_DELETE',
  USER_CREATE = 'USER_CREATE',
  USER_UPDATE = 'USER_UPDATE',
  USER_DEACTIVATE = 'USER_DEACTIVATE',
  EXPORT = 'EXPORT',
  SESSION_START = 'SESSION_START',
  SESSION_END = 'SESSION_END',
  LOGIN = 'LOGIN',
  PRESENCE_TOGGLE = 'PRESENCE_TOGGLE',
  SURVEY_TYPE_CREATE = 'SURVEY_TYPE_CREATE',
  SURVEY_TYPE_UPDATE = 'SURVEY_TYPE_UPDATE',
  SURVEY_TYPE_DELETE = 'SURVEY_TYPE_DELETE',
  SURVEY_CREATE = 'SURVEY_CREATE',
  SURVEY_RESPONSE_SUBMIT = 'SURVEY_RESPONSE_SUBMIT',
  CLIENT_CREATE = 'CLIENT_CREATE',
  CLIENT_UPDATE = 'CLIENT_UPDATE',
  PURCHASE_ADD = 'PURCHASE_ADD',
  PURCHASE_DELETE = 'PURCHASE_DELETE',
  BUSINESS_PROMOTED_TO_CLIENT = 'BUSINESS_PROMOTED_TO_CLIENT',
  WHATSAPP_SESSION_START = 'WHATSAPP_SESSION_START',
  WHATSAPP_SESSION_STOP = 'WHATSAPP_SESSION_STOP',
  WHATSAPP_SESSION_DELETE = 'WHATSAPP_SESSION_DELETE',
  WHATSAPP_MESSAGE_SEND = 'WHATSAPP_MESSAGE_SEND',
}

export enum TargetType {
  BUSINESS = 'BUSINESS',
  USER = 'USER',
  SESSION = 'SESSION',
  IMPORT_BATCH = 'IMPORT_BATCH',
  CALL_LOG = 'CALL_LOG',
  COMMENT = 'COMMENT',
  NOTE = 'NOTE',
  ASSIGNMENT = 'ASSIGNMENT',
  NOTIFICATION = 'NOTIFICATION',
  SURVEY_TYPE = 'SURVEY_TYPE',
  SURVEY = 'SURVEY',
  SURVEY_RESPONSE = 'SURVEY_RESPONSE',
  CLIENT = 'CLIENT',
  PURCHASE = 'PURCHASE',
  WHATSAPP_SESSION = 'WHATSAPP_SESSION',
  WHATSAPP_MESSAGE = 'WHATSAPP_MESSAGE',
  WHATSAPP_CONVERSATION = 'WHATSAPP_CONVERSATION',
}

export enum NotificationType {
  TASK_ASSIGNED = 'TASK_ASSIGNED',
  STATUS_CHANGED = 'STATUS_CHANGED',
  CLIENT_ASSIGNED = 'CLIENT_ASSIGNED',
  AUTO_ABSENT = 'AUTO_ABSENT',
  COMMENT_ADDED = 'COMMENT_ADDED',
  NOTE_ADDED = 'NOTE_ADDED',
  SYSTEM_ALERT = 'SYSTEM_ALERT',
  IMPORT_COMPLETE = 'IMPORT_COMPLETE',
  SESSION_EXPIRED = 'SESSION_EXPIRED',
  ASSIGNED = 'ASSIGNED',
  SESSION_AUTO_ENDED = 'SESSION_AUTO_ENDED',
  CALL_LOG_SUBMITTED = 'CALL_LOG_SUBMITTED',
  USER_DEACTIVATED = 'USER_DEACTIVATED',
}

export enum QuestionType {
  SHORT_TEXT = 'SHORT_TEXT',
  LONG_TEXT = 'LONG_TEXT',
  SINGLE_CHOICE = 'SINGLE_CHOICE',
  MULTIPLE_CHOICE = 'MULTIPLE_CHOICE',
  RATING = 'RATING',
  BOOLEAN = 'BOOLEAN',
  DATE = 'DATE',
  NUMBER = 'NUMBER',
  PHONE = 'PHONE',
}

export enum SurveyStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  CLOSED = 'CLOSED',
  EXPIRED = 'EXPIRED',
}

export enum SocialPostStatus {
  DRAFT = 'DRAFT',
  IN_REVIEW = 'IN_REVIEW',
  PUBLISHED = 'PUBLISHED',
}

// ---------- Sub-Schemas ----------

export interface TreatmentStatus {
  didRespond?: boolean | null;
  noResponseReason?: NoResponseReason | null;
  businessExistence?: BusinessExistence | null;
  activityMatch?: ActivityMatch | null;
  interest?: string | null;
  leadScore?: number | null;
}

export interface CallOutcome {
  didRespond: boolean;
  noResponseReason?: NoResponseReason | null;
  otherReasonNote?: string | null;
  businessExistence?: BusinessExistence | null;
  wrongNote?: string | null;
  activityMatch?: ActivityMatch | null;
  interest?: string | null;
  leadScore?: number | null;
  note?: string | null;
}

export interface ImportError {
  row: number;
  field: string;
  message: string;
}

// ---------- Document Interfaces ----------

export interface IUser {
  _id: string;
  userId: string;
  username: string;
  email: string;
  password: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  wilayaScope: string[];
  isPresent: boolean;
  currentSessionId: string | null;
  lastActionAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IBusiness {
  _id: string;
  bizId: string;
  businessName: string;
  phoneNumbers: string[];
  wilayaCode: string;
  district: string;
  fullAddress: string;
  categories: string[];
  googleRating: number | null;
  status: BusinessStatus;
  treatmentStatus: TreatmentStatus;
  assignedTo: string | null;
  assignedRole: Role.CC | Role.COMMERCIAL | null;
  assignedAt: Date | null;
  assignedBy: string | null;
  treatedAt: Date | null;
  leadScore: number | null;
  lastCallAt: Date | null;
  importBatchId: string;
  whatsappStatus: 'verified' | 'none' | 'unknown';
  whatsappVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICallLog {
  _id: string;
  callId: string;
  businessId: string;
  calledBy: string;
  sessionId: string;
  outcome: CallOutcome;
  createdAt: Date;
}

export interface IComment {
  _id: string;
  businessId: string;
  authorId: string;
  text: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface INote {
  _id: string;
  businessId: string;
  authorId: string;
  title: string;
  body: string;
  color: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAssignment {
  _id: string;
  businessIds: string[];
  assignedTo: string;
  assignedRole: Role.CC | Role.COMMERCIAL;
  assignedBy: string;
  createdAt: Date;
}

export interface IAuditLog {
  _id: string;
  actorId: string;
  action: AuditAction;
  targetType: TargetType;
  targetId: string;
  payload: Record<string, unknown>;
  ip: string;
  createdAt: Date;
}

export interface ISession {
  _id: string;
  userId: string;
  startedAt: Date;
  endedAt: Date | null;
  autoEnded: boolean;
  callsLogged: number;
  recordsTreated: string[];
  lastActionAt: Date;
  isPresent: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IImportBatch {
  _id: string;
  batchId: string;
  fileName: string;
  wilayaCode: string;
  uploadedBy: string;
  totalRows: number;
  imported: number;
  skipped: number;
  duplicates: number;
  importErrors: ImportError[];
  createdAt: Date;
}

export interface INotification {
  _id: string;
  notificationId: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  read: boolean;
  link?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface IPushSubscription {
  _id: string;
  userId: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  createdAt: Date;
  updatedAt: Date;
}

// ---------- Survey & Client Interfaces ----------

export interface SurveyQuestion {
  questionId: string;
  label: string;
  type: QuestionType;
  required: boolean;
  order: number;
  options?: string[];
  minValue?: number;
  maxValue?: number;
  step?: { stepNumber: number; stepTitle: string };
}

export interface SurveyType {
  _id: string;
  surveyTypeId: string;
  title: string;
  description: string;
  questions: SurveyQuestion[];
  steps: { stepNumber: number; stepTitle: string }[];
  isActive: boolean;
  createdAt: string;
}

export interface Survey {
  _id: string;
  surveyId: string;
  surveyTypeId: string;
  surveyType?: SurveyType;
  clientId: string;
  client?: Client;
  createdBy: string;
  publicSlug: string;
  publicUrl?: string;
  expiresAt: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'EXPIRED';
  responsesCount: number;
  publishedAt: string | null;
  closedAt: string | null;
}

export interface PurchaseItem {
  productId: string;
  productName: string;
  variationGroup: string;
  variationValue: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface Purchase {
  purchaseId: string;
  items: PurchaseItem[];
  totalAmount: number;
  currency: string;
  date: string;
  recordedBy?: string;
}

export interface Client {
  _id: string;
  clientId: string;
  fullName: string;
  email: string;
  phoneNumbers: string[];
  wilayaCode: string;
  address: string;
  companyName: string;
  notes: string;
  businessId: string | null;
  assignedTo: string | null;
  ownerId: string | null;
  createdBy: string | null;
  purchases: Purchase[];
  totalPurchaseAmount: number;
  isActive: boolean;
  whatsappStatus: 'verified' | 'none' | 'unknown';
  whatsappVerifiedAt: string | null;
  createdAt: string;
}

export interface VariationOption {
  value: string;
  sku: string;
  price: number;
  stock: number;
  barcode: string;
  image: string;
}

export interface VariationGroup {
  name: string;
  options: VariationOption[];
}

export interface Product {
  _id: string;
  productId: string;
  name: string;
  description: string;
  category: string;
  brand: string;
  images: string[];
  isActive: boolean;
  variationGroups: VariationGroup[];
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

// ---------- Social Media ----------

export interface SocialPostVersion {
  versionNumber: number;
  caption: string;
  images: string[];
  status: SocialPostStatus;
  submittedAt: string | null;
  reviewedBy: string | null;
  reviewNote: string | null;
  publishedAt: string | null;
  facebookUrl: string | null;
  facebookPostId: string | null;
  createdAt: string;
}

export interface SocialPost {
  _id: string;
  postId: string;
  title: string | null;
  createdBy: string;
  author?: {
    _id: string;
    fullName: string;
    email: string;
  };
  versions: SocialPostVersion[];
  createdAt: string;
  updatedAt: string;
}

export const latestVersion = (post: SocialPost): SocialPostVersion =>
  post.versions[post.versions.length - 1];

export const postStatus = (post: SocialPost): SocialPostStatus =>
  latestVersion(post).status;

export interface SocialPostComment {
  _id: string;
  postId: string;
  authorId: string;
  author?: {
    _id: string;
    fullName: string;
    email: string;
  };
  text: string;
  createdAt: string;
  updatedAt: string;
}

// ---------- API Response Types ----------

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
