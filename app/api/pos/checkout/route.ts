import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

// GET /api/pos/checkout - Ambil riwayat transaksi POS terbaru
export async function GET() {
  try {
    const [sales] = await pool.query<RowDataPacket[]>(`
      SELECT s.*, 
        (SELECT COUNT(*) FROM product_sale_items WHERE sale_id = s.id) as total_items
      FROM product_sales s
      ORDER BY s.created_at DESC
      LIMIT 30
    `);

    return NextResponse.json({ success: true, data: sales });
  } catch (error: any) {
    console.error('Error fetching sales history:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// POST /api/pos/checkout - Simpan transaksi penjualan kasir (POS)
export async function POST(request: Request) {
  const connection = await pool.getConnection();
  try {
    const body = await request.json();
    const { customer_name = 'Pelanggan PS', payment_method = 'cash', amount_paid = 0, items = [] } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ success: false, error: 'Keranjang belanja tidak boleh kosong' }, { status: 400 });
    }

    // Mulai Database Transaction agar konsistensi stok terjamin
    await connection.beginTransaction();

    // 1. Validasi produk & stok
    const productIds = items.map((i: any) => i.product_id);
    const [products] = await connection.query<RowDataPacket[]>(
      `SELECT id, name, price, stock FROM products WHERE id IN (?)`,
      [productIds]
    );

    const productMap = new Map<number, { name: string; price: number; stock: number }>();
    products.forEach((p: any) => {
      productMap.set(p.id, { name: p.name, price: Number(p.price), stock: Number(p.stock) });
    });

    let calculatedTotalPrice = 0;
    const validatedItems: { product_id: number; product_name: string; quantity: number; price: number; subtotal: number }[] = [];

    for (const item of items) {
      const prod = productMap.get(item.product_id);
      if (!prod) {
        await connection.rollback();
        return NextResponse.json({ success: false, error: `Produk ID #${item.product_id} tidak ditemukan` }, { status: 400 });
      }

      const qty = Math.max(1, Number(item.quantity) || 1);
      if (prod.stock < qty) {
        await connection.rollback();
        return NextResponse.json({
          success: false,
          error: `Stok "${prod.name}" tidak mencukupi! Tersisa ${prod.stock}, diminta ${qty}`
        }, { status: 400 });
      }

      const subtotal = prod.price * qty;
      calculatedTotalPrice += subtotal;

      validatedItems.push({
        product_id: item.product_id,
        product_name: prod.name,
        quantity: qty,
        price: prod.price,
        subtotal
      });
    }

    // Hitung kembalian jika pembayaran tunai
    const paid = Number(amount_paid) || calculatedTotalPrice;
    const change = Math.max(0, paid - calculatedTotalPrice);

    if (payment_method === 'cash' && paid < calculatedTotalPrice) {
      await connection.rollback();
      return NextResponse.json({
        success: false,
        error: `Nominal uang yang dibayarkan kurang! Total: Rp ${calculatedTotalPrice.toLocaleString('id-ID')}, Dibayar: Rp ${paid.toLocaleString('id-ID')}`
      }, { status: 400 });
    }

    // 2. Generate invoice number
    const datePrefix = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const invoiceNo = `POS-${datePrefix}-${randomSuffix}`;

    // 3. Insert ke product_sales
    const [saleResult] = await connection.query<ResultSetHeader>(
      `INSERT INTO product_sales (invoice_no, customer_name, total_price, payment_method, amount_paid, change_due)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        invoiceNo,
        customer_name.trim() || 'Pelanggan PS',
        calculatedTotalPrice,
        payment_method,
        paid,
        change
      ]
    );

    const saleId = saleResult.insertId;

    // 4. Insert items & potong stok produk
    for (const item of validatedItems) {
      await connection.query(
        `INSERT INTO product_sale_items (sale_id, product_id, product_name, quantity, price, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [saleId, item.product_id, item.product_name, item.quantity, item.price, item.subtotal]
      );

      await connection.query(
        `UPDATE products SET stock = stock - ? WHERE id = ?`,
        [item.quantity, item.product_id]
      );
    }

    // Commit Transaction
    await connection.commit();

    return NextResponse.json({
      success: true,
      data: {
        sale_id: saleId,
        invoice_no: invoiceNo,
        customer_name: customer_name.trim() || 'Pelanggan PS',
        total_price: calculatedTotalPrice,
        payment_method,
        amount_paid: paid,
        change_due: change,
        items: validatedItems
      }
    });
  } catch (error: any) {
    await connection.rollback();
    console.error('Error processing POS checkout:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  } finally {
    connection.release();
  }
}
