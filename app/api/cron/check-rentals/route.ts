import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { formatMySQLDateTime } from '@/lib/utils';
import { RowDataPacket } from 'mysql2';

export async function GET(request: Request) {
  try {
    const now = new Date();
    // Jendela waktu 55-60 menit ke depan
    const targetStart = formatMySQLDateTime(new Date(now.getTime() + 55 * 60 * 1000));
    const targetEnd = formatMySQLDateTime(new Date(now.getTime() + 60 * 60 * 1000));

    console.log("Waktu Saat Ini:", formatMySQLDateTime(now));
    console.log("Mencari End Time Antara:", targetStart, "sampai", targetEnd);

    // Query rental aktif yang mendekati batas waktu
    const [expiringRentals] = await pool.query<RowDataPacket[]>(`
      SELECT r.*, u.name AS unit_name
      FROM rentals r
      LEFT JOIN units u ON r.unit_id = u.id
      WHERE r.status = 'active'
        AND r.end_time >= ?
        AND r.end_time <= ?
    `, [targetStart, targetEnd]);

    let messagesSent = 0;

    if (expiringRentals && expiringRentals.length > 0) {
      for (const rental of expiringRentals) {
        if (!rental.customer_phone) continue;

        const pesanWA = `Halo ${rental.customer_name}, pengingat dari AKBAR RENTAL PS. Waktu sewa Anda untuk unit ${rental.unit_name} tersisa 1 jam lagi. Silakan bersiap-siap atau hubungi kasir jika ingin melakukan perpanjangan. Terima kasih!`;

        console.log(`Mengirim WA ke ${rental.customer_phone}: ${pesanWA}`);

        try {
          const response = await fetch('https://api.fonnte.com/send', {
            method: 'POST',
            headers: {
              'Authorization': '615iV7ZPDi3wEWKS2S6V',
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              target: rental.customer_phone,
              message: pesanWA,
            })
          });

          const result = await response.json();
          console.log(`Fonnte Response untuk ${rental.customer_phone}:`, result);
          messagesSent++;
        } catch (fonnteErr) {
          console.error('Gagal kirim WA:', fonnteErr);
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: `Pengecekan selesai. ${messagesSent} pesan WA dijadwalkan terkirim.`
    });
  } catch (err: any) {
    console.error('Cron Job Error:', err.message);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}