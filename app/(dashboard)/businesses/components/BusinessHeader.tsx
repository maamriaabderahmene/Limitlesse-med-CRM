"use client";

import { Building2, Upload, Download, UserPlus } from "lucide-react";
import { Role } from "@/types";
import { businessPageClasses as cls } from "../classes";

interface BusinessHeaderProps {
  role: string | undefined;
  totalCount: number | undefined;
  selectedCount: number;
  onImport: () => void;
  onExport: () => void;
  onAssign: () => void;
}

export function BusinessHeader({
  role,
  totalCount,
  selectedCount,
  onImport,
  onExport,
  onAssign,
}: BusinessHeaderProps) {
  return (
    <div className={cls.header}>
      <div className={cls.headerLeft}>
        <h1 className={cls.pageTitle}>
          <Building2 className={cls.pageTitleIcon} />
          Businesses
        </h1>
        <p className={cls.recordCount}>{totalCount ?? 0} records</p>
      </div>

      {role === Role.ADMIN && (
        <div className={cls.adminControls}>
          <button onClick={onAssign} className={cls.assignBtn}>
            <UserPlus className={cls.btnIcon} />
            Assign{selectedCount > 0 ? ` (${selectedCount})` : ""}
          </button>
          <button onClick={onImport} className={cls.importBtn}>
            <Upload className={cls.btnIcon} />
            Import
          </button>
          <button onClick={onExport} className={cls.exportBtn}>
            <Download className={cls.btnIcon} />
            Export
          </button>
        </div>
      )}
    </div>
  );
}
