'use client';

import { Checkbox } from '@mui/material';
import type { CheckboxProps } from '@mui/material';
import { useGridApiContext } from '@mui/x-data-grid';
import { useSelectionContext } from './AppDataGrid.selection.context';

export function CustomBaseCheckbox(props: CheckboxProps) {
  const apiRef = useGridApiContext();
  const { onSelectAll, onClearSelection } = useSelectionContext();
  const isHeader = 'indeterminate' in props;
  const gridOnChange = props.onChange as
    | ((event: React.ChangeEvent<HTMLInputElement>, checked: boolean) => void)
    | undefined;

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement>,
    checked: boolean,
  ) => {
    if (!isHeader) {
      gridOnChange?.(event, checked);
      return;
    }

    if (checked) {
      const ids: string[] = [];
      apiRef.current.getRowModels().forEach((_row, id) => {
        ids.push(String(id));
      });
      onSelectAll?.(ids);
    } else {
      onClearSelection?.();
    }
  };

  return <Checkbox {...props} onChange={handleChange} />;
}
