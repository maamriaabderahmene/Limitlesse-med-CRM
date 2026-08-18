'use client';

import { Snackbar, Alert, AlertColor, Button } from '@mui/material';
import { useSnackbarStore } from './useAppSnackbar';

/**
 * Global toast notification system.
 * Must be placed at the root of your app.
 * Use useAppSnackbar hook to trigger toasts.
 */
export function AppSnackbar() {
  const { messages, removeMessage } = useSnackbarStore();

  return (
    <>
      {messages.map((message, index) => (
        <Snackbar
          key={message.id}
          open
          autoHideDuration={message.duration ?? 4000}
          onClose={() => removeMessage(message.id)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          sx={{ bottom: { xs: 16 + index * 60, sm: 24 + index * 60 } }}
        >
          <Alert
            onClose={() => removeMessage(message.id)}
            severity={message.severity as AlertColor}
            variant="filled"
            sx={{ width: '100%', maxWidth: 400 }}
            action={
              message.action ||
              (message.onUndo ? (
                <Button
                  color="inherit"
                  size="small"
                  onClick={() => {
                    message.onUndo?.();
                    removeMessage(message.id);
                  }}
                >
                  {message.undoLabel || 'Undo'}
                </Button>
              ) : undefined)
            }
          >
            {message.message}
          </Alert>
        </Snackbar>
      ))}
    </>
  );
}

export { useSnackbarStore as useAppSnackbar };