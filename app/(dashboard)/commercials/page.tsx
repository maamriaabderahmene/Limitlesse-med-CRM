"use client";

import {
  CommercialHeader,
  CommercialSearch,
  CommercialGrid,
  CreateCommercialModal,
} from "./components";
import { useCommercialsPage } from "./hooks/useCommercialsPage";
import { commercialsPageClasses as cls } from "./classes";

export default function CommercialsPage() {
  const {
    search,
    commercials,
    rows,
    isLoading,
    showCreateModal,
    handleRowClick,
    handleSearchChange,
    openCreateModal,
    closeCreateModal,
  } = useCommercialsPage();

  return (
    <div className={cls.container}>
      <CommercialHeader
        commercialCount={commercials.length}
        onAddCommercial={openCreateModal}
      />

      <CommercialSearch search={search} onSearchChange={handleSearchChange} />

      <CommercialGrid
        rows={rows}
        isLoading={isLoading}
        onRowClick={handleRowClick}
      />

      {showCreateModal && <CreateCommercialModal onClose={closeCreateModal} />}
    </div>
  );
}
