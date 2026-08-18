'use client';

import { useState, useMemo, type ReactNode } from 'react';
import {
  DataGrid,
  GridColDef,
  GridRenderCellParams,
  GridPaginationModel,
  GridSortModel,
  GridFilterModel,
  GridRowSelectionModel,
  GridRowParams,
  type GridValidRowModel,
} from '@mui/x-data-grid';
import {
  MoreHorizontal,
  Search,
  Filter,
  Download,
  RefreshCw,
  Eye,
  Edit,
  Trash2,
  Copy,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  Zap,
  TrendingUp,
  Calendar,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Row actions configuration
interface RowAction<T extends GridValidRowModel> {
  id: string;
  label: string;
  icon?: React.ElementType;
  onClick: (row: T) => void;
  color?: 'default' | 'accent' | 'danger' | 'success' | 'warning';
  disabled?: (row: T) => boolean;
  hidden?: (row: T) => boolean;
  primary?: boolean; // Show this action prominently
}

// Enhanced column definition
interface EnhancedColumn<T extends GridValidRowModel> extends Omit<GridColDef, 'renderCell'> {
  renderCell?: (params: GridRenderCellParams<T>) => ReactNode;
  format?: 'text' | 'number' | 'currency' | 'date' | 'status' | 'badge' | 'avatar' | 'progress';
  statusConfig?: Record<string, { color: string; label: string; icon?: React.ElementType; gradient?: string }>;
}

// Props
interface EnhancedDataGridProps<T extends GridValidRowModel> {
  rows: T[];
  columns: EnhancedColumn<T>[];
  loading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
  rowActions?: RowAction<T>[];
  onRowClick?: (row: T) => void;
  // Pagination
  paginationModel?: GridPaginationModel;
  onPaginationModelChange?: (model: GridPaginationModel) => void;
  rowCount?: number;
  pageSizeOptions?: number[];
  // Sorting
  sortModel?: GridSortModel;
  onSortModelChange?: (model: GridSortModel) => void;
  // Selection
  selectionModel?: GridRowSelectionModel;
  onSelectionModelChange?: (model: GridRowSelectionModel) => void;
  checkboxSelection?: boolean;
  // Filter
  filterModel?: GridFilterModel;
  onFilterModelChange?: (model: GridFilterModel) => void;
  // Features
  showSearch?: boolean;
  showFilter?: boolean;
  showExport?: boolean;
  showRefresh?: boolean;
  onRefresh?: () => void;
  onExport?: () => void;
  onFilterClick?: () => void;
  // Custom
  title?: string;
  subtitle?: string;
  headerActions?: ReactNode;
  emptyMessage?: string;
  className?: string;
}

// Enhanced status cell with gradient
function StatusCell({ value, config }: { value: string; config?: Record<string, { color: string; label: string; icon?: React.ElementType; gradient?: string }> }) {
  const statusInfo = config?.[value] || { color: '#6b7280', label: value };
  const Icon = statusInfo.icon;
  const gradient = statusInfo.gradient || `linear-gradient(135deg, ${statusInfo.color}, ${statusInfo.color}aa)`;

  return (
    <span
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold relative overflow-hidden group"
      style={{
        background: gradient,
        color: '#fff',
        boxShadow: `0 2px 8px ${statusInfo.color}40`,
      }}
    >
      {/* Shine effect */}
      <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
      {Icon && <Icon className="w-3 h-3" />}
      {statusInfo.label}
    </span>
  );
}

// Enhanced progress cell
function ProgressCell({ value, max = 100 }: { value: number; max?: number }) {
  const percentage = Math.min((value / max) * 100, 100);
  const color = percentage >= 70 ? '#10b981' : percentage >= 40 ? '#f59e0b' : '#ef4444';
  const gradient = percentage >= 70 
    ? 'linear-gradient(90deg, #10b981, #14b8a6)' 
    : percentage >= 40 
    ? 'linear-gradient(90deg, #f59e0b, #fbbf24)' 
    : 'linear-gradient(90deg, #ef4444, #f87171)';

  return (
    <div className="flex items-center gap-3 w-full group">
      <div className="flex-1 h-2.5 bg-surface-sunken rounded-full overflow-hidden relative">
        {/* Background glow */}
        <div 
          className="absolute inset-0 opacity-30 blur-sm"
          style={{ background: gradient, width: `${percentage}%` }}
        />
        {/* Actual bar */}
        <div
          className="h-full rounded-full transition-all duration-700 relative"
          style={{
            width: `${percentage}%`,
            background: gradient,
          }}
        >
          {/* Animated shine */}
          <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
        </div>
      </div>
      <span 
        className="text-xs font-bold font-mono w-12 text-right"
        style={{ color }}
      >
        {Math.round(percentage)}%
      </span>
    </div>
  );
}

// Enhanced avatar cell with gradient border
function AvatarCell({ name, image }: { name: string; image?: string }) {
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="flex items-center gap-3 group">
      <div className="relative">
        {/* Gradient border */}
        <div className="absolute -inset-0.5 bg-gradient-to-br from-accent via-purple-500 to-cyan-400 rounded-xl opacity-60 group-hover:opacity-100 transition-opacity blur-[1px]" />
        <div className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-accent to-purple-500 flex items-center justify-center text-white text-xs font-bold overflow-hidden">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt={name} className="w-full h-full object-cover" />
          ) : (
            initials
          )}
        </div>
      </div>
      <span className="text-sm text-ink font-semibold group-hover:text-gradient-accent transition-colors">{name}</span>
    </div>
  );
}

// INLINE row actions - visible on hover, not in a menu!
function InlineRowActions<T extends GridValidRowModel>({
  row,
  actions,
}: {
  row: T;
  actions: RowAction<T>[];
}) {
  const visibleActions = actions.filter((a) => !a.hidden?.(row));
  const primaryActions = visibleActions.filter(a => a.primary !== false).slice(0, 3);
  const secondaryActions = visibleActions.filter(a => !primaryActions.includes(a));
  const [showMore, setShowMore] = useState(false);

  if (visibleActions.length === 0) return null;

  const getActionStyle = (color?: string) => {
    const styles: Record<string, string> = {
      default: 'text-ink-muted hover:text-ink hover:bg-surface-overlay border-transparent hover:border-surface-border',
      accent: 'text-accent hover:bg-accent/10 border-accent/30 hover:border-accent hover:shadow-[0_0_12px_rgba(6,182,212,0.3)]',
      danger: 'text-red-400 hover:bg-red-500/10 border-red-500/30 hover:border-red-500 hover:shadow-[0_0_12px_rgba(239,68,68,0.3)]',
      success: 'text-emerald-400 hover:bg-emerald-500/10 border-emerald-500/30 hover:border-emerald-500 hover:shadow-[0_0_12px_rgba(16,185,129,0.3)]',
      warning: 'text-amber-400 hover:bg-amber-500/10 border-amber-500/30 hover:border-amber-500 hover:shadow-[0_0_12px_rgba(245,158,11,0.3)]',
    };
    return styles[color || 'default'];
  };

  return (
    <div className="flex items-center gap-1.5">
      {/* Primary actions - always visible inline */}
      {primaryActions.map((action, idx) => {
        const Icon = action.icon;
        const isDisabled = action.disabled?.(row);

        return (
          <button
            key={action.id}
            onClick={(e) => {
              e.stopPropagation();
              if (!isDisabled) action.onClick(row);
            }}
            disabled={isDisabled}
            title={action.label}
            className={cn(
              'p-2 rounded-xl border transition-all duration-300 relative group/btn',
              getActionStyle(action.color),
              isDisabled && 'opacity-40 cursor-not-allowed',
            )}
            style={{ 
              animationDelay: `${idx * 50}ms`,
            }}
          >
            {Icon && <Icon className="w-4 h-4" />}
            {/* Tooltip */}
            <span className="absolute -top-8 left-1/2 -translate-x-1/2 px-2 py-1 bg-surface-raised border border-surface-border rounded-lg text-xs font-medium text-ink whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none shadow-lg">
              {action.label}
            </span>
          </button>
        );
      })}

      {/* More button for secondary actions */}
      {secondaryActions.length > 0 && (
        <div className="relative">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowMore(!showMore);
            }}
            className="p-2 rounded-xl border border-transparent text-ink-faint hover:text-ink hover:bg-surface-overlay transition-all"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {showMore && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShowMore(false)} />
              <div className="absolute right-0 top-full mt-2 z-20 min-w-[180px] bg-surface-raised/95 backdrop-blur-xl border border-surface-border rounded-2xl shadow-2xl overflow-hidden">
                {/* Gradient border effect */}
                <div className="absolute inset-0 bg-gradient-to-b from-accent/10 to-transparent pointer-events-none" />
                <div className="relative p-1">
                  {secondaryActions.map((action) => {
                    const Icon = action.icon;
                    const isDisabled = action.disabled?.(row);

                    return (
                      <button
                        key={action.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isDisabled) {
                            action.onClick(row);
                            setShowMore(false);
                          }
                        }}
                        disabled={isDisabled}
                        className={cn(
                          'w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm transition-all',
                          getActionStyle(action.color),
                          isDisabled && 'opacity-40 cursor-not-allowed'
                        )}
                      >
                        {Icon && <Icon className="w-4 h-4" />}
                        <span className="font-medium">{action.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// Enhanced empty state with gradient
function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 relative">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-accent/5 via-transparent to-purple-500/5" />
      
      <div className="relative">
        {/* Animated rings */}
        <div className="absolute inset-0 -m-8">
          <div className="absolute inset-0 rounded-full border border-accent/20 animate-ping" style={{ animationDuration: '3s' }} />
          <div className="absolute inset-4 rounded-full border border-purple-500/20 animate-ping" style={{ animationDuration: '3s', animationDelay: '0.5s' }} />
        </div>
        
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-accent/20 to-purple-500/20 backdrop-blur-sm flex items-center justify-center border border-surface-border">
          <Sparkles className="w-10 h-10 text-accent" />
        </div>
      </div>
      
      <p className="text-ink-muted text-base font-medium mt-6">{message}</p>
      <p className="text-ink-faint text-sm mt-1">Try adjusting your filters or search query</p>
    </div>
  );
}

// Enhanced loading skeleton with shimmer
function LoadingSkeleton({ columns }: { columns: number }) {
  return (
    <div className="space-y-4 p-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <div 
          key={i} 
          className="flex gap-4 items-center"
          style={{ 
            animation: 'fade-in 0.4s ease-out forwards',
            animationDelay: `${i * 80}ms`,
            opacity: 0,
          }}
        >
          {Array.from({ length: Math.min(columns, 5) }).map((_, j) => (
            <div
              key={j}
              className="h-10 bg-surface-sunken rounded-xl flex-1 relative overflow-hidden"
              style={{ maxWidth: j === 0 ? '200px' : undefined }}
            >
              {/* Shimmer effect */}
              <div 
                className="absolute inset-0 bg-gradient-to-r from-transparent via-surface-overlay/50 to-transparent"
                style={{
                  animation: 'shimmer 1.5s ease-in-out infinite',
                  animationDelay: `${j * 100}ms`,
                }}
              />
            </div>
          ))}
          {/* Action placeholder */}
          <div className="flex gap-2">
            <div className="w-10 h-10 bg-surface-sunken rounded-xl relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-surface-overlay/50 to-transparent" style={{ animation: 'shimmer 1.5s ease-in-out infinite' }} />
            </div>
            <div className="w-10 h-10 bg-surface-sunken rounded-xl relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-surface-overlay/50 to-transparent" style={{ animation: 'shimmer 1.5s ease-in-out infinite' }} />
            </div>
          </div>
        </div>
      ))}
      <style jsx>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

// Main component with enhanced visuals
export function EnhancedDataGrid<T extends GridValidRowModel>({
  rows,
  columns,
  loading = false,
  error = null,
  onRetry,
  rowActions,
  onRowClick,
  paginationModel,
  onPaginationModelChange,
  rowCount,
  pageSizeOptions = [10, 25, 50, 100],
  sortModel,
  onSortModelChange,
  selectionModel,
  onSelectionModelChange,
  checkboxSelection = false,
  filterModel,
  onFilterModelChange,
  showSearch = true,
  showFilter = true,
  showExport = false,
  showRefresh = true,
  onRefresh,
  onExport,
  onFilterClick,
  title,
  subtitle,
  headerActions,
  emptyMessage = 'No data found',
  className,
}: EnhancedDataGridProps<T>) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  // Process columns with enhanced features
  const processedColumns = useMemo(() => {
    const cols: GridColDef[] = columns.map((col) => ({
      ...col,
      headerClassName: 'enhanced-datagrid-header',
      cellClassName: 'enhanced-datagrid-cell',
      renderCell: col.renderCell
        ? col.renderCell
        : col.format === 'status'
        ? (params: GridRenderCellParams) => (
            <StatusCell value={params.value as string} config={col.statusConfig} />
          )
        : col.format === 'progress'
        ? (params: GridRenderCellParams) => <ProgressCell value={params.value as number} />
        : col.format === 'avatar'
        ? (params: GridRenderCellParams) => <AvatarCell name={params.value as string} />
        : col.format === 'date'
        ? (params: GridRenderCellParams) => (
            <span className="text-sm text-ink-muted font-medium">
              {params.value ? new Date(params.value as string).toLocaleDateString('en-US', { 
                month: 'short', 
                day: 'numeric',
                year: 'numeric'
              }) : '—'}
            </span>
          )
        : col.format === 'currency'
        ? (params: GridRenderCellParams) => (
            <span className="text-sm font-mono font-semibold text-emerald-400">
              ${(params.value as number)?.toLocaleString() || '0'}
            </span>
          )
        : undefined,
    }));

    // Add actions column with INLINE actions (not menu)
    if (rowActions && rowActions.length > 0) {
      cols.push({
        field: '__actions',
        headerName: 'Actions',
        width: Math.min(rowActions.length * 48 + 60, 200),
        minWidth: 120,
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        headerClassName: 'enhanced-datagrid-header',
        cellClassName: 'enhanced-datagrid-cell enhanced-datagrid-actions',
        renderCell: (params: GridRenderCellParams) => (
          <InlineRowActions row={params.row as T} actions={rowActions} />
        ),
      });
    }

    return cols;
  }, [columns, rowActions]);

  // Filter rows by search query
  const filteredRows = useMemo(() => {
    if (!searchQuery) return rows;
    const query = searchQuery.toLowerCase();
    return rows.filter((row) =>
      Object.values(row as Record<string, unknown>).some((val) =>
        String(val).toLowerCase().includes(query)
      )
    );
  }, [rows, searchQuery]);

  return (
    <div className={cn('card overflow-hidden relative', className)}>
      {/* Subtle gradient border effect */}
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-b from-accent/5 to-transparent pointer-events-none" />
      
      {/* Header */}
      {(title || showSearch || showFilter || showExport || showRefresh || headerActions) && (
        <div className="relative p-5 border-b border-surface-border bg-gradient-to-r from-surface-sunken/50 to-transparent">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            {/* Title & subtitle with gradient */}
            {title && (
              <div>
                <h3 className="text-xl font-bold text-ink flex items-center gap-2">
                  <Zap className="w-5 h-5 text-accent" />
                  {title}
                </h3>
                {subtitle && <p className="text-sm text-ink-muted mt-1">{subtitle}</p>}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-3 flex-wrap">
              {/* Enhanced Search with glow */}
              {showSearch && (
                <div className={cn(
                  'relative transition-all duration-300',
                  searchFocused && 'scale-105'
                )}>
                  {searchFocused && (
                    <div className="absolute -inset-1 bg-gradient-to-r from-accent/30 to-purple-500/30 rounded-xl blur-md" />
                  )}
                  <div className="relative">
                    <Search className={cn(
                      'absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors',
                      searchFocused ? 'text-accent' : 'text-ink-faint'
                    )} />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onFocus={() => setSearchFocused(true)}
                      onBlur={() => setSearchFocused(false)}
                      placeholder="Search..."
                      className="pl-10 pr-4 py-2.5 w-52 bg-surface-sunken border border-surface-border rounded-xl text-sm text-ink placeholder:text-ink-faint outline-none focus:border-accent focus:bg-surface transition-all"
                    />
                  </div>
                </div>
              )}

              {/* Enhanced Filter button */}
              {showFilter && onFilterClick && (
                <button
                  onClick={onFilterClick}
                  className="p-2.5 rounded-xl border border-surface-border text-ink-muted hover:text-accent hover:border-accent/50 hover:bg-accent/5 transition-all duration-300 hover:shadow-[0_0_12px_rgba(6,182,212,0.2)]"
                >
                  <Filter className="w-4 h-4" />
                </button>
              )}

              {/* Export button */}
              {showExport && onExport && (
                <button
                  onClick={onExport}
                  className="p-2.5 rounded-xl border border-surface-border text-ink-muted hover:text-emerald-400 hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-all duration-300 hover:shadow-[0_0_12px_rgba(16,185,129,0.2)]"
                >
                  <Download className="w-4 h-4" />
                </button>
              )}

              {/* Refresh button with spin */}
              {showRefresh && onRefresh && (
                <button
                  onClick={onRefresh}
                  disabled={loading}
                  className={cn(
                    'p-2.5 rounded-xl border border-surface-border text-ink-muted hover:text-accent hover:border-accent/50 hover:bg-accent/5 transition-all duration-300',
                    loading && 'animate-spin text-accent border-accent/50'
                  )}
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              )}

              {/* Custom actions */}
              {headerActions}
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="relative">
        {loading && <LoadingSkeleton columns={Math.min(columns.length, 5)} />}
        
        {!loading && error && (
          <div className="p-12 text-center relative">
            {/* Error gradient */}
            <div className="absolute inset-0 bg-gradient-to-b from-red-500/5 to-transparent" />
            <div className="relative">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-red-500/20 to-red-600/20 flex items-center justify-center mx-auto mb-4">
                <XCircle className="w-8 h-8 text-red-400" />
              </div>
              <p className="text-ink-muted mb-4">{error.message || 'An error occurred'}</p>
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-accent to-cyan-400 text-white font-semibold rounded-xl hover:opacity-90 transition-all shadow-[0_0_20px_rgba(6,182,212,0.3)]"
                >
                  <RefreshCw className="w-4 h-4" />
                  Retry
                </button>
              )}
            </div>
          </div>
        )}

        {!loading && !error && filteredRows.length === 0 && (
          <EmptyState message={emptyMessage} />
        )}

        {!loading && !error && filteredRows.length > 0 && (
          <DataGrid
            rows={filteredRows}
            columns={processedColumns}
            paginationModel={paginationModel}
            onPaginationModelChange={onPaginationModelChange}
            rowCount={rowCount}
            paginationMode={rowCount !== undefined ? 'server' : 'client'}
            pageSizeOptions={pageSizeOptions}
            sortModel={sortModel}
            onSortModelChange={onSortModelChange}
            sortingMode={onSortModelChange ? 'server' : 'client'}
            filterModel={filterModel}
            onFilterModelChange={onFilterModelChange}
            filterMode={onFilterModelChange ? 'server' : 'client'}
            rowSelectionModel={selectionModel}
            onRowSelectionModelChange={onSelectionModelChange}
            checkboxSelection={checkboxSelection}
            disableRowSelectionOnClick={!onRowClick}
            onRowClick={onRowClick ? (params: GridRowParams) => onRowClick(params.row as T) : undefined}
            autoHeight
            disableColumnFilter
            disableDensitySelector
            disableColumnSelector
            hideFooterSelectedRowCount
            getRowClassName={() => 'enhanced-datagrid-row'}
            sx={{
              border: 'none',
              '& .MuiDataGrid-columnHeaders': {
                backgroundColor: 'var(--surface-sunken)',
                borderBottom: '1px solid var(--surface-border)',
                background: 'linear-gradient(180deg, var(--surface-sunken), var(--surface))',
              },
              '& .MuiDataGrid-columnHeaderTitle': {
                fontWeight: 700,
                fontSize: '0.7rem',
                color: 'var(--ink-muted)',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
              },
              '& .MuiDataGrid-cell': {
                borderBottom: '1px solid var(--surface-border)',
                padding: '16px',
              },
              '& .MuiDataGrid-row': {
                cursor: onRowClick ? 'pointer' : 'default',
                transition: 'all 0.2s ease',
                '&:hover': {
                  backgroundColor: 'var(--surface-overlay)',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
                },
                '&:hover .enhanced-datagrid-actions': {
                  opacity: 1,
                },
              },
              '& .enhanced-datagrid-actions': {
                opacity: 0.5,
                transition: 'opacity 0.2s ease',
              },
              '& .MuiDataGrid-footerContainer': {
                borderTop: '1px solid var(--surface-border)',
                backgroundColor: 'var(--surface-sunken)',
                background: 'linear-gradient(180deg, var(--surface), var(--surface-sunken))',
              },
              '& .MuiTablePagination-root': {
                color: 'var(--ink-muted)',
              },
              '& .MuiIconButton-root': {
                color: 'var(--ink-muted)',
                '&:hover': {
                  color: 'var(--accent)',
                  backgroundColor: 'rgba(6, 182, 212, 0.1)',
                },
              },
              '& .MuiCheckbox-root': {
                color: 'var(--ink-faint)',
                '&.Mui-checked': {
                  color: 'var(--accent)',
                },
              },
              '& .MuiDataGrid-selectedRowCount': {
                color: 'var(--accent)',
              },
            }}
          />
        )}
      </div>

      {/* Enhanced selection summary */}
      {selectionModel && selectionModel.ids.size > 0 && (
        <div className="p-4 bg-gradient-to-r from-accent/10 to-purple-500/10 border-t border-accent/20 flex items-center justify-between">
          <span className="text-sm font-semibold text-accent flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {selectionModel.ids.size} item(s) selected
          </span>
          <button
            onClick={() => onSelectionModelChange?.({ type: 'include', ids: new Set() })}
            className="text-sm text-ink-muted hover:text-ink font-medium flex items-center gap-1 hover:underline"
          >
            <XCircle className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      )}
    </div>
  );
}

// Pre-defined actions with enhanced styling
export const DefaultRowActions = {
  view: <T extends GridValidRowModel>(onClick: (row: T) => void): RowAction<T> => ({
    id: 'view',
    label: 'View Details',
    icon: Eye,
    onClick,
    color: 'accent',
    primary: true,
  }),
  edit: <T extends GridValidRowModel>(onClick: (row: T) => void): RowAction<T> => ({
    id: 'edit',
    label: 'Edit',
    icon: Edit,
    onClick,
    color: 'warning',
    primary: true,
  }),
  delete: <T extends GridValidRowModel>(onClick: (row: T) => void): RowAction<T> => ({
    id: 'delete',
    label: 'Delete',
    icon: Trash2,
    onClick,
    color: 'danger',
    primary: true,
  }),
  copy: <T extends GridValidRowModel>(onClick: (row: T) => void): RowAction<T> => ({
    id: 'copy',
    label: 'Copy ID',
    icon: Copy,
    onClick,
    color: 'default',
    primary: false,
  }),
  openExternal: <T extends GridValidRowModel>(onClick: (row: T) => void): RowAction<T> => ({
    id: 'external',
    label: 'Open in New Tab',
    icon: ExternalLink,
    onClick,
    color: 'default',
    primary: false,
  }),
};

// Enhanced status configs with gradients
export const DefaultStatusConfigs = {
  business: {
    untreated: { 
      color: '#f59e0b', 
      label: 'Untreated', 
      icon: Clock,
      gradient: 'linear-gradient(135deg, #f59e0b, #fbbf24)',
    },
    in_progress: { 
      color: '#3b82f6', 
      label: 'In Progress', 
      icon: RefreshCw,
      gradient: 'linear-gradient(135deg, #3b82f6, #60a5fa)',
    },
    treated: { 
      color: '#10b981', 
      label: 'Treated', 
      icon: CheckCircle2,
      gradient: 'linear-gradient(135deg, #10b981, #34d399)',
    },
    archived: { 
      color: '#6b7280', 
      label: 'Archived', 
      icon: XCircle,
      gradient: 'linear-gradient(135deg, #6b7280, #9ca3af)',
    },
  },
  priority: {
    hot: { 
      color: '#ef4444', 
      label: 'Hot', 
      icon: TrendingUp,
      gradient: 'linear-gradient(135deg, #ef4444, #f87171)',
    },
    warm: { 
      color: '#f59e0b', 
      label: 'Warm',
      gradient: 'linear-gradient(135deg, #f59e0b, #fbbf24)',
    },
    cold: { 
      color: '#8b5cf6', 
      label: 'Cold',
      gradient: 'linear-gradient(135deg, #8b5cf6, #a78bfa)',
    },
  },
  worker: {
    active: {
      color: '#10b981',
      label: 'Active',
      icon: CheckCircle2,
      gradient: 'linear-gradient(135deg, #10b981, #14b8a6)',
    },
    inactive: {
      color: '#6b7280',
      label: 'Inactive',
      icon: Clock,
      gradient: 'linear-gradient(135deg, #6b7280, #9ca3af)',
    },
    on_leave: {
      color: '#f59e0b',
      label: 'On Leave',
      icon: Calendar,
      gradient: 'linear-gradient(135deg, #f59e0b, #fbbf24)',
    },
  },
};

export default EnhancedDataGrid;
