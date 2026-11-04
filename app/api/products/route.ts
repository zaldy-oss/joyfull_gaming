import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import path from 'path';
import fs from 'fs/promises';

// GET /api/products?category=snack|drink&search=...
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const search = searchParams.get('search');

    let query = 'SELECT * FROM products WHERE 1=1';
    const params: (string | number)[] = [];

    if (category && (category === 'snack' || category === 'drink')) {
      query += ' AND category = ?';
      params.push(category);
    }

    if (search && search.trim() !== '') {
      query += ' AND name LIKE ?';
      params.push(`%${search.trim()}%`);
    }

    query += ' ORDER BY category ASC, name ASC';

    const [rows] = await pool.query<RowDataPacket[]>(query, params);
    return NextResponse.json({ success: true, data: rows });
  } catch (error: any) {
    console.error('Error fetching products:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// POST /api/products - Tambah produk baru beserta foto
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, category = 'snack', price = 0, stock = 0, image_url = null } = body;

    if (!name || name.trim() === '') {
      return NextResponse.json({ success: false, error: 'Nama produk wajib diisi' }, { status: 400 });
    }

    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO products (name, category, price, stock, image_url) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), category, Number(price) || 0, Number(stock) || 0, image_url || null]
    );

    return NextResponse.json({ success: true, id: result.insertId });
  } catch (error: any) {
    console.error('Error adding product:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// PUT /api/products - Update produk atau restok beserta foto
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, name, category, price, stock, image_url } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID produk wajib disertakan' }, { status: 400 });
    }

    await pool.query(
      'UPDATE products SET name = ?, category = ?, price = ?, stock = ?, image_url = ? WHERE id = ?',
      [name.trim(), category, Number(price) || 0, Number(stock) || 0, image_url || null, id]
    );

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error updating product:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// DELETE /api/products?id=... - Hapus produk
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID produk wajib disertakan' }, { status: 400 });
    }

    // Ambil data produk untuk cek file foto lama
    const [rows] = await pool.query<RowDataPacket[]>('SELECT image_url FROM products WHERE id = ?', [id]);
    if (rows.length > 0 && rows[0].image_url) {
      const imgPath = rows[0].image_url;
      // Jika tersimpan lokal di /uploads/products/
      if (imgPath.startsWith('/uploads/products/')) {
        const fullDiskPath = path.join(process.cwd(), 'public', imgPath);
        fs.unlink(fullDiskPath).catch(() => {}); // Abaikan jika file sudah tidak ada
      }
    }

    await pool.query('DELETE FROM products WHERE id = ?', [id]);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting product:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
