# KasirApp (Tauri Desktop)

Aplikasi kasir (POS) desktop ringan berbasis **Tauri v2 (Rust) + HTML/CSS/JS**.

Repo ini juga siap dibuka di **GitHub Codespaces** (Ubuntu, 4 GB RAM) untuk build `.deb`.

## Fitur
- **Dashboard**: ringkasan penjualan hari ini, jumlah transaksi, total produk, omzet, transaksi terbaru
- **Kasir (POS)**: pilih produk, cari & filter kategori, keranjang, diskon, pajak, metode bayar (Tunai/QRIS/Transfer), hitung kembalian
- **Manajemen Produk**: tambah/edit/hapus produk, SKU, kategori, harga, stok
- **Riwayat Transaksi**: daftar transaksi, filter tanggal/pencarian, detail struk
- **Struk**: tampilan struk dan cetak (print)
- **Penyimpanan lokal**: data tersimpan di `localStorage` (offline, tanpa backend)

## Struktur Project
```text
.
├── .devcontainer/          # Konfigurasi Codespaces (Ubuntu 4GB + deps Tauri)
├── src/                    # Frontend (HTML/CSS/JS)
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── src-tauri/              # Backend Tauri (Rust)
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   ├── build.rs
│   ├── icons/
│   └── src/
│       ├── main.rs
│       └── lib.rs
└── README.md
```

## Build di GitHub Codespaces / Ubuntu

### 1) Buka Codespace
- Repo → **Code** → **Codespaces** → **Create codespace on main**
- Devcontainer akan menyiapkan Rust + dependensi Tauri (lihat `.devcontainer/setup.sh`)

### 2) Install dependensi sistem (jika belum otomatis)
```bash
bash .devcontainer/setup.sh
```

### 3) Install Tauri CLI (jika belum)
```bash
cargo install tauri-cli --version '^2.0.0' --locked
```

### 4) Build aplikasi desktop (.deb / bundle Linux)
```bash
cargo tauri build
```

Hasil build biasanya ada di:
- `src-tauri/target/release/bundle/deb/*.deb`
- `src-tauri/target/release/bundle/appimage/*.AppImage` (jika tersedia)

### Menjalankan mode dev (butuh display/gui forwarding)
```bash
cargo tauri dev
```
> Di Codespaces (headless) mode `dev` GUI biasanya tidak tampil. Gunakan `cargo tauri build` untuk menghasilkan paket `.deb`.

## Spesifikasi Codespace
- OS: Ubuntu 24.04 (devcontainer base)
- RAM minimum: 4 GB (`hostRequirements.memory = 4gb`)
- CPU: 2 core
- Storage: 32 GB
