import type { ReactElement } from 'react';
import { Chip } from '@mui/material';
import type { ChipProps } from '@mui/material';
import CancelOutlined from '@mui/icons-material/CancelOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import HelpOutline from '@mui/icons-material/HelpOutline';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import PauseCircleOutline from '@mui/icons-material/PauseCircleOutline';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import { STATUS_STYLE } from './status';
import type { OrderStatus, SupplierStatus } from './status';

const ICONS: Record<OrderStatus | SupplierStatus, ReactElement> = {
  'En préparation': <Inventory2Outlined />,
  'En attente': <ScheduleOutlined />,
  'Livré': <CheckCircleOutline />,
  'Annulé': <CancelOutlined />,
  'Actif': <CheckCircleOutline />,
  'Surveillance': <ReportProblemOutlined />,
  'Suspendu': <PauseCircleOutline />,
};

interface StatusChipProps extends Omit<ChipProps, 'label' | 'color' | 'icon'> {
  status: string;
}

/** Order or supplier status: icon + text + color, so the meaning never relies on color alone. */
export default function StatusChip({ status, size = 'small', variant = 'outlined', ...props }: StatusChipProps) {
  const style = STATUS_STYLE[status as OrderStatus | SupplierStatus];
  const icon = ICONS[status as OrderStatus | SupplierStatus] ?? <HelpOutline />;
  return (
    <Chip
      {...props}
      size={size}
      variant={variant}
      color={style?.tone ?? 'default'}
      icon={icon}
      label={style?.label ?? status}
    />
  );
}
