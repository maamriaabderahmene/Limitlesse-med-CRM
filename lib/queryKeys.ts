export const QK = {
  whatsapp: {
    sessions: {
      all: () => ['whatsapp', 'sessions'] as const,
      list: (p?: object) => ['whatsapp', 'sessions', 'list', p] as const,
      detail: (id: string) => ['whatsapp', 'sessions', 'detail', id] as const,
    },
    messages: {
      all: (sessionId: string) => ['whatsapp', 'messages', sessionId] as const,
      list: (sessionId: string, p?: object) => ['whatsapp', 'messages', sessionId, 'list', p] as const,
      history: (sessionId: string, chatId: string) => ['whatsapp', 'messages', sessionId, 'history', chatId] as const,
    },
    contacts: {
      all: (sessionId: string) => ['whatsapp', 'contacts', sessionId] as const,
      list: (sessionId: string, p?: object) => ['whatsapp', 'contacts', sessionId, 'list', p] as const,
    },
    groups: {
      all: (sessionId: string) => ['whatsapp', 'groups', sessionId] as const,
      list: (sessionId: string, p?: object) => ['whatsapp', 'groups', sessionId, 'list', p] as const,
    },
    templates: {
      all: (sessionId: string) => ['whatsapp', 'templates', sessionId] as const,
      list: (sessionId: string) => ['whatsapp', 'templates', sessionId, 'list'] as const,
    },
    channels: {
      all: (sessionId: string) => ['whatsapp', 'channels', sessionId] as const,
    },
    labels: {
      all: (sessionId: string) => ['whatsapp', 'labels', sessionId] as const,
    },
    webhooks: {
      all: (sessionId: string) => ['whatsapp', 'webhooks', sessionId] as const,
    },
    plugins: {
      all: () => ['whatsapp', 'plugins'] as const,
    },
    stats: {
      all: () => ['whatsapp', 'stats'] as const,
      overview: () => ['whatsapp', 'stats', 'overview'] as const,
    },
    status: {
      all: (sessionId: string) => ['whatsapp', 'status', sessionId] as const,
    },
    catalog: {
      all: (sessionId: string) => ['whatsapp', 'catalog', sessionId] as const,
    },
    infra: {
      all: () => ['whatsapp', 'infra'] as const,
    },
    apiKeys: {
      all: () => ['whatsapp', 'api-keys'] as const,
    },
    audit: {
      all: () => ['whatsapp', 'audit'] as const,
    },
    health: {
      all: () => ['whatsapp', 'health'] as const,
    },
  },

  businesses: {
    all: () => ['businesses'] as const,
    list: (p?: object) => ['businesses', 'list', p] as const,
    detail: (id: string) => ['businesses', 'detail', id] as const,
    meta: {
      categories: () => ['businesses', 'meta', 'categories'] as const,
    },
  },
  callLogs: {
    all: () => ['callLogs'] as const,
    list: (p?: object) => ['callLogs', 'list', p] as const,
  },
  users: {
    all: () => ['users'] as const,
    list: (p?: object) => ['users', 'list', p] as const,
    detail: (id: string) => ['users', 'detail', id] as const,
    assignable: () => ['users', 'assignable'] as const,
  },
  sessions: {
    all: () => ['sessions'] as const,
    list: (p?: object) => ['sessions', 'list', p] as const,
  },
  analytics: {
    all: () => ['analytics'] as const,
    dashboard: (timeRange?: string) => ['analytics', 'dashboard', timeRange] as const,
  },
  audit: {
    all: () => ['audit'] as const,
    list: (p?: object) => ['audit', 'list', p] as const,
  },
  comments: {
    all: () => ['comments'] as const,
    list: (businessId: string) => ['comments', 'list', businessId] as const,
  },
  notes: {
    all: () => ['notes'] as const,
    list: (businessId: string) => ['notes', 'list', businessId] as const,
  },
  assignments: {
    all: () => ['assignments'] as const,
    list: (p?: object) => ['assignments', 'list', p] as const,
  },
  import: {
    all: () => ['import'] as const,
    batches: (p?: object) => ['import', 'batches', p] as const,
  },
  surveyTypes: {
    all: () => ['surveyTypes'] as const,
    list: (p?: object) => ['surveyTypes', 'list', p] as const,
    detail: (id: string) => ['surveyTypes', 'detail', id] as const,
  },
  surveys: {
    all: () => ['surveys'] as const,
    list: (p?: object) => ['surveys', 'list', p] as const,
    detail: (id: string) => ['surveys', 'detail', id] as const,
  },
  surveyResults: {
    list: (p?: object) => ['surveyResults', 'list', p] as const,
    detail: (id: string) => ['surveyResults', 'detail', id] as const,
    byClient: (clientId: string) => ['surveyResults', 'client', clientId] as const,
  },
  surveyAnalytics: {
    all: () => ['surveyAnalytics'] as const,
    dashboard: (p?: object) => ['surveyAnalytics', 'dashboard', p] as const,
  },
  categories: {
    all: () => ['categories'] as const,
  },
  clients: {
    all: () => ['clients'] as const,
    list: (p?: object) => ['clients', 'list', p] as const,
    detail: (id: string) => ['clients', 'detail', id] as const,
    purchases: (id: string) => ['clients', 'purchases', id] as const,
    contactHistory: (id: string) => ['clients', 'contactHistory', id] as const,
    contactNotes: (id: string) => ['clients', 'contactNotes', id] as const,
  },
  products: {
    all: () => ['products'] as const,
    list: (p?: object) => ['products', 'list', p] as const,
    detail: (id: string) => ['products', 'detail', id] as const,
    categories: () => ['products', 'categories'] as const,
  },
  notifications: {
    all: () => ['notifications'] as const,
    list: (p?: object) => ['notifications', 'list', p] as const,
    unread: () => ['notifications', 'unread'] as const,
  },
  social: {
    all: () => ['social'] as const,
    list: (p?: object) => ['social', 'list', p] as const,
    detail: (id: string) => ['social', 'detail', id] as const,
    comments: (postId: string) => ['social', 'comments', postId] as const,
  },
};
