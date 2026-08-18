'use client';

import { forwardRef, ReactNode } from 'react';
import {
  Table,
  TableProps as MuiTableProps,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
  Paper,
  TablePagination,
  Checkbox,
  Skeleton,
  Typography,
} from '@mui/material';

export interface Column<T> {
  id: string;
  label: string;
  width?: number | string;
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
  render?: (row: T, index: number) => ReactNode;
}

export interface AppTableProps<T> extends Omit<MuiTableProps, 'children'> {
  /** Table columns */
  columns: Column<T>[];
  /** Table rows */
  rows: T[];
  /** Row key getter */
  getRowId?: (row: T) => string | number;
  /** Loading state */
  loading?: boolean;
  /** Skeleton rows when loading */
  skeletonRows?: number;
  /** Enable row selection */
  selectable?: boolean;
  /** Selected row IDs */
  selectedIds?: (string | number)[];
  /** Selection change callback */
  onSelectionChange?: (ids: (string | number)[]) => void;
  /** Empty state message */
  emptyText?: string;
  /** Striped rows */
  striped?: boolean;
  /** Hide outer border */
  borderless?: boolean;
  /** Pagination */
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;
    pageSizeOptions?: number[];
  };
}

/**
 * Table component wrapping MUI Table with built-in features.
 * @example
 * <AppTable
 *   columns={[
 *     { id: 'name', label: 'Name' },
 *     { id: 'email', label: 'Email' }
 *   ]}
 *   rows={users}
 *   getRowId={(row) => row.id}
 * />
 */
function AppTableInner<T>(
  {
    columns,
    rows,
    getRowId,
    loading = false,
    skeletonRows = 5,
    selectable = false,
    selectedIds = [],
    onSelectionChange,
    emptyText = 'No data available',
    striped = false,
    borderless = false,
    pagination,
    ...props
  }: AppTableProps<T>,
  ref: React.ForwardedRef<HTMLDivElement>
) {
  const allIds = getRowId ? rows.map(getRowId) : rows.map((_, i) => i);
  const isAllSelected = allIds.length > 0 && allIds.every((id) => selectedIds.includes(id));
  const isIndeterminate = selectedIds.length > 0 && !isAllSelected;

  const handleSelectAll = () => {
    if (isAllSelected) {
      onSelectionChange?.([]);
    } else {
      onSelectionChange?.(allIds);
    }
  };

  const handleSelectRow = (id: string | number) => {
    if (selectedIds.includes(id)) {
      onSelectionChange?.(selectedIds.filter((i) => i !== id));
    } else {
      onSelectionChange?.([...selectedIds, id]);
    }
  };

  return (
    <TableContainer component={Paper} ref={ref} elevation={borderless ? 0 : 1}>
      <Table {...props}>
        <TableHead>
          <TableRow>
            {selectable && (
              <TableCell padding="checkbox">
                <Checkbox
                  indeterminate={isIndeterminate}
                  checked={isAllSelected}
                  onChange={handleSelectAll}
                />
              </TableCell>
            )}
            {columns.map((column) => (
              <TableCell
                key={column.id}
                width={column.width}
                align={column.align || 'left'}
                sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}
              >
                {column.label}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {loading ? (
            Array.from({ length: skeletonRows }).map((_, rowIndex) => (
              <TableRow key={rowIndex} sx={striped && rowIndex % 2 ? { bgcolor: 'action.hover' } : undefined}>
                {selectable && (
                  <TableCell padding="checkbox">
                    <Skeleton variant="rectangular" width={20} height={20} />
                  </TableCell>
                )}
                {columns.map((col) => (
                  <TableCell key={col.id}>
                    <Skeleton variant="text" />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length + (selectable ? 1 : 0)} align="center">
                <Typography color="text.secondary" sx={{ py: 4 }}>
                  {emptyText}
                </Typography>
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row, rowIndex) => {
              const rowId = getRowId ? getRowId(row) : rowIndex;
              const isSelected = selectedIds.includes(rowId);

              return (
                <TableRow
                  key={rowId}
                  hover
                  selected={isSelected}
                  sx={striped && rowIndex % 2 ? { bgcolor: 'action.hover' } : undefined}
                >
                  {selectable && (
                    <TableCell padding="checkbox">
                      <Checkbox
                        checked={isSelected}
                        onChange={() => handleSelectRow(rowId)}
                      />
                    </TableCell>
                  )}
                  {columns.map((col) => (
                    <TableCell key={col.id} align={col.align || 'left'}>
                      {col.render ? col.render(row, rowIndex) : (row as Record<string, unknown>)[col.id] as ReactNode}
                    </TableCell>
                  ))}
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
      {pagination && (
        <TablePagination
          component="div"
          count={pagination.total}
          page={pagination.page}
          onPageChange={(_, newPage) => pagination.onPageChange(newPage)}
          rowsPerPage={pagination.pageSize}
          onRowsPerPageChange={(e) => pagination.onPageSizeChange(parseInt(e.target.value, 10))}
          rowsPerPageOptions={pagination.pageSizeOptions || [10, 25, 50, 100]}
        />
      )}
    </TableContainer>
  );
}

export const AppTable = forwardRef(AppTableInner) as <T>(
  props: AppTableProps<T> & { ref?: React.ForwardedRef<HTMLDivElement> }
) => ReactNode;