import { useState } from 'react';
import type { ReactNode } from 'react';
import { Box, Button, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import { Panel } from '../ui';

export interface ChartTable {
  labelHeader: string;
  valueHeader: string;
  rows: { key: string; label: string; value: string }[];
}

interface ChartPanelProps {
  title: string;
  description?: ReactNode;
  /** The same values as the chart, for the table view. */
  table: ChartTable;
  children: ReactNode;
}

/** A titled chart with a switch to a table of the same values. */
export default function ChartPanel({ title, description, table, children }: ChartPanelProps) {
  const [showTable, setShowTable] = useState(false);

  return (
    <Panel
      title={title}
      description={description}
      flush={showTable}
      action={
        <Button
          size="small"
          variant={showTable ? 'outlined' : 'text'}
          onClick={() => setShowTable((v) => !v)}
          aria-pressed={showTable}
          aria-label={`Tableau : ${title}`}
        >
          Tableau
        </Button>
      }
    >
      {showTable ? (
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell component="th" scope="col">
                  {table.labelHeader}
                </TableCell>
                <TableCell component="th" scope="col" align="right">
                  {table.valueHeader}
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {table.rows.map((row) => (
                <TableRow key={row.key}>
                  <TableCell component="th" scope="row">
                    {row.label}
                  </TableCell>
                  <TableCell align="right">{row.value}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      ) : (
        children
      )}
    </Panel>
  );
}
