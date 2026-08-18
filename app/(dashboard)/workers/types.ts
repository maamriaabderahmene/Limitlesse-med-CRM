import { Role } from "@/types";

export interface WorkerRow {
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

export interface CreateWorkerForm {
  fullName: string;
  email: string;
  username: string;
  password: string;
  wilayaScope: string;
}

export interface CreateWorkerModalProps {
  onClose: () => void;
  role: Role;
}
