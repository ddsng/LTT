# Little Things Together: Elaria Prototype

Petualangan co-op isometric untuk dua orang di browser. Ini prototype pertama dari GDD v1.0 (bagian 33): Greenfield Village, sebagian Whispering Forest, satu jenis monster, satu NPC, dan satu quest.

## Menjalankan

Butuh Node.js 22 atau lebih baru.

```bash
npm install
```

```bash
npm run dev
```

Buka http://localhost:5173, pilih **Buat dunia baru**, lalu bagikan kode 5 huruf atau tautannya.

| Cara bermain berdua | Langkah |
|---|---|
| Satu komputer | Buka tautan room di jendela kedua |
| Satu Wi-Fi | Buka `http://<IP-komputer>:5173`, lalu buat dunia dari alamat itu supaya tautannya bisa dipakai teman |
| Lewat internet | Lihat di bawah |
| Sendirian, untuk uji coba | `npm run companion -- KODE` memasukkan bot bernama Bima |

### Lewat internet

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/ddsng/LTT)

Tombol ini memakai `render.yaml`: satu layanan gratis di Singapura yang melayani halaman dan WebSocket sekaligus. Setiap push ke `main` di-deploy ulang otomatis kalau layanan terhubung ke repo ini.

- Paket gratis tidur setelah 15 menit tanpa pemain, dan butuh sekitar satu menit untuk bangun.
- Dunia disimpan di memori, jadi progres hilang saat server tidur, dimulai ulang, atau di-deploy ulang.
- Pakai satu instance saja.

Untuk host Node lain, jalankan `npm run build` lalu `npm start`. `PORT` dibaca dari environment.

## Kontrol

| Input | Fungsi |
|---|---|
| WASD / panah | Bergerak |
| Klik kiri (tahan) | Menyerang ke arah mouse |
| Q | Semburan Lumen, serangan melingkar |
| E | Embun Pemulih, memulihkan kedua pemain |
| Spasi | Menghindar, kebal sesaat |
| F | Interaksi, lanjut dialog, membantu teman berdiri |
| I / Tab | Tas / karakter dan quest |
| F3 | Panel debug: FPS, ping, koreksi prediksi |

## Tes

```bash
npm test
```

Sekitar 40 detik. Dua bot menamatkan quest lewat server sungguhan. Tes lainnya memeriksa collision, kecurangan, putus koneksi, dan prediksi pada ping sekitar 135 ms. `npm run typecheck` memeriksa ketiga paket.

Detail teknis dan penyimpangan dari GDD ada di [docs/TECHNICAL_SPEC.md](docs/TECHNICAL_SPEC.md).
