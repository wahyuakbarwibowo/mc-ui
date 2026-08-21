# MinIO / S3 Manager

Web app sederhana untuk mengelola koneksi MinIO/S3: browse bucket per folder (breadcrumb), upload, download/copy presigned URL, hapus file satuan atau massal dengan progress bar, filter, sort, dan pagination.

## Menjalankan

Tanpa clone:

```bash
npx mc-ui                 # buka http://localhost:8787
PORT=9100 npx mc-ui       # ganti port
BASIC_AUTH=user:pass npx mc-ui
```

Dari source:

```bash
npm install
npm start                 # baca PORT/BASIC_AUTH dari .env kalau ada
```

Butuh Node 20.12+.

## Konfigurasi

- `PORT` (default `8787`) dan `BASIC_AUTH=user:password` dibaca dari environment. Kalau jalan dari source, boleh ditaruh di `.env` (di-ignore git).
- `~/.mc-ui/connections.json` — dibuat otomatis saat menyimpan koneksi; berisi kredensial S3. Punya `connections.json` lama di folder repo? Tetap kebaca, dan pindah ke `~/.mc-ui/` begitu ada koneksi yang disimpan.

## Pakai

1. Isi form koneksi di sidebar (contoh MinIO lokal: endpoint `http://localhost:9000` + access/secret key), klik Simpan — koneksi diuji dulu sebelum disimpan. Edit lewat tombol ✎.
2. Klik nama koneksi → pilih bucket → browse folder (klik 📁, breadcrumb di atas), filter nama, sort klik header kolom, "Muat lagi" untuk >1000 objek.
3. Upload lewat tombol Upload (multi-file, masuk ke folder aktif). Per file: ⬇ download, 🔗 copy presigned URL (1 jam), Hapus. Bulk: centang file (ada "pilih semua") lalu klik hapus massal — ada progress bar.

## Batasan

- Kredensial di `~/.mc-ui/connections.json` plaintext — hanya untuk pemakaian lokal; kalau dideploy, set `BASIC_AUTH` dan pertimbangkan enkripsi.
- Upload dibuffer di memori (limit 1 GB per file).
