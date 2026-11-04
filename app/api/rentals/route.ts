import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { formatMySQLDateTime } from '@/lib/utils';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

// GET /api/rentals?status=active
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');

    let query = `
      SELECT r.*, u.name AS unit_name, u.type AS unit_type, u.hourly_rate
      FROM rentals r
      LEFT JOIN units u ON r.unit_id = u.id
    `;
    const params: any[] = [];

    if (status) {
      query += ' WHERE r.status = ?';
      params.push(status);
    }

    query += ' ORDER BY r.id DESC';

    const [rows] = await pool.query<RowDataPacket[]>(query, params);
    return NextResponse.json({ success: true, data: rows });
  } catch (error: any) {
    console.error('Error fetching rentals:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// POST /api/rentals - Mulai rental baru
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { unit_id, customer_name, customer_phone, start_time, end_time, total_price } = body;

    if (!unit_id || !start_time || !end_time) {
      return NextResponse.json({ success: false, error: 'Data sewa tidak lengkap' }, { status: 400 });
    }

    const formattedStart = formatMySQLDateTime(start_time);
    const formattedEnd = formatMySQLDateTime(end_time);

    // Insert rental
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO rentals (unit_id, customer_name, customer_phone, start_time, end_time, total_price, status)
       VALUES (?, ?, ?, ?, ?, ?, 'active')`,
      [
        unit_id,
        customer_name || 'Penyewa',
        customer_phone || null,
        formattedStart,
        formattedEnd,
        Number(total_price) || 0
      ]
    );

    // Update status unit menjadi 'in_use'
    await pool.query('UPDATE units SET status = "in_use" WHERE id = ?', [unit_id]);

    return NextResponse.json({ success: true, id: result.insertId });
  } catch (error: any) {
    console.error('Error creating rental:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// PUT /api/rentals - Update rental (Selesaikan atau Tambah jam)
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { action, rentalId, unitId, end_time, total_price } = body;

    if (action === 'complete') {
      if (!rentalId || !unitId) {
        return NextResponse.json({ success: false, error: 'rentalId dan unitId diperlukan' }, { status: 400 });
      }
      await pool.query('UPDATE rentals SET status = "completed" WHERE id = ?', [rentalId]);
      await pool.query('UPDATE units SET status = "available" WHERE id = ?', [unitId]);
      return NextResponse.json({ success: true, message: 'Rental diselesaikan' });
    }

    if (action === 'extend') {
      if (!rentalId || !end_time) {
        return NextResponse.json({ success: false, error: 'rentalId dan end_time diperlukan' }, { status: 400 });
      }
      const formattedEnd = formatMySQLDateTime(end_time);
      await pool.query('UPDATE rentals SET end_time = ?, total_price = ? WHERE id = ?', [
        formattedEnd,
        Number(total_price) || 0,
        rentalId
      ]);
      return NextResponse.json({ success: true, message: 'Waktu rental diperpanjang' });
    }

    return NextResponse.json({ success: false, error: 'Action tidak dikenal' }, { status: 400 });
  } catch (error: any) {
    console.error('Error updating rental:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
