import { BusinessStatus } from "@/types";

export interface BusinessFilters {
  page: number;
  limit: number;
  search?: string;
  status?: BusinessStatus | string;
  wilayaCode?: string;
  [key: string]: string | number | undefined;
}

export interface BusinessRow {
  id: string;
  _id: string;
  bizId: string;
  businessName: string;
  phoneNumbers: string[];
  wilayaCode: string;
  status: BusinessStatus;
  leadScore?: number;
  categories?: string[];
  assignedRole?: string | null;
  assignedTo?: string | null;
  [key: string]: unknown;
}

export interface BusinessPageMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export type GridViewMode = "grid" | "card";
