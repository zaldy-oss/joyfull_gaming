export type UnitStatus = 'available' | 'in_use' | 'maintenance';
export type UnitType = 'PS3' | 'PS4' | 'PS5';

export interface Unit {
  id: number;
  name: string;
  type: UnitType | string;
  hourly_rate: number;
  status: UnitStatus;
}

export type RentalStatus = 'active' | 'completed' | 'cancelled';

export interface Rental {
  id: number;
  unit_id: number;
  customer_name: string;
  customer_phone?: string | null;
  start_time: string;
  end_time: string;
  total_price: number;
  status: RentalStatus;
  unit_name?: string;
  unit_type?: string;
  hourly_rate?: number;
}

export interface ActiveRental {
  id: number;
  unit_id: number;
  customer_name: string;
  customer_phone?: string | null;
  start_time?: string;
  end_time: string;
  total_price: number;
  unit_name?: string;
  unit_type?: string;
}

export interface Expense {
  id: number;
  description: string;
  amount: number;
  created_at: string;
}

// ==========================================
// Point of Sale (POS) & Produk
// ==========================================
export type ProductCategory = 'snack' | 'drink';

export interface Product {
  id: number;
  name: string;
  category: ProductCategory;
  price: number;
  stock: number;
  image_url?: string | null;
  created_at?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface ProductSale {
  id: number;
  invoice_no: string;
  customer_name: string;
  total_price: number;
  payment_method: 'cash' | 'qris';
  amount_paid: number;
  change_due: number;
  created_at: string;
  items?: ProductSaleItem[];
}

export interface ProductSaleItem {
  id: number;
  sale_id: number;
  product_id: number;
  product_name: string;
  product_category?: ProductCategory | string | null;
  quantity: number;
  price: number;
  subtotal: number;
}

// ==========================================
// Laporan Keuangan & Raport
// ==========================================
export type RaportTab = 'rental' | 'fnb';

export interface Transaction {
  id: string;
  type: 'income' | 'expense';
  title: string;
  subtitle: string;
  amount: number;
  date: Date;
}

export interface FnbSaleTransaction {
  id: number;
  invoice_no: string;
  customer_name: string;
  total_price: number;
  payment_method: string;
  amount_paid: number;
  change_due: number;
  date: Date;
  items: ProductSaleItem[];
}

export type FilterPeriod =
  | 'hari_ini'
  | 'minggu_ini'
  | 'bulan_ini'
  | 'tahun_ini'
  | 'per_tanggal'
  | 'per_bulan'
  | 'rentang'
  | 'semua';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}
