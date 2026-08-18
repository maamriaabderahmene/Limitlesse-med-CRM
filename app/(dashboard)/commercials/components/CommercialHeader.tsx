"use client";

import { Briefcase, UserPlus } from "lucide-react";
import { commercialsPageClasses as cls } from "../classes";

interface CommercialHeaderProps {
  commercialCount: number;
  onAddCommercial: () => void;
}

export function CommercialHeader({
  commercialCount,
  onAddCommercial,
}: CommercialHeaderProps) {
  return (
    <div className={cls.header}>
      <div>
        <h1 className={cls.pageTitle}>
          <Briefcase className={cls.pageTitleIcon} />
          Commercials
        </h1>
        <p className={cls.commercialCount}>{commercialCount} commercials</p>
      </div>
      <button onClick={onAddCommercial} className={cls.addBtn}>
        <UserPlus className={cls.btnIcon} />
        Add Commercial
      </button>
    </div>
  );
}
