import type { OrderData, SupplierData } from '../../utils/api';

export type OrderStatus = OrderData['status'];
export type SupplierStatus = SupplierData['status'];
export type StatusTone = 'primary' | 'warning' | 'success' | 'error' | 'default';

export const ORDER_STATUSES: OrderStatus[] = ['En préparation', 'En attente', 'Livré', 'Annulé'];
export const SUPPLIER_STATUSES: SupplierStatus[] = ['Actif', 'Surveillance', 'Suspendu'];

export const STATUS_STYLE: Record<OrderStatus | SupplierStatus, { label: string; tone: StatusTone }> = {
  'En préparation': { label: 'En préparation', tone: 'primary' },
  'En attente': { label: 'En attente', tone: 'warning' },
  'Livré': { label: 'Livré', tone: 'success' },
  'Annulé': { label: 'Annulé', tone: 'default' },
  'Actif': { label: 'Actif', tone: 'success' },
  'Surveillance': { label: 'Sous surveillance', tone: 'warning' },
  'Suspendu': { label: 'Suspendu', tone: 'error' },
};

export function statusLabel(status: string): string {
  return STATUS_STYLE[status as OrderStatus | SupplierStatus]?.label ?? status;
}
