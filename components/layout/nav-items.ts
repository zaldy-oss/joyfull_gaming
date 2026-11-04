export interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: '/admin/dashboard',
    label: 'Dashboard Kasir',
    shortLabel: 'Kasir',
    icon: 'point_of_sale',
  },
  {
    href: '/admin/pos',
    label: 'Kantin',
    shortLabel: 'Kantin',
    icon: 'storefront',
  },
  {
    href: '/admin/units',
    label: 'Data Unit',
    shortLabel: 'Unit',
    icon: 'videogame_asset',
  },
  {
    href: '/admin/expenses',
    label: 'Pengeluaran',
    shortLabel: 'Keluar',
    icon: 'account_balance_wallet',
  },
  {
    href: '/admin/raport',
    label: 'Raport Keuangan',
    shortLabel: 'Raport',
    icon: 'analytics',
  },
];
