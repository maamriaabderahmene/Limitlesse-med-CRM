"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Filter,
  Search,
  ChevronDown,
  ChevronRight,
  Check,
  RotateCcw,
  Sparkles,
  Sliders,
  Calendar,
  Tag,
  MapPin,
  User,
  Building2,
  Star,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface FilterOption {
  value: string;
  label: string;
  count?: number;
  color?: string;
}

interface FilterGroup {
  id: string;
  label: string;
  icon?: React.ElementType;
  type: "select" | "multiselect" | "range" | "date" | "search";
  options?: FilterOption[];
  min?: number;
  max?: number;
  value?: unknown;
}

interface FilterDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  filters: FilterGroup[];
  values: Record<string, unknown>;
  onChange: (values: Record<string, unknown>) => void;
  onApply: () => void;
  onReset: () => void;
}

// Animated background particles
function Particle({ delay }: { delay: number }) {
  return (
    <div
      className="absolute w-1 h-1 bg-accent/30 rounded-full"
      style={{
        left: `${Math.random() * 100}%`,
        top: `${Math.random() * 100}%`,
        animation: `particle-drift 15s ease-in-out infinite`,
        animationDelay: `${delay}s`,
      }}
    />
  );
}

// Filter chip component
function FilterChip({
  label,
  active,
  count,
  color,
  onClick,
}: {
  label: string;
  active: boolean;
  count?: number;
  color?: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "group relative px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
        "border hover:scale-[1.02]",
        active
          ? "bg-accent/10 border-accent text-accent shadow-[0_0_15px_rgba(6,182,212,0.2)]"
          : "bg-surface-overlay border-surface-border text-ink-muted hover:border-accent/30 hover:text-ink",
      )}
    >
      {/* Color indicator */}
      {color && (
        <span
          className="absolute left-2 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full"
          style={{ backgroundColor: color }}
        />
      )}

      <span className={color ? "pl-3" : ""}>{label}</span>

      {count !== undefined && (
        <span
          className={cn(
            "ml-2 px-1.5 py-0.5 rounded-md text-xs",
            active ? "bg-accent/20" : "bg-surface-sunken text-ink-faint",
          )}
        >
          {count}
        </span>
      )}

      {/* Check mark */}
      {active && (
        <Check className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-accent" />
      )}
    </button>
  );
}

// Range slider component
function RangeSlider({
  min,
  max,
  value,
  onChange,
  label,
}: {
  min: number;
  max: number;
  value: [number, number];
  onChange: (value: [number, number]) => void;
  label?: string;
}) {
  const percentage1 = ((value[0] - min) / (max - min)) * 100;
  const percentage2 = ((value[1] - min) / (max - min)) * 100;

  return (
    <div className="space-y-4">
      {label && (
        <div className="flex justify-between text-sm">
          <span className="text-ink-muted">{label}</span>
          <span className="text-ink font-medium">
            {value[0]} - {value[1]}
          </span>
        </div>
      )}
      <div className="relative h-2">
        <div className="absolute inset-0 bg-surface-sunken rounded-full" />
        <div
          className="absolute h-full bg-gradient-to-r from-accent to-cyan-400 rounded-full"
          style={{
            left: `${percentage1}%`,
            right: `${100 - percentage2}%`,
          }}
        />
        <input
          type="range"
          min={min}
          max={max}
          value={value[0]}
          onChange={(e) => onChange([Number(e.target.value), value[1]])}
          className="absolute inset-0 w-full appearance-none bg-transparent cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-accent"
        />
        <input
          type="range"
          min={min}
          max={max}
          value={value[1]}
          onChange={(e) => onChange([value[0], Number(e.target.value)])}
          className="absolute inset-0 w-full appearance-none bg-transparent cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-accent"
        />
      </div>
    </div>
  );
}

// Date picker component
function DatePicker({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  return (
    <div className="space-y-2">
      {label && <label className="text-sm text-ink-muted">{label}</label>}
      <div className="relative">
        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint" />
        <input
          type="date"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-surface-sunken border border-surface-border rounded-xl text-sm text-ink outline-none focus:border-accent transition-colors"
        />
      </div>
    </div>
  );
}

// Main filter dialog
export function FilterDialog({
  isOpen,
  onClose,
  title = "Filters",
  filters,
  values,
  onChange,
  onApply,
  onReset,
}: FilterDialogProps) {
  const [mounted, setMounted] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(
    new Set(filters.map((f) => f.id)),
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  // Close on escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  const toggleGroup = (id: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleValueChange = (filterId: string, newValue: unknown) => {
    onChange({ ...values, [filterId]: newValue });
  };

  const activeFiltersCount = Object.values(values).filter(Boolean).length;

  if (!mounted || !isOpen) return null;

  const particles = Array.from({ length: 20 }, (_, i) => i);

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-end">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />

      {/* Dialog */}
      <div className="relative h-full w-full max-w-lg bg-surface-raised border-l border-surface-border shadow-2xl animate-slide-in-right overflow-hidden">
        {/* Background effects */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div
            className="absolute inset-0"
            style={{
              background: `
                radial-gradient(ellipse at 100% 0%, rgba(6, 182, 212, 0.08) 0%, transparent 50%),
                radial-gradient(ellipse at 0% 100%, rgba(139, 92, 246, 0.05) 0%, transparent 40%)
              `,
            }}
          />
          {particles.map((i) => (
            <Particle key={i} delay={i * 0.5} />
          ))}
        </div>

        {/* Content */}
        <div className="relative h-full flex flex-col">
          {/* Header */}
          <div className="p-6 border-b border-surface-border">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent to-purple-500 flex items-center justify-center">
                  <Sliders className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-ink">{title}</h2>
                  <p className="text-xs text-ink-faint">
                    {activeFiltersCount > 0
                      ? `${activeFiltersCount} active filters`
                      : "No filters applied"}
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-xl text-ink-muted hover:text-ink hover:bg-surface-overlay transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search filters..."
                className="w-full pl-10 pr-4 py-2.5 bg-surface-sunken border border-surface-border rounded-xl text-sm text-ink placeholder:text-ink-faint outline-none focus:border-accent transition-colors"
              />
            </div>
          </div>

          {/* Filter groups */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {filters.map((group) => {
              const GroupIcon = group.icon || Filter;
              const isExpanded = expandedGroups.has(group.id);
              const currentValue = values[group.id];

              return (
                <div key={group.id} className="animate-fade-in">
                  {/* Group header */}
                  <button
                    onClick={() => toggleGroup(group.id)}
                    className="w-full flex items-center justify-between py-2 group"
                  >
                    <div className="flex items-center gap-2">
                      <GroupIcon className="w-4 h-4 text-accent" />
                      <span className="text-sm font-semibold text-ink">
                        {group.label}
                      </span>
                      {currentValue ? (
                        <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                      ) : null}
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-ink-faint" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-ink-faint" />
                    )}
                  </button>

                  {/* Group content */}
                  {isExpanded && (
                    <div className="mt-3 pl-6 animate-expand">
                      {/* Select / Multiselect */}
                      {(group.type === "select" ||
                        group.type === "multiselect") &&
                        group.options && (
                          <div className="flex flex-wrap gap-2">
                            {group.options.map((option) => {
                              const isActive =
                                group.type === "multiselect"
                                  ? ((currentValue as string[]) || []).includes(
                                      option.value,
                                    )
                                  : currentValue === option.value;

                              return (
                                <FilterChip
                                  key={option.value}
                                  label={option.label}
                                  active={isActive}
                                  count={option.count}
                                  color={option.color}
                                  onClick={() => {
                                    if (group.type === "multiselect") {
                                      const arr =
                                        (currentValue as string[]) || [];
                                      const newValue = isActive
                                        ? arr.filter((v) => v !== option.value)
                                        : [...arr, option.value];
                                      handleValueChange(group.id, newValue);
                                    } else {
                                      handleValueChange(
                                        group.id,
                                        isActive ? null : option.value,
                                      );
                                    }
                                  }}
                                />
                              );
                            })}
                          </div>
                        )}

                      {/* Range slider */}
                      {group.type === "range" &&
                        group.min !== undefined &&
                        group.max !== undefined && (
                          <RangeSlider
                            min={group.min}
                            max={group.max}
                            value={
                              (currentValue as [number, number]) || [
                                group.min,
                                group.max,
                              ]
                            }
                            onChange={(v) => handleValueChange(group.id, v)}
                          />
                        )}

                      {/* Date picker */}
                      {group.type === "date" && (
                        <DatePicker
                          value={(currentValue as string) || ""}
                          onChange={(v) => handleValueChange(group.id, v)}
                        />
                      )}

                      {/* Search input */}
                      {group.type === "search" && (
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint" />
                          <input
                            type="text"
                            value={(currentValue as string) || ""}
                            onChange={(e) =>
                              handleValueChange(group.id, e.target.value)
                            }
                            placeholder={`Search ${group.label.toLowerCase()}...`}
                            className="w-full pl-10 pr-4 py-2.5 bg-surface-sunken border border-surface-border rounded-xl text-sm text-ink placeholder:text-ink-faint outline-none focus:border-accent transition-colors"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="p-6 border-t border-surface-border bg-surface-overlay/50">
            <div className="flex items-center gap-3">
              <button
                onClick={onReset}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-surface-sunken border border-surface-border text-ink-muted font-medium rounded-xl transition-all duration-200 hover:text-ink hover:border-accent/30"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>
              <button
                onClick={() => {
                  onApply();
                  onClose();
                }}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-accent to-cyan-400 text-white font-semibold rounded-xl transition-all duration-200 hover:shadow-[0_0_20px_rgba(6,182,212,0.4)] hover:scale-[1.02]"
              >
                <Sparkles className="w-4 h-4" />
                Apply Filters
              </button>
            </div>
          </div>
        </div>

        {/* CSS */}
        <style jsx>{`
          @keyframes slide-in-right {
            from {
              transform: translateX(100%);
            }
            to {
              transform: translateX(0);
            }
          }
          .animate-slide-in-right {
            animation: slide-in-right 0.3s ease-out;
          }
          @keyframes expand {
            from {
              opacity: 0;
              max-height: 0;
            }
            to {
              opacity: 1;
              max-height: 500px;
            }
          }
          .animate-expand {
            animation: expand 0.3s ease-out;
          }
          @keyframes particle-drift {
            0%,
            100% {
              transform: translate(0, 0);
              opacity: 0.3;
            }
            50% {
              transform: translate(20px, -30px);
              opacity: 0.8;
            }
          }
        `}</style>
      </div>
    </div>,
    document.body,
  );
}

// Hook for filter dialog state
export function useFilterDialog() {
  const [isOpen, setIsOpen] = useState(false);
  return {
    isOpen,
    open: () => setIsOpen(true),
    close: () => setIsOpen(false),
    toggle: () => setIsOpen((p) => !p),
  };
}

// Pre-configured filter icons
export const FilterIcons = {
  status: Tag,
  wilaya: MapPin,
  assignedTo: User,
  business: Building2,
  rating: Star,
  date: Calendar,
  score: Zap,
};

export default FilterDialog;
