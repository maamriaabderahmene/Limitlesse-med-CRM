"use client";

import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useBusinesses } from "@/hooks/useBusinesses";
import { useCategories } from "@/hooks/useCategories";
import { useGridStore } from "@/store/useGridStore";
import { useModalStore } from "@/store/useModalStore";
import { BusinessFilters, BusinessRow, GridViewMode } from "../types";

export function useBusinessesPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const role = (session?.user as Record<string, unknown>)?.role as string;

  // Local state
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [wilayaFilter, setWilayaFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);

  // Store state
  const {
    gridView,
    setGridView,
    selectedBusinessIds,
    selectAll,
    clearSelection,
  } = useGridStore();
  const { openCallPopup, openAssignModal, openImportWizard, openExportDialog } =
    useModalStore();

  const { data: categoriesData, isLoading: categoriesLoading } = useCategories();
  const categories: string[] = categoriesData?.data ?? [];

  // Build filters
  const filters: BusinessFilters = useMemo(
    () => ({
      page: page + 1,
      limit: pageSize,
      ...(search && { search }),
      ...(statusFilter && { status: statusFilter }),
      ...(wilayaFilter && { wilayaCode: wilayaFilter }),
      ...(categoryFilter && { category: categoryFilter }),
    }),
    [page, pageSize, search, statusFilter, wilayaFilter, categoryFilter],
  );

  // Fetch data
  const { data, isLoading } = useBusinesses(filters);
  const businesses = useMemo(() => data?.data ?? [], [data?.data]);
  const meta = data?.meta;

  // Transform to rows
  const rows: BusinessRow[] = useMemo(() => {
    return businesses.map((biz: Record<string, unknown>) => ({
      id: biz._id as string,
      ...biz,
    })) as BusinessRow[];
  }, [businesses]);

  // Handlers
  const handleRowClick = useCallback(
    (row: Record<string, unknown>) => {
      router.push(`/businesses/${row._id}`);
    },
    [router],
  );

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
    setPage(0);
    clearSelection();
  }, [clearSelection]);

  const handleStatusChange = useCallback((value: string) => {
    setStatusFilter(value);
    setPage(0);
    clearSelection();
  }, [clearSelection]);

  const handleWilayaChange = useCallback((value: string) => {
    setWilayaFilter(value);
    setPage(0);
    clearSelection();
  }, [clearSelection]);

  const handleCategoryChange = useCallback((value: string) => {
    setCategoryFilter(value);
    setPage(0);
    clearSelection();
  }, [clearSelection]);

  const handleViewChange = useCallback(
    (view: GridViewMode) => {
      setGridView(view);
    },
    [setGridView],
  );

  const handlePaginationChange = useCallback(
    (newPage: number, newPageSize: number) => {
      setPage(newPage);
      setPageSize(newPageSize);
      clearSelection();
    },
    [clearSelection],
  );

  const handleSelectionChange = useCallback(
    (selection: unknown) => {
      if (
        selection &&
        typeof selection === 'object' &&
        'type' in selection &&
        'ids' in selection &&
        (selection as {type: string}).type === 'include'
      ) {
        const ids = Array.from((selection as {ids: Set<string>}).ids);
        if (!ids || ids.length === 0) {
          clearSelection();
          return;
        }
        selectAll(ids);
      } else {
        clearSelection();
      }
    },
    [clearSelection, selectAll],
  );

  const handleCardClick = useCallback(
    (bizId: string) => {
      router.push(`/businesses/${bizId}`);
    },
    [router],
  );

  return {
    // State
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

    // Handlers
    handleRowClick,
    handleSearchChange,
    handleStatusChange,
    handleWilayaChange,
    handleCategoryChange,
    handleViewChange,
    handlePaginationChange,
    handleSelectionChange,
    handleCardClick,

    // Modal actions
    openCallPopup,
    openAssignModal,
    openImportWizard,
    openExportDialog,
  };
}
