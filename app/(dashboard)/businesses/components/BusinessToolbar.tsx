"use client";

import { Search, LayoutGrid, List } from "lucide-react";
import { cn } from "@/lib/utils";
import { BusinessStatus } from "@/types";
import { GridViewMode } from "../types";
import { businessPageClasses as cls } from "../classes";
import { useTranslation } from 'react-i18next';

interface BusinessToolbarProps {
  search: string;
  statusFilter: string;
  wilayaFilter: string;
  categoryFilter: string;
  categories: string[];
  categoriesLoading: boolean;
  gridView: GridViewMode;
  onSearchChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onWilayaChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onViewChange: (view: GridViewMode) => void;
}

export function BusinessToolbar({
  search,
  statusFilter,
  wilayaFilter,
  categoryFilter,
  categories,
  categoriesLoading,
  gridView,
  onSearchChange,
  onStatusChange,
  onWilayaChange,
  onCategoryChange,
  onViewChange,
}: BusinessToolbarProps) {
  const { t } = useTranslation();
  return (
    <div className={cls.toolbar}>
      {/* Search */}
      <div className={cls.searchWrapper}>
        <Search className={cls.searchIcon} />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t('common.search')}
          className={cls.searchInput}
        />
      </div>

      {/* Status filter */}
      <select
        value={statusFilter}
        onChange={(e) => onStatusChange(e.target.value)}
        className={cls.selectInput}
      >
        <option value="">{t('business.allStatuses')}</option>
        {Object.values(BusinessStatus).map((s) => (
          <option key={s} value={s}>
            {s === 'CLIENT' ? t('client.single') : t(`status.${s}`)}
          </option>
        ))}
      </select>

      {/* Wilaya filter */}
      <input
        type="text"
        value={wilayaFilter}
        onChange={(e) => onWilayaChange(e.target.value)}
        placeholder={t('business.wilaya')}
        className={cls.wilayaInput}
      />

      {/* Category filter */}
      <select
        value={categoryFilter}
        onChange={(e) => onCategoryChange(e.target.value)}
        className={cls.selectInput}
        disabled={categoriesLoading}
      >
        <option value="">{t('business.allCategories')}</option>
        {categories.map((cat) => (
          <option key={cat} value={cat}>
            {cat}
          </option>
        ))}
      </select>

      {/* View toggle */}
      <div className={cls.viewToggleWrapper}>
        <button
          onClick={() => onViewChange("grid")}
          className={cn(
            cls.viewToggleBtn,
            gridView === "grid"
              ? cls.viewToggleBtnActive
              : cls.viewToggleBtnInactive,
          )}
        >
          <List className={cls.viewToggleIcon} />
        </button>
        <button
          onClick={() => onViewChange("card")}
          className={cn(
            cls.viewToggleBtn,
            gridView === "card"
              ? cls.viewToggleBtnActive
              : cls.viewToggleBtnInactive,
          )}
        >
          <LayoutGrid className={cls.viewToggleIcon} />
        </button>
      </div>
    </div>
  );
}
