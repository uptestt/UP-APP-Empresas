import { createRef } from 'react';

export interface DrawerMenuHandle {
  open: () => void;
  close: () => void;
}

export const drawerMenuRef = createRef<DrawerMenuHandle>();
