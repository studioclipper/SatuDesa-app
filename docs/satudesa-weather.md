# SatuDesa Weather

## Modul
- Portal publik: `/cuaca`, tidak memerlukan login.
- Monitoring desa: `/monitoring-cuaca`, hanya administrator desa dan kepala desa.
- Integrasi menggunakan layanan BMKG APIPedia melalui server SatuDesa.

## Konfigurasi
1. Pastikan migrasi `20270102180000_satudesa_weather.sql` diterapkan ke Supabase.
2. Pastikan Vercel memiliki `SUPABASE_SERVICE_ROLE_KEY` (server-only), `APIPEDIA_ENCRYPTION_KEY`, dan `NEXT_PUBLIC_SUPABASE_URL`.
3. Aktifkan layanan BMKG pada Superadmin → Integrasi API → APIPedia.
4. Administrator desa atau kepala desa membuka `/monitoring-cuaca`, lalu mengisi kode ADM4 BMKG 13 digit untuk desanya.
5. Masyarakat membuka `/cuaca`, mencari desa, lalu melihat data cuaca.

## Keamanan
- Kunci service role dan token APIPedia hanya digunakan di server.
- Endpoint publik hanya mengembalikan nama/wilayah desa dan data cuaca; tidak mengembalikan token atau konfigurasi integrasi.
- Pengaturan ADM4 dibatasi untuk administrator desa dan kepala desa yang memiliki sesi aktif.
- Data cuaca di-cache pada respons publik; endpoint tidak meneruskan token ke browser.
- Prakiraan cuaca bukan pengganti peringatan dini resmi BMKG/BPBD. Jangan menganggap peluang hujan sebagai peringatan bencana.

## Batasan tahap ini
- Pemetaan ADM4 harus diisi oleh masing-masing desa.
- Notifikasi otomatis peringatan dini belum dikirim karena endpoint cuaca saat ini bukan kanal peringatan resmi. Integrasi peringatan resmi perlu menggunakan endpoint peringatan BMKG yang tersedia dan tervalidasi.
