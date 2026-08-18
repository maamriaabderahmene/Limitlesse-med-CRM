"use client";

import { useMemo } from "react";
import { GridColDef, GridRowSelectionModel } from "@mui/x-data-grid";
import { Phone } from "lucide-react";
import { cn } from "@/lib/utils";
import { Role } from "@/types";
import { AppDataGrid } from "@/app/src/components/ui/AppDataGrid";
import { CategoryChips } from "@/components/atoms/CategoryChips";
import { UnassignedCommercialDot } from "@/components/atoms/UnassignedCommercialDot";
import { BusinessRow } from "../types";
import { businessPageClasses as cls, STATUS_BADGE_CLASSES } from "../classes";

interface BusinessGridProps {
  rows: BusinessRow[];
  isLoading: boolean;
  totalCount: number | undefined;
  page: number;
  pageSize: number;
  role: string | undefined;
  selectedCount: number;
  selectedBusinessIds: Set<string>;
  onSelectAll: (ids: string[]) => void;
  onClearSelection: () => void;
  onAssign: () => void;
  onRowClick: (row: Record<string, unknown>) => void;
  onPaginationChange: (page: number, pageSize: number) => void;
  onSelectionChange: (selection: GridRowSelectionModel) => void;
  onCallClick: (bizId: string) => void;
}

export function BusinessGrid({
  rows,
  isLoading,
  totalCount,
  page,
  pageSize,
  role,
  selectedCount,
  selectedBusinessIds,
  onSelectAll,
  onClearSelection,
  onAssign,
  onRowClick,
  onPaginationChange,
  onSelectionChange,
  onCallClick,
}: BusinessGridProps) {
  const columns: GridColDef[] = useMemo(
    () => [
      { field: "bizId", headerName: "ID", width: 120 },
      {
        field: "businessName",
        headerName: "Business",
        flex: 1,
        minWidth: 200,
        renderCell: (params) => {
          const row = params.row as BusinessRow;
          return (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '100%', overflow: 'hidden' }}>
              <UnassignedCommercialDot
                assignedRole={row.assignedRole}
                assignedTo={row.assignedTo}
              />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {row.businessName ?? '—'}
              </span>
            </div>
          );
        },
      },
      { field: "phoneNumbers", headerName: "Phone", width: 160, valueGetter: (_value: unknown, row: Record<string, unknown>) => ((row.phoneNumbers as string[]) ?? []).join(', ') || '-' },
      { field: "wilayaCode", headerName: "Wilaya", width: 90 },
      {
        field: "status",
        headerName: "Status",
        width: 130,
        renderCell: (params) => (
          <span
            className={cn(
              STATUS_BADGE_CLASSES[params.value] || cls.badgeArchived,
            )}
          >
            {params.value?.replace("_", " ")}
          </span>
        ),
      },
      { field: "leadScore", headerName: "Score", width: 80, type: "number" },
      {
        field: "categories",
        headerName: "Categories",
        width: 180,
        sortable: false,
        filter: false,
        renderCell: (params) => (
          <CategoryChips
            categories={Array.isArray(params.value) ? params.value : []}
            maxVisible={1}
          />
        ),
      },
    ],
    [],
  );

  const showActions =
    role === Role.ADMIN || role === Role.CC || role === Role.COMMERCIAL;

  const showAssign = role === Role.ADMIN && selectedCount > 0;
  const assignLabel = `Assign (${selectedCount})`;

  return (
    <div className={cls.gridWrapper} style={{ height: "calc(100vh - 250px)" }}>
      <AppDataGrid
        columns={columns}
        rows={rows}
        loading={isLoading}
        rowCount={totalCount}
        serverSide
        onRowClick={onRowClick}
        paginationModel={{ page, pageSize }}
        onPaginationModelChange={(model) => {
          onPaginationChange(model.page, model.pageSize);
        }}
        checkboxSelection={role === Role.ADMIN}
        rowSelectionModel={{ type: 'include', ids: selectedBusinessIds }}
        onRowSelectionModelChange={onSelectionChange}
        onSelectAll={onSelectAll}
        onClearSelection={onClearSelection}
        rowActions={
          showActions
            ? [
                {
                  label: "Log Call",
                  icon: <Phone className="w-4 h-4" />,
                  onClick: (row) => onCallClick(row._id as string),
                },
              ]
            : undefined
        }
        toolbarAssign={showAssign}
        onAssign={onAssign}
        assignLabel={assignLabel}
        sx={{
          border: "none",
          "& .MuiDataGrid-cell:focus": { outline: "none" },
          "& .MuiDataGrid-columnHeader:focus": { outline: "none" },
        }}
      />
    </div>
  );
}
