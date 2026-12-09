import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { sanitizeEnum, sanitizeId, sanitizePositiveInt, sanitizeText } from '@/lib/sanitize';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

const UNIT_TYPES = ['PS3', 'PS4', 'PS5'] as const;
const UNIT_STATUSES = ['available', 'in_use', 'maintenance'] as const;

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
    const name = sanitizeText(body?.name, { maxLength: 100 });
    const type = sanitizeEnum(body?.type, UNIT_TYPES, 'PS4');
    const hourlyRate = sanitizePositiveInt(body?.hourly_rate ?? 0, { min: 0 });
    const status = sanitizeEnum(body?.status, UNIT_STATUSES, 'available');

    if (!name) {
      return NextResponse.json({ success: false, error: 'Nama unit wajib diisi' }, { status: 400 });
    }
    if (hourlyRate === null) {
      return NextResponse.json({ success: false, error: 'Tarif per jam tidak valid' }, { status: 400 });
    }

    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO units (name, type, hourly_rate, status) VALUES (?, ?, ?, ?)',
      [name, type, hourlyRate, status]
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
    const id = sanitizeId(body?.id);
    const name = sanitizeText(body?.name, { maxLength: 100 });
    const type = sanitizeEnum(body?.type, UNIT_TYPES);
    const hourlyRate = sanitizePositiveInt(body?.hourly_rate ?? 0, { min: 0 });
    const status = sanitizeEnum(body?.status, UNIT_STATUSES);

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID unit tidak valid' }, { status: 400 });
    }
    if (!name || !type || hourlyRate === null || !status) {
      return NextResponse.json({ success: false, error: 'Data unit tidak valid atau tidak lengkap' }, { status: 400 });
    }

    await pool.query(
      'UPDATE units SET name = ?, type = ?, hourly_rate = ?, status = ? WHERE id = ?',
      [name, type, hourlyRate, status, id]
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
    const id = sanitizeId(searchParams.get('id'));

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID unit tidak valid' }, { status: 400 });
    }

    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT id, name, status FROM units WHERE id = ?',
      [id]
    );

    if (rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Unit tidak ditemukan' }, { status: 404 });
    }

    if (rows[0].status === 'in_use') {
      return NextResponse.json(
        {
          success: false,
          error: `Unit "${rows[0].name}" sedang digunakan untuk sewa aktif. Selesaikan sewa terlebih dahulu sebelum menghapus.`,
        },
        { status: 400 }
      );
    }

    // Lepaskan relasi riwayat sewa agar laporan keuangan tetap utuh saat unit dihapus
    await pool.query('UPDATE rentals SET unit_id = NULL WHERE unit_id = ?', [id]);
    await pool.query('DELETE FROM units WHERE id = ?', [id]);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting unit:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal menghapus unit: ' + (error.message || 'Kesalahan database') },
      { status: 500 }
    );
  }
}
