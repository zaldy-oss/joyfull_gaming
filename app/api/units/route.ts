import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

// GET /api/units - Ambil semua unit
export async function GET() {
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM units ORDER BY name ASC');
    return NextResponse.json({ success: true, data: rows });
  } catch (error: any) {
    console.error('Error fetching units:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// POST /api/units - Tambah unit baru
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, type = 'PS4', hourly_rate = 0, status = 'available' } = body;

    if (!name) {
      return NextResponse.json({ success: false, error: 'Nama unit wajib diisi' }, { status: 400 });
    }

    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO units (name, type, hourly_rate, status) VALUES (?, ?, ?, ?)',
      [name, type, Number(hourly_rate) || 0, status]
    );

    return NextResponse.json({ success: true, id: result.insertId });
  } catch (error: any) {
    console.error('Error adding unit:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// PUT /api/units - Update unit
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, name, type, hourly_rate, status } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID unit wajib disertakan' }, { status: 400 });
    }

    await pool.query(
      'UPDATE units SET name = ?, type = ?, hourly_rate = ?, status = ? WHERE id = ?',
      [name, type, Number(hourly_rate) || 0, status, id]
    );

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error updating unit:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// DELETE /api/units?id=... - Hapus unit
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID unit wajib disertakan' }, { status: 400 });
    }

    await pool.query('DELETE FROM units WHERE id = ?', [id]);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting unit:', error);
    return NextResponse.json({ success: false, error: 'Gagal menghapus unit. Pastikan tidak ada transaksi terkait.' }, { status: 500 });
  }
}
