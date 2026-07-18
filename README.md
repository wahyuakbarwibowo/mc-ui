# MinIO / S3 Manager

Web app sederhana untuk mengelola koneksi MinIO/S3: browse bucket per folder (breadcrumb), upload, download/copy presigned URL, hapus file satuan atau massal dengan progress bar, filter, sort, dan pagination.

## Menjalankan

```bash
npm install
npm start        # baca PORT dari .env, buka http://localhost:8787
```

Butuh Node 20+ (pakai `--env-file`).

## Konfigurasi

- `.env` — `PORT=8787`, opsional `BASIC_AUTH=user:password` untuk proteksi login (jangan di-commit, sudah di `.gitignore`)
- `connections.json` — dibuat otomatis saat menyimpan koneksi; berisi kredensial S3, juga di-ignore git

## Pakai

1. Isi form koneksi di sidebar (contoh MinIO lokal: endpoint `http://localhost:9000` + access/secret key), klik Simpan — koneksi diuji dulu sebelum disimpan. Edit lewat tombol ✎.
2. Klik nama koneksi → pilih bucket → browse folder (klik 📁, breadcrumb di atas), filter nama, sort klik header kolom, "Muat lagi" untuk >1000 objek.
3. Upload lewat tombol Upload (multi-file, masuk ke folder aktif). Per file: ⬇ download, 🔗 copy presigned URL (1 jam), Hapus. Bulk: centang file (ada "pilih semua") lalu klik hapus massal — ada progress bar.

## Batasan

- Kredensial di `connections.json` plaintext — hanya untuk pemakaian lokal; kalau dideploy, set `BASIC_AUTH` dan pertimbangkan enkripsi.
- Upload dibuffer di memori (limit 1 GB per file).
