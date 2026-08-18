"use client";

import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useUsers } from "@/hooks/useUsers";
import { Role } from "@/types";
import { WorkerRow } from "../types";

export function useWorkersPage() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);

  const { data, isLoading } = useUsers({ role: Role.CC, search });
  const workers = useMemo(() => data?.data ?? [], [data?.data]);

  const rows: WorkerRow[] = useMemo(() => {
    return workers.map((w: Record<string, unknown>) => ({
      id: w._id as string,
      ...w,
    })) as WorkerRow[];
  }, [workers]);

  const handleRowClick = useCallback(
    (row: Record<string, unknown>) => {
      router.push(`/workers/${row._id}`);
    },
    [router],
  );

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  const openCreateModal = useCallback(() => {
    setShowCreateModal(true);
  }, []);

  const closeCreateModal = useCallback(() => {
    setShowCreateModal(false);
  }, []);

  return {
    search,
    workers,
    rows,
    isLoading,
    showCreateModal,
    handleRowClick,
    handleSearchChange,
    openCreateModal,
    closeCreateModal,
  };
}
