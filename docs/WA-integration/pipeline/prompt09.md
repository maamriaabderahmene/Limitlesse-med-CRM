# Prompt 09 — CRM Frontend: Sidebar, SignIn & Templates Pages

> **Scope:** WhatsApp sidebar section in the main ERP sidebar, session management page, template management page
> **Depends on:** Prompt 02 (Sessions), Prompt 07 (Templates)
> **Outputs:** Sidebar component + SignIn page + Templates page

---

## YOUR TASK

Build the frontend UI for the WhatsApp sidebar section and its first two tabs: SignIn and Templates. This is what CRM agents see and interact with.

---

## 1. SIDEBAR SECTION

### File: `src/components/layout/Sidebar.tsx` or `src/components/layout/WhatsAppSidebar.tsx`

Add a "WhatsApp" section to the main ERP sidebar with these items:

```
WhatsApp
├── Sign In              → /whatsapp/signin
├── Templates            → /whatsapp/templates
├── Clients              → /whatsapp/clients
├── Businesses           → /whatsapp/businesses
├── Conversations        → /whatsapp/conversations
├── Campaigns            → /whatsapp/campaigns
└── Admin (admin only)   → /whatsapp/admin
```

Requirements:
- Section is collapsible (like other ERP sections)
- Each item has an icon (Lucide icons)
- Active item is highlighted based on current route
- "WhatsApp" section shows a connection indicator dot (green=connected, red=disconnected)
- Only visible to users with WhatsApp permission

### Session Indicator Hook

```typescript
// src/hooks/useWhatsAppSidebarStatus.ts
export function useWhatsAppSidebarStatus() {
  const { status } = useWhatsAppEligibility();
  return {
    isConnected: status === 'connected',
    statusColor: status === 'connected' ? 'green' : status === 'error' ? 'red' : 'gray',
  };
}
```

---

## 2. SIGNIN PAGE

### File: `src/app/(dashboard)/whatsapp/signin/page.tsx`

Create the session management page at `/whatsapp/signin`. This is the first page agents see.

#### State Machine (6 states):

```
┌─────────────────────────────────────────────────────────────┐
│  NO SESSION  │  STARTING  │  QR_READY  │  PAIRING_CODE  │  │
│              │            │            │    READY       │  │
│  ┌────────┐  │ ┌────────┐ │ ┌────────┐ │  ┌────────┐   │  │
│  │[Create │  │ │Polling │ │ │QR Code │ │  │ 6-digit │   │  │
│  │Session]│  │ │dots   │ │ │Display │ │  │  Code   │   │  │
│  └────────┘  │ └────────┘ │ └────────┘ │  └────────┘   │  │
│              │            │            │               │  │
├──────────────┼────────────┼────────────┼───────────────┤  │
│  CONNECTED   │  STOPPED   │  ERROR                      │  │
│              │            │                             │  │
│  Green badge │ Gray badge │ Red badge                   │  │
│  Phone num   │ [Start]    │ Error message               │  │
│  [Pause]     │ [Delete]   │ [Retry]                     │  │
│  [Delete]    │            │                             │  │
└──────────────┴────────────┴─────────────────────────────┘  │
```

#### Components:

**SessionControlPanel** (`src/components/whatsapp/SessionControlPanel.tsx`):
```typescript
interface Props {
  status: SessionState;
  onCreate: () => void;
  onStart: () => void;
  onPause: () => void;
  onDelete: () => void;
  onRetry: () => void;
}
```
- Status badge with color (green/yellow/red/gray)
- Action buttons based on current state
- Loading states on all buttons
- Confirmation dialog before delete

**QRCodeDisplay** (`src/components/whatsapp/QRCodeDisplay.tsx`):
```typescript
interface Props {
  qrCode: string; // base64 data URL
  isLoading: boolean;
  onRefresh: () => void;
}
```
- Renders QR code as `<img src={qrCode} />`
- Auto-refreshes every 3 seconds while in STARTING state
- Shows countdown timer until next refresh
- Instructions: "1. Open WhatsApp on your phone 2. Tap Menu > Linked Devices 3. Scan the QR code"

**PairingCodeDisplay** (`src/components/whatsapp/PairingCodeDisplay.tsx`):
```typescript
interface Props {
  pairingCode: string;
  phoneNumber: string;
}
```
- Large 6-digit code display
- Instructions: "Enter this code in WhatsApp > Linked Devices > Link with phone number"

#### Page Logic:

```typescript
export default function WhatsAppSignInPage() {
  const { session, isLoading, startSession, pauseSession, deleteSession } = useAgentSession();
  
  if (isLoading) return <SkeletonSessionCard />;
  
  return (
    <div className="max-w-lg mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">WhatsApp Connection</h1>
      
      {!session?.openwaSessionId && (
        <EmptyState 
          title="No WhatsApp Session" 
          description="Create a session to start sending messages"
          action={<Button onClick={startSession}>Create Session</Button>}
        />
      )}
      
      {session?.status === 'STARTING' && <StartingState session={session} />}
      {session?.status === 'QR_READY' && <QRCodeState qrCode={session.qrCode} />}
      {session?.status === 'READY' && <ConnectedState session={session} />}
      {session?.status === 'DISCONNECTED' && <StoppedState onStart={startSession} onDelete={deleteSession} />}
      {session?.status === 'ERROR' && <ErrorState error={session.lastError} onRetry={startSession} />}
    </div>
  );
}
```

---

## 3. TEMPLATES PAGE

### File: `src/app/(dashboard)/whatsapp/templates/page.tsx`

Create the template management page at `/whatsapp/templates`.

#### Layout:
- Header: "Message Templates" + "New Template" button
- Table of templates with columns: Name, Category, Variables, Usage Count, Actions
- Search/filter bar
- Empty state when no templates

#### Table Columns:
| Column | Description |
|--------|-------------|
| Name | Template name + category badge |
| Body | Truncated preview of template body |
| Variables | Count of `{{var}}` variables |
| Category | MARKETING / UTILITY / AUTHENTICATION badge |
| Usage | Number of times sent |
| Actions | Edit, Test, Delete buttons |

#### Create/Edit Modal:
- **Name** input (required)
- **Body** textarea with `{{var}}` syntax highlighting
- **Header** optional input
- **Footer** optional input
- **Category** select (MARKETING / UTILITY / AUTHENTICATION)
- **Variable detection** — auto-extract `{{var}}` from body, show as tags
- **Preview** panel — live preview with sample data inputs

#### Components:

**TemplateEditor** (`src/components/whatsapp/TemplateEditor.tsx`):
- Textarea with `{{var}}` regex highlighting (wrap in `<span className="text-blue-600 bg-blue-50">`)
- Auto-variable extraction on body change
- Variable input grid for preview
- Live preview panel
- Character count

**TemplateCard** (`src/components/whatsapp/TemplateCard.tsx`):
- Compact card view for template
- Shows name, body preview, variable count
- Quick actions (Send, Edit, Delete)

**TemplateSendModal** (`src/components/whatsapp/TemplateSendModal.tsx`):
- Select template
- Fill in variables (auto-populated from template)
- Recipient input (phone number or contact search)
- Preview interpolated message
- Send button with confirmation

#### TanStack Query Integration:

```typescript
export default function TemplatesPage() {
  const { session } = useAgentSession();
  const { templates, isLoading, createTemplate, deleteTemplate } = useTemplates(session?.openwaSessionId);
  
  return (
    <div className="p-6">
      <PageHeader title="Message Templates" action={<NewTemplateButton />} />
      
      {isLoading ? <TemplatesSkeleton /> :
       templates.length === 0 ? <TemplatesEmptyState /> :
       <TemplatesTable templates={templates} onDelete={deleteTemplate} />}
    </div>
  );
}
```

---

## VERIFICATION

1. Sidebar WhatsApp section renders with all navigation items
2. Each sidebar item navigates to correct route
3. Session indicator dot reflects actual connection status
4. SignIn page renders all 6 states correctly
5. QR code auto-refreshes every 3 seconds
6. Templates page displays table with all columns
7. Template editor highlights `{{var}}` syntax
8. Variable detection auto-extracts from template body
9. Preview panel shows interpolated result
10. `npm run build` compiles without errors

---

## STOP CONDITION

All UI components render correctly. SignIn page handles full session lifecycle. Templates page supports full CRUD. Navigation between sidebar items works.
