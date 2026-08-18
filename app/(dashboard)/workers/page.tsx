"use client";

import { Role } from "@/types";
import {
  WorkerHeader,
  WorkerSearch,
  WorkerGrid,
  CreateWorkerModal,
} from "./components";
import { useWorkersPage } from "./hooks/useWorkersPage";
import { workersPageClasses as cls } from "./classes";

export default function WorkersPage() {
  const {
    search,
    workers,
    rows,
    isLoading,
    showCreateModal,
    handleRowClick,
    handleSearchChange,
    openCreateModal,
    closeCreateModal,
  } = useWorkersPage();

  return (
    <div className={cls.container}>
      <WorkerHeader
        workerCount={workers.length}
        onAddWorker={openCreateModal}
      />

      <WorkerSearch search={search} onSearchChange={handleSearchChange} />

      <WorkerGrid
        rows={rows}
        isLoading={isLoading}
        onRowClick={handleRowClick}
      />

      {showCreateModal && (
        <CreateWorkerModal onClose={closeCreateModal} role={Role.CC} />
      )}
    </div>
  );
}
