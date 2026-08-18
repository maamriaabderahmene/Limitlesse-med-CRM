"use client";

import { Search } from "lucide-react";
import { commercialsPageClasses as cls } from "../classes";

interface CommercialSearchProps {
  search: string;
  onSearchChange: (value: string) => void;
}

export function CommercialSearch({
  search,
  onSearchChange,
}: CommercialSearchProps) {
  return (
    <div className={cls.searchWrapper}>
      <Search className={cls.searchIcon} />
      <input
        type="text"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Search commercials..."
        className={cls.searchInput}
      />
    </div>
  );
}
