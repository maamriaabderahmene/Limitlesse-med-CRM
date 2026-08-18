import type { Role } from "@/types"; // eslint-disable-line @typescript-eslint/no-unused-vars

export interface CommercialRow {
  id: string;
  _id: string;
  userId: string;
  fullName: string;
  email: string;
  isPresent: boolean;
  wilayaScope: string[];
  isActive: boolean;
  [key: string]: unknown;
}

export interface CreateCommercialForm {
  fullName: string;
  email: string;
  username: string;
  password: string;
  wilayaScope: string;
}

export interface CreateCommercialModalProps {
  onClose: () => void;
}
