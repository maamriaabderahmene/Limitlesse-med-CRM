import { create } from 'zustand';

interface PresenceState {
  isPresent: boolean;
  sessionStartedAt: Date | null;
  currentSessionId: string | null;
  setPresent: (sessionId: string, startedAt: Date | string) => void;
  setAbsent: () => void;
}

export const usePresenceStore = create<PresenceState>((set) => ({
  isPresent: false,
  sessionStartedAt: null,
  currentSessionId: null,
  setPresent: (sessionId, startedAt) =>
    set({ isPresent: true, currentSessionId: sessionId, sessionStartedAt: typeof startedAt === 'string' ? new Date(startedAt) : startedAt }),
  setAbsent: () =>
    set({ isPresent: false, currentSessionId: null, sessionStartedAt: null }),
}));
