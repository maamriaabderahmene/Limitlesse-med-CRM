# Prompt 07 — Templates & Plugins (19 Endpoints)

> **Scope:** Message template CRUD with variable interpolation + Plugin lifecycle (install, enable, configure, health)
> **Depends on:** Prompt 01 (Foundation)
> **Outputs:** 19 API routes + template service + plugin service + UI pages

---

## YOUR TASK

Implement all Template and Plugin endpoints. Templates support variable interpolation with `{{var_name}}` syntax. Plugins manage add-ons for the WhatsApp module.

---

## ENDPOINT CHECKLIST

### TEMPLATES (5 endpoints)

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 85 | POST | `/api/sessions/:sessionId/templates` | ☐ | ☐ | ☐ | ☐ |
| 86 | GET | `/api/sessions/:sessionId/templates` | ☐ | ☐ | ☐ | ☐ |
| 87 | GET | `/api/sessions/:sessionId/templates/:id` | ☐ | ☐ | ☐ | ☐ |
| 88 | PUT | `/api/sessions/:sessionId/templates/:id` | ☐ | ☐ | ☐ | ☐ |
| 89 | DELETE | `/api/sessions/:sessionId/templates/:id` | ☐ | ☐ | ☐ | ☐ |

### PLUGINS (14 endpoints)

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 90 | GET | `/api/plugins` | ☐ | ☐ | ☐ | ☐ |
| 91 | POST | `/api/plugins/install` | ☐ | ☐ | ☐ | ☐ |
| 92 | POST | `/api/plugins/install-url` | ☐ | ☐ | ☐ | ☐ |
| 93 | GET | `/api/plugins/catalog` | ☐ | ☐ | ☐ | ☐ |
| 94 | GET | `/api/plugins/:id` | ☐ | ☐ | ☐ | ☐ |
| 95 | DELETE | `/api/plugins/:id` | ☐ | ☐ | ☐ | ☐ |
| 96 | POST | `/api/plugins/:id/enable` | ☐ | ☐ | ☐ | ☐ |
| 97 | POST | `/api/plugins/:id/disable` | ☐ | ☐ | ☐ | ☐ |
| 98 | PUT | `/api/plugins/:id/config` | ☐ | ☐ | ☐ | ☐ |
| 99 | GET | `/api/plugins/:id/config-ui` | ☐ | ☐ | ☐ | ☐ |
| 100 | PUT | `/api/plugins/:id/config/:sessionId` | ☐ | ☐ | ☐ | ☐ |
| 101 | PUT | `/api/plugins/:id/sessions` | ☐ | ☐ | ☐ | ☐ |
| 102 | POST | `/api/plugins/:id/update` | ☐ | ☐ | ☐ | ☐ |
| 103 | GET | `/api/plugins/:id/health` | ☐ | ☐ | ☐ | ☐ |

---

## CRM USE CASES

1. **Order Confirmation Template** — "Hi {{patient_name}}, your order #{{order_id}} for {{product_name}} is confirmed. Total: {{total_price}} DZD."
2. **Appointment Reminder** — "Reminder: Your appointment with Dr. {{doctor_name}} is on {{appointment_date}} at {{appointment_time}}."
3. **Campaign Builder** — Select template, define vars, map to contact list, preview, send.

---

## IMPLEMENTATION DETAILS

### Service Layer: `src/lib/services/openwa.templates.ts`

```typescript
export const TemplatesService = {
  async create(sessionId: string, template: TemplateInput) {
    return openwa.post(`/sessions/${sessionId}/templates`, template);
  },
  async list(sessionId: string) {
    return openwa.get(`/sessions/${sessionId}/templates`);
  },
  async get(sessionId: string, templateId: string) {
    return openwa.get(`/sessions/${sessionId}/templates/${templateId}`);
  },
  async update(sessionId: string, templateId: string, template: Partial<TemplateInput>) {
    return openwa.put(`/sessions/${sessionId}/templates/${templateId}`, template);
  },
  async delete(sessionId: string, templateId: string) {
    return openwa.delete(`/sessions/${sessionId}/templates/${templateId}`);
  },
};

interface TemplateInput {
  name: string;
  body: string;
  header?: string;
  footer?: string;
  varsSchema?: Record<string, { required: boolean; default?: string }>;
  category?: 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';
  language?: string;
}
```

### Variable Interpolation

**File:** `src/lib/utils/template.ts`

```typescript
/**
 * Interpolate template variables.
 * Template: "Hi {{patient_name}}, your order {{order_id}} is confirmed."
 * Vars: { patient_name: "Ahmed", order_id: "12345" }
 * Result: "Hi Ahmed, your order 12345 is confirmed."
 */
export function interpolateTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
    return vars[varName] !== undefined ? vars[varName] : match; // Leave unreplaced vars as-is
  });
}

/**
 * Extract required variable names from template body
 */
export function extractTemplateVars(template: string): string[] {
  const matches = template.matchAll(/\{\{(\w+)\}\}/g);
  return [...new Set([...matches].map(m => m[1]))];
}
```

### Template Cache Model

Already created in Prompt 01. Ensure these fields:

```typescript
interface WhatsAppTemplate {
  openwaId: string;
  sessionId: string;
  name: string;
  body: string;
  header?: string;
  footer?: string;
  varsSchema: Record<string, { required: boolean; default?: string }>;
  category: string;
  language: string;
  isActive: boolean;
  usageCount: number;
  createdAt: Date;
  updatedAt: Date;
}
```

### Template React Hook

**File:** `src/hooks/useTemplates.ts`

```typescript
export function useTemplates(sessionId?: string) {
  const query = useQuery({
    queryKey: ['whatsapp-templates', sessionId],
    queryFn: () => fetchTemplates(sessionId!),
    enabled: !!sessionId,
  });
  
  const createMutation = useMutation({
    mutationFn: (data: TemplateInput) => createTemplate(sessionId!, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['whatsapp-templates', sessionId] }),
  });
  
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<TemplateInput> }) =>
      updateTemplate(sessionId!, id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['whatsapp-templates', sessionId] }),
  });
  
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTemplate(sessionId!, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['whatsapp-templates', sessionId] }),
  });
  
  return {
    templates: query.data ?? [],
    isLoading: query.isLoading,
    createTemplate: createMutation.mutateAsync,
    updateTemplate: updateMutation.mutateAsync,
    deleteTemplate: deleteMutation.mutateAsync,
    isMutating: createMutation.isPending || updateMutation.isPending || deleteMutation.isPending,
  };
}
```

### Plugin Service Layer

**File:** `src/lib/services/openwa.plugins.ts`

```typescript
export const PluginsService = {
  async list() {
    return openwa.get('/api/plugins');
  },
  async install(pluginId: string) {
    return openwa.post('/api/plugins/install', { pluginId });
  },
  async installFromUrl(url: string) {
    return openwa.post('/api/plugins/install-url', { url });
  },
  async getCatalog() {
    return openwa.get('/api/plugins/catalog');
  },
  async get(pluginId: string) {
    return openwa.get(`/api/plugins/${pluginId}`);
  },
  async uninstall(pluginId: string) {
    return openwa.delete(`/api/plugins/${pluginId}`);
  },
  async enable(pluginId: string) {
    return openwa.post(`/api/plugins/${pluginId}/enable`);
  },
  async disable(pluginId: string) {
    return openwa.post(`/api/plugins/${pluginId}/disable`);
  },
  async updateConfig(pluginId: string, config: Record<string, unknown>) {
    return openwa.put(`/api/plugins/${pluginId}/config`, config);
  },
  async getConfigUI(pluginId: string) {
    return openwa.get(`/api/plugins/${pluginId}/config-ui`);
  },
  async updateSessionConfig(pluginId: string, sessionId: string, config: Record<string, unknown>) {
    return openwa.put(`/api/plugins/${pluginId}/config/${sessionId}`, config);
  },
  async updateSessions(pluginId: string, sessionIds: string[]) {
    return openwa.put(`/api/plugins/${pluginId}/sessions`, { sessionIds });
  },
  async checkForUpdates(pluginId: string) {
    return openwa.post(`/api/plugins/${pluginId}/update`);
  },
  async getHealth(pluginId: string) {
    return openwa.get(`/api/plugins/${pluginId}/health`);
  },
};
```

### UI: Templates Page

**File:** `src/app/(dashboard)/whatsapp/templates/page.tsx`

Create a full template management page:
- **Table** listing all templates with columns: Name, Category, Variables, Usage Count, Actions
- **Create button** opening a modal with: Name input, Body textarea with `{{var}}` highlighting, Header/Footer optional inputs, Category selector
- **Variable detection** — auto-extract `{{var}}` from body and display as required variables
- **Preview panel** — live preview with sample data
- **Edit/Delete** actions on each row
- **Test send** button — sends the template to the agent's own number with sample data

### UI: Template Editor Component

**File:** `src/components/whatsapp/TemplateEditor.tsx`

- Monaco-style editor or simple textarea with `{{var}}` syntax highlighting
- Real-time variable extraction and display
- Variable input fields for preview
- Character count
- Category badge selector

---

## VERIFICATION

1. All 5 Template methods call correct OpenWA endpoints
2. All 14 Plugin methods call correct OpenWA endpoints
3. `interpolateTemplate("Hello {{name}}", { name: "Ahmed" })` returns `"Hello Ahmed"`
4. `extractTemplateVars("Hi {{name}}, your order {{id}}")` returns `["name", "id"]`
5. Template CRUD page renders with table, create/edit/delete
6. Variable detection auto-populates required fields
7. Test send works with sample data
8. Plugin management page lists plugins with enable/disable/config actions
9. `npx tsc --noEmit` passes

---

## STOP CONDITION

All 19 endpoint checkboxes ✅. Template CRUD works, variable interpolation works, plugins can be installed/enabled/configured.
