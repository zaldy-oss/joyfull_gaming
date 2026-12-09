import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import {
  escapeLikePattern,
  sanitizeEnum,
  sanitizeId,
  sanitizeImageUrl,
  sanitizePositiveInt,
  sanitizeText,
} from '@/lib/sanitize';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import path from 'path';
import fs from 'fs/promises';

const PRODUCT_CATEGORIES = ['snack', 'drink'] as const;

// GET /api/products?category=snack|drink&search=...
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = sanitizeEnum(searchParams.get('category'), PRODUCT_CATEGORIES);
    const search = sanitizeText(searchParams.get('search'), { maxLength: 100 });

    let query = 'SELECT * FROM products WHERE 1=1';
    const params: (string | number)[] = [];

    if (category) {
      query += ' AND category = ?';
      params.push(category);
    }

    if (search) {
      query += ' AND name LIKE ?';
      params.push(`%${escapeLikePattern(search)}%`);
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
    const name = sanitizeText(body?.name, { maxLength: 100 });
    const category = sanitizeEnum(body?.category, PRODUCT_CATEGORIES, 'snack');
    const price = sanitizePositiveInt(body?.price ?? 0, { min: 0 });
    const stock = sanitizePositiveInt(body?.stock ?? 0, { min: 0 });
    const imageUrl = sanitizeImageUrl(body?.image_url);

    if (!name) {
      return NextResponse.json({ success: false, error: 'Nama produk wajib diisi' }, { status: 400 });
    }
    if (price === null || stock === null) {
      return NextResponse.json({ success: false, error: 'Harga atau stok produk tidak valid' }, { status: 400 });
    }

    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO products (name, category, price, stock, image_url) VALUES (?, ?, ?, ?, ?)',
      [name, category, price, stock, imageUrl]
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
    const id = sanitizeId(body?.id);
    const name = sanitizeText(body?.name, { maxLength: 100 });
    const category = sanitizeEnum(body?.category, PRODUCT_CATEGORIES);
    const price = sanitizePositiveInt(body?.price ?? 0, { min: 0 });
    const stock = sanitizePositiveInt(body?.stock ?? 0, { min: 0 });
    const imageUrl = sanitizeImageUrl(body?.image_url);

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID produk tidak valid' }, { status: 400 });
    }
    if (!name || !category || price === null || stock === null) {
      return NextResponse.json({ success: false, error: 'Data produk tidak valid atau tidak lengkap' }, { status: 400 });
    }

    await pool.query(
      'UPDATE products SET name = ?, category = ?, price = ?, stock = ?, image_url = ? WHERE id = ?',
      [name, category, price, stock, imageUrl, id]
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
    const id = sanitizeId(searchParams.get('id'));

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID produk tidak valid' }, { status: 400 });
    }

    // Ambil data produk untuk cek file foto lama secara aman
    const [rows] = await pool.query<RowDataPacket[]>('SELECT image_url FROM products WHERE id = ?', [id]);
    if (rows.length > 0 && rows[0].image_url) {
      const safeImgPath = sanitizeImageUrl(rows[0].image_url);
      if (safeImgPath && safeImgPath.startsWith('/uploads/products/')) {
        const uploadsRoot = path.resolve(process.cwd(), 'public', 'uploads', 'products');
        const fullDiskPath = path.resolve(process.cwd(), 'public', safeImgPath.replace(/^\/+/, ''));
        if (fullDiskPath.startsWith(uploadsRoot + path.sep)) {
          fs.unlink(fullDiskPath).catch(() => {});
        }
      }
    }

    await pool.query('DELETE FROM products WHERE id = ?', [id]);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting product:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
