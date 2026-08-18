import { create } from 'zustand';
import { ReactNode } from 'react';

export type SnackbarSeverity = 'success' | 'error' | 'warning' | 'info';

export interface ShowSnackbarOptions {
  duration?: number;
  action?: ReactNode;
  onUndo?: () => void;
  undoLabel?: string;
}

export interface ShowCustomSnackbarOptions extends ShowSnackbarOptions {
  message: string;
  severity: SnackbarSeverity;
}

export interface SnackbarMessage {
  id: string;
  message: string;
  severity: SnackbarSeverity;
  duration?: number;
  action?: ReactNode;
  onUndo?: () => void;
  undoLabel?: string;
}

interface SnackbarStore {
  messages: SnackbarMessage[];
  showSuccess: (message: string, options?: ShowSnackbarOptions) => void;
  showError: (message: string, options?: ShowSnackbarOptions) => void;
  showWarning: (message: string, options?: ShowSnackbarOptions) => void;
  showInfo: (message: string, options?: ShowSnackbarOptions) => void;
  showCustom: (options: ShowCustomSnackbarOptions) => void;
  removeMessage: (id: string) => void;
  clearAll: () => void;
}

let messageId = 0;

export const useSnackbarStore = create<SnackbarStore>((set) => ({
  messages: [],

  showSuccess: (message, options) => {
    set((state) => ({
      messages: [
        ...state.messages,
        { id: `snackbar-${++messageId}`, message, severity: 'success', ...options },
      ],
    }));
  },

  showError: (message, options) => {
    set((state) => ({
      messages: [
        ...state.messages,
        { id: `snackbar-${++messageId}`, message, severity: 'error', duration: 6000, ...options },
      ],
    }));
  },

  showWarning: (message, options) => {
    set((state) => ({
      messages: [
        ...state.messages,
        { id: `snackbar-${++messageId}`, message, severity: 'warning', ...options },
      ],
    }));
  },

  showInfo: (message, options) => {
    set((state) => ({
      messages: [
        ...state.messages,
        { id: `snackbar-${++messageId}`, message, severity: 'info', ...options },
      ],
    }));
  },

  showCustom: ({ message, severity, duration = 4000, action, onUndo, undoLabel }) => {
    set((state) => ({
      messages: [
        ...state.messages,
        { id: `snackbar-${++messageId}`, message, severity, duration, action, onUndo, undoLabel },
      ],
    }));
  },

  removeMessage: (id) => {
    set((state) => ({
      messages: state.messages.filter((m) => m.id !== id),
    }));
  },

  clearAll: () => {
    set({ messages: [] });
  },
}));

export const useAppSnackbar = useSnackbarStore;