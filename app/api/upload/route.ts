import { NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs/promises';

function hasValidImageSignature(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/gif') {
    return buffer.subarray(0, 4).toString('ascii') === 'GIF8';
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file || file.size <= 0) {
      return NextResponse.json({ success: false, error: 'Tidak ada file foto yang valid.' }, { status: 400 });
    }

    // Validasi tipe file foto (hindari SVG untuk mencegah XSS)
    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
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

    // Dapatkan ekstensi file yang aman sesuai MIME type
    const mimeToExt: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
    };
    const safeExt = mimeToExt[file.type] || '.png';

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!hasValidImageSignature(buffer, file.type)) {
      return NextResponse.json({
        success: false,
        error: 'Konten file tidak sesuai dengan format gambar yang diizinkan.'
      }, { status: 400 });
    }

    // Buat nama file unik
    const timestamp = Date.now();
    const random = Math.floor(1000 + Math.random() * 9000);
    const fileName = `prod-${timestamp}-${random}${safeExt}`;

    // Pastikan folder public/uploads/products tersedia
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'products');
    await fs.mkdir(uploadDir, { recursive: true });

    // Tulis buffer file ke disk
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
