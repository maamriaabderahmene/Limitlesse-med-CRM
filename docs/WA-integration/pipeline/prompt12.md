# Prompt 12 — CRM Use Cases & Workflows (15 Flows)

> **Scope:** All 15 CRM-specific business workflows that combine multiple endpoints
> **Depends on:** ALL previous prompts (01-11)
> **Outputs:** 15 workflow implementations + CampaignBuilder + AutoReply + InboundRouter

---

## YOUR TASK

Implement all 15 CRM use cases as complete workflows. Each workflow combines multiple endpoints, has business logic, and must be testable.

---

## USE CASE 1: New Patient Onboarding

**Trigger:** Client record created in CRM
**Flow:**
1. `contacts/check` — verify phone number is on WhatsApp
2. If valid: `messages/send-template` — send welcome template with patient name
3. If invalid: flag client record, log to audit

**Implementation:**
```typescript
// src/lib/workflows/onboarding.ts
export async function onboardNewPatient(clientId: string) {
  const client = await Client.findById(clientId);
  if (!client?.phone) return { success: false, reason: 'no_phone' };
  
  const session = await getSystemSession();
  const check = await ContactsService.check(session.id, client.phone);
  
  if (!check.exists) {
    await Client.findByIdAndUpdate(clientId, { whatsappStatus: 'not_available' });
    return { success: false, reason: 'not_on_whatsapp' };
  }
  
  await MessagesService.sendTemplate(session.id, client.phone, 'new_patient_welcome', {
    patient_name: client.name,
    clinic_name: 'MMPharma',
  });
  
  await Client.findByIdAndUpdate(clientId, { whatsappStatus: 'available' });
  return { success: true };
}
```

---

## USE CASE 2: Order Confirmation

**Trigger:** Order placed
**Template:** "Hi {{patient_name}}, your order #{{order_id}} for {{product_name}} is confirmed. Total: {{total_price}} DZD. Track: {{tracking_link}}"

```typescript
export async function sendOrderConfirmation(orderId: string) {
  const order = await Order.findById(orderId).populate('client');
  const session = await getSystemSession();
  
  await MessagesService.sendTemplate(session.id, order.client.phone, 'order_confirmation', {
    patient_name: order.client.name,
    order_id: order.orderNumber,
    product_name: order.items.map(i => i.productName).join(', '),
    total_price: order.total.toString(),
    tracking_link: `https://mmparapharma-erp.vercel.app/orders/${orderId}`,
  });
}
```

---

## USE CASE 3: Appointment Reminder

**Trigger:** 24 hours before appointment
**Template:** "Reminder: Your appointment with Dr. {{doctor_name}} is on {{appointment_date}} at {{appointment_time}}. Location: {{clinic_address}}. Reply CONFIRM to confirm or RESCHEDULE to change."

```typescript
export async function sendAppointmentReminder(appointmentId: string) {
  const appt = await Appointment.findById(appointmentId).populate('client doctor');
  const session = await getSystemSession();
  
  await MessagesService.sendTemplate(session.id, appt.client.phone, 'appointment_reminder', {
    doctor_name: appt.doctor.name,
    appointment_date: formatDate(appt.date),
    appointment_time: formatTime(appt.time),
    clinic_address: appt.location,
  });
}
```

---

## USE CASE 4: Prescription Refill

**Trigger:** Prescription expiry approaching
**Flow:**
1. Query prescriptions expiring within 7 days
2. For each: `messages/send-document` with prescription PDF
3. Follow-up template: "Your prescription for {{medication}} expires on {{expiry_date}}. Tap to refill."

---

## USE CASE 5: Pharmacy Locator

**Trigger:** Client requests nearest pharmacy
**Flow:**
1. Receive location request via webhook
2. Find nearest pharmacy from CRM
3. `messages/send-location` with pharmacy coordinates
4. Follow-up text with pharmacy hours

---

## USE CASE 6: Bulk Campaign

**Trigger:** Marketing campaign launch
**Flow:**
1. Select audience (filtered client list)
2. Select template + define variables
3. Preview with 3 sample recipients
4. `messages/send-bulk` with 2s delay between messages
5. Track progress via batch status API
6. Display results: sent, delivered, failed counts

**CampaignBuilder Component:**

**File:** `src/components/whatsapp/CampaignBuilder.tsx`

```typescript
interface Props {
  templates: WhatsAppTemplate[];
  audience: Client[];
}

export function CampaignBuilder({ templates, audience }: Props) {
  const [step, setStep] = useState<'audience' | 'template' | 'vars' | 'preview' | 'send'>('audience');
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [vars, setVars] = useState<Record<string, string>>({});
  const [selectedAudience, setSelectedAudience] = useState<string[]>([]);
  const [delayMs, setDelayMs] = useState(2000);
  
  const template = templates.find(t => t.id === selectedTemplate);
  const requiredVars = template ? extractTemplateVars(template.body) : [];
  
  const { preview, isPreviewing } = useCampaignPreview({
    templateId: selectedTemplate,
    vars,
    sampleRecipients: audience.slice(0, 3),
  });
  
  const sendMutation = useSendBulkMutation();
  
  return (
    <Stepper activeStep={step}>
      <Step title="Audience">
        <AudienceSelector
          audience={audience}
          selected={selectedAudience}
          onChange={setSelectedAudience}
        />
      </Step>
      <Step title="Template">
        <TemplateSelector
          templates={templates}
          selected={selectedTemplate}
          onChange={setSelectedTemplate}
        />
      </Step>
      <Step title="Variables">
        <VariableForm
          variables={requiredVars}
          values={vars}
          onChange={setVars}
        />
      </Step>
      <Step title="Preview">
        <CampaignPreview
          previews={preview}
          isLoading={isPreviewing}
        />
      </Step>
      <Step title="Send">
        <CampaignSend
          recipientCount={selectedAudience.length}
          delayMs={delayMs}
          onDelayChange={setDelayMs}
          onSend={() => sendMutation.mutate({
            to: selectedAudience,
            templateName: template!.name,
            vars,
            delayMs,
          })}
          isSending={sendMutation.isPending}
          progress={sendMutation.data}
        />
      </Step>
    </Stepper>
  );
}
```

---

## USE CASE 7: Number Verification

**Trigger:** Before any bulk send or campaign
**Flow:**
1. Take list of phone numbers
2. For each: `contacts/check`
3. Split into valid[] and invalid[]
4. Cache results for 24 hours
5. Export valid numbers for campaign targeting

```typescript
export async function verifyNumbers(phoneNumbers: string[]): Promise<{
  valid: Array<{ number: string; name: string }>;
  invalid: string[];
}> {
  const session = await getSystemSession();
  const valid: Array<{ number: string; name: string }> = [];
  const invalid: string[] = [];
  
  for (const number of phoneNumbers) {
    const sanitized = number.replace(/\D/g, '');
    try {
      const result = await ContactsService.check(session.id, sanitized);
      valid.push({ number: sanitized, name: result.name || 'Unknown' });
    } catch {
      invalid.push(sanitized);
    }
    // Rate limit: 100ms between checks
    await new Promise(r => setTimeout(r, 100));
  }
  
  return { valid, invalid };
}
```

---

## USE CASE 8: Group Support Desk

**Trigger:** Support team needs group chat with patient
**Flow:**
1. `groups/create` — create group with support agents + patient
2. `groups/participants/promote` — promote lead agent to admin
3. Set group subject to "Support: [Patient Name]"
4. Pin welcome message with support hours

---

## USE CASE 9: Status Marketing

**Trigger:** Weekly promotional campaign
**Flow:**
1. Upload promotional image to Cloudinary
2. `status/send-image` with caption: "This week's special: {{discount}}% off {{product}}! Valid until {{expiry_date}}."
3. Schedule recurring status updates
4. Track views (if API supports)

---

## USE CASE 10: Audit & Compliance

**Trigger:** Monthly compliance review
**Flow:**
1. `GET /api/audit?from=START&to=END`
2. Filter by action type
3. Display in sortable table with filters
4. Export to CSV/PDF
5. Re-send button for failed messages

---

## USE CASE 11: API Key Rotation

**Trigger:** Quarterly security review
**Flow:**
1. `POST /api/auth/api-keys` — create new key
2. Update CRM env var
3. `POST /api/auth/api-keys/:id/revoke` — revoke old key
4. Verify with `POST /api/auth/validate`

---

## USE CASE 12: Session Auto-Reconnect

**Trigger:** Webhook receives `session.disconnected` event
**Flow:**
1. Receive webhook event
2. Wait 5 seconds (transient disconnect?)
3. `GET /api/sessions/:id` — check status
4. If still disconnected: `POST /api/sessions/:id/start`
5. Log auto-reconnect to audit
6. If reconnect fails after 3 attempts, alert admin

```typescript
// src/lib/workflows/autoReconnect.ts
export async function handleSessionDisconnected(sessionId: string, attempt = 1) {
  await new Promise(r => setTimeout(r, 5000));
  
  try {
    const session = await SessionService.get(sessionId);
    if (session.status === 'READY') return { success: true, auto: false };
    
    await SessionService.start(sessionId);
    logAudit('session.auto_reconnect', { sessionId, attempt });
    return { success: true, auto: true };
  } catch (err) {
    if (attempt < 3) {
      return handleSessionDisconnected(sessionId, attempt + 1);
    }
    logAudit('session.auto_reconnect_failed', { sessionId, attempts: 3 });
    await alertAdmin(`Session ${sessionId} failed to reconnect after 3 attempts`);
    return { success: false };
  }
}
```

---

## USE CASE 13: Profile Picture Sync

**Trigger:** Nightly cron job or manual sync
**Flow:**
1. Query all WhatsApp contacts from local DB
2. For each: `GET /contacts/:id/profile-picture`
3. Upload to S3 with key: `profiles/{sessionId}/{contactId}.jpg`
4. Update local DB with S3 URL + timestamp
5. Cache for 24 hours, skip if recently updated

---

## USE CASE 14: GDPR Purge

**Trigger:** Patient requests data deletion
**Flow:**
1. `POST /chats/delete` — delete all WhatsApp chats with patient
2. Delete all messages from `WhatsAppMessage` collection where `chatId` matches patient phone
3. Delete conversation record
4. Delete contact record
5. Soft-delete or anonymize client record in CRM
6. Log purge action to audit

---

## USE CASE 15: Inbound Message Routing

**Trigger:** Webhook receives `message.received` event
**Flow:**
1. Verify webhook signature (HMAC-SHA256)
2. Deduplicate with `messageId` unique index
3. Extract sender phone from payload
4. If `@lid` or `@c.us` suffix, normalize:
   - Strip `@lid` (business account suffix)
   - Strip `@c.us` (consumer account suffix)
   - Extract bare phone number for CRM lookup
5. Look up client/business by normalized phone
6. Route to appropriate queue:
   - Known client -> Agent assigned to client
   - Unknown number -> "Unassigned" queue
   - After-hours -> Auto-reply with business hours
7. Persist message to `WhatsAppMessage` collection
8. Update `WhatsAppConversation` (unread count + last message)
9. Update conversation list in real-time (SSE broadcast)

```typescript
// src/lib/workflows/inboundRouting.ts
export async function routeInboundMessage(payload: WebhookPayload) {
  // 1. Verify signature
  const isValid = verifyWebhookSignature(payload);
  if (!isValid) throw new Error('Invalid webhook signature');
  
  // 2. Deduplicate
  const isDup = await isDuplicateEvent(payload.messageId, payload.eventType);
  if (isDup) return { handled: false, reason: 'duplicate' };
  
  // 3. Normalize phone
  const normalizedPhone = normalizePhoneNumber(payload.from);
  
  // 4. Look up contact
  const client = await Client.findOne({ phone: normalizedPhone });
  const business = await Business.findOne({ phone: normalizedPhone });
  
  // 5. Determine routing
  let assignedTo = null;
  let context = 'unassigned';
  
  if (client) {
    assignedTo = client.ownerId;
    context = 'client';
  } else if (business) {
    assignedTo = business.assignedTo;
    context = 'business';
  }
  
  // 6. Check business hours
  const isBusinessHours = checkBusinessHours();
  if (!isBusinessHours && !assignedTo) {
    await sendAutoReply(normalizedPhone, 'after_hours');
  }
  
  // 7. Persist
  await WhatsAppMessage.create({
    openwaMessageId: payload.messageId,
    sessionId: payload.sessionId,
    chatId: normalizedPhone,
    fromMe: false,
    body: payload.body,
    type: payload.type,
    mediaUrl: payload.mediaUrl,
    timestamp: new Date(payload.timestamp),
    direction: 'inbound',
    status: 'received',
    context,
    assignedTo,
  });
  
  // 8. Update conversation
  await WhatsAppConversation.findOneAndUpdate(
    { sessionId: payload.sessionId, chatId: normalizedPhone },
    {
      lastMessage: payload.body,
      lastMessageAt: new Date(),
      $inc: { unreadCount: 1 },
      contactName: client?.name || business?.name || normalizedPhone,
    },
    { upsert: true }
  );
  
  // 9. Real-time broadcast
  await broadcastToChannel(`agent:${assignedTo || 'unassigned'}`, {
    type: 'new_message',
    messageId: payload.messageId,
    chatId: normalizedPhone,
  });
  
  return { handled: true, assignedTo, context };
}
```

---

## VERIFICATION

1. All 15 use cases have implementation code
2. Each use case has a test that verifies the workflow
3. Campaign builder has 5-step wizard (audience -> template -> variables -> preview -> send)
4. Auto-reply triggers outside business hours
5. Inbound routing correctly normalizes `@lid` and `@c.us` suffixes
6. Session auto-reconnect retries 3 times before alerting
7. GDPR purge removes all traces from both OpenWA and local DB
8. Audit logging covers every workflow action
9. `npx tsc --noEmit` passes

---

## STOP CONDITION

All 15 use cases have working implementations. Inbound routing correctly handles and stores messages. Campaign builder supports full 5-step flow.
