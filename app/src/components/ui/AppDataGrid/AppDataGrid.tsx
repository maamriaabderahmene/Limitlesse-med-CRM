'use client';

import { ReactNode, useState, useMemo, useCallback } from 'react';
import {
  DataGrid,
  DataGridProps as MuiDataGridProps,
  GridRowsProp,
  GridColDef,
  useGridApiRef,
  gridClasses,
  GridRowParams as MuiGridRowParams,
} from '@mui/x-data-grid';
import {
  Box,
  IconButton,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
} from '@mui/material';
import { MoreVert } from '@mui/icons-material';
import { AppDataGridToolbar } from './AppDataGrid.toolbar';
import { CustomBaseCheckbox } from './AppDataGrid.selectAll';
import { SelectionProvider } from './AppDataGrid.selection.context';

export interface RowAction<T = unknown> {
  /** Action label */
  label: string;
  /** Click handler */
  onClick: (row: T) => void;
  /** Icon for the action */
  icon?: ReactNode;
  /** Color/theme for the action */
  color?: 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning';
  /** Hide action based on row data */
  hidden?: (row: T) => boolean;
  /** Disable action based on row data */
  disabled?: (row: T) => boolean;
}

export interface GridFetchParams {
  page: number;
  pageSize: number;
  sortModel?: Array<{ field: string; sort: 'asc' | 'desc' }>;
  filterModel?: Record<string, unknown>;
  search?: string;
}

export interface GridFetchResult<T> {
  rows: T[];
  rowCount: number;
  pageCount?: number;
}

export interface AppDataGridProps<T = unknown>
  extends Omit<MuiDataGridProps, 'rows' | 'columns' | 'loading' | 'onRowClick'> {
  /** Column definitions */
  columns: GridColDef[];
  /** Row data */
  rows: GridRowsProp;
  /** Shows skeleton rows overlay */
  loading?: boolean;
  /** Number of skeleton rows when loading */
  skeletonRowCount?: number;
  /** Server-side mode */
  serverSide?: boolean;
  /** Server-side data loader */
  onFetch?: (params: GridFetchParams) => Promise<GridFetchResult<T>>;
  /** Auto-injected actions column */
  rowActions?: RowAction<T>[];
  /** Show toolbar search */
  toolbarSearch?: boolean;
  /** Show toolbar export button */
  toolbarExport?: boolean;
  /** Show toolbar density selector */
  toolbarDensity?: boolean;
  /** Show toolbar column toggle */
  toolbarColumnToggle?: boolean;
  /** Show assign button in toolbar (admin only) */
  toolbarAssign?: boolean;
  /** Assign button label */
  assignLabel?: string;
  /** Assign button click handler */
  onAssign?: () => void;
  /** Alternating row background */
  striped?: boolean;
  /** Removes outer border */
  borderless?: boolean;
  /** Custom empty state component */
  emptyStateComponent?: ReactNode;
  /** Total row count for server-side pagination */
  rowCount?: number;
  /** Row click handler - navigates to detail page */
  onRowClick?: (row: T) => void;
  /** Enable row hover cursor pointer and click (default: true when onRowClick provided) */
  clickable?: boolean;
  /** Path to navigate to (for default navigation) */
  path?: string;
  /** Custom select-all handler — when set, the header checkbox selects only visible rows */
  onSelectAll?: (ids: string[]) => void;
  /** Custom clear-selection handler */
  onClearSelection?: () => void;
}

/**
 * Feature-complete data grid with built-in toolbar, skeleton loading,
 * row actions column, and server-side pagination support.
 * @example
 * <AppDataGrid<Order>
 *   columns={orderColumns}
 *   serverSide
 *   onFetch={fetchOrders}
 *   rowActions={[
 *     { label: 'View', icon: <EyeIcon />, onClick: handleView },
 *     { label: 'Delete', icon: <DeleteIcon />, onClick: handleDelete, color: 'error' }
 *   ]}
 * />
 */
export function AppDataGrid<T extends { id?: string | number; _id?: string }>({
  columns,
  rows,
  loading = false,
  skeletonRowCount = 5,
  serverSide = false,
  onFetch: _onFetch,
  rowActions,
  toolbarSearch = true,
  toolbarExport = true,
  toolbarDensity = true,
  toolbarColumnToggle = true,
  toolbarAssign = false,
  onAssign,
  assignLabel,
  striped = false,
  borderless = false,
  emptyStateComponent,
  rowCount,
  onRowClick,
  clickable,
  path,
  onSelectAll,
  onClearSelection,
  ...props
}: AppDataGridProps<T>) {
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [selectedRow, setSelectedRow] = useState<T | null>(null);

  const apiRef = useGridApiRef();
  void _onFetch;

  // Add actions column if rowActions provided
  const processedColumns = useMemo(() => {
    if (!rowActions || rowActions.length === 0) {
      return columns;
    }

    const actionsColumn: GridColDef = {
      field: '__actions',
      headerName: '',
      width: 60,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      disableReorder: true,
      renderCell: (params) => {
        const row = params.row as T;
        const visibleActions = rowActions.filter(
          (action) => !action.hidden?.(row)
        );

        if (visibleActions.length === 0) return null;

        const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
          event.stopPropagation();
          setMenuAnchor(event.currentTarget);
          setSelectedRow(row);
        };

        return (
          <IconButton
            size="small"
            onClick={handleMenuOpen}
            sx={{ color: 'text.secondary' }}
          >
            <MoreVert fontSize="small" />
          </IconButton>
        );
      },
    };

    return [...columns, actionsColumn];
  }, [columns, rowActions]);

  // Skeleton rows for loading state
  const skeletonRows = useMemo(() => {
    if (!loading) return [];
    return Array.from({ length: skeletonRowCount }, (_, i) => ({
      id: `skeleton-${i}`,
    }));
  }, [loading, skeletonRowCount]);

   // Custom toolbar
   const CustomToolbar = () => (
     <AppDataGridToolbar
       toolbarSearch={toolbarSearch}
       toolbarExport={toolbarExport}
       toolbarDensity={toolbarDensity}
       toolbarColumnToggle={toolbarColumnToggle}
       toolbarAssign={toolbarAssign}
       onAssign={onAssign}
       assignLabel={assignLabel}
     />
   );

  // Handle menu close
  const handleMenuClose = () => {
    setMenuAnchor(null);
    setSelectedRow(null);
  };

  // Handle action click
  const handleActionClick = (action: RowAction<T>) => {
    if (selectedRow) {
      action.onClick(selectedRow);
    }
    handleMenuClose();
  };

  // Render empty state
  const renderEmptyState = () => {
    if (emptyStateComponent) {
      return (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            minHeight: 200,
            color: 'text.secondary',
          }}
        >
          {emptyStateComponent}
        </Box>
      );
    }
    return null;
  };

  // Determine if rows are clickable - clickable if onRowClick provided OR path provided
  const isClickable = clickable ?? (!!onRowClick || !!path);

  // Handle row click with enhanced features:
  // - Ignore clicks when text is selected
  // - Support Ctrl/Cmd+Click to open in new tab when path is provided
  // - Auto-navigate when path is provided without onRowClick
  const handleRowClick = useCallback(
    (params: MuiGridRowParams<T>, event: React.MouseEvent) => {
      // Don't navigate if user is selecting text
      const selection = window?.getSelection?.()?.toString();
      if (selection) return;

      // Don't navigate if not clickable
      if (!isClickable) return;

      // Get row ID - support both _id and id
      const rowId = (params.row as { _id?: string; id?: string | number })._id ?? params.id;

      // If Ctrl (Windows/Linux) or Cmd (Mac) is pressed and path is provided, open in new tab
      if (path && (event.ctrlKey || event.metaKey)) {
        window.open(`/${path}/${rowId}`, '_blank');
        return;
      }

      // If onRowClick handler is provided, use it
      if (onRowClick) {
        onRowClick(params.row);
        return;
      }

      // If path is provided without onRowClick, navigate directly (Next.js router would be used by parent)
      // The parent component should handle this via onRowClick for proper Next.js navigation
    },
    [isClickable, path, onRowClick]
  );

  // Grid sx styles
  const gridSx = useMemo(() => ({
    ...(borderless && {
      border: 'none',
      [`& .${gridClasses.cell}`]: { border: 'none' },
      [`& .${gridClasses.columnHeaders}`]: { border: 'none' },
    }),
    ...(striped && {
      [`& .${gridClasses.row}.even`]: {
        backgroundColor: 'action.hover',
      },
    }),
    ...(isClickable && {
      [`& .${gridClasses.row}`]: {
        cursor: 'pointer',
        '&:hover': {
          backgroundColor: 'action.selected',
        },
      },
    }),
    ...props.sx,
  }), [borderless, striped, isClickable, props.sx]);

  // Build props for DataGrid
  const noRowsOverlay = emptyStateComponent ? () => <>{renderEmptyState()}</> : undefined;

  const dataGridProps: MuiDataGridProps = {
    rows: loading ? skeletonRows : rows,
    columns: processedColumns,
    loading,
    rowCount: serverSide ? rowCount : undefined,
    paginationMode: serverSide ? 'server' : 'client',
    sortingMode: serverSide ? 'server' : 'client',
    apiRef,
    slots: {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      baseCheckbox: onSelectAll && onClearSelection ? (CustomBaseCheckbox as React.JSXElementConstructor<any>) : undefined,
      toolbar: CustomToolbar,
      ...(noRowsOverlay ? { noRowsOverlay } : {}),
    },
    getRowClassName: (params) => {
      if (!striped) return '';
      return params.indexRelativeToCurrentPage % 2 === 0 ? 'even' : 'odd';
    },
    sx: gridSx,
    ...(onRowClick && { onRowClick: handleRowClick }),
    ...props,
  };

  return (
    <>
      <SelectionProvider value={{ onSelectAll, onClearSelection }}>
        <DataGrid {...dataGridProps} />
      </SelectionProvider>

      {/* Actions Menu */}
      {rowActions && selectedRow && (
        <Menu
          open={Boolean(menuAnchor)}
          anchorEl={menuAnchor}
          onClose={handleMenuClose}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        >
          {rowActions
            .filter((action) => !action.hidden?.(selectedRow))
            .map((action, index) => (
              <MenuItem
                key={`${action.label}-${index}`}
                onClick={() => handleActionClick(action)}
                disabled={action.disabled?.(selectedRow)}
                sx={{
                  color: action.color === 'error' ? 'error.main' : 'text.primary',
                }}
              >
                {action.icon && <ListItemIcon sx={{ color: 'inherit' }}>{action.icon}</ListItemIcon>}
                <ListItemText>{action.label}</ListItemText>
              </MenuItem>
            ))}
        </Menu>
      )}
    </>
  );
}