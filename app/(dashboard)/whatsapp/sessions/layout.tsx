'use client';

import { Box, Stack, Typography, Tabs, Tab } from '@mui/material';
import { Smartphone, List, PlusCircle } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';

const tabs = [
  { label: 'All Sessions', value: '/whatsapp/sessions', icon: List },
  { label: 'New Session', value: '/whatsapp/sessions/new', icon: PlusCircle },
];

export default function SessionsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  let activeTab = '/whatsapp/sessions';
  if (pathname === '/whatsapp/sessions/new') {
    activeTab = '/whatsapp/sessions/new';
  }

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" alignItems="center" spacing={1.5} mb={3}>
        <Smartphone size={28} />
        <Typography variant="h5" fontWeight={700}>WhatsApp Sessions</Typography>
      </Stack>

      <Tabs
        value={activeTab}
        onChange={(_, v) => router.push(v)}
        sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
      >
        {tabs.map((tab) => (
          <Tab
            key={tab.value}
            value={tab.value}
            label={tab.label}
            icon={<tab.icon size={18} />}
            iconPosition="start"
          />
        ))}
      </Tabs>

      {children}
    </Box>
  );
}
