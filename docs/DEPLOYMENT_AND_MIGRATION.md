# Panduan Migrasi Database & Deployment Produksi — ひらがな道場 (Hiragana Dojo)

Dokumen ini berisi langkah eksekusi standar produksi untuk memperbarui skema database **Supabase PostgreSQL** (fitur Aktivasi Email OTP) dan melakukan deployment aplikasi **Next.js + Prisma ORM**.

---

## 1. Persiapan & Backup (Wajib Sebelum Migrasi)

### A. Backup Database Supabase
Jalankan `pg_dump` menggunakan `DIRECT_URL` (port `5432`, bukan pooler `6543`) sebelum menjalankan migrasi:

```bash
pg_dump "$DIRECT_URL" --format=custom --no-owner --no-acl -f backup_hiragana_dojo_$(date +%Y%m%d_%H%M%S).dump
```

Atau ekspor dalam format SQL biasa:
```bash
pg_dump "$DIRECT_URL" --no-owner --no-acl > backup_hiragana_dojo_$(date +%Y%m%d).sql
```

### B. Backup Kode Sumber (Git Tag)
```bash
git status
git add -A
git commit -m "chore: snapshot before email otp deployment"
git tag -a v1.0-pre-otp -m "Pre-OTP stable release"
git push origin main --tags
```

---

## 2. Konfigurasi Environment Produksi (`.env`)

Pastikan seluruh variabel berikut tersedia di server produksi (atau dashboard Vercel/Netlify/VPS):

```env
# 1. Database Supabase PostgreSQL
DATABASE_URL="postgresql://postgres.<project-ref>:<DB_PASSWORD>@aws-0-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres.<project-ref>:<DB_PASSWORD>@aws-0-eu-west-1.pooler.supabase.com:5432/postgres"

# 2. Keamanan Sesi & Hashing OTP (wajib minimal 32 karakter acak di produksi)
AUTH_SECRET="<generate-random-64-char-hex-string>"
NODE_ENV="production"

# 3. Kredensial SMTP Transaksional (Gmail App Password / Resend / Brevo / Mailgun)
# Catatan: mailer.ts mendukung prefix SMTP_* maupun EMAIL_SMTP_*
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="587"
SMTP_USER="email-pengirim@domain.com"
SMTP_PASS="app-password-16-karakter"
SMTP_FROM="ひらがな道場 Hiragana Dojo <email-pengirim@domain.com>"
```

### Mengangkat Akun Pertama Menjadi Super Admin
Setelah user terdaftar dan terverifikasi (`isVerified = true`), jalankan query SQL berikut di Supabase SQL Editor:

```sql
UPDATE "User"
SET "role" = 'SUPER_ADMIN'
WHERE "email" = 'email-admin@domain.com';
```

Kemudian buka `/admin` untuk mengakses Dashboard Super Admin.

Cara membuat `AUTH_SECRET` yang aman:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 3. Eksekusi Migrasi Database

### A. Jalankan Migrasi Prisma (Up)
```bash
npx prisma migrate deploy
```
*(Perintah ini akan menjalankan `0003_add_email_otp_verification/migration.sql` secara aman: menambahkan kolom `isVerified` dan `verifiedAt` pada `User`, menandai user lama sebagai terverifikasi agar tidak terkunci, serta membuat tabel `EmailOtp` beserta indeks dan foreign key-nya.)*

### B. Verifikasi Tabel & Indeks di Supabase
Jalankan kueri SQL berikut untuk memastikan struktur baru sudah terbentuk:

```sql
-- 1. Cek kolom baru di tabel User
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'User'
  AND column_name IN ('isVerified', 'verifiedAt');

-- 2. Cek tabel EmailOtp
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'EmailOtp'
ORDER BY ordinal_position;

-- 3. Cek index pada EmailOtp
SELECT indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public' AND tablename = 'EmailOtp';
```

### C. Seed Data Game (Jika Database Baru)
```bash
npm run db:seed
```

---

## 4. Deployment & Verifikasi Server

### A. Deployment via Git / SSH (VPS / Node Server)
```bash
# 1. Tarik kode terbaru
git pull origin main

# 2. Instal dependensi produksi & build
npm ci
npx prisma generate
npm run build

# 3. Pastikan hak akses file aman (.env tidak boleh terbaca publik)
chmod 600 .env .env.local

# 4. Restart layanan aplikasi (contoh menggunakan PM2)
pm2 restart hiragana-dojo || pm2 start npm --name "hiragana-dojo" -- start
pm2 save
```

*(Jika menggunakan **Vercel**, cukup push ke branch `main` dan pastikan seluruh Environment Variables di langkah 2 sudah diisi di Project Settings.)*

### B. Smoke Test Pasca-Deploy
Centang seluruh daftar uji berikut setelah deploy selesai:
- [ ] Halaman utama `/` termuat dan data Hiragana dari `/api/game-data` tampil normal.
- [ ] **Pendaftaran Baru**: Daftar dengan email aktif → status user tersimpan `isVerified = false`, email OTP 6 digit masuk ke kotak masuk.
- [ ] **Validasi OTP Salah**: Masukkan OTP salah → sisa percobaan berkurang (maks. 5 kali).
- [ ] **Cooldown Resend**: Klik **Kirim Ulang OTP** → tombol terkunci dengan hitung mundur 60 detik.
- [ ] **Aktivasi & Login**: Masukkan OTP benar → akun berubah `isVerified = true`, cookie `dojo_session` (`HttpOnly`) aktif, dan progres tersinkron ke Supabase.
- [ ] **User Lama**: Akun yang sudah ada sebelum migrasi tetap bisa login tanpa error.

---

## 5. Rencana Rollback Darurat

Jika terjadi kendala kritis setelah deployment, lakukan langkah berikut secara berurutan:

### A. Kembalikan Database (Down Migration)
Jalankan skrip rollback `prisma/migrations/0003_add_email_otp_verification/rollback.sql`:
```bash
psql "$DIRECT_URL" -f prisma/migrations/0003_add_email_otp_verification/rollback.sql
```
Atau pulihkan penuh dari file backup awal:
```bash
pg_restore --clean --if-exists -d "$DIRECT_URL" backup_hiragana_dojo_YYYYMMDD.dump
```

### B. Kembalikan Kode Aplikasi
```bash
git checkout v1.0-pre-otp
npm ci
npx prisma generate
npm run build
pm2 restart hiragana-dojo
```
