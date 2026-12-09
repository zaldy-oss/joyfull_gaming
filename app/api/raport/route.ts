import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { RowDataPacket } from 'mysql2';

// GET /api/raport - Ambil data laporan keuangan (sewa PS, penjualan produk POS + rincian item, & pengeluaran)
export async function GET() {
  try {
    const [rentals] = await pool.query<RowDataPacket[]>(`
      SELECT r.*, u.name AS unit_name, u.type AS unit_type
      FROM rentals r
      LEFT JOIN units u ON r.unit_id = u.id
      WHERE r.status = 'completed'
      ORDER BY r.end_time DESC
    `);

    const [productSales] = await pool.query<RowDataPacket[]>(`
      SELECT s.*, 
        (SELECT COUNT(*) FROM product_sale_items WHERE sale_id = s.id) as item_count
      FROM product_sales s
      ORDER BY s.created_at DESC
    `);

    const [saleItems] = await pool.query<RowDataPacket[]>(`
      SELECT psi.*, p.category AS product_category
      FROM product_sale_items psi
      LEFT JOIN products p ON psi.product_id = p.id
      ORDER BY psi.id ASC
    `);

    const itemsBySaleId = new Map<number, RowDataPacket[]>();
    saleItems.forEach((item) => {
      const saleId = Number(item.sale_id);
      if (!itemsBySaleId.has(saleId)) {
        itemsBySaleId.set(saleId, []);
      }
      itemsBySaleId.get(saleId)!.push(item);
    });

    const productSalesWithItems = productSales.map((sale) => ({
      ...sale,
      items: itemsBySaleId.get(Number(sale.id)) || [],
    }));

    const [expenses] = await pool.query<RowDataPacket[]>(`
      SELECT * FROM expenses
      ORDER BY created_at DESC
    `);

    return NextResponse.json({
      success: true,
      rentals,
      productSales: productSalesWithItems,
      expenses,
    });
  } catch (error: any) {
    console.error('Error fetching raport data:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
