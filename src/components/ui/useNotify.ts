import { createContext, useContext } from 'react';

export type NotificationSeverity = 'success' | 'error' | 'info' | 'warning';
export type Notify = (message: string, severity?: NotificationSeverity) => void;

export const NotificationContext = createContext<Notify | null>(null);

/** Shows a short message at the bottom of the screen (one at a time, for the whole app). */
export function useNotify(): Notify {
  const notify = useContext(NotificationContext);
  if (!notify) throw new Error('useNotify must be used inside <NotificationProvider>');
  return notify;
}
