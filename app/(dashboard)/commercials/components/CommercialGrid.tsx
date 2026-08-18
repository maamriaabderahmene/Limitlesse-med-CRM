"use client";

import { useMemo } from "react";
import { GridColDef } from "@mui/x-data-grid";
import { Radio } from "lucide-react";
import { cn } from "@/lib/utils";
import { AppDataGrid } from "@/app/src/components/ui/AppDataGrid";
import { CommercialRow } from "../types";
import { commercialsPageClasses as cls } from "../classes";

interface CommercialGridProps {
  rows: CommercialRow[];
  isLoading: boolean;
  onRowClick: (row: Record<string, unknown>) => void;
}

export function CommercialGrid({
  rows,
  isLoading,
  onRowClick,
}: CommercialGridProps) {
  const columns: GridColDef[] = useMemo(
    () => [
      { field: "userId", headerName: "ID", width: 120 },
      { field: "fullName", headerName: "Name", flex: 1, minWidth: 200 },
      { field: "email", headerName: "Email", width: 250 },
      {
        field: "isPresent",
        headerName: "Status",
        width: 120,
        renderCell: (params) => (
          <div
            className={cn(params.value ? cls.statusOnline : cls.statusOffline)}
          >
            <Radio className={cls.statusIcon} />
            {params.value ? "Online" : "Offline"}
          </div>
        ),
      },
      {
        field: "wilayaScope",
        headerName: "Wilayas",
        width: 200,
        valueGetter: (value: unknown) =>
          Array.isArray(value) ? (value as string[]).join(", ") : "None",
      },
      {
        field: "isActive",
        headerName: "Active",
        width: 100,
        renderCell: (params) => (
          <span className={cn(params.value ? cls.activeYes : cls.activeNo)}>
            {params.value ? "Active" : "Inactive"}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className={cls.gridWrapper} style={{ height: "calc(100vh - 250px)" }}>
      <AppDataGrid
        columns={columns}
        rows={rows}
        loading={isLoading}
        onRowClick={onRowClick}
        sx={{
          border: "none",
          "& .MuiDataGrid-cell:focus": { outline: "none" },
          "& .MuiDataGrid-columnHeader:focus": { outline: "none" },
        }}
      />
    </div>
  );
}
