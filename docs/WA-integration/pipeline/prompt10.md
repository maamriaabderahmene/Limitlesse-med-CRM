# Prompt 10 — CRM Frontend: Clients, Businesses, Status & Send Modal

> **Scope:** WhatsApp clients table, businesses table, status column with debounced checking, send template modal
> **Depends on:** Prompt 05 (Contacts), Prompt 09 (Sidebar)
> **Outputs:** Clients page + Businesses page + WhatsAppStatusCell + SendTemplateModal

---

## YOUR TASK

Build the Clients and Businesses pages that integrate WhatsApp capabilities into the existing CRM client/business management. These pages show which contacts are on WhatsApp and allow sending messages directly.

---

## 1. WHATSAPP CLIENTS PAGE

### File: `src/app/(dashboard)/whatsapp/clients/page.tsx`

Create a dedicated WhatsApp clients page showing all clients with their WhatsApp status.

#### Table Columns:
| Column | Description |
|--------|-------------|
| Name | Client name |
| Phone | Phone number |
| WhatsApp Status | Green check / Red X / Loading spinner (see WhatsAppStatusCell) |
| Last Message | Date of last WhatsApp interaction |
| Actions | Send Message, View History buttons |

#### Features:
- **Search** by name or phone
- **Filter** by WhatsApp status (On WhatsApp / Not on WhatsApp / Unknown)
- **Bulk check** button — checks all visible numbers
- **Export** valid WhatsApp numbers to CSV

### WhatsAppStatusCell Component

**File:** `src/components/whatsapp/WhatsAppStatusCell.tsx`

```typescript
interface Props {
  phoneNumber: string;
  clientId?: string;
  onStatusChange?: (isOnWhatsApp: boolean) => void;
}
```

Implementation:
```typescript
const DEBOUNCE_MS = 300; // 300ms after mount
const CACHE_TTL_MS = 3600000; // 1 hour cache

export function WhatsAppStatusCell({ phoneNumber, clientId, onStatusChange }: Props) {
  const [status, setStatus] = useState<'unknown' | 'loading' | 'yes' | 'no'>('unknown');
  const timeoutRef = useRef<NodeJS.Timeout>();
  
  useEffect(() => {
    // Check cache first
    const cached = getCachedStatus(phoneNumber);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      setStatus(cached.isOnWhatsApp ? 'yes' : 'no');
      onStatusChange?.(cached.isOnWhatsApp);
      return;
    }
    
    // Debounced check
    timeoutRef.current = setTimeout(async () => {
      setStatus('loading');
      try {
        const result = await checkWhatsAppStatus(phoneNumber);
        setStatus(result.isOnWhatsApp ? 'yes' : 'no');
        cacheStatus(phoneNumber, result.isOnWhatsApp);
        onStatusChange?.(result.isOnWhatsApp);
      } catch {
        setStatus('unknown');
      }
    }, DEBOUNCE_MS);
    
    return () => clearTimeout(timeoutRef.current);
  }, [phoneNumber]);
  
  if (status === 'loading') return <Loader2 className="h-4 w-4 animate-spin text-gray-400" />;
  if (status === 'yes') return <CheckCircle className="h-5 w-5 text-green-500" />;
  if (status === 'no') return <XCircle className="h-5 w-5 text-red-500" />;
  return <HelpCircle className="h-5 w-5 text-gray-300" />;
}
```

### Send Template Modal

**File:** `src/components/whatsapp/SendTemplateModal.tsx`

```typescript
interface Props {
  isOpen: boolean;
  onClose: () => void;
  recipient: {
    id: string;
    name: string;
    phone: string;
  };
  templates: WhatsAppTemplate[];
}
```

Flow:
1. Modal opens with recipient pre-filled
2. Template selector (dropdown or grid)
3. Variable inputs auto-populated from selected template
4. Live preview of interpolated message
5. Send button triggers `POST /api/whatsapp/send` with type `template`
6. Success toast + close modal

```typescript
export function SendTemplateModal({ isOpen, onClose, recipient, templates }: Props) {
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [vars, setVars] = useState<Record<string, string>>({});
  const sendMutation = useSendTemplateMutation();
  
  const template = templates.find(t => t.id === selectedTemplate);
  const requiredVars = template ? extractTemplateVars(template.body) : [];
  const preview = template ? interpolateTemplate(template.body, vars) : '';
  
  const handleSend = async () => {
    await sendMutation.mutateAsync({
      to: recipient.phone,
      templateName: template!.name,
      vars,
    });
    toast.success(`Message sent to ${recipient.name}`);
    onClose();
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Send WhatsApp Message</DialogTitle>
          <DialogDescription>To: {recipient.name} ({recipient.phone})</DialogDescription>
        </DialogHeader>
        
        <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
          <SelectTrigger>
            <SelectValue placeholder="Select a template" />
          </SelectTrigger>
          <SelectContent>
            {templates.map(t => (
              <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        
        {requiredVars.map(varName => (
          <Input
            key={varName}
            placeholder={varName}
            value={vars[varName] || ''}
            onChange={e => setVars(prev => ({ ...prev, [varName]: e.target.value }))}
          />
        ))}
        
        {preview && (
          <div className="bg-gray-50 p-3 rounded-lg text-sm">
            <p className="text-gray-500 text-xs mb-1">Preview:</p>
            <p className="whitespace-pre-wrap">{preview}</p>
          </div>
        )}
        
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button 
            onClick={handleSend} 
            disabled={!selectedTemplate || sendMutation.isPending || requiredVars.some(v => !vars[v])}
          >
            {sendMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
            Send
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

---

## 2. WHATSAPP BUSINESSES PAGE

### File: `src/app/(dashboard)/whatsapp/businesses/page.tsx`

Same structure as Clients page but for business contacts. Businesses may have:
- Multiple phone numbers
- Business hours
- Automated response settings

#### Additional Columns:
| Column | Description |
|--------|-------------|
| Business Name | Company name |
| Primary Phone | Main WhatsApp number |
| Secondary Phones | Additional numbers |
| WhatsApp Status | For primary number |
| Type | Customer / Supplier / Partner |

---

## 3. CLIENT DETAIL PAGE (Inline Chat)

### File: `src/app/(dashboard)/clients/[id]/page.tsx` — WhatsApp Section

Add a WhatsApp section to the existing client detail page:

```typescript
// In the client detail page layout
<Tabs>
  <TabsList>
    <TabsTrigger value="overview">Overview</TabsTrigger>
    <TabsTrigger value="orders">Orders</TabsTrigger>
    <TabsTrigger value="whatsapp">WhatsApp</TabsTrigger>
    <TabsTrigger value="notes">Notes</TabsTrigger>
  </TabsList>
  
  <TabsContent value="whatsapp">
    <WhatsAppClientSection clientId={client.id} phone={client.phone} />
  </TabsContent>
</Tabs>
```

**WhatsAppClientSection** (`src/components/whatsapp/WhatsAppClientSection.tsx`):
- Contact notes list (from ContactNote model)
- InlineWhatsAppChat widget (see Prompt 11)
- Communication history timeline
- Send template quick action

---

## 4. CONTACT NOTES

### File: `src/components/whatsapp/ContactNotes.tsx`

```typescript
interface Props {
  clientId: string;
}

export function ContactNotes({ clientId }: Props) {
  const { notes, addNote } = useContactNotes(clientId);
  const [newNote, setNewNote] = useState('');
  
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Textarea
          placeholder="Add a note..."
          value={newNote}
          onChange={e => setNewNote(e.target.value)}
          className="flex-1"
        />
        <Button onClick={() => { addNote(newNote); setNewNote(''); }}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      
      <div className="space-y-2 max-h-60 overflow-y-auto">
        {notes.map(note => (
          <div key={note.id} className="bg-yellow-50 p-3 rounded-lg">
            <p className="text-sm">{note.note}</p>
            <p className="text-xs text-gray-500 mt-1">
              {formatDate(note.createdAt)} by {note.createdBy}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
```

---

## VERIFICATION

1. Clients page renders with WhatsApp status for each client
2. WhatsAppStatusCell debounces checks (300ms) and caches results (1h)
3. SendTemplateModal interpolates variables and shows live preview
4. Businesses page mirrors Clients page structure
5. Client detail page has WhatsApp tab with inline chat
6. Contact notes can be added and displayed
7. Status column updates correctly after check
8. `npm run build` compiles without errors

---

## STOP CONDITION

All pages render correctly. Status checking works with debouncing. Send modal sends templated messages. Contact notes are CRUDable.
