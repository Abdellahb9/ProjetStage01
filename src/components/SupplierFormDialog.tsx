import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  MenuItem,
  TextField,
} from '@mui/material';
import { writeErrorMessage } from '../utils/apiError';
import type { SupplierData } from '../utils/api';
import { parseFormNumber, validateSupplierForm } from '../utils/validation';
import type { FormErrors, SupplierFormValues } from '../utils/validation';
import { SUPPLIER_STATUSES, statusLabel, useFormDialog } from './ui';

export type SupplierInput = Omit<SupplierData, 'id' | 'productsCount'>;

/** Render it with a new `key` each time it opens, so the form starts blank. */
interface SupplierFormDialogProps {
  open: boolean;
  /** Saves the supplier; a thrown error keeps the dialog open with a message. */
  onSave: (input: SupplierInput) => Promise<void>;
  onClose: () => void;
}

const FIELD_ORDER: (keyof SupplierFormValues)[] = ['name', 'email', 'phone', 'address', 'rating', 'leadTime', 'status'];

const BLANK: SupplierFormValues = {
  name: '',
  email: '',
  phone: '',
  address: '',
  rating: '4',
  leadTime: '7',
  status: 'Actif',
};

export default function SupplierFormDialog({ open, onSave, onClose }: SupplierFormDialogProps) {
  const titleId = useId();
  const [values, setValues] = useState<SupplierFormValues>(BLANK);
  const [errors, setErrors] = useState<FormErrors<SupplierFormValues>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dialog = useFormDialog(saving, onClose);
  const fields = useRef<Partial<Record<keyof SupplierFormValues, HTMLInputElement | null>>>({});

  const fieldProps = (field: keyof SupplierFormValues) => ({
    name: field,
    value: values[field],
    onChange: (e: { target: { value: string } }) => {
      setValues((prev) => ({ ...prev, [field]: e.target.value }));
      if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    },
    error: Boolean(errors[field]),
    helperText: errors[field],
    inputRef: (el: HTMLInputElement | null) => {
      fields.current[field] = el;
    },
    fullWidth: true,
  });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateSupplierForm(values);
    setErrors(found);
    const firstInvalid = FIELD_ORDER.find((field) => found[field]);
    if (firstInvalid) {
      fields.current[firstInvalid]?.focus();
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await onSave({
        name: values.name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        address: values.address.trim(),
        rating: parseFormNumber(values.rating),
        leadTime: parseFormNumber(values.leadTime),
        status: values.status as SupplierInput['status'],
      });
    } catch (error) {
      setSaveError(writeErrorMessage(error, 'Le fournisseur n’a pas pu être enregistré. Vérifiez la connexion, puis réessayez.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={dialog.onClose} aria-labelledby={titleId} maxWidth="sm" fullWidth>
      <Box component="form" noValidate onSubmit={handleSubmit}>
        <DialogTitle id={titleId}>Ajouter un fournisseur</DialogTitle>
        <DialogContent sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2.5, '&&': { pt: 1 } }}>
          {saveError && (
            <Alert severity="error" sx={{ gridColumn: '1 / -1' }}>
              {saveError}
            </Alert>
          )}
          <TextField
            {...fieldProps('name')}
            label="Nom"
            required
            autoComplete="organization"
            autoFocus={dialog.autoFocus}
            sx={{ gridColumn: '1 / -1' }}
          />
          <TextField
            {...fieldProps('email')}
            label="E-mail"
            type="email"
            required
            autoComplete="email"
            slotProps={{ htmlInput: { spellCheck: false, autoCapitalize: 'none' } }}
          />
          <TextField {...fieldProps('phone')} label="Téléphone" type="tel" autoComplete="tel" />
          <TextField {...fieldProps('address')} label="Adresse" autoComplete="street-address" sx={{ gridColumn: '1 / -1' }} />
          <TextField
            {...fieldProps('rating')}
            label="Note"
            type="number"
            slotProps={{
              htmlInput: { min: 0, max: 5, step: 0.5, inputMode: 'decimal' },
              input: { endAdornment: <InputAdornment position="end">/ 5</InputAdornment> },
            }}
          />
          <TextField
            {...fieldProps('leadTime')}
            label="Délai de livraison"
            type="number"
            slotProps={{
              htmlInput: { min: 0, step: 1, inputMode: 'numeric' },
              input: { endAdornment: <InputAdornment position="end">jours</InputAdornment> },
            }}
          />
          <TextField {...fieldProps('status')} select label="Statut">
            {SUPPLIER_STATUSES.map((status) => (
              <MenuItem key={status} value={status}>
                {statusLabel(status)}
              </MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={saving}>
            Annuler
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={saving}
            startIcon={saving ? <CircularProgress size={16} color="inherit" aria-hidden /> : undefined}
          >
            {saving ? 'Enregistrement…' : 'Ajouter le fournisseur'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
