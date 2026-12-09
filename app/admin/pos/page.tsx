'use client';

import { useEffect, useState, useMemo } from 'react';
import type { Product, ProductCategory, CartItem } from '@/types';
import { formatRupiah, formatIndoDateTime } from '@/lib/utils';
import { sanitizeImageUrl, sanitizePositiveInt, sanitizeText } from '@/lib/sanitize';

export default function PosPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');

  // Tab Tampilan Khusus Mobile & Tablet (Katalog vs Keranjang)
  const [mobileTab, setMobileTab] = useState<'catalogue' | 'cart'>('catalogue');

  // Keranjang Belanja (Cart)
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('Pelanggan PS');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'qris'>('cash');
  const [amountPaid, setAmountPaid] = useState<number | ''>('');
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  // Modal Struk / Sukses
  const [receiptData, setReceiptData] = useState<any | null>(null);

  // Modal Kelola Produk & Upload Foto
  const [isManageModalOpen, setIsManageModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState<ProductCategory>('snack');
  const [prodPrice, setProdPrice] = useState<number | ''>(5000);
  const [prodStock, setProdStock] = useState<number | ''>(20);
  const [prodImageUrl, setProdImageUrl] = useState<string>('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSavingProduct, setIsSavingProduct] = useState(false);

  // Modal Riwayat Penjualan
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [salesHistory, setSalesHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // 1. Fetch Produk
  const fetchProducts = async () => {
    try {
      const res = await fetch('/api/products');
      const json = await res.json();
      if (json.success && json.data) {
        setProducts(json.data);
      }
    } catch (err) {
      console.error('Gagal mengambil daftar produk:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  // 2. Filter Produk
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCategory = categoryFilter === 'all' || p.category === categoryFilter;
      const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
      return matchCategory && matchSearch;
    });
  }, [products, categoryFilter, search]);

  // Hitung total belanja
  const cartTotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  }, [cart]);

  const totalCartItems = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  }, [cart]);

  // Hitung kembalian
  const changeDue = useMemo(() => {
    if (paymentMethod === 'qris') return 0;
    const paid = typeof amountPaid === 'number' ? amountPaid : 0;
    return Math.max(0, paid - cartTotal);
  }, [amountPaid, cartTotal, paymentMethod]);

  // Logika Keranjang
  const addToCart = (product: Product) => {
    if (product.stock <= 0) return;

    setCart((prevCart) => {
      const existing = prevCart.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          alert(`Stok maksimal untuk ${product.name} tercapai (${product.stock} pcs).`);
          return prevCart;
        }
        return prevCart.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prevCart, { product, quantity: 1 }];
    });
  };

  const updateCartQty = (productId: number, delta: number) => {
    setCart((prevCart) => {
      return prevCart
        .map((item) => {
          if (item.product.id === productId) {
            const newQty = item.quantity + delta;
            if (newQty > item.product.stock) {
              alert(`Stok maksimal untuk ${item.product.name} adalah ${item.product.stock} pcs.`);
              return item;
            }
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[];
    });
  };

  const removeFromCart = (productId: number) => {
    setCart((prevCart) => prevCart.filter((item) => item.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setAmountPaid('');
  };

  // 3. Proses Checkout POS
  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return alert('Keranjang belanja masih kosong.');

    const cleanCustomerName = sanitizeText(customerName, { maxLength: 100, fallback: 'Pelanggan PS' });
    const paidNum =
      paymentMethod === 'qris'
        ? cartTotal
        : sanitizePositiveInt(amountPaid === '' ? 0 : amountPaid, { min: 0 });

    if (paidNum === null) {
      return alert('Nominal uang yang diterima tidak valid.');
    }

    if (paymentMethod === 'cash' && paidNum < cartTotal) {
      return alert(`Uang yang diterima kurang dari total tagihan (${formatRupiah(cartTotal)})`);
    }

    setIsCheckingOut(true);
    try {
      const res = await fetch('/api/pos/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: cleanCustomerName,
          payment_method: paymentMethod,
          amount_paid: paidNum,
          items: cart.map((i) => ({
            product_id: i.product.id,
            quantity: i.quantity,
          })),
        }),
      });

      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Gagal memproses transaksi.');

      // Buka Struk
      setReceiptData(json.data);
      clearCart();
      fetchProducts();
      setMobileTab('catalogue');
    } catch (err: any) {
      alert(err.message || 'Terjadi kesalahan sistem saat checkout');
    } finally {
      setIsCheckingOut(false);
    }
  };

  // 4. Modal Kelola / Tambah Produk & Foto
  const openAddProductModal = () => {
    setEditingProduct(null);
    setProdName('');
    setProdCategory('snack');
    setProdPrice(5000);
    setProdStock(20);
    setProdImageUrl('');
    setIsManageModalOpen(true);
  };

  const openEditProductModal = (p: Product) => {
    setEditingProduct(p);
    setProdName(p.name);
    setProdCategory(p.category);
    setProdPrice(p.price);
    setProdStock(p.stock);
    setProdImageUrl(p.image_url || '');
    setIsManageModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Gagal mengunggah foto produk.');

      setProdImageUrl(json.url);
    } catch (err: any) {
      alert(err.message || 'Gagal mengunggah foto.');
    } finally {
      setIsUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(prodName, { maxLength: 100 });
    const cleanPrice = sanitizePositiveInt(prodPrice === '' ? 0 : prodPrice, { min: 0 });
    const cleanStock = sanitizePositiveInt(prodStock === '' ? 0 : prodStock, { min: 0 });
    const cleanImageUrl = sanitizeImageUrl(prodImageUrl);

    if (!cleanName) return alert('Nama produk tidak boleh kosong.');
    if (cleanPrice === null || cleanStock === null) {
      return alert('Harga dan stok produk harus berupa angka valid (>= 0).');
    }

    setIsSavingProduct(true);
    try {
      const isEdit = !!editingProduct;
      const res = await fetch('/api/products', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingProduct?.id,
          name: cleanName,
          category: prodCategory,
          price: cleanPrice,
          stock: cleanStock,
          image_url: cleanImageUrl,
        }),
      });

      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Gagal menyimpan produk.');

      setIsManageModalOpen(false);
      fetchProducts();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: number, name: string) => {
    const confirm = window.confirm(`Hapus produk "${name}" dari daftar?`);
    if (!confirm) return;

    try {
      const res = await fetch(`/api/products?id=${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Gagal menghapus produk.');
      fetchProducts();
    } catch (err: any) {
      alert(err.message);
    }
  };

  // 5. Fetch Riwayat Transaksi POS
  const openHistoryModal = async () => {
    setIsHistoryModalOpen(true);
    setLoadingHistory(true);
    try {
      const res = await fetch('/api/pos/checkout');
      const json = await res.json();
      if (json.success && json.data) {
        setSalesHistory(json.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingHistory(false);
    }
  };

  return (
    <>
      <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        @media print {
          body * { visibility: hidden; }
          #receipt-print-area, #receipt-print-area * { visibility: visible; }
          #receipt-print-area { position: absolute; left: 0; top: 0; width: 100%; }
        }
      `}</style>

      {/* Header Info */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-5 gap-3 mt-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="material-symbols-outlined text-amber-500 text-3xl">storefront</span>
            Kantin & POS
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Penjualan aneka snack, mie instan, & minuman. Klik gambar produk untuk langsung menambahkan ke transaksi.
          </p>
        </div>

        {/* Action Buttons Top */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            onClick={openHistoryModal}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 font-semibold text-xs sm:text-sm transition-colors shadow-xs"
          >
            <span className="material-symbols-outlined text-[18px]">receipt_long</span>
            Riwayat Nota
          </button>
          <button
            onClick={openAddProductModal}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-primary hover:bg-primary-container text-white px-3.5 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md transition-all active:scale-95"
          >
            <span className="material-symbols-outlined text-[18px]">add_circle</span>
            Tambah Produk
          </button>
        </div>
      </div>

      {/* Tab Switcher Khusus Mobile/Tablet (< 1024px) */}
      <div className="lg:hidden flex rounded-xl bg-slate-200 dark:bg-slate-800 p-1 mb-4 shadow-xs">
        <button
          onClick={() => setMobileTab('catalogue')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
            mobileTab === 'catalogue'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">grid_view</span>
          Katalog ({products.length})
        </button>
        <button
          onClick={() => setMobileTab('cart')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
            mobileTab === 'cart'
              ? 'bg-primary text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">shopping_cart</span>
          Keranjang ({totalCartItems})
          {cartTotal > 0 && <span className="ml-1 opacity-90">• {formatRupiah(cartTotal)}</span>}
        </button>
      </div>

      {/* Main Grid: Katalog Produk (Kiri) + Kasir / Keranjang (Kanan) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        
        {/* ========================================================
            KOLOM KIRI: KATALOG PRODUK (Desktop: 7-8 Kolom, Mobile: tampil jika tab catalogue)
            ======================================================== */}
        <div className={`lg:col-span-7 xl:col-span-8 space-y-4 ${mobileTab === 'cart' ? 'hidden lg:block' : 'block'}`}>
          
          {/* Filter & Search Bar */}
          <div className="bg-white dark:bg-[#131d38] border border-slate-200 dark:border-slate-800/80 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-xs">
            {/* Search Input */}
            <div className="relative flex-1">
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">
                search
              </span>
              <input
                type="text"
                maxLength={100}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari snack, mie, atau minuman..."
                className="w-full pl-10 pr-8 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary focus:bg-white dark:focus:bg-slate-900 transition-colors"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              )}
            </div>

            {/* Category Tabs */}
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl shrink-0 overflow-x-auto hide-scrollbar">
              <button
                onClick={() => setCategoryFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  categoryFilter === 'all'
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Semua ({products.length})
              </button>
              <button
                onClick={() => setCategoryFilter('snack')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1 ${
                  categoryFilter === 'snack'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                🍿 Snack ({products.filter((p) => p.category === 'snack').length})
              </button>
              <button
                onClick={() => setCategoryFilter('drink')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1 ${
                  categoryFilter === 'drink'
                    ? 'bg-sky-500 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                🥤 Minuman ({products.filter((p) => p.category === 'drink').length})
              </button>
            </div>
          </div>

          {/* Grid Produk */}
          {loading ? (
            <div className="bg-white dark:bg-[#131d38] p-12 rounded-2xl border border-slate-200 dark:border-slate-800 text-center font-semibold text-slate-600 dark:text-slate-400">
              Memuat data produk...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white dark:bg-[#131d38] p-12 rounded-2xl border border-slate-200 dark:border-slate-800 text-center">
              <span className="material-symbols-outlined text-5xl text-slate-400 mb-2">
                production_quantity_limits
              </span>
              <p className="font-bold text-slate-800 dark:text-white">
                Tidak ada produk ditemukan
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Coba kata kunci pencarian lain atau pilih kategori Semua.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
              {filteredProducts.map((product) => {
                const inCart = cart.find((i) => i.product.id === product.id);
                const isOutOfStock = product.stock <= 0;
                const isLowStock = product.stock > 0 && product.stock <= 5;
                const isDrink = product.category === 'drink';

                return (
                  <div
                    key={product.id}
                    className={`bg-white dark:bg-[#131d38] border rounded-2xl p-3 flex flex-col justify-between transition-all duration-200 group relative shadow-xs ${
                      isOutOfStock
                        ? 'opacity-60 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40'
                        : inCart
                        ? 'border-primary ring-2 ring-primary/20 shadow-md'
                        : 'border-slate-200/90 dark:border-slate-800 hover:border-primary/50 hover:shadow-md'
                    }`}
                  >
                    {/* Gambar Produk / Thumbnail (Klik untuk Tambah Cepat ke Transaksi) */}
                    <div
                      onClick={() => !isOutOfStock && addToCart(product)}
                      role="button"
                      tabIndex={isOutOfStock ? -1 : 0}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && !isOutOfStock) {
                          e.preventDefault();
                          addToCart(product);
                        }
                      }}
                      className={`relative w-full h-24 sm:h-28 rounded-xl overflow-hidden mb-2 bg-slate-100 dark:bg-slate-900 flex items-center justify-center select-none outline-none focus:outline-none focus:ring-0 transition-all duration-150 ${
                        isOutOfStock
                          ? 'cursor-not-allowed opacity-60'
                          : 'cursor-pointer active:scale-95 group/img'
                      }`}
                      title={isOutOfStock ? 'Stok Habis' : `Klik gambar untuk menambahkan ${product.name} (+1)`}
                    >
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div
                          className={`w-full h-full flex flex-col items-center justify-center ${
                            isDrink
                              ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-500'
                              : 'bg-amber-50 dark:bg-amber-950/40 text-amber-500'
                          }`}
                        >
                          <span className="material-symbols-outlined text-4xl mb-0.5">
                            {isDrink ? 'local_drink' : 'fastfood'}
                          </span>
                          <span className="text-[10px] font-bold opacity-80">
                            {isDrink ? 'Minuman' : 'Snack'}
                          </span>
                        </div>
                      )}

                      {/* Quick Add Overlay saat Hover */}
                      {!isOutOfStock && (
                        <div className="absolute inset-0 bg-primary/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                          <span className="bg-primary text-white rounded-full px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 shadow-lg backdrop-blur-xs transform scale-90 group-hover:scale-100 transition-transform">
                            <span className="material-symbols-outlined text-[14px]">add</span>
                            +1 Tambah
                          </span>
                        </div>
                      )}

                      {/* Badge Kategori Floating di pojok atas */}
                      <div className="absolute top-2 left-2 pointer-events-none">
                        <span
                          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-bold backdrop-blur-md shadow-xs ${
                            isDrink ? 'bg-sky-500/95 text-white' : 'bg-amber-500/95 text-white'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[12px]">
                            {isDrink ? 'local_drink' : 'bakery_dining'}
                          </span>
                          {isDrink ? 'Minum' : 'Snack'}
                        </span>
                      </div>

                      {/* Badge Jumlah di Keranjang (jika sudah ada dalam transaksi) */}
                      {inCart && (
                        <div className="absolute bottom-1.5 right-1.5 pointer-events-none">
                          <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-primary text-white text-[11px] font-black shadow-lg border-2 border-white dark:border-slate-900 animate-fade-in">
                            {inCart.quantity}x
                          </span>
                        </div>
                      )}

                      {/* Tombol Edit Floating (e.stopPropagation agar tidak memicu tambah transaksi) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditProductModal(product);
                        }}
                        className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-white backdrop-blur-md opacity-0 group-hover:opacity-100 transition-opacity z-10"
                        title="Edit Produk & Foto"
                      >
                        <span className="material-symbols-outlined text-[14px]">edit</span>
                      </button>
                    </div>

                    {/* Mid: Name, Price & Stock Status (Klik untuk Tambah Cepat) */}
                    <div
                      onClick={() => !isOutOfStock && addToCart(product)}
                      className={`mb-2.5 select-none outline-none focus:outline-none ${!isOutOfStock ? 'cursor-pointer' : ''}`}
                      title={!isOutOfStock ? `Klik untuk menambahkan ${product.name}` : undefined}
                    >
                      <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                        {product.name}
                      </h4>
                      <p className="text-sm sm:text-base font-extrabold text-primary dark:text-inverse-primary mt-1">
                        {formatRupiah(product.price)}
                      </p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isOutOfStock
                              ? 'bg-rose-500'
                              : isLowStock
                              ? 'bg-amber-500 animate-pulse'
                              : 'bg-emerald-500'
                          }`}
                        ></span>
                        <span
                          className={`text-[11px] font-medium ${
                            isOutOfStock
                              ? 'text-rose-600 dark:text-rose-400 font-bold'
                              : isLowStock
                              ? 'text-amber-600 dark:text-amber-400 font-bold'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {isOutOfStock ? 'Habis' : `Stok: ${product.stock}`}
                        </span>
                      </div>
                    </div>

                    {/* Bottom: Action Add / Qty Stepper */}
                    <div>
                      {isOutOfStock ? (
                        <button
                          disabled
                          className="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 text-xs font-bold cursor-not-allowed"
                        >
                          Stok Habis
                        </button>
                      ) : inCart ? (
                        <div className="flex items-center justify-between bg-primary/10 dark:bg-primary/20 rounded-xl p-1 border border-primary/30">
                          <button
                            onClick={() => updateCartQty(product.id, -1)}
                            className="w-7 h-7 flex items-center justify-center bg-white dark:bg-slate-800 hover:bg-rose-500 hover:text-white rounded-lg text-slate-800 dark:text-slate-100 transition-colors shadow-xs"
                          >
                            <span className="material-symbols-outlined text-[16px]">remove</span>
                          </button>
                          <span className="font-extrabold text-xs sm:text-sm text-primary dark:text-inverse-primary px-2">
                            {inCart.quantity}
                          </span>
                          <button
                            onClick={() => updateCartQty(product.id, 1)}
                            className="w-7 h-7 flex items-center justify-center bg-primary hover:bg-primary-container text-white rounded-lg transition-colors shadow-xs"
                          >
                            <span className="material-symbols-outlined text-[16px]">add</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => addToCart(product)}
                          className="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-primary hover:text-white text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1 transition-all shadow-xs"
                        >
                          <span className="material-symbols-outlined text-[16px]">add_shopping_cart</span>
                          Pilih
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ========================================================
            KOLOM KANAN: KASIR & KERANJANG BELANJA (Desktop: 4-5 Kolom, Mobile: tampil jika tab cart)
            ======================================================== */}
        <div className={`lg:col-span-5 xl:col-span-4 sticky top-20 ${mobileTab === 'catalogue' ? 'hidden lg:block' : 'block'}`}>
          <div className="bg-white dark:bg-[#131d38] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-lg overflow-hidden flex flex-col">
            
            {/* Header Keranjang */}
            <div className="p-4 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-2xl">shopping_cart</span>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                  Pesanan Kasir
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary dark:bg-primary/20 dark:text-inverse-primary text-xs font-bold">
                  {totalCartItems} item
                </span>
              </div>
              {cart.length > 0 && (
                <button
                  onClick={clearCart}
                  className="text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline flex items-center gap-0.5"
                >
                  <span className="material-symbols-outlined text-[14px]">delete</span>
                  Reset
                </button>
              )}
            </div>

            <form onSubmit={handleCheckout} className="p-4 flex flex-col gap-4">
              {/* Nama Pelanggan */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 uppercase tracking-wider">
                  Nama Pelanggan / Nomor Meja
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Contoh: Meja PS 02 / Budi"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-medium focus:ring-2 focus:ring-primary focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
                />
              </div>

              {/* Daftar Item di Keranjang */}
              <div className="max-h-[220px] overflow-y-auto space-y-2 pr-1 hide-scrollbar">
                {cart.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 dark:text-slate-500">
                    <span className="material-symbols-outlined text-4xl mb-1 text-slate-300 dark:text-slate-600">
                      shopping_bag
                    </span>
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-400">Keranjang belanja kosong</p>
                    <p className="text-[11px] mt-0.5">Pilih produk di katalog untuk memulai transaksi.</p>
                    <button
                      type="button"
                      onClick={() => setMobileTab('catalogue')}
                      className="mt-3 lg:hidden px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-bold"
                    >
                      Buka Katalog Produk
                    </button>
                  </div>
                ) : (
                  cart.map((item) => (
                    <div
                      key={item.product.id}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-2.5"
                    >
                      {/* Thumbnail Foto di Keranjang */}
                      <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-900 shrink-0 flex items-center justify-center">
                        {item.product.image_url ? (
                          <img
                            src={item.product.image_url}
                            alt={item.product.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="material-symbols-outlined text-[18px] text-slate-500">
                            {item.product.category === 'drink' ? 'local_drink' : 'fastfood'}
                          </span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {item.product.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatRupiah(item.product.price)} x {item.quantity} ={' '}
                          <span className="font-bold text-primary dark:text-inverse-primary">
                            {formatRupiah(item.product.price * item.quantity)}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product.id, -1)}
                          className="w-6 h-6 rounded flex items-center justify-center bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 hover:bg-rose-500 hover:text-white text-xs transition-colors"
                        >
                          -
                        </button>
                        <span className="w-5 text-center text-xs font-bold text-slate-900 dark:text-white">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product.id, 1)}
                          className="w-6 h-6 rounded flex items-center justify-center bg-primary text-white hover:bg-primary-container text-xs transition-colors"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.product.id)}
                          className="text-slate-400 hover:text-rose-500 ml-1 transition-colors"
                        >
                          <span className="material-symbols-outlined text-[16px]">close</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Total Tagihan */}
              <div className="p-3.5 rounded-xl bg-primary/10 dark:bg-primary/20 border border-primary/25 flex justify-between items-center">
                <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                  Total Tagihan:
                </span>
                <span className="text-2xl font-black text-primary dark:text-inverse-primary">
                  {formatRupiah(cartTotal)}
                </span>
              </div>

              {/* Metode Pembayaran */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                  Metode Pembayaran
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cash')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      paymentMethod === 'cash'
                        ? 'border-primary bg-primary text-white shadow-xs'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">payments</span>
                    Tunai (Cash)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('qris');
                      setAmountPaid(cartTotal);
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      paymentMethod === 'qris'
                        ? 'border-primary bg-primary text-white shadow-xs'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">qr_code_2</span>
                    QRIS / Transfer
                  </button>
                </div>
              </div>

              {/* Input Uang Diterima & Kembalian (Jika Tunai) */}
              {paymentMethod === 'cash' && cart.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Uang Diterima (Rp)
                    </label>
                    <button
                      type="button"
                      onClick={() => setAmountPaid(cartTotal)}
                      className="text-xs text-primary dark:text-inverse-primary font-bold hover:underline"
                    >
                      Uang Pas
                    </button>
                  </div>

                  <input
                    type="number"
                    min={0}
                    value={amountPaid}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAmountPaid(val === '' ? '' : Math.max(0, Number(val) || 0));
                    }}
                    placeholder="Contoh: 20000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-bold focus:ring-2 focus:ring-primary focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
                  />

                  {/* Tombol Pecahan Cepat */}
                  <div className="grid grid-cols-4 gap-1.5 pt-1">
                    {[10000, 20000, 50000, 100000].map((nominal) => (
                      <button
                        key={nominal}
                        type="button"
                        onClick={() => setAmountPaid(nominal)}
                        className="py-1 px-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-300 transition-colors"
                      >
                        {nominal / 1000}rb
                      </button>
                    ))}
                  </div>

                  {/* Kembalian */}
                  <div className="flex justify-between items-center pt-2 text-sm">
                    <span className="font-bold text-slate-600 dark:text-slate-400">Kembalian:</span>
                    <span
                      className={`font-black ${
                        typeof amountPaid === 'number' && amountPaid < cartTotal
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {typeof amountPaid === 'number' && amountPaid < cartTotal
                        ? `Kurang ${formatRupiah(cartTotal - amountPaid)}`
                        : formatRupiah(changeDue)}
                    </span>
                  </div>
                </div>
              )}

              {/* Tombol Submit Pembayaran */}
              <button
                type="submit"
                disabled={isCheckingOut || cart.length === 0}
                className="w-full py-3.5 px-4 rounded-xl bg-primary hover:bg-primary-container text-white font-extrabold text-sm shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed mt-2 active:scale-98"
              >
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                {isCheckingOut ? 'Memproses Transaksi...' : `Bayar ${formatRupiah(cartTotal)}`}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* ========================================================
          FLOATING BAR KERANJANG KHUSUS MOBILE
          (Muncul jika ada item di cart saat di tab katalog)
          ======================================================== */}
      {cart.length > 0 && mobileTab === 'catalogue' && (
        <div className="lg:hidden fixed bottom-20 left-3 right-3 z-40 bg-slate-900/95 dark:bg-primary/95 text-white rounded-2xl p-3 shadow-2xl backdrop-blur-md flex items-center justify-between border border-white/20 animate-[slide-up_0.2s_ease-out]">
          <div className="pl-2">
            <p className="text-[11px] font-medium text-slate-300 dark:text-white/80 leading-none">
              {totalCartItems} Item Dipilih
            </p>
            <p className="text-base font-black text-white leading-tight mt-0.5">
              {formatRupiah(cartTotal)}
            </p>
          </div>
          <button
            onClick={() => setMobileTab('cart')}
            className="px-4 py-2.5 bg-white text-slate-900 dark:bg-white dark:text-primary rounded-xl font-bold text-xs flex items-center gap-1 shadow-md active:scale-95 transition-transform"
          >
            <span>Lihat Pesanan</span>
            <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
          </button>
        </div>
      )}

      {/* ========================================================
          MODAL 1: STRUK / NOTA PENJUALAN SETELAH CHECKOUT SUKSES
          ======================================================== */}
      {receiptData && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-[fade-in_0.2s_ease-out]">
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col text-slate-900 dark:text-white">
            
            <div id="receipt-print-area" className="text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center mb-2">
                <span className="material-symbols-outlined text-2xl">check</span>
              </div>
              <h3 className="font-black text-lg text-slate-900 dark:text-white">
                JOYFULL GAMING
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Struk Pembelian Kantin / POS</p>
              
              <div className="border-t border-b border-dashed border-slate-300 dark:border-slate-700 my-3 py-2 text-left text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">No. Nota:</span>
                  <span className="font-bold">{receiptData.invoice_no}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Pelanggan:</span>
                  <span className="font-semibold">{receiptData.customer_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Metode:</span>
                  <span className="font-semibold uppercase">{receiptData.payment_method}</span>
                </div>
              </div>

              {/* Rincian Items */}
              <div className="text-left text-xs space-y-2 mb-3 max-h-40 overflow-y-auto">
                {receiptData.items?.map((item: any, i: number) => (
                  <div key={i} className="flex justify-between">
                    <div>
                      <p className="font-semibold">{item.product_name}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {item.quantity} x {formatRupiah(item.price)}
                      </p>
                    </div>
                    <span className="font-bold">{formatRupiah(item.subtotal)}</span>
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-300 dark:border-slate-700 pt-2 space-y-1 text-xs">
                <div className="flex justify-between font-extrabold text-sm">
                  <span>Total Tagihan:</span>
                  <span className="text-primary dark:text-inverse-primary">{formatRupiah(receiptData.total_price)}</span>
                </div>
                <div className="flex justify-between text-slate-500 dark:text-slate-400">
                  <span>Dibayarkan:</span>
                  <span>{formatRupiah(receiptData.amount_paid)}</span>
                </div>
                <div className="flex justify-between font-bold text-emerald-600 dark:text-emerald-400">
                  <span>Kembalian:</span>
                  <span>{formatRupiah(receiptData.change_due)}</span>
                </div>
              </div>

              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-4">
                Terima kasih telah berbelanja di Joyfull Gaming!
              </p>
            </div>

            <div className="mt-6 flex gap-2">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">print</span>
                Cetak Struk
              </button>
              <button
                onClick={() => setReceiptData(null)}
                className="flex-1 py-2.5 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-container shadow-md transition-all"
              >
                Transaksi Baru
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 2: KELOLA / TAMBAH / EDIT PRODUK & UPLOAD FOTO
          ======================================================== */}
      {isManageModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-[fade-in_0.2s_ease-out]">
          <div className="bg-white dark:bg-[#0f1a36] w-full max-w-md rounded-2xl p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-[scale-in_0.2s_ease-out] max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">
                {editingProduct ? 'Edit Produk & Foto' : 'Tambah Produk Baru'}
              </h3>
              <button
                onClick={() => setIsManageModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              {/* UPLOAD FOTO PRODUK */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                  Foto Produk
                </label>

                {prodImageUrl ? (
                  <div className="relative w-full h-40 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 group shadow-xs bg-slate-100 dark:bg-slate-900">
                    <img src={prodImageUrl} alt="Preview Produk" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2">
                      <label className="cursor-pointer px-3 py-2 bg-white text-slate-900 text-xs font-bold rounded-xl shadow hover:bg-slate-100 flex items-center gap-1.5 transition-transform active:scale-95">
                        <span className="material-symbols-outlined text-[16px]">photo_camera</span>
                        Ganti Foto
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={handleFileUpload}
                          className="hidden"
                          disabled={isUploadingImage}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setProdImageUrl('')}
                        className="px-3 py-2 bg-rose-600 text-white text-xs font-bold rounded-xl shadow hover:bg-rose-700 flex items-center gap-1.5 transition-transform active:scale-95"
                      >
                        <span className="material-symbols-outlined text-[16px]">delete</span>
                        Hapus
                      </button>
                    </div>
                  </div>
                ) : (
                  <label
                    className={`border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-primary rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer transition-all bg-slate-50 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-900 text-center ${
                      isUploadingImage ? 'opacity-60 pointer-events-none' : ''
                    }`}
                  >
                    <span className="material-symbols-outlined text-4xl text-primary mb-1">
                      {isUploadingImage ? 'hourglass_top' : 'add_photo_alternate'}
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {isUploadingImage ? 'Mengunggah foto...' : 'Klik untuk Unggah Foto'}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Format JPG, PNG, WEBP (Maks. 5MB)
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleFileUpload}
                      className="hidden"
                      disabled={isUploadingImage}
                    />
                  </label>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Produk
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  placeholder="Contoh: Indomie Goreng + Telur"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Kategori
                </label>
                <select
                  value={prodCategory}
                  onChange={(e) => setProdCategory(e.target.value as ProductCategory)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-colors"
                >
                  <option value="snack">🍿 Snack / Makanan</option>
                  <option value="drink">🥤 Minuman Dingin</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Harga Jual (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={prodPrice}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProdPrice(val === '' ? '' : Math.max(0, Number(val) || 0));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Stok Saat Ini
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={prodStock}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProdStock(val === '' ? '' : Math.max(0, Number(val) || 0));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {editingProduct && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      handleDeleteProduct(editingProduct.id, editingProduct.name);
                      setIsManageModalOpen(false);
                    }}
                    className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                    Hapus Produk Ini
                  </button>
                </div>
              )}

              <div className="flex gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsManageModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingProduct || isUploadingImage}
                  className="flex-1 py-2.5 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-container shadow-md disabled:opacity-50 transition-all"
                >
                  {isSavingProduct ? 'Menyimpan...' : 'Simpan Produk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 3: RIWAYAT NOTA PENJUALAN POS
          ======================================================== */}
      {isHistoryModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-[fade-in_0.2s_ease-out]">
          <div className="bg-white dark:bg-[#0f1a36] w-full max-w-2xl rounded-2xl p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[85vh]">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-extrabold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">receipt_long</span>
                Riwayat Transaksi Kantin POS
              </h3>
              <button
                onClick={() => setIsHistoryModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="overflow-y-auto flex-1 divide-y divide-slate-100 dark:divide-slate-800/80 pr-1 hide-scrollbar">
              {loadingHistory ? (
                <div className="py-12 text-center font-semibold text-slate-500">Memuat riwayat nota...</div>
              ) : salesHistory.length === 0 ? (
                <div className="py-12 text-center text-slate-500 dark:text-slate-400">Belum ada transaksi nota tercatat.</div>
              ) : (
                salesHistory.map((s) => (
                  <div key={s.id} className="py-3 flex justify-between items-center hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors px-2 rounded-xl">
                    <div>
                      <p className="font-bold text-sm text-slate-900 dark:text-white">
                        {s.invoice_no} • <span className="text-primary dark:text-inverse-primary font-semibold">{s.customer_name}</span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {formatIndoDateTime(s.created_at)} •{' '}
                        <span className="uppercase font-semibold text-slate-700 dark:text-slate-300">{s.payment_method}</span> ({s.total_items || 1} item)
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-extrabold text-sm sm:text-base text-primary dark:text-inverse-primary">
                        {formatRupiah(s.total_price)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
