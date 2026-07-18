# MinIO / S3 Manager

Web app sederhana untuk mengelola koneksi MinIO/S3, melihat isi bucket, dan menghapus file (satuan atau massal dengan progress bar).

## Menjalankan

```bash
npm install
npm start        # baca PORT dari .env, buka http://localhost:8787
```

Butuh Node 20+ (pakai `--env-file`).

## Konfigurasi

- `.env` — `PORT=8787` (jangan di-commit, sudah di `.gitignore`)
- `connections.json` — dibuat otomatis saat menyimpan koneksi; berisi kredensial S3, juga di-ignore git

## Pakai

1. Isi form koneksi di sidebar (contoh MinIO lokal: endpoint `http://localhost:9000` + access/secret key), klik Simpan.
2. Klik nama koneksi → pilih bucket → daftar file muncul (bisa filter prefix).
3. Hapus per file lewat tombol Hapus, atau centang beberapa file (ada "pilih semua") lalu klik hapus massal.

## Batasan

- List maksimal 1000 objek per bucket/prefix (belum ada pagination).
- Belum ada upload/download dan autentikasi ke web app-nya sendiri — jalankan hanya di lokal.
