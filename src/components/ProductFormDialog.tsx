import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Alert,
  Autocomplete,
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
import { sameId } from '../utils/api';
import type { ProductData, SupplierData } from '../utils/api';
import { DEFAULT_REORDER_POINT } from '../utils/stock';
import { parseFormNumber, validateProductForm } from '../utils/validation';
import type { FormErrors, ProductFormValues } from '../utils/validation';
import { useFieldFocus, useFormDialog } from './ui';

export type ProductInput = Omit<ProductData, 'id'>;

/** Render it with a new `key` each time it opens, so the form starts from `product`. */
interface ProductFormDialogProps {
  open: boolean;
  /** The product being edited, or null to add one. */
  product: ProductData | null;
  suppliers: SupplierData[];
  /** Existing category names, offered as suggestions. */
  categories: string[];
  /** Saves the product; a thrown error keeps the dialog open with a message. */
  onSave: (input: ProductInput) => Promise<void>;
  onClose: () => void;
}

const FIELD_ORDER: (keyof ProductFormValues)[] = [
  'name',
  'category',
  'supplierId',
  'quantity',
  'price',
  'reorderPoint',
  'description',
];

const toValues = (product: ProductData | null, suppliers: SupplierData[]): ProductFormValues => ({
  name: product?.name ?? '',
  category: product?.category ?? '',
  // A supplier that was deleted since counts as none, so the form asks for one.
  supplierId: product && suppliers.some((s) => sameId(s.id, product.supplierId)) ? String(product.supplierId) : '',
  quantity: product ? String(product.quantity ?? 0) : '',
  price: product ? String(product.price ?? '') : '',
  reorderPoint: String(product?.reorderPoint ?? DEFAULT_REORDER_POINT),
  description: product?.description ?? '',
});

export default function ProductFormDialog({
  open,
  product,
  suppliers,
  categories,
  onSave,
  onClose,
}: ProductFormDialogProps) {
  const titleId = useId();
  const [values, setValues] = useState<ProductFormValues>(() => toValues(product, suppliers));
  const [errors, setErrors] = useState<FormErrors<ProductFormValues>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dialog = useFormDialog(saving, onClose);
  const { register, focus } = useFieldFocus<keyof ProductFormValues>();

  const set = (field: keyof ProductFormValues) => (value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  // Name, error message and focus target, shared by every field.
  const baseProps = (field: keyof ProductFormValues) => ({
    name: field,
    error: Boolean(errors[field]),
    helperText: errors[field],
    inputRef: register(field),
    fullWidth: true,
  });

  const fieldProps = (field: keyof ProductFormValues) => ({
    ...baseProps(field),
    value: values[field],
    onChange: (e: { target: { value: string } }) => set(field)(e.target.value),
  });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateProductForm(values);
    setErrors(found);
    const firstInvalid = FIELD_ORDER.find((field) => found[field]);
    if (firstInvalid) {
      focus(firstInvalid);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await onSave({
        name: values.name.trim(),
        category: values.category.trim(),
        supplierId: values.supplierId,
        quantity: parseFormNumber(values.quantity),
        price: parseFormNumber(values.price),
        reorderPoint: parseFormNumber(values.reorderPoint, DEFAULT_REORDER_POINT),
        description: values.description.trim(),
      });
    } catch (error) {
      setSaveError(
        writeErrorMessage(error, 'Le produit n’a pas pu être enregistré. Vérifiez la connexion, puis réessayez.'),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={dialog.onClose} aria-labelledby={titleId} maxWidth="sm" fullWidth>
      <Box component="form" noValidate onSubmit={handleSubmit}>
        <DialogTitle id={titleId}>{product ? 'Modifier le produit' : 'Ajouter un produit'}</DialogTitle>
        <DialogContent
          sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2.5, '&&': { pt: 1 } }}
        >
          {saveError && (
            <Alert severity="error" sx={{ gridColumn: '1 / -1' }}>
              {saveError}
            </Alert>
          )}
          <TextField
            {...fieldProps('name')}
            label="Nom"
            required
            autoComplete="off"
            autoFocus={dialog.autoFocus}
            sx={{ gridColumn: '1 / -1' }}
          />
          <Autocomplete
            freeSolo
            options={categories}
            inputValue={values.category}
            onInputChange={(_, value) => set('category')(value)}
            renderInput={(params) => <TextField {...params} {...baseProps('category')} label="Catégorie" required />}
          />
          <TextField {...fieldProps('supplierId')} select label="Fournisseur" required>
            {suppliers.map((supplier) => (
              <MenuItem key={supplier.id} value={String(supplier.id)}>
                {supplier.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            {...fieldProps('quantity')}
            label="Quantité en stock"
            type="number"
            required
            slotProps={{ htmlInput: { min: 0, step: 1, inputMode: 'numeric' } }}
          />
          <TextField
            {...fieldProps('price')}
            label="Prix unitaire"
            type="number"
            required
            slotProps={{
              htmlInput: { min: 0, step: 0.01, inputMode: 'decimal' },
              input: { endAdornment: <InputAdornment position="end">€</InputAdornment> },
            }}
          />
          <TextField
            {...fieldProps('reorderPoint')}
            label="Seuil de réapprovisionnement"
            type="number"
            helperText={errors.reorderPoint ?? 'Le produit passe « À recommander » à ce niveau.'}
            slotProps={{ htmlInput: { min: 0, step: 1, inputMode: 'numeric' } }}
            sx={{ gridColumn: '1 / -1' }}
          />
          <TextField
            {...fieldProps('description')}
            label="Description"
            multiline
            minRows={3}
            sx={{ gridColumn: '1 / -1' }}
          />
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
            {saving ? 'Enregistrement…' : product ? 'Enregistrer' : 'Ajouter le produit'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
