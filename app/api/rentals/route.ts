import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { formatMySQLDateTime, parseDate } from '@/lib/utils';
import { sanitizeEnum, sanitizeId, sanitizePhone, sanitizePositiveInt, sanitizeText } from '@/lib/sanitize';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

const RENTAL_STATUSES = ['active', 'completed', 'cancelled'] as const;

// GET /api/rentals?status=active
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawStatus = searchParams.get('status');

    let query = `
      SELECT r.*, u.name AS unit_name, u.type AS unit_type, u.hourly_rate
      FROM rentals r
      LEFT JOIN units u ON r.unit_id = u.id
    `;
    const params: any[] = [];

    if (rawStatus !== null && rawStatus !== '') {
      const status = sanitizeEnum(rawStatus, RENTAL_STATUSES);
      if (!status) {
        return NextResponse.json({ success: false, error: 'Status rental tidak valid' }, { status: 400 });
      }
      query += status === 'active' ? ' WHERE r.status = ? AND r.unit_id IS NOT NULL' : ' WHERE r.status = ?';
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
    const unitId = sanitizeId(body?.unit_id);
    const customerName = sanitizeText(body?.customer_name, { maxLength: 100, fallback: 'Penyewa' });
    const customerPhone = sanitizePhone(body?.customer_phone);
    const totalPrice = sanitizePositiveInt(body?.total_price, { min: 0 });

    if (!unitId || !body?.start_time || !body?.end_time) {
      return NextResponse.json({ success: false, error: 'Data sewa tidak lengkap atau ID unit tidak valid' }, { status: 400 });
    }

    const startDate = parseDate(String(body.start_time));
    const endDate = parseDate(String(body.end_time));
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime()) || endDate.getTime() <= startDate.getTime()) {
      return NextResponse.json({ success: false, error: 'Rentang waktu sewa tidak valid' }, { status: 400 });
    }

    if (totalPrice === null) {
      return NextResponse.json({ success: false, error: 'Total tarif sewa tidak valid' }, { status: 400 });
    }

    const [unitRows] = await pool.query<RowDataPacket[]>('SELECT id, status FROM units WHERE id = ?', [unitId]);
    if (unitRows.length === 0) {
      return NextResponse.json({ success: false, error: 'Unit tidak ditemukan' }, { status: 404 });
    }
    if (unitRows[0].status !== 'available') {
      return NextResponse.json({ success: false, error: 'Unit sedang tidak tersedia untuk disewa' }, { status: 400 });
    }

    const formattedStart = formatMySQLDateTime(startDate);
    const formattedEnd = formatMySQLDateTime(endDate);

    // Insert rental
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO rentals (unit_id, customer_name, customer_phone, start_time, end_time, total_price, status)
       VALUES (?, ?, ?, ?, ?, ?, 'active')`,
      [
        unitId,
        customerName,
        customerPhone,
        formattedStart,
        formattedEnd,
        totalPrice,
      ]
    );

    // Update status unit menjadi 'in_use'
    await pool.query('UPDATE units SET status = "in_use" WHERE id = ?', [unitId]);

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
    const action = sanitizeEnum(body?.action, ['complete', 'extend'] as const);

    if (action === 'complete') {
      const rentalId = sanitizeId(body?.rentalId);
      const unitId = sanitizeId(body?.unitId);
      if (!rentalId || !unitId) {
        return NextResponse.json({ success: false, error: 'rentalId dan unitId tidak valid' }, { status: 400 });
      }
      await pool.query('UPDATE rentals SET status = "completed" WHERE id = ?', [rentalId]);
      await pool.query('UPDATE units SET status = "available" WHERE id = ?', [unitId]);
      return NextResponse.json({ success: true, message: 'Rental diselesaikan' });
    }

    if (action === 'extend') {
      const rentalId = sanitizeId(body?.rentalId);
      const totalPrice = sanitizePositiveInt(body?.total_price, { min: 0 });
      if (!rentalId || !body?.end_time || totalPrice === null) {
        return NextResponse.json({ success: false, error: 'Data perpanjangan sewa tidak valid' }, { status: 400 });
      }
      const endDate = parseDate(String(body.end_time));
      if (isNaN(endDate.getTime())) {
        return NextResponse.json({ success: false, error: 'Format waktu selesai tidak valid' }, { status: 400 });
      }
      const formattedEnd = formatMySQLDateTime(endDate);
      await pool.query('UPDATE rentals SET end_time = ?, total_price = ? WHERE id = ?', [
        formattedEnd,
        totalPrice,
        rentalId,
      ]);
      return NextResponse.json({ success: true, message: 'Waktu rental diperpanjang' });
    }

    return NextResponse.json({ success: false, error: 'Action tidak dikenal' }, { status: 400 });
  } catch (error: any) {
    console.error('Error updating rental:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
