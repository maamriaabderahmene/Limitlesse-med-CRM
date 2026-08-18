# Prompt 11 — CRM Frontend: Conversations & Inline Chat

> **Scope:** Full conversation list, chat detail page with message bubbles, inline WhatsApp chat widget for client/business detail pages
> **Depends on:** Prompt 03 (Messages), Prompt 10 (Clients/Businesses pages)
> **Outputs:** ConversationList, Chat page, MessageBubble, InlineWhatsAppChat

---

## YOUR TASK

Build the complete chat/conversation UI. This is the core messaging interface that agents use to communicate with patients and business contacts via WhatsApp.

---

## 1. CONVERSATIONS LIST PAGE

### File: `src/app/(dashboard)/whatsapp/conversations/page.tsx`

Create the conversation list page showing all active WhatsApp chats.

#### Layout:
- **Sidebar** (left): Conversation list with search
- **Main area** (right): Selected conversation or empty state

#### Conversation List Item:
```
┌──────────────────────────────────────┐
│ [Avatar] Contact Name          14:30 │
│ [green   Last message preview...    2 │
│  dot]                                │
└──────────────────────────────────────┘
```

Each item shows:
- Contact avatar (fallback to initials)
- Contact name + phone number
- Last message preview (truncated)
- Timestamp
- Unread count badge (if > 0)
- Online status indicator

#### Features:
- **Search** by contact name or phone
- **Filter** by unread, archived, labels
- **Real-time updates** via SSE (Server-Sent Events)
- **Infinite scroll** for older conversations

### ConversationList Component

**File:** `src/components/whatsapp/ConversationList.tsx`

```typescript
interface Props {
  conversations: Conversation[];
  selectedChatId?: string;
  onSelect: (chatId: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export function ConversationList({ conversations, selectedChatId, onSelect, searchQuery, onSearchChange }: Props) {
  const filtered = useMemo(() =>
    conversations.filter(c =>
      c.contactName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.contactPhone?.includes(searchQuery)
    ),
    [conversations, searchQuery]
  );
  
  return (
    <div className="w-80 border-r flex flex-col h-full">
      <div className="p-3 border-b">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search conversations..."
            className="pl-9"
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
          />
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto">
        {filtered.map(conv => (
          <button
            key={conv.chatId}
            onClick={() => onSelect(conv.chatId)}
            className={cn(
              "w-full flex items-start gap-3 p-3 hover:bg-gray-50 transition-colors text-left",
              selectedChatId === conv.chatId && "bg-blue-50 hover:bg-blue-50"
            )}
          >
            <div className="relative">
              <Avatar>
                <AvatarFallback>{getInitials(conv.contactName)}</AvatarFallback>
              </Avatar>
              {conv.isOnline && (
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-green-500 ring-2 ring-white" />
              )}
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="flex justify-between items-baseline">
                <span className="font-medium truncate">{conv.contactName || conv.contactPhone}</span>
                <span className="text-xs text-gray-500">{formatTime(conv.lastMessageAt)}</span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-sm text-gray-500 truncate">{conv.lastMessage}</span>
                {conv.unreadCount > 0 && (
                  <Badge variant="default" className="ml-2 h-5 min-w-5 flex items-center justify-center">
                    {conv.unreadCount}
                  </Badge>
                )}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
```

---

## 2. CHAT DETAIL PAGE

### File: `src/app/(dashboard)/whatsapp/conversations/[chatId]/page.tsx`

Create the chat detail page showing the full message thread.

#### Layout:
```
┌──────────────────────────────────────────────────────────────┐
│ [Back] [Avatar] Contact Name        [Phone] [Video] [More]   │  ← ChatHeader
├──────────────────────────────────────────────────────────────┤
│                                                              │
│     Date Separator — Today                                   │
│                                                              │
│           ┌──────────────┐                                   │
│           │ Hello!       │  ✓✓ 14:30                        │  ← Their message
│           └──────────────┘                                   │
│                                                              │
│  14:31  ✓✓ ┌──────────────┐                                 │
│            │ Hi, how can  │                                   │  ← My message
│            │ I help you?  │                                   │
│            └──────────────┘                                   │
│                                                              │
│     [Image] 📎 [Camera] 🎤  Type a message...    [Send]     │  ← MessageComposer
└──────────────────────────────────────────────────────────────┘
```

### ChatHeader Component

**File:** `src/components/whatsapp/ChatHeader.tsx`

```typescript
interface Props {
  contactName: string;
  contactPhone: string;
  isOnline?: boolean;
  lastSeen?: Date;
  onBack?: () => void;
  onVoiceCall?: () => void;
  onVideoCall?: () => void;
}
```

### MessageBubble Component

**File:** `src/components/whatsapp/MessageBubble.tsx`

CRITICAL: This component must handle ALL message types correctly.

```typescript
interface Props {
  message: WhatsAppMessage;
  isOwn: boolean;
  onReply?: (messageId: string) => void;
  onReact?: (messageId: string, emoji: string) => void;
  onForward?: (messageId: string) => void;
  onDelete?: (messageId: string) => void;
}

export function MessageBubble({ message, isOwn, onReply, onReact, onForward, onDelete }: Props) {
  return (
    <div className={cn("flex", isOwn ? "justify-end" : "justify-start")}>
      <div className={cn(
        "max-w-[70%] rounded-lg px-3 py-2 relative group",
        isOwn ? "bg-blue-500 text-white rounded-br-none" : "bg-gray-100 text-gray-900 rounded-bl-none"
      )}>
        {/* Reply reference */}
        {message.quotedMessageId && <QuotedMessage messageId={message.quotedMessageId} />}
        
        {/* Message content based on type */}
        <MessageContent message={message} />
        
        {/* Timestamp + status */}
        <div className="flex items-center justify-end gap-1 mt-1">
          <span className="text-xs opacity-70">
            {formatTime(message.timestamp)}
          </span>
          {isOwn && <MessageStatusIcon status={message.status} />}
        </div>
        
        {/* Reactions */}
        {message.reactions?.length > 0 && (
          <div className="flex gap-1 mt-1">
            {message.reactions.map(r => (
              <span key={r.emoji} className="text-sm bg-white/20 rounded-full px-1">
                {r.emoji} {r.count > 1 && r.count}
              </span>
            ))}
          </div>
        )}
        
        {/* Hover actions */}
        <div className="absolute -top-2 right-0 hidden group-hover:flex bg-white shadow rounded-lg border">
          <Button size="icon" variant="ghost" onClick={() => onReply?.(message._id)}>
            <Reply className="h-3 w-3" />
          </Button>
          <Button size="icon" variant="ghost" onClick={() => onReact?.(message._id, '👍')}>
            <Smile className="h-3 w-3" />
          </Button>
          <Button size="icon" variant="ghost" onClick={() => onForward?.(message._id)}>
            <Forward className="h-3 w-3" />
          </Button>
          <Button size="icon" variant="ghost" onClick={() => onDelete?.(message._id)}>
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </div>
    </div>
  );
}
```

### MessageContent Sub-Component

```typescript
function MessageContent({ message }: { message: WhatsAppMessage }) {
  switch (message.type) {
    case 'text':
      return <p className="whitespace-pre-wrap break-words">{message.body}</p>;
    
    case 'image':
      return (
        <div className="space-y-1">
          <img 
            src={message.mediaUrl} 
            alt="" 
            className="rounded-lg max-w-full cursor-pointer"
            onClick={() => window.open(message.mediaUrl, '_blank')}
          />
          {message.body && <p className="text-sm">{message.body}</p>}
        </div>
      );
    
    case 'video':
      return (
        <video 
          src={message.mediaUrl} 
          controls 
          className="rounded-lg max-w-full max-h-64"
        />
      );
    
    case 'audio':
      return <audio src={message.mediaUrl} controls className="max-w-full" />;
    
    case 'document':
      return (
        <a 
          href={message.mediaUrl} 
          target="_blank" 
          rel="noopener noreferrer"
          className="flex items-center gap-2 p-2 rounded bg-black/10"
        >
          <FileText className="h-5 w-5" />
          <span className="text-sm truncate">{message.filename || 'Document'}</span>
        </a>
      );
    
    case 'location':
      return (
        <div className="space-y-1">
          <a 
            href={`https://maps.google.com/?q=${message.latitude},${message.longitude}`}
            target="_blank"
            className="flex items-center gap-2 text-sm underline"
          >
            <MapPin className="h-4 w-4" />
            View on Google Maps
          </a>
          {message.body && <p className="text-sm">{message.body}</p>}
        </div>
      );
    
    case 'template':
      return (
        <div className="border-l-2 border-blue-400 pl-2">
          <p className="text-xs opacity-70 mb-1">Template</p>
          <p className="whitespace-pre-wrap">{message.body}</p>
        </div>
      );
    
    default:
      return <p className="text-sm opacity-70">[Unsupported message type: {message.type}]</p>;
  }
}
```

### DateSeparator Component

**File:** `src/components/whatsapp/DateSeparator.tsx`

```typescript
interface Props {
  date: Date;
}

export function DateSeparator({ date }: Props) {
  return (
    <div className="flex items-center gap-4 my-4">
      <div className="flex-1 h-px bg-gray-200" />
      <span className="text-xs text-gray-500 font-medium">
        {isToday(date) ? 'Today' : isYesterday(date) ? 'Yesterday' : formatDate(date)}
      </span>
      <div className="flex-1 h-px bg-gray-200" />
    </div>
  );
}
```

### MessageComposer Component

**File:** `src/components/whatsapp/MessageComposer.tsx`

```typescript
interface Props {
  onSend: (text: string) => void;
  onSendMedia?: (type: 'image' | 'video' | 'audio' | 'document', file: File) => void;
  onSendLocation?: () => void;
  disabled?: boolean;
}

export function MessageComposer({ onSend, onSendMedia, onSendLocation, disabled }: Props) {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  
  const handleSend = () => {
    if (!text.trim()) return;
    onSend(text.trim());
    setText('');
    textareaRef.current?.focus();
  };
  
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };
  
  return (
    <div className="border-t p-3 flex items-end gap-2">
      <Popover>
        <PopoverTrigger asChild>
          <Button size="icon" variant="ghost">
            <Paperclip className="h-5 w-5" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto">
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => document.getElementById('image-input')?.click()}>
              <ImageIcon className="h-4 w-4 mr-2" /> Image
            </Button>
            <Button variant="ghost" onClick={() => document.getElementById('document-input')?.click()}>
              <FileText className="h-4 w-4 mr-2" /> Document
            </Button>
            <Button variant="ghost" onClick={onSendLocation}>
              <MapPin className="h-4 w-4 mr-2" /> Location
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      
      <Textarea
        ref={textareaRef}
        placeholder="Type a message..."
        className="flex-1 min-h-[40px] max-h-[120px] resize-none"
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        rows={1}
      />
      
      <Button 
        size="icon" 
        onClick={handleSend}
        disabled={!text.trim() || disabled}
      >
        <Send className="h-5 w-5" />
      </Button>
    </div>
  );
}
```

---

## 3. INLINE WHATSAPP CHAT WIDGET

### File: `src/components/whatsapp/InlineWhatsAppChat.tsx`

Create a compact chat widget that embeds on client/business detail pages (NOT a separate page).

#### Spec:
- **Height:** Exactly 36rem (h-[36rem]) - NON-NEGOTIABLE
- **Layout:** Header + messages area + composer (header ~3rem, composer ~3.5rem, messages flex-1)
- **Position:** Embedded inline in the page, NOT floating

```typescript
interface Props {
  recipientPhone: string;
  recipientName: string;
  contextId?: string; // clientId or businessId
  className?: string;
}
```

```typescript
export function InlineWhatsAppChat({ recipientPhone, recipientName, contextId, className }: Props) {
  const { sendText, sendImage, messages, isLoading } = useWhatsAppMessages({
    chatId: recipientPhone,
  });
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);
  
  return (
    <div className={cn("border rounded-lg flex flex-col bg-white shadow-sm", className)}>
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b bg-gray-50 rounded-t-lg h-12 shrink-0">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-green-500 flex items-center justify-center">
            <span className="text-white text-xs font-medium">{getInitials(recipientName)}</span>
          </div>
          <div>
            <p className="text-sm font-medium leading-tight">{recipientName}</p>
            <p className="text-xs text-gray-500">{recipientPhone}</p>
          </div>
        </div>
        <WhatsAppStatusCell phoneNumber={recipientPhone} />
      </div>
      
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
        {messages.map((msg, i) => (
          <React.Fragment key={msg._id}>
            {i > 0 && !isSameDay(messages[i - 1].timestamp, msg.timestamp) && (
              <DateSeparator date={msg.timestamp} />
            )}
            <MessageBubble message={msg} isOwn={msg.fromMe} />
          </React.Fragment>
        ))}
        <div ref={messagesEndRef} />
      </div>
      
      {/* Composer */}
      <MessageComposer onSend={sendText} disabled={isLoading} />
    </div>
  );
}
```

---

## VERIFICATION

1. Conversation list renders with avatars, names, timestamps, unread badges
2. Chat page shows message bubbles correctly for all message types
3. MessageBubble handles text, image, video, audio, document, location, template
4. DateSeparator shows "Today", "Yesterday", or formatted date
5. MessageComposer sends on Enter (Shift+Enter for newline)
6. InlineWhatsAppChat is exactly 36rem tall, no overflow
7. Auto-scroll to bottom on new messages
8. Hover actions (reply, react, forward, delete) appear on message hover
9. Real-time updates work via SSE
10. `npm run build` compiles without errors

---

## STOP CONDITION

Chat UI is fully functional. All message types display correctly. Inline chat embeds properly. Real-time updates work.
