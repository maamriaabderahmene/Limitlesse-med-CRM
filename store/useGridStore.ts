import { create } from 'zustand';

interface GridState {
  selectedBusinessIds: Set<string>;
  gridView: 'grid' | 'card';
  toggleSelection: (id: string) => void;
  selectAll: (ids: string[]) => void;
  clearSelection: () => void;
  setGridView: (view: 'grid' | 'card') => void;
}

export const useGridStore = create<GridState>((set) => ({
  selectedBusinessIds: new Set(),
  gridView: 'grid',
  toggleSelection: (id) =>
    set((state) => {
      const next = new Set(state.selectedBusinessIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { selectedBusinessIds: next };
    }),
  selectAll: (ids) => set({ selectedBusinessIds: new Set(ids) }),
  clearSelection: () => set({ selectedBusinessIds: new Set() }),
  setGridView: (view) => set({ gridView: view }),
}));
