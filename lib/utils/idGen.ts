import { customAlphabet } from 'nanoid';

const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const nanoid = customAlphabet(alphabet, 8);

export const genBizId = () => `BIZ-${nanoid()}`;
export const genUserId = () => `USR-${nanoid()}`;
export const genCallId = () => `CALL-${nanoid()}`;
export const genBatchId = () => `IMP-${nanoid()}`;
export const genNotificationId = () => `NOTIF-${nanoid()}`;
export const genSurveyTypeId = () => `STYP-${nanoid()}`;
export const genSurveyId = () => `SURV-${nanoid()}`;
export const genResponseId = () => `RESP-${nanoid()}`;
export const genPublicSlug = () => nanoid(12);
export const genQuestionId = () => nanoid(6);
export const genClientId = () => `CLI-${nanoid(8)}`;
export const genPurchaseId = () => `PUR-${nanoid(8)}`;
export const genWhatsAppSessionId = () => `WAS-${nanoid(8)}`;
export const genWhatsAppMsgLogId = () => `WML-${nanoid(8)}`;
export const genProductId = () => `PRD-${nanoid(8)}`;
export const genContactNoteId = () => `CNT-${nanoid(8)}`;
export const genSocialPostId = () => `SOC-${nanoid(8)}`;
