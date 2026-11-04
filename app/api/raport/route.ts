import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { RowDataPacket } from 'mysql2';

// GET /api/raport - Ambil data laporan keuangan (sewa PS, penjualan produk POS, & pengeluaran)
export async function GET() {
  try {
    const [rentals] = await pool.query<RowDataPacket[]>(`
      SELECT r.*, u.name AS unit_name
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

    const [expenses] = await pool.query<RowDataPacket[]>(`
      SELECT * FROM expenses
      ORDER BY created_at DESC
    `);

    return NextResponse.json({
      success: true,
      rentals,
      productSales,
      expenses,
    });
  } catch (error: any) {
    console.error('Error fetching raport data:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
