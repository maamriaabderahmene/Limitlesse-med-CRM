"use client";

import { cn } from "@/lib/utils";
import { CategoryChips } from "@/components/atoms/CategoryChips";
import { UnassignedCommercialDot } from "@/components/atoms/UnassignedCommercialDot";
import { businessPageClasses as cls, STATUS_BADGE_CLASSES } from "../classes";

interface BusinessCardProps {
  bizId: string;
  businessName: string;
  phoneNumbers: string[];
  wilayaCode: string;
  status: string;
  categories?: string[];
  leadScore?: number;
  assignedRole?: string | null;
  assignedTo?: string | null;
  onClick: () => void;
}

export function BusinessCard({
  businessName,
  phoneNumbers,
  wilayaCode,
  status,
  categories,
  leadScore,
  assignedRole,
  assignedTo,
  onClick,
}: BusinessCardProps) {
  return (
    <div className={cls.card} onClick={onClick}>
      <div className={cls.cardHeader}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
          <UnassignedCommercialDot
            assignedRole={assignedRole}
            assignedTo={assignedTo}
            size={7}
          />
          <h3 className={cls.cardTitle}>{businessName}</h3>
        </div>
        <span className={cn(STATUS_BADGE_CLASSES[status] || cls.badgeArchived)}>
          {status?.replace("_", " ")}
        </span>
      </div>
      <p className={cls.cardPhone}>{phoneNumbers.join(', ')}</p>
      <div style={{ margin: '4px 0' }}>
        <CategoryChips categories={categories ?? []} maxVisible={2} />
      </div>
      <div className={cls.cardFooter}>
        <span>Wilaya {wilayaCode}</span>
        {leadScore != null && (
          <span className={cls.cardScore}>Score: {leadScore}</span>
        )}
      </div>
    </div>
  );
}

export function BusinessCardSkeleton() {
  return (
    <div className={cls.skeleton}>
      <div className={cls.skeletonLine1} />
      <div className={cls.skeletonLine2} />
      <div className={cls.skeletonLine3} />
    </div>
  );
}
