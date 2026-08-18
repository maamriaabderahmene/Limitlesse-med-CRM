"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useCreateUser } from "@/hooks/useUsers";
import { Role } from "@/types";
import { CreateWorkerModalProps, CreateWorkerForm } from "../types";
import { workersPageClasses as cls } from "../classes";

export function CreateWorkerModal({ onClose, role }: CreateWorkerModalProps) {
  const createUser = useCreateUser();
  const [form, setForm] = useState<CreateWorkerForm>({
    fullName: "",
    email: "",
    username: "",
    password: "",
    wilayaScope: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createUser.mutate(
      {
        ...form,
        role,
        wilayaScope: form.wilayaScope
          .split(",")
          .map((w) => w.trim())
          .filter(Boolean),
      },
      { onSuccess: () => onClose() },
    );
  };

  const updateField = (field: keyof CreateWorkerForm, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
  };

  return (
    <div className={cls.modalOverlay}>
      <div className={cls.modalCard}>
        <div className={cls.modalHeader}>
          <h2 className={cls.modalTitle}>
            Create {role === Role.CC ? "Worker" : "Commercial"}
          </h2>
          <button onClick={onClose} className={cls.modalCloseBtn}>
            <X className={cls.modalCloseIcon} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className={cls.modalForm}>
          <FormField
            label="Full Name"
            value={form.fullName}
            onChange={(v) => updateField("fullName", v)}
            required
          />
          <FormField
            label="Email"
            type="email"
            value={form.email}
            onChange={(v) => updateField("email", v)}
            required
          />
          <FormField
            label="Username"
            value={form.username}
            onChange={(v) => updateField("username", v)}
            required
          />
          <FormField
            label="Password"
            type="password"
            value={form.password}
            onChange={(v) => updateField("password", v)}
            required
          />
          <FormField
            label="Wilaya Scope (comma separated)"
            value={form.wilayaScope}
            onChange={(v) => updateField("wilayaScope", v)}
          />
          <div className={cls.modalActions}>
            <button type="button" onClick={onClose} className={cls.cancelBtn}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={createUser.isPending}
              className={cls.submitBtn}
            >
              {createUser.isPending ? "Creating..." : "Create"}
            </button>
          </div>
          {createUser.isError && (
            <p className={cls.errorText}>
              {(createUser.error as Error).message}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

interface FormFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
}

function FormField({
  label,
  value,
  onChange,
  type = "text",
  required = false,
}: FormFieldProps) {
  return (
    <div className={cls.fieldWrapper}>
      <label className={cls.fieldLabel}>{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className={cls.fieldInput}
      />
    </div>
  );
}
