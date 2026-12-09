import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { sanitizeId, sanitizePositiveInt, sanitizeText } from '@/lib/sanitize';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

// GET /api/expenses - Ambil semua pengeluaran
export async function GET() {
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM expenses ORDER BY created_at DESC');
    return NextResponse.json({ success: true, data: rows });
  } catch (error: any) {
    console.error('Error fetching expenses:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// POST /api/expenses - Tambah pengeluaran baru
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const description = sanitizeText(body?.description, { maxLength: 255 });
    const amount = sanitizePositiveInt(body?.amount, { min: 1 });

    if (!description || amount === null) {
      return NextResponse.json(
        { success: false, error: 'Deskripsi dan nominal pengeluaran (> 0) wajib diisi dengan benar' },
        { status: 400 }
      );
    }

    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO expenses (description, amount) VALUES (?, ?)',
      [description, amount]
    );

    return NextResponse.json({ success: true, id: result.insertId });
  } catch (error: any) {
    console.error('Error adding expense:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// DELETE /api/expenses?id=... - Hapus pengeluaran
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = sanitizeId(searchParams.get('id'));

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID pengeluaran tidak valid' }, { status: 400 });
    }

    await pool.query('DELETE FROM expenses WHERE id = ?', [id]);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting expense:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
