"use client";

import { Search } from "lucide-react";
import { workersPageClasses as cls } from "../classes";

interface WorkerSearchProps {
  search: string;
  onSearchChange: (value: string) => void;
}

export function WorkerSearch({ search, onSearchChange }: WorkerSearchProps) {
  return (
    <div className={cls.searchWrapper}>
      <Search className={cls.searchIcon} />
      <input
        type="text"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Search workers..."
        className={cls.searchInput}
      />
    </div>
  );
}
