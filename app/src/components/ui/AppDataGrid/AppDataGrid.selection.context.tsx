'use client';

import { createContext, useContext } from 'react';

export interface SelectionContextValue {
  onSelectAll?: (ids: string[]) => void;
  onClearSelection?: () => void;
}

const SelectionContext = createContext<SelectionContextValue>({});

export function useSelectionContext() {
  return useContext(SelectionContext);
}

export const SelectionProvider = SelectionContext.Provider;
