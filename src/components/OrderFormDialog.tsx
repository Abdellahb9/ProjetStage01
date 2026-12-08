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
  IconButton,
  MenuItem,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import Add from '@mui/icons-material/Add';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import { writeErrorMessage } from '../utils/apiError';
import { calculateOrderTotal, populateOrderItemFromProduct, sameId } from '../utils/api';
import type { OrderData, OrderItem, ProductData, SupplierData } from '../utils/api';
import { formatCurrency, toIsoDate } from '../utils/format';
import { parseFormNumber, validateOrderForm } from '../utils/validation';
import type { OrderFormErrors, OrderFormValues } from '../utils/validation';
import { useFormDialog } from './ui';

/** What the form collects; the page adds the number, status, author and dates. */
export type OrderDraft = Pick<
  OrderData,
  'supplierId' | 'expectedDate' | 'customerName' | 'customerPhone' | 'customerAddress' | 'items' | 'totalAmount'
>;

/** Render it with a new `key` each time it opens, so the form starts blank. */
interface OrderFormDialogProps {
  open: boolean;
  suppliers: SupplierData[];
  products: ProductData[];
  /** Saves the order; a thrown error keeps the dialog open with a message. */
  onSave: (draft: OrderDraft) => Promise<void>;
  onClose: () => void;
}

type Line = { key: number; productId: string; quantity: string };
type ScalarField = Exclude<keyof OrderFormValues, 'items'>;

const FIELD_ORDER: ScalarField[] = ['customerName', 'customerPhone', 'customerAddress', 'supplierId', 'expectedDate'];
const DEFAULT_LEAD_DAYS = 7;

const inDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
};

export default function OrderFormDialog({ open, suppliers, products, onSave, onClose }: OrderFormDialogProps) {
  const titleId = useId();
  const nextKey = useRef(1);
  const [values, setValues] = useState<Omit<OrderFormValues, 'items'>>({
    customerName: '',
    customerPhone: '',
    customerAddress: '',
    supplierId: '',
    expectedDate: inDays(DEFAULT_LEAD_DAYS),
  });
  const [lines, setLines] = useState<Line[]>([{ key: 0, productId: '', quantity: '1' }]);
  const [errors, setErrors] = useState<OrderFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dialog = useFormDialog(saving, onClose);
  const fields = useRef<Partial<Record<ScalarField, HTMLInputElement | null>>>({});
  const lineFields = useRef(new Map<string, HTMLInputElement | null>());
  const today = toIsoDate(new Date());

  const productOf = (id: string) => products.find((p) => sameId(p.id, id));
  const lineTotal = (line: Line) => (productOf(line.productId)?.price ?? 0) * Math.max(0, parseFormNumber(line.quantity));
  const total = lines.reduce((sum, line) => sum + (line.productId ? lineTotal(line) : 0), 0);

  const fieldProps = (field: ScalarField) => ({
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

  const updateLine = (key: number, patch: Partial<Line>) => {
    setLines((prev) => prev.map((line) => (line.key === key ? { ...line, ...patch } : line)));
    setErrors((prev) => ({ ...prev, items: undefined, itemQuantity: undefined }));
  };
  const addLine = () => {
    const key = nextKey.current++;
    setLines((prev) => [...prev, { key, productId: '', quantity: '1' }]);
    // Move focus to the new line's product, so keyboard users land where they need to be.
    requestAnimationFrame(() => lineFields.current.get(`product-${key}`)?.focus());
  };
  const removeLine = (key: number) => setLines((prev) => prev.filter((line) => line.key !== key));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateOrderForm({ ...values, items: lines }, today);
    setErrors(found);
    const firstField = FIELD_ORDER.find((field) => found[field]);
    if (firstField) {
      fields.current[firstField]?.focus();
      return;
    }
    if (found.items) {
      lineFields.current.get(`product-${lines[0].key}`)?.focus();
      return;
    }
    if (found.itemQuantity) {
      const index = Number(Object.keys(found.itemQuantity)[0]);
      lineFields.current.get(`quantity-${lines[index].key}`)?.focus();
      return;
    }

    const items: OrderItem[] = lines
      .filter((line) => line.productId)
      .map((line) => {
        const product = productOf(line.productId);
        return populateOrderItemFromProduct(
          { productId: product?.id ?? line.productId, name: '', unitPrice: 0, quantity: parseFormNumber(line.quantity) },
          product,
        );
      });

    setSaving(true);
    setSaveError(null);
    try {
      await onSave({
        supplierId: values.supplierId,
        expectedDate: values.expectedDate,
        customerName: values.customerName.trim(),
        customerPhone: values.customerPhone.trim(),
        customerAddress: values.customerAddress.trim(),
        items,
        totalAmount: calculateOrderTotal(items),
      });
    } catch (error) {
      setSaveError(writeErrorMessage(error, 'La commande n’a pas pu être envoyée. Vérifiez la connexion, puis réessayez.'));
    } finally {
      setSaving(false);
    }
  };

  const sectionTitle = (text: string) => (
    <Typography variant="subtitle1" component="h3" sx={{ gridColumn: '1 / -1', mt: 1 }}>
      {text}
    </Typography>
  );

  return (
    <Dialog open={open} onClose={dialog.onClose} aria-labelledby={titleId} maxWidth="md" fullWidth>
      <Box component="form" noValidate onSubmit={handleSubmit}>
        <DialogTitle id={titleId}>Passer une commande</DialogTitle>
        <DialogContent sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2.5, '&&': { pt: 1 } }}>
          {saveError && (
            <Alert severity="error" sx={{ gridColumn: '1 / -1' }}>
              {saveError}
            </Alert>
          )}

          {sectionTitle('Client')}
          <TextField {...fieldProps('customerName')} label="Nom complet" required autoComplete="name" autoFocus={dialog.autoFocus} />
          <TextField {...fieldProps('customerPhone')} label="Téléphone" type="tel" required autoComplete="tel" />
          <TextField
            {...fieldProps('customerAddress')}
            label="Adresse de livraison"
            required
            autoComplete="street-address"
            multiline
            minRows={2}
            sx={{ gridColumn: '1 / -1' }}
          />

          {sectionTitle('Fournisseur et date')}
          <TextField {...fieldProps('supplierId')} select label="Fournisseur" required>
            {suppliers.map((supplier) => (
              <MenuItem key={supplier.id} value={String(supplier.id)}>
                {supplier.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            {...fieldProps('expectedDate')}
            label="Livraison souhaitée"
            type="date"
            required
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today } }}
          />

          {sectionTitle('Articles')}
          <Box component="ul" sx={{ gridColumn: '1 / -1', listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 2 }}>
            {lines.map((line, index) => {
              const product = productOf(line.productId);
              const productError = index === 0 ? errors.items : undefined;
              const quantityError = errors.itemQuantity?.[index];
              return (
                <Box
                  component="li"
                  key={line.key}
                  aria-label={`Article ${index + 1}`}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr 6.5rem auto', sm: 'minmax(0, 1fr) 7rem 8rem auto' },
                    gap: 1.5,
                    alignItems: 'start',
                  }}
                >
                  <TextField
                    select
                    label="Produit"
                    value={line.productId}
                    onChange={(e) => updateLine(line.key, { productId: e.target.value })}
                    error={Boolean(productError)}
                    helperText={productError}
                    inputRef={(el: HTMLInputElement | null) => {
                      lineFields.current.set(`product-${line.key}`, el);
                    }}
                    sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }}
                  >
                    {products.map((p) => (
                      <MenuItem key={p.id} value={String(p.id)}>
                        {p.name}, {formatCurrency(p.price)}
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    label="Quantité"
                    type="number"
                    value={line.quantity}
                    onChange={(e) => updateLine(line.key, { quantity: e.target.value })}
                    error={Boolean(quantityError)}
                    helperText={quantityError}
                    inputRef={(el: HTMLInputElement | null) => {
                      lineFields.current.set(`quantity-${line.key}`, el);
                    }}
                    slotProps={{ htmlInput: { min: 1, step: 1, inputMode: 'numeric' } }}
                  />
                  <Box sx={{ alignSelf: 'center', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    <Typography variant="caption" color="text.secondary" component="div">
                      Sous-total
                    </Typography>
                    <Typography sx={{ fontWeight: 500 }}>{product ? formatCurrency(lineTotal(line)) : '—'}</Typography>
                  </Box>
                  <Tooltip title="Retirer l’article">
                    <span style={{ alignSelf: 'center' }}>
                      <IconButton
                        aria-label={`Retirer l’article ${index + 1}`}
                        onClick={() => removeLine(line.key)}
                        disabled={lines.length === 1}
                      >
                        <DeleteOutline fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Box>
              );
            })}
          </Box>

          <Box
            sx={{
              gridColumn: '1 / -1',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
              pt: 2,
              borderTop: 1,
              borderColor: 'divider',
            }}
          >
            <Button startIcon={<Add />} onClick={addLine}>
              Ajouter un article
            </Button>
            <Typography aria-live="polite" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>
              Total&nbsp;: {formatCurrency(total)}
            </Typography>
          </Box>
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
            {saving ? 'Envoi…' : 'Passer la commande'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
