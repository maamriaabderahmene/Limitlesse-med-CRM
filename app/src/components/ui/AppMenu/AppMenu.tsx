'use client';

import { ReactNode, useState } from 'react';
import {
  Menu,
  MenuProps as MuiMenuProps,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Divider,
  Box,
  Typography,
} from '@mui/material';

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  onClick?: () => void;
  color?: 'primary' | 'secondary' | 'error' | 'warning' | 'info' | 'success';
  disabled?: boolean;
  href?: string;
  kbd?: string;
  divider?: boolean;
}

export interface AppMenuProps extends Omit<MuiMenuProps, 'open' | 'anchorEl' | 'onClose' | 'children'> {
  /** The element that opens the menu on click */
  trigger: ReactNode;
  /** Array of menu items */
  items: (MenuItem | 'divider')[];
}

/**
 * Context menu / action menu wrapping MUI Menu.
 * Manages anchor state internally.
 * @example
 * <AppMenu
 *   trigger={<IconButton><MoreVert /></IconButton>}
 *   items={[
 *     { label: 'Edit', icon: <Edit />, onClick: handleEdit },
 *     { label: 'Delete', icon: <Delete />, onClick: handleDelete, color: 'error' },
 *     'divider',
 *     { label: 'Share', icon: <Share />, onClick: handleShare }
 *   ]}
 * />
 */
export function AppMenu({ trigger, items, ...props }: AppMenuProps) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleItemClick = (item: MenuItem) => {
    if (item.disabled) return;
    item.onClick?.();
    handleClose();
  };

  return (
    <>
      <Box sx={{ display: 'inline-flex' }} onClick={handleClick}>
        {trigger}
      </Box>
      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        onClick={handleClose}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        PaperProps={{
          elevation: 0,
          sx: {
            minWidth: 180,
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
          },
        }}
        {...props}
      >
        {items.map((item, index) => {
          if (item === 'divider') {
            return <Divider key={`divider-${index}`} sx={{ my: 1 }} />;
          }

          return (
            <MenuItem
              key={item.label + index}
              onClick={() => handleItemClick(item)}
              disabled={item.disabled}
              sx={{
                borderRadius: 1,
                mx: 1,
                color: item.color ? `${item.color}.main` : 'text.primary',
                '&:hover': {
                  bgcolor: item.color ? `${item.color}.main` : 'action.hover',
                  color: item.color ? `${item.color}.contrastText` : 'text.primary',
                },
              }}
            >
              {item.icon && (
                <ListItemIcon sx={{ color: 'inherit', minWidth: 28 }}>
                  {item.icon}
                </ListItemIcon>
              )}
              <ListItemText
                primary={item.label}
                primaryTypographyProps={{ variant: 'body2' }}
              />
              {item.kbd && (
                <Typography variant="caption" color="text.secondary" sx={{ ml: 2 }}>
                  {item.kbd}
                </Typography>
              )}
            </MenuItem>
          );
        })}
      </Menu>
    </>
  );
}