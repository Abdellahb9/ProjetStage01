/** Loose check: something@something.tld, no spaces. The server stays the judge. */
export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export const MIN_PASSWORD_LENGTH = 6;

export type PasswordStrength = 'tooShort' | 'weak' | 'fair' | 'strong';

/** Same thresholds as before the redesign: <6, <8, <10, then strong. */
export function getPasswordStrength(password: string): PasswordStrength {
  if (password.length < MIN_PASSWORD_LENGTH) return 'tooShort';
  if (password.length < 8) return 'weak';
  if (password.length < 10) return 'fair';
  return 'strong';
}

/** Field name → message, only for the fields that are wrong. */
export type FormErrors<T> = Partial<Record<keyof T, string>>;

const isBlank = (value: string) => value.trim() === '';
const toNumber = (value: string) => (isBlank(value) ? NaN : Number(value.replace(',', '.')));
const isWholeAtLeastZero = (value: string) => Number.isInteger(toNumber(value)) && toNumber(value) >= 0;

/** The product form, as typed (numbers are still text). */
export interface ProductFormValues {
  name: string;
  category: string;
  supplierId: string;
  quantity: string;
  price: string;
  reorderPoint: string;
  description: string;
}

export function validateProductForm(values: ProductFormValues): FormErrors<ProductFormValues> {
  const errors: FormErrors<ProductFormValues> = {};
  if (isBlank(values.name)) errors.name = 'Indiquez le nom du produit.';
  if (isBlank(values.category)) errors.category = 'Indiquez une catégorie.';
  if (isBlank(values.supplierId)) errors.supplierId = 'Choisissez un fournisseur.';
  if (!isWholeAtLeastZero(values.quantity)) errors.quantity = 'Indiquez un nombre entier, 0 ou plus.';
  // A price of 0 would leave the product out of order totals.
  if (!(toNumber(values.price) > 0)) errors.price = 'Indiquez un prix supérieur à 0.';
  if (!isBlank(values.reorderPoint) && !isWholeAtLeastZero(values.reorderPoint)) {
    errors.reorderPoint = 'Indiquez un nombre entier, 0 ou plus.';
  }
  return errors;
}

/** The supplier form, as typed (numbers are still text). */
export interface SupplierFormValues {
  name: string;
  email: string;
  phone: string;
  address: string;
  rating: string;
  leadTime: string;
  status: string;
}

export function validateSupplierForm(values: SupplierFormValues): FormErrors<SupplierFormValues> {
  const errors: FormErrors<SupplierFormValues> = {};
  if (isBlank(values.name)) errors.name = 'Indiquez le nom du fournisseur.';
  if (isBlank(values.email)) errors.email = 'Indiquez une adresse e-mail.';
  else if (!isValidEmail(values.email))
    errors.email = 'Cette adresse e-mail n’est pas valide (exemple\u00A0: contact@societe.ma).';
  const rating = toNumber(values.rating);
  if (!(rating >= 0 && rating <= 5)) errors.rating = 'Indiquez une note entre 0 et 5.';
  if (!isWholeAtLeastZero(values.leadTime)) errors.leadTime = 'Indiquez un nombre de jours entier, 0 ou plus.';
  return errors;
}

export interface OrderItemValues {
  productId: string;
  quantity: string;
}

/** The "new order" form, as typed. */
export interface OrderFormValues {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  supplierId: string;
  /** YYYY-MM-DD, from <input type="date">. */
  expectedDate: string;
  items: OrderItemValues[];
}

export type OrderFormErrors = FormErrors<Omit<OrderFormValues, 'items'>> & {
  /** Set when no line has a product. */
  items?: string;
  /** Quantity errors by line index. */
  itemQuantity?: Record<number, string>;
};

/**
 * Same rules as before the redesign (customer details, supplier, date and at
 * least one product; lines without a product are ignored), plus a whole
 * quantity of at least 1 on each line and no delivery date in the past.
 * `today` is YYYY-MM-DD.
 */
export function validateOrderForm(values: OrderFormValues, today: string): OrderFormErrors {
  const errors: OrderFormErrors = {};
  if (isBlank(values.customerName)) errors.customerName = 'Indiquez le nom complet du client.';
  if (isBlank(values.customerPhone)) errors.customerPhone = 'Indiquez un numéro de téléphone.';
  if (isBlank(values.customerAddress)) errors.customerAddress = 'Indiquez l’adresse de livraison.';
  if (isBlank(values.supplierId)) errors.supplierId = 'Choisissez un fournisseur.';
  if (isBlank(values.expectedDate)) errors.expectedDate = 'Choisissez une date de livraison.';
  else if (values.expectedDate < today) errors.expectedDate = 'Choisissez une date à partir d’aujourd’hui.';

  const itemQuantity: Record<number, string> = {};
  values.items.forEach((item, index) => {
    const quantity = toNumber(item.quantity);
    if (!isBlank(item.productId) && !(Number.isInteger(quantity) && quantity >= 1)) {
      itemQuantity[index] = 'Au moins 1, nombre entier.';
    }
  });
  if (Object.keys(itemQuantity).length) errors.itemQuantity = itemQuantity;
  if (!values.items.some((item) => !isBlank(item.productId))) errors.items = 'Choisissez au moins un produit.';
  return errors;
}

/** Reads a number typed in a form, accepting a decimal comma ("12,5"). */
export function parseFormNumber(value: string, fallback = 0): number {
  const number = toNumber(value);
  return Number.isFinite(number) ? number : fallback;
}
