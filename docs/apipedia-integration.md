# Integrasi APIPedia

## Konfigurasi deployment

1. Terapkan migrasi `supabase/migrations/20270102000000_apipedia_platform_integration.sql` ke project Supabase yang dipakai SatuDesa.
2. Buat secret `APIPEDIA_ENCRYPTION_KEY` sepanjang 32 byte (contoh generator: `openssl rand -base64 32`) dan tambahkan ke Vercel untuk Production dan Preview. Jangan commit nilainya.
3. Deploy branch/PR. Masuk sebagai Superadmin Platform, buka **Integrasi API → APIPedia API Gateway**, masukkan token `apk_...`, aktifkan layanan, lalu simpan.
4. Gunakan tombol **Tes koneksi** untuk memeriksa endpoint kuota APIPedia.

Token APIPedia disimpan sebagai AES-256-GCM ciphertext di tabel `platform_api_integrations`. Kunci enkripsi hanya berada di environment server Vercel. Token tidak pernah dikembalikan oleh endpoint pengaturan.

## Endpoint internal SatuDesa

Semua request wajib berasal dari sesi pengguna yang sudah login dan diteruskan melalui server SatuDesa:

- `GET /api/v1/apipedia/gempa/terkini`
- `GET /api/v1/apipedia/gempa/m5`
- `GET /api/v1/apipedia/gempa/dirasakan`
- `GET /api/v1/apipedia/cuaca?adm4=...`
- `GET /api/v1/apipedia/libur/tahun/:tahun`
- `GET /api/v1/apipedia/libur/cek/:YYYY-MM-DD`
- `GET /api/v1/apipedia/libur/berikutnya`
- `GET /api/v1/apipedia/libur/hari-kerja?mulai=...&sampai=...`
- `POST /api/v1/apipedia/ocr/ktp`
- `POST /api/v1/apipedia/ocr/sim`
- `GET /api/v1/apipedia/sekolah/cari?q=...&page=1&limit=20`
- `GET /api/v1/apipedia/kampus` atau `/kampus/cari?q=...`
- `GET /api/v1/apipedia/rumah-sakit/cari?q=...`
- `GET /api/v1/apipedia/npwp/parse/:npwp`

OCR menerima JSON `{ "image_base64": "..." }` sesuai dokumentasi APIPedia. Jangan simpan foto atau hasil OCR ke log. Pastikan pengguna mengetahui bahwa foto KTP/SIM dikirim ke penyedia eksternal dan minta persetujuan sebelum mengirimkannya.

## Catatan data dan validasi

- BMKG: cuaca memerlukan kode administrasi desa/kelurahan (adm4); jangan menebak dari kode kecamatan.
- Data universitas merupakan direktori domain kampus komunitas, bukan sumber resmi PDDikti.
- Direktori rumah sakit merupakan snapshot data, bukan ketersediaan tempat tidur atau kontak darurat real-time.
- Validasi NPWP hanya memeriksa struktur/format, bukan status terdaftar atau aktif di DJP.
- Hasil OCR harus diperiksa manual oleh petugas sebelum dipakai untuk keputusan administrasi.

Referensi: https://apipedia.id/docs
