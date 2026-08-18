"use client";

import {
  BusinessHeader,
  BusinessToolbar,
  BusinessCard,
  BusinessCardSkeleton,
  BusinessGrid,
} from "./components";
import { useBusinessesPage } from "./hooks/useBusinessesPage";
import { businessPageClasses as cls } from "./classes";
export default function BusinessesPage() {
  const {
    role,
    search,
    statusFilter,
    wilayaFilter,
    categoryFilter,
    categories,
    categoriesLoading,
    page,
    pageSize,
    gridView,
    isLoading,
    businesses,
    rows,
    meta,
    selectedBusinessIds,
    selectAll,
    clearSelection,
    handleRowClick,
    handleSearchChange,
    handleStatusChange,
    handleWilayaChange,
    handleCategoryChange,
    handleViewChange,
    handlePaginationChange,
    handleSelectionChange,
    handleCardClick,
    openCallPopup,
    openAssignModal,
    openImportWizard,
    openExportDialog,
  } = useBusinessesPage();

  return (
    <div className={cls.container}>
      <BusinessHeader
        role={role}
        totalCount={meta?.total}
        selectedCount={selectedBusinessIds.size}
        onImport={openImportWizard}
        onExport={openExportDialog}
        onAssign={openAssignModal}
      />

      <BusinessToolbar
        search={search}
        statusFilter={statusFilter}
        wilayaFilter={wilayaFilter}
        categoryFilter={categoryFilter}
        categories={categories}
        categoriesLoading={categoriesLoading}
        gridView={gridView}
        onSearchChange={handleSearchChange}
        onStatusChange={handleStatusChange}
        onWilayaChange={handleWilayaChange}
        onCategoryChange={handleCategoryChange}
        onViewChange={handleViewChange}
      />

      {gridView === "grid" ? (
        <BusinessGrid
          rows={rows}
          isLoading={isLoading}
          totalCount={meta?.total}
          page={page}
          pageSize={pageSize}
          role={role}
          selectedCount={selectedBusinessIds.size}
          selectedBusinessIds={selectedBusinessIds}
          onSelectAll={selectAll}
          onClearSelection={clearSelection}
          onAssign={openAssignModal}
          onRowClick={handleRowClick}
          onPaginationChange={handlePaginationChange}
          onSelectionChange={handleSelectionChange}
          onCallClick={openCallPopup}
        />
      ) : (
        <div className={cls.cardGrid}>
          {isLoading
            ? Array.from({ length: 6 }).map((_, i) => (
                <BusinessCardSkeleton key={i} />
              ))
            : businesses.map((biz: Record<string, unknown>) => (
                <BusinessCard
                  key={biz._id as string}
                  bizId={biz._id as string}
                  businessName={biz.businessName as string}
                  phoneNumbers={(biz.phoneNumbers as string[]) ?? []}
                  wilayaCode={biz.wilayaCode as string}
                  status={biz.status as string}
                  categories={biz.categories as string[] | undefined}
                  leadScore={biz.leadScore as number | undefined}
                  assignedRole={biz.assignedRole as string | null | undefined}
                  assignedTo={biz.assignedTo as string | null | undefined}
                  onClick={() => handleCardClick(biz._id as string)}
                />
              ))}
        </div>
      )}
    </div>
  );
}
