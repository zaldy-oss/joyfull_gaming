import { NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs/promises';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: 'Tidak ada file foto yang dipilih.' }, { status: 400 });
    }

    // Validasi tipe file foto
    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
    if (!allowedMimeTypes.includes(file.type)) {
      return NextResponse.json({
        success: false,
        error: 'Format file tidak didukung! Harap unggah gambar JPG, PNG, WEBP, atau GIF.'
      }, { status: 400 });
    }

    // Maksimal ukuran 5MB
    const maxSizeBytes = 5 * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      return NextResponse.json({
        success: false,
        error: 'Ukuran foto maksimal adalah 5MB.'
      }, { status: 400 });
    }

    // Dapatkan ekstensi file yang aman
    const originalExt = path.extname(file.name).toLowerCase() || '.png';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg'].includes(originalExt) ? originalExt : '.png';

    // Buat nama file unik
    const timestamp = Date.now();
    const random = Math.floor(1000 + Math.random() * 9000);
    const fileName = `prod-${timestamp}-${random}${safeExt}`;

    // Pastikan folder public/uploads/products tersedia
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'products');
    await fs.mkdir(uploadDir, { recursive: true });

    // Tulis buffer file ke disk
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const filePath = path.join(uploadDir, fileName);
    await fs.writeFile(filePath, buffer);

    // Kembalikan URL publik
    const publicUrl = `/uploads/products/${fileName}`;

    return NextResponse.json({
      success: true,
      url: publicUrl,
      fileName,
    });
  } catch (error: any) {
    console.error('Error uploading file:', error);
    return NextResponse.json({ success: false, error: error.message || 'Gagal mengunggah foto.' }, { status: 500 });
  }
}
