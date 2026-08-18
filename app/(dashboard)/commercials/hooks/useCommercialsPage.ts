"use client";

import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useUsers } from "@/hooks/useUsers";
import { Role } from "@/types";
import { CommercialRow } from "../types";

export function useCommercialsPage() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);

  const { data, isLoading } = useUsers({ role: Role.COMMERCIAL, search });
  const commercials = useMemo(() => data?.data ?? [], [data?.data]);

  const rows: CommercialRow[] = useMemo(() => {
    return commercials.map((c: Record<string, unknown>) => ({
      id: c._id as string,
      ...c,
    })) as CommercialRow[];
  }, [commercials]);

  const handleRowClick = useCallback(
    (row: Record<string, unknown>) => {
      router.push(`/commercials/${row._id}`);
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
    commercials,
    rows,
    isLoading,
    showCreateModal,
    handleRowClick,
    handleSearchChange,
    openCreateModal,
    closeCreateModal,
  };
}
