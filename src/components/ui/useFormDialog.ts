import { useMediaQuery } from '@mui/material';

type CloseReason = 'backdropClick' | 'escapeKeyDown';

/** Close behavior and first-field focus shared by the form dialogs. */
export function useFormDialog(saving: boolean, onClose: () => void) {
  // On a phone, focusing a field opens the keyboard over half the form, so the
  // first field is focused only with a mouse or trackpad.
  const finePointer = useMediaQuery('(pointer: fine)', { noSsr: true });

  return {
    /** First field's `autoFocus`. */
    autoFocus: finePointer,
    /**
     * Dialog `onClose`. A stray click beside the form would throw away what was
     * typed, so only "Annuler" and Esc close it, and nothing does while saving.
     */
    onClose: (_event: object, reason: CloseReason) => {
      if (!saving && reason !== 'backdropClick') onClose();
    },
  };
}
