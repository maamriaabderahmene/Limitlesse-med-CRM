'use client';

import {
  Pagination,
  PaginationProps as MuiPaginationProps,
  TablePagination,
  Box,
  Typography,
} from '@mui/material';

export interface AppPaginationProps extends MuiPaginationProps {
  /** Total record count */
  total: number;
  /** Current page (0-indexed for rows mode, 1-indexed for page mode) */
  page: number;
  /** Items per page */
  pageSize?: number;
  /** Page change callback */
  onPageChange?: (page: number) => void;
  /** Page size change callback */
  onPageSizeChange?: (size: number) => void;
  /** Shows 'Showing X–Y of Z' */
  showTotal?: boolean;
}

export interface AppTablePaginationProps {
  /** Total record count */
  total: number;
  /** Current page (0-indexed) */
  page: number;
  /** Items per page */
  pageSize: number;
  /** Page change callback */
  onPageChange?: (page: number) => void;
  /** Page size change callback */
  onPageSizeChange?: (size: number) => void;
  /** Page size options */
  pageSizeOptions?: number[];
  /** Shows 'Showing X–Y of Z' */
  showTotal?: boolean;
  /** Rows per page label */
  labelRowsPerPage?: string;
}

/**
 * Unified pagination for standard page controls.
 * @example
 * <AppPagination
 *   total={100}
 *   page={1}
 *   pageSize={10}
 *   onPageChange={handlePageChange}
 * />
 */
export function AppPagination({
  total,
  page,
  pageSize = 10,
  onPageChange,
  showTotal = false,
  ...props
}: AppPaginationProps) {
  const pageCount = Math.ceil(total / pageSize);
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
      {showTotal && (
        <Typography variant="body2" color="text.secondary">
          Showing {start}–{end} of {total}
        </Typography>
      )}
      <Pagination
        count={pageCount}
        page={page}
        onChange={(_, newPage) => onPageChange?.(newPage)}
        {...props}
      />
    </Box>
  );
}

/**
 * Table-style pagination with rows per page selector.
 * @example
 * <AppTablePagination
 *   total={100}
 *   page={0}
 *   pageSize={10}
 *   onPageChange={handlePageChange}
 *   onPageSizeChange={handlePageSizeChange}
 * />
 */
export function AppTablePagination({
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  showTotal = true,
  labelRowsPerPage = 'Rows per page:',
}: AppTablePaginationProps) {
  return (
    <TablePagination
      component="div"
      count={total}
      page={page}
      onPageChange={(_, newPage) => onPageChange?.(newPage)}
      rowsPerPage={pageSize}
      onRowsPerPageChange={(e) => onPageSizeChange?.(parseInt(e.target.value, 10))}
      rowsPerPageOptions={pageSizeOptions}
      labelRowsPerPage={labelRowsPerPage}
      labelDisplayedRows={({ from, to, count }) =>
        showTotal ? `${from}–${to} of ${count !== -1 ? count : `more than ${to}`}` : `${from}–${to}`
      }
      sx={{
        '.MuiTablePagination-toolbar': {
          flexWrap: 'wrap',
        },
      }}
    />
  );
}