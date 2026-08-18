# Sidebar Tabs Guide — WhatsApp Module

> This guide defines the **4 sidebar tabs** for the WhatsApp module in the CRM sidebar:  
> **WhatsApp/SignIn** | **Saved Templates** | **Clients** | **Businesses**

---

## Tab Structure

```
┌──────────────────────────────────────────────────────┐
│  CRM Sidebar                                         │
│                                                      │
│  📊 Dashboard                                        │
│  👥 Clients                                          │
│  🏢 Businesses                                       │
│  💬 Messages                                         │
│  📋 Tasks                                            │
│  ────────────────────────                            │
│  📱 WhatsApp ▼                                       │
│    ├── 🔐 Sign In / Sessions                         │
│    ├── 📝 Templates                                  │
│    ├── 👥 Clients                                    │
│    └── 🏢 Businesses                                 │
│  ────────────────────────                            │
│  ⚙️ Settings                                         │
└──────────────────────────────────────────────────────┘
```

### Route Configuration

```typescript
// routes/whatsapp.routes.ts
import { RouteObject } from 'react-router-dom';
import { WhatsAppLayout } from '../layouts/WhatsAppLayout';
import { SignInPage } from '../pages/whatsapp/SignInPage';
import { TemplatesPage } from '../pages/whatsapp/TemplatesPage';
import { WhatsAppClientsPage } from '../pages/whatsapp/WhatsAppClientsPage';
import { WhatsAppBusinessesPage } from '../pages/whatsapp/WhatsAppBusinessesPage';

export const whatsappRoutes: RouteObject[] = [
  {
    path: '/whatsapp',
    element: <WhatsAppLayout />,
    children: [
      { index: true, element: <SignInPage /> },
      { path: 'signin', element: <SignInPage /> },
      { path: 'templates', element: <TemplatesPage /> },
      { path: 'clients', element: <WhatsAppClientsPage /> },
      { path: 'businesses', element: <WhatsAppBusinessesPage /> },
    ],
  },
];
```

### Sidebar Navigation Component

```tsx
// components/sidebar/WhatsAppNavSection.tsx
import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Smartphone,
  KeyRound,
  FileText,
  Users,
  Building2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

const whatsappNavItems = [
  { to: '/whatsapp/signin', label: 'Sign In / Sessions', icon: KeyRound },
  { to: '/whatsapp/templates', label: 'Templates', icon: FileText },
  { to: '/whatsapp/clients', label: 'Clients', icon: Users },
  { to: '/whatsapp/businesses', label: 'Businesses', icon: Building2 },
];

export function WhatsAppNavSection() {
  const [expanded, setExpanded] = useState(true);

  return (
    <div className="whatsapp-nav-section">
      <button
        className="nav-section-header"
        onClick={() => setExpanded(!expanded)}
      >
        <Smartphone className="nav-icon" size={18} />
        <span className="nav-label">WhatsApp</span>
        {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
      </button>

      {expanded && (
        <div className="nav-section-children">
          {whatsappNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `nav-item ${isActive ? 'active' : ''}`
              }
            >
              <item.icon className="nav-icon" size={16} />
              <span className="nav-label">{item.label}</span>
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}
```

---

## Tab 1: WhatsApp Sign In / Sessions

The main session management page where agents connect their WhatsApp account.

### Page Layout

```
┌──────────────────────────────────────────────────────────────┐
│  WhatsApp / Session Management                          [?]  │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Your Session Status                                   │   │
│  │                                                        │   │
│  │  ┌──────────┐  Name:   agent-john-doe                  │   │
│  │  │  [QR]    │  Status: 🔴 Stopped                      │   │
│  │  │          │  Phone:  —                               │   │
│  │  │  or      │  Created: Jul 6, 2025                    │   │
│  │  │ Session  │                                          │   │
│  │  │ Active   │  [ Start Session ] [ Delete Session ]    │   │
│  │  │  Icon    │                                          │   │
│  │  └──────────┘                                          │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                              │
│  ─── How to Connect ───                                      │
│  1. Click "Start Session"                                    │
│  2. Scan the QR code with WhatsApp → Linked Devices          │
│  3. Wait for "Connected" status                              │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

### Page Component

```tsx
// pages/whatsapp/SignInPage.tsx
import { useState, useEffect } from 'react';
import { Smartphone, Play, Square, Trash2, RefreshCw } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { AgentSessionService } from '../../services/agent.session.service';
import { SessionService } from '../../services/openwa.sessions';
import { useSessionQR } from '../../hooks/useSessionQR';
import { toast } from 'sonner';

export function SignInPage() {
  const { user } = useAuth();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const { qrCode, status } = useSessionQR(session?.openwaSessionId || '');

  useEffect(() => {
    loadSession();
  }, [user.id]);

  const loadSession = async () => {
    const s = await AgentSessionService.getLiveStatus(user.id);
    setSession(s);
  };

  const handleStart = async () => {
    setLoading(true);
    try {
      const s = await AgentSessionService.getOrCreateSession(user.id, user.name);
      await AgentSessionService.startSession(user.id);
      setSession(s);
      toast.success('Session started! Scan the QR code.');
    } catch (err) {
      toast.error('Failed to start session');
    }
    setLoading(false);
  };

  const handlePause = async () => {
    setLoading(true);
    try {
      await AgentSessionService.pauseSession(user.id);
      toast.success('Session paused');
      await loadSession();
    } catch (err) {
      toast.error('Failed to pause session');
    }
    setLoading(false);
  };

  const handleDelete = async () => {
    if (!confirm('Delete your WhatsApp session? You will need to reconnect.')) return;
    setLoading(true);
    try {
      await AgentSessionService.deleteSession(user.id);
      setSession(null);
      toast.success('Session deleted');
    } catch (err) {
      toast.error('Failed to delete session');
    }
    setLoading(false);
  };

  const statusColors: Record<string, string> = {
    stopped: 'text-gray-500',
    starting: 'text-yellow-500',
    connected: 'text-green-500',
    disconnected: 'text-red-500',
    error: 'text-red-600',
  };

  return (
    <div className="signin-page">
      <h1>
        <Smartphone size={24} />
        WhatsApp Session
      </h1>

      <div className="session-card">
        {/* QR or Status Display */}
        <div className="qr-section">
          {qrCode && status !== 'connected' ? (
            <img src={qrCode} alt="Scan with WhatsApp" className="qr-code" />
          ) : session?.status === 'connected' ? (
            <div className="connected-badge">
              <Smartphone size={48} className="text-green-500" />
              <span className="connected-text">Connected</span>
            </div>
          ) : (
            <div className="placeholder-qr">
              <Smartphone size={48} className="text-gray-300" />
              <span>Session inactive</span>
            </div>
          )}
        </div>

        {/* Session Info */}
        <div className="session-info">
          <div className="info-row">
            <label>Name:</label>
            <span>{session?.name || '—'}</span>
          </div>
          <div className="info-row">
            <label>Status:</label>
            <span className={statusColors[session?.status || 'stopped']}>
              ● {session?.status || 'No session'}
            </span>
          </div>
          <div className="info-row">
            <label>Phone:</label>
            <span>{session?.phoneNumber || '—'}</span>
          </div>
          <div className="info-row">
            <label>Created:</label>
            <span>{session?.createdAt ? new Date(session.createdAt).toLocaleDateString() : '—'}</span>
          </div>

          {/* Action Buttons */}
          <div className="session-actions">
            {session?.status === 'connected' ? (
              <button onClick={handlePause} disabled={loading} className="btn-secondary">
                <Square size={16} /> Pause
              </button>
            ) : (
              <button onClick={handleStart} disabled={loading} className="btn-primary">
                <Play size={16} /> Start Session
              </button>
            )}

            <button onClick={handleDelete} disabled={loading || !session} className="btn-danger">
              <Trash2 size={16} /> Delete
            </button>

            <button onClick={loadSession} disabled={loading} className="btn-ghost">
              <RefreshCw size={16} /> Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Instructions */}
      <div className="instructions">
        <h3>How to Connect</h3>
        <ol>
          <li>Click <strong>"Start Session"</strong></li>
          <li>Open WhatsApp on your phone → Settings → Linked Devices → Link a Device</li>
          <li>Scan the QR code shown here</li>
          <li>Wait for the status to show <strong>"Connected"</strong></li>
        </ol>
      </div>
    </div>
  );
}
```

---

## Tab 2: Saved Templates

Message templates management page. Agents create, edit, and delete reusable message templates.

### Page Layout

```
┌──────────────────────────────────────────────────────────────┐
│  Templates                                        [+ Create] │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Search: [                                       ]   │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  📋 Welcome Message                        [✏️] [🗑️] │   │
│  │  "Welcome {{name}}! Thanks for joining..."           │   │
│  │  Variables: name, company                              │   │
│  │  ─────────────────────────────────────────────────   │   │
│  │  📋 Order Confirmation                     [✏️] [🗑️] │   │
│  │  "Hi {{name}}, your order #{{order_id}}..."          │   │
│  │  Variables: name, order_id                             │   │
│  │  ─────────────────────────────────────────────────   │   │
│  │  📋 Appointment Reminder                   [✏️] [🗑️] │   │
│  │  "Reminder: You have an appointment on..."           │   │
│  │  Variables: date, time                                 │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

### Page Component

```tsx
// pages/whatsapp/TemplatesPage.tsx
import { useState, useEffect } from 'react';
import { FileText, Plus, Pencil, Trash2, X, Save } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { TemplateService, Template } from '../../services/openwa.templates';
import { AgentSessionService } from '../../services/agent.session.service';
import { toast } from 'sonner';

export function TemplatesPage() {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Template | null>(null);
  const [creating, setCreating] = useState(false);
  const [formData, setFormData] = useState({ name: '', body: '', header: '', footer: '' });

  useEffect(() => {
    loadTemplates();
  }, [user.id]);

  const loadTemplates = async () => {
    try {
      const session = await AgentSessionService.getOrCreateSession(user.id, user.name);
      const list = await TemplateService.list(session.openwaSessionId);
      setTemplates(list);
    } catch (err) {
      toast.error('Failed to load templates');
    }
  };

  const handleCreate = async () => {
    try {
      const session = await AgentSessionService.getOrCreateSession(user.id, user.name);
      await TemplateService.create(session.openwaSessionId, formData.name, formData.body, formData.header, formData.footer);
      toast.success('Template created');
      setCreating(false);
      setFormData({ name: '', body: '', header: '', footer: '' });
      await loadTemplates();
    } catch (err) {
      toast.error('Failed to create template');
    }
  };

  const handleUpdate = async () => {
    if (!editing) return;
    try {
      const session = await AgentSessionService.getOrCreateSession(user.id, user.name);
      await TemplateService.update(session.openwaSessionId, editing.id, formData);
      toast.success('Template updated');
      setEditing(null);
      await loadTemplates();
    } catch (err) {
      toast.error('Failed to update template');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this template?')) return;
    try {
      const session = await AgentSessionService.getOrCreateSession(user.id, user.name);
      await TemplateService.delete(session.openwaSessionId, id);
      toast.success('Template deleted');
      await loadTemplates();
    } catch (err) {
      toast.error('Failed to delete template');
    }
  };

  const startEdit = (template: Template) => {
    setEditing(template);
    setFormData({
      name: template.name,
      body: template.body,
      header: template.header || '',
      footer: template.footer || '',
    });
  };

  const extractVariables = (body: string): string[] => {
    const matches = body.match(/\{\{(\w+)\}\}/g);
    return matches ? matches.map((m) => m.slice(2, -2)) : [];
  };

  const filtered = templates.filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    t.body.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="templates-page">
      <div className="page-header">
        <h1><FileText size={24} /> Message Templates</h1>
        <button className="btn-primary" onClick={() => { setCreating(true); setEditing(null); }}>
          <Plus size={16} /> Create Template
        </button>
      </div>

      <input
        className="search-input"
        placeholder="Search templates..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {/* Create/Edit Form */}
      {(creating || editing) && (
        <div className="template-form">
          <h3>{creating ? 'New Template' : 'Edit Template'}</h3>
          <input
            placeholder="Template name (e.g., welcome-message)"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          />
          <input
            placeholder="Header (optional)"
            value={formData.header}
            onChange={(e) => setFormData({ ...formData, header: e.target.value })}
          />
          <textarea
            placeholder="Body with {{variables}}..."
            rows={4}
            value={formData.body}
            onChange={(e) => setFormData({ ...formData, body: e.target.value })}
          />
          <input
            placeholder="Footer (optional)"
            value={formData.footer}
            onChange={(e) => setFormData({ ...formData, footer: e.target.value })}
          />
          <div className="variables-preview">
            Variables: {extractVariables(formData.body).map((v) => `{{${v}}}`).join(', ') || 'None'}
          </div>
          <div className="form-actions">
            <button className="btn-primary" onClick={creating ? handleCreate : handleUpdate}>
              <Save size={16} /> {creating ? 'Create' : 'Save'}
            </button>
            <button className="btn-ghost" onClick={() => { setCreating(false); setEditing(null); }}>
              <X size={16} /> Cancel
            </button>
          </div>
        </div>
      )}

      {/* Templates List */}
      <div className="templates-list">
        {filtered.map((template) => (
          <div key={template.id} className="template-card">
            <div className="template-header">
              <h4>{template.name}</h4>
              <div className="template-actions">
                <button className="btn-icon" onClick={() => startEdit(template)}>
                  <Pencil size={16} />
                </button>
                <button className="btn-icon btn-danger" onClick={() => handleDelete(template.id)}>
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
            {template.header && <div className="template-section header">{template.header}</div>}
            <div className="template-section body">{template.body}</div>
            {template.footer && <div className="template-section footer">{template.footer}</div>}
            <div className="template-variables">
              {extractVariables(template.body).map((v) => (
                <span key={v} className="var-tag">{`{{${v}}}`}</span>
              ))}
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="empty-state">
            <FileText size={48} className="text-gray-300" />
            <p>No templates found</p>
            <p className="hint">Create your first template to get started</p>
          </div>
        )}
      </div>
    </div>
  );
}
```

---

## Tab 3: WhatsApp Clients

Clients page with WhatsApp status column and row-selection send functionality.

**Key differences from regular Clients page:**
- No Import/Export buttons
- No Assign button
- Has **WhatsApp Status Column** (icon indicator)
- Has **row selection** + **Send button**

### Page Layout

```
┌────────────────────────────────────────────────────────────────────┐
│  WhatsApp / Clients                                     [Reload]   │
├────────────────────────────────────────────────────────────────────┤
│                                                                    │
│  Search: [                                           ]  Filters ▼  │
│                                                                    │
│  [⬜] Select All                                                   │
│                                                                    │
│  ┌────┬──────────┬──────────────┬──────────┬──────────┬─────────┐ │
│  │ ⬜  │ Name     │ Business     │ Phone    │ WhatsApp │ Actions │ │
│  ├────┼──────────┼──────────────┼──────────┼──────────┼─────────┤ │
│  │ ⬜  │ John D.  │ Acme Corp    │ +1...    │ ✅       │ 👁️     │ │
│  │ ⬜  │ Jane S.  │ Beta Inc     │ +1...    │ ❌       │ 👁️     │ │
│  │ ⬜  │ Bob M.   │ Gamma LLC    │ +44...   │ ✅       │ 👁️     │ │
│  └────┴──────────┴──────────────┴──────────┴──────────┴─────────┘ │
│                                                                    │
│  ┌──────────────────────────────────────────────────────────┐     │
│  │  3 selected    [ Send WhatsApp ▼ ]                       │     │
│  └──────────────────────────────────────────────────────────┘     │
│                                                                    │
└────────────────────────────────────────────────────────────────────┘
```

### WhatsApp Status Column Component

```tsx
// components/whatsapp/WhatsAppStatusCell.tsx
import { useWhatsAppStatus } from '../../hooks/useWhatsAppStatus';
import { MessageCircle, MessageCircleOff, Loader2 } from 'lucide-react';

interface WhatsAppStatusCellProps {
  sessionId: string | undefined;
  phoneNumber: string | undefined;
}

export function WhatsAppStatusCell({ sessionId, phoneNumber }: WhatsAppStatusCellProps) {
  const { registered, checking } = useWhatsAppStatus(sessionId, phoneNumber);

  if (!sessionId || !phoneNumber) {
    return <span className="text-gray-300">—</span>;
  }

  if (checking) {
    return <Loader2 size={18} className="animate-spin text-gray-400" />;
  }

  return registered ? (
    <span className="whatsapp-yes" title="WhatsApp available">
      <MessageCircle size={18} className="text-green-500" />
    </span>
  ) : (
    <span className="whatsapp-no" title="Not on WhatsApp">
      <MessageCircleOff size={18} className="text-red-400" />
    </span>
  );
}
```

### Clients Page with Selection + Send

```tsx
// pages/whatsapp/WhatsAppClientsPage.tsx
import { useState, useEffect, useCallback } from 'react';
import { Users, Send, Search, Eye } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { AgentSessionService } from '../../services/agent.session.service';
import { WhatsAppStatusCell } from '../../components/whatsapp/WhatsAppStatusCell';
import { SendTemplateModal } from '../../components/whatsapp/SendTemplateModal';
import { toast } from 'sonner';

interface Client {
  id: string;
  name: string;
  businessName: string;
  phone: string;
}

export function WhatsAppClientsPage() {
  const { user } = useAuth();
  const [clients, setClients] = useState<Client[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [showSendModal, setShowSendModal] = useState(false);

  useEffect(() => {
    loadData();
  }, [user.id]);

  const loadData = async () => {
    // Load clients from CRM API
    const response = await fetch('/api/clients');
    const data = await response.json();
    setClients(data);

    // Load agent's session
    const session = await AgentSessionService.getLiveStatus(user.id);
    if (session) {
      setSessionId(session.openwaSessionId);
    }
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === filtered.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map((c) => c.id)));
    }
  };

  const filtered = clients.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.businessName.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search)
  );

  const selectedClients = clients.filter((c) => selected.has(c.id));

  return (
    <div className="whatsapp-clients-page">
      <div className="page-header">
        <h1><Users size={24} /> WhatsApp / Clients</h1>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            placeholder="Search clients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <table className="data-table">
        <thead>
          <tr>
            <th>
              <input
                type="checkbox"
                checked={selected.size === filtered.length && filtered.length > 0}
                onChange={toggleSelectAll}
              />
            </th>
            <th>Name</th>
            <th>Business Name</th>
            <th>Phone</th>
            <th>WhatsApp</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((client) => (
            <tr key={client.id} className={selected.has(client.id) ? 'selected' : ''}>
              <td>
                <input
                  type="checkbox"
                  checked={selected.has(client.id)}
                  onChange={() => toggleSelect(client.id)}
                />
              </td>
              <td>{client.name}</td>
              <td>{client.businessName}</td>
              <td>{client.phone}</td>
              <td>
                <WhatsAppStatusCell sessionId={sessionId} phoneNumber={client.phone} />
              </td>
              <td>
                <button className="btn-icon" title="View">
                  <Eye size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Bottom Action Bar */}
      {selected.size > 0 && (
        <div className="selection-bar">
          <span>{selected.size} selected</span>
          <button
            className="btn-primary"
            onClick={() => setShowSendModal(true)}
            disabled={!sessionId}
          >
            <Send size={16} /> Send WhatsApp
          </button>
        </div>
      )}

      {/* Send Template Modal */}
      {showSendModal && (
        <SendTemplateModal
          sessionId={sessionId!}
          recipients={selectedClients.map((c) => ({
            id: c.id,
            name: c.name,
            phone: c.phone,
          }))}
          onClose={() => setShowSendModal(false)}
          onSent={() => {
            setShowSendModal(false);
            setSelected(new Set());
            toast.success('Messages sent!');
          }}
        />
      )}
    </div>
  );
}
```

---

## Tab 4: WhatsApp Businesses

Identical structure to WhatsApp Clients but for the Businesses entity. Shares the same components.

```tsx
// pages/whatsapp/WhatsAppBusinessesPage.tsx
import { useState, useEffect } from 'react';
import { Building2, Send, Search, Eye } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { AgentSessionService } from '../../services/agent.session.service';
import { WhatsAppStatusCell } from '../../components/whatsapp/WhatsAppStatusCell';
import { SendTemplateModal } from '../../components/whatsapp/SendTemplateModal';

interface Business {
  id: string;
  businessName: string;
  contactName: string;
  phone: string;
}

export function WhatsAppBusinessesPage() {
  const { user } = useAuth();
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [showSendModal, setShowSendModal] = useState(false);

  useEffect(() => {
    loadData();
  }, [user.id]);

  const loadData = async () => {
    const response = await fetch('/api/businesses');
    const data = await response.json();
    setBusinesses(data);

    const session = await AgentSessionService.getLiveStatus(user.id);
    if (session) setSessionId(session.openwaSessionId);
  };

  // ... same selection logic as WhatsAppClientsPage ...

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const filtered = businesses.filter(
      (b) =>
        b.businessName.toLowerCase().includes(search.toLowerCase()) ||
        b.contactName.toLowerCase().includes(search.toLowerCase()) ||
        b.phone.includes(search)
    );
    if (selected.size === filtered.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map((b) => b.id)));
    }
  };

  const filtered = businesses.filter(
    (b) =>
      b.businessName.toLowerCase().includes(search.toLowerCase()) ||
      b.contactName.toLowerCase().includes(search.toLowerCase()) ||
      b.phone.includes(search)
  );

  const selectedBusinesses = businesses.filter((b) => selected.has(b.id));

  return (
    <div className="whatsapp-businesses-page">
      <div className="page-header">
        <h1><Building2 size={24} /> WhatsApp / Businesses</h1>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            placeholder="Search businesses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <table className="data-table">
        <thead>
          <tr>
            <th>
              <input
                type="checkbox"
                checked={selected.size === filtered.length && filtered.length > 0}
                onChange={toggleSelectAll}
              />
            </th>
            <th>Business Name</th>
            <th>Contact Name</th>
            <th>Phone</th>
            <th>WhatsApp</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((business) => (
            <tr key={business.id} className={selected.has(business.id) ? 'selected' : ''}>
              <td>
                <input
                  type="checkbox"
                  checked={selected.has(business.id)}
                  onChange={() => toggleSelect(business.id)}
                />
              </td>
              <td>{business.businessName}</td>
              <td>{business.contactName}</td>
              <td>{business.phone}</td>
              <td>
                <WhatsAppStatusCell sessionId={sessionId} phoneNumber={business.phone} />
              </td>
              <td>
                <button className="btn-icon" title="View">
                  <Eye size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {selected.size > 0 && (
        <div className="selection-bar">
          <span>{selected.size} selected</span>
          <button
            className="btn-primary"
            onClick={() => setShowSendModal(true)}
            disabled={!sessionId}
          >
            <Send size={16} /> Send WhatsApp
          </button>
        </div>
      )}

      {showSendModal && (
        <SendTemplateModal
          sessionId={sessionId!}
          recipients={selectedBusinesses.map((b) => ({
            id: b.id,
            name: b.contactName,
            phone: b.phone,
          }))}
          onClose={() => setShowSendModal(false)}
          onSent={() => {
            setShowSendModal(false);
            setSelected(new Set());
          }}
        />
      )}
    </div>
  );
}
```

---

## Shared: Send Template Modal

The modal that opens when clicking **"Send WhatsApp"** after selecting rows.

```tsx
// components/whatsapp/SendTemplateModal.tsx
import { useState, useEffect } from 'react';
import { X, Send, Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { TemplateService, Template } from '../../services/openwa.templates';
import { MessageService } from '../../services/openwa.messages';
import { AgentSessionService } from '../../services/agent.session.service';
import { interpolateTemplate } from '../../utils/template';
import { toast } from 'sonner';

interface Recipient {
  id: string;
  name: string;
  phone: string;
}

interface SendTemplateModalProps {
  sessionId: string;
  recipients: Recipient[];
  onClose: () => void;
  onSent: () => void;
}

export function SendTemplateModal({ sessionId, recipients, onClose, onSent }: SendTemplateModalProps) {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    loadTemplates();
  }, []);

  useEffect(() => {
    if (selectedTemplate) {
      setPreview(interpolateTemplate(selectedTemplate.body, variables));
    }
  }, [selectedTemplate, variables]);

  const loadTemplates = async () => {
    try {
      const list = await TemplateService.list(sessionId);
      setTemplates(list);
    } catch {
      toast.error('Failed to load templates');
    }
  };

  const extractVars = (body: string): string[] => {
    const matches = body.match(/\{\{(\w+)\}\}/g);
    return matches ? [...new Set(matches.map((m) => m.slice(2, -2)))] : [];
  };

  const handleTemplateSelect = (template: Template) => {
    setSelectedTemplate(template);
    const vars = extractVars(template.body);
    const defaults: Record<string, string> = {};
    vars.forEach((v) => {
      if (v === 'name' || v === 'customer_name') defaults[v] = recipients[0]?.name || '';
      else defaults[v] = '';
    });
    setVariables(defaults);
  };

  const handleSend = async () => {
    if (!selectedTemplate) return;
    setSending(true);

    try {
      // Send to each recipient individually
      for (const recipient of recipients) {
        const vars = { ...variables };
        // Auto-fill name variable
        Object.keys(vars).forEach((k) => {
          if ((k === 'name' || k === 'customer_name') && !vars[k]) {
            vars[k] = recipient.name;
          }
        });

        const text = interpolateTemplate(selectedTemplate.body, vars);
        await MessageService.sendText(sessionId, recipient.phone, text);

        // Delay between messages to avoid rate limiting
        await new Promise((r) => setTimeout(r, 2000));
      }

      toast.success(`Sent to ${recipients.length} recipient(s)`);
      onSent();
    } catch (err) {
      toast.error('Some messages failed to send');
    }

    setSending(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>
            <Send size={20} />
            Send WhatsApp Message
          </h2>
          <button className="btn-icon" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="recipients-summary">
          Sending to <strong>{recipients.length}</strong> recipient(s):
          <div className="recipient-chips">
            {recipients.map((r) => (
              <span key={r.id} className="chip">{r.name}</span>
            ))}
          </div>
        </div>

        {/* Template Selection */}
        <div className="template-selection">
          <label>Select Template:</label>
          <div className="template-list">
            {templates.map((t) => (
              <button
                key={t.id}
                className={`template-option ${selectedTemplate?.id === t.id ? 'active' : ''}`}
                onClick={() => handleTemplateSelect(t)}
              >
                <strong>{t.name}</strong>
                <p>{t.body.slice(0, 80)}...</p>
              </button>
            ))}
            {templates.length === 0 && (
              <p className="empty">No templates. Create some in the Templates tab.</p>
            )}
          </div>
        </div>

        {/* Variable Inputs */}
        {selectedTemplate && extractVars(selectedTemplate.body).length > 0 && (
          <div className="variables-section">
            <label>Variables:</label>
            {extractVars(selectedTemplate.body).map((v) => (
              <div key={v} className="variable-input">
                <label>{v}:</label>
                <input
                  value={variables[v] || ''}
                  onChange={(e) => setVariables({ ...variables, [v]: e.target.value })}
                  placeholder={`Enter ${v}...`}
                />
              </div>
            ))}
          </div>
        )}

        {/* Preview */}
        {preview && (
          <div className="preview-section">
            <label>Preview:</label>
            <div className="message-bubble">{preview}</div>
          </div>
        )}

        {/* Actions */}
        <div className="modal-actions">
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary"
            onClick={handleSend}
            disabled={!selectedTemplate || sending}
          >
            {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            {sending ? 'Sending...' : `Send to ${recipients.length}`}
          </button>
        </div>
      </div>
    </div>
  );
}
```

---

## CSS Styles

```css
/* styles/whatsapp-pages.css */

/* Page Layout */
.signin-page,
.templates-page,
.whatsapp-clients-page,
.whatsapp-businesses-page {
  padding: 24px;
  max-width: 1200px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
}

.page-header h1 {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 24px;
  font-weight: 600;
}

/* Buttons */
.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: #25D366;
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 500;
  transition: opacity 0.2s;
}

.btn-primary:hover:not(:disabled) {
  opacity: 0.9;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-secondary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: #f3f4f6;
  color: #374151;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  cursor: pointer;
}

.btn-danger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: #fee2e2;
  color: #dc2626;
  border: 1px solid #fecaca;
  border-radius: 8px;
  cursor: pointer;
}

.btn-ghost {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: transparent;
  color: #6b7280;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  cursor: pointer;
}

.btn-icon {
  display: inline-flex;
  padding: 6px;
  background: transparent;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  color: #6b7280;
}

.btn-icon:hover {
  background: #f3f4f6;
}

/* Session Card */
.session-card {
  display: flex;
  gap: 32px;
  padding: 24px;
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  margin-bottom: 24px;
}

.qr-section {
  width: 200px;
  height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f9fafb;
  border-radius: 12px;
}

.qr-code {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.connected-badge {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.connected-text {
  color: #22c55e;
  font-weight: 600;
}

.session-info {
  flex: 1;
}

.info-row {
  display: flex;
  gap: 16px;
  margin-bottom: 12px;
}

.info-row label {
  width: 80px;
  color: #6b7280;
  font-weight: 500;
}

.session-actions {
  display: flex;
  gap: 12px;
  margin-top: 20px;
}

/* Data Table */
.data-table {
  width: 100%;
  border-collapse: collapse;
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  overflow: hidden;
}

.data-table th,
.data-table td {
  padding: 12px 16px;
  text-align: left;
  border-bottom: 1px solid #f3f4f6;
}

.data-table th {
  background: #f9fafb;
  font-weight: 600;
  font-size: 12px;
  text-transform: uppercase;
  color: #6b7280;
}

.data-table tr.selected {
  background: #f0fdf4;
}

.data-table tr:hover:not(.selected) {
  background: #f9fafb;
}

/* Selection Bar */
.selection-bar {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 24px;
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

/* Modal */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 16px;
  width: 560px;
  max-height: 80vh;
  overflow-y: auto;
  padding: 24px;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

/* Template Cards */
.template-card {
  padding: 16px;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  margin-bottom: 12px;
}

.template-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.template-section {
  padding: 8px;
  border-radius: 6px;
  margin-bottom: 4px;
  font-size: 14px;
}

.template-section.header {
  background: #f0fdf4;
  font-weight: 500;
}

.template-section.body {
  background: #f9fafb;
}

.template-section.footer {
  background: #fefce8;
  font-size: 12px;
  color: #6b7280;
}

.var-tag {
  display: inline-block;
  padding: 2px 8px;
  background: #dbeafe;
  color: #1d4ed8;
  border-radius: 4px;
  font-size: 12px;
  font-family: monospace;
  margin-right: 4px;
}

/* WhatsApp Status */
.whatsapp-yes,
.whatsapp-no {
  display: inline-flex;
}

/* Recipient Chips */
.recipient-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.chip {
  padding: 4px 12px;
  background: #f3f4f6;
  border-radius: 20px;
  font-size: 12px;
}

/* Message Preview Bubble */
.message-bubble {
  padding: 12px 16px;
  background: #f0fdf4;
  border-radius: 12px;
  border-bottom-left-radius: 4px;
  font-size: 14px;
  line-height: 1.5;
}

/* Instructions */
.instructions {
  padding: 20px;
  background: #f9fafb;
  border-radius: 12px;
}

.instructions ol {
  margin-top: 12px;
  padding-left: 20px;
}

.instructions li {
  margin-bottom: 8px;
  color: #4b5563;
}

/* Nav Section */
.whatsapp-nav-section {
  margin: 8px 0;
}

.nav-section-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  width: 100%;
  background: transparent;
  border: none;
  color: #374151;
  font-weight: 600;
  cursor: pointer;
  border-radius: 8px;
}

.nav-section-header:hover {
  background: #f3f4f6;
}

.nav-section-children {
  padding-left: 12px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 16px;
  color: #6b7280;
  text-decoration: none;
  border-radius: 8px;
  font-size: 14px;
}

.nav-item:hover {
  background: #f3f4f6;
  color: #374151;
}

.nav-item.active {
  background: #f0fdf4;
  color: #16a34a;
  font-weight: 500;
}

/* Template Option Buttons */
.template-option {
  display: block;
  width: 100%;
  padding: 12px;
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  margin-bottom: 8px;
  cursor: pointer;
  text-align: left;
}

.template-option:hover {
  border-color: #25D366;
}

.template-option.active {
  border-color: #25D366;
  background: #f0fdf4;
}

.template-option p {
  color: #6b7280;
  font-size: 13px;
  margin-top: 4px;
}

/* Animations */
@keyframes animate-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.animate-spin {
  animation: animate-spin 1s linear infinite;
}
```
