import { useCallback, useState } from 'react';
import type { ReactNode, SyntheticEvent } from 'react';
import { Alert, Snackbar } from '@mui/material';
import { NotificationContext } from './useNotify';
import type { NotificationSeverity } from './useNotify';

interface Notification {
  key: number;
  message: string;
  severity: NotificationSeverity;
}

export default function NotificationProvider({ children }: { children: ReactNode }) {
  const [notification, setNotification] = useState<Notification | null>(null);
  const [open, setOpen] = useState(false);

  const notify = useCallback((message: string, severity: NotificationSeverity = 'success') => {
    setNotification({ key: Date.now(), message, severity });
    setOpen(true);
  }, []);

  const handleClose = (_event?: SyntheticEvent | Event, reason?: string) => {
    if (reason === 'clickaway') return;
    setOpen(false);
  };

  return (
    <NotificationContext.Provider value={notify}>
      {children}
      {notification && (
        <Snackbar
          key={notification.key}
          open={open}
          autoHideDuration={notification.severity === 'error' ? 8000 : 5000}
          onClose={handleClose}
        >
          <Alert
            severity={notification.severity}
            variant="filled"
            onClose={handleClose}
            closeText="Fermer"
            // Errors interrupt; confirmations are announced politely.
            role={notification.severity === 'error' ? 'alert' : 'status'}
            sx={{ width: '100%', alignItems: 'center' }}
          >
            {notification.message}
          </Alert>
        </Snackbar>
      )}
    </NotificationContext.Provider>
  );
}
