# Spesifikasi teknis: kondisi yang sudah dibangun

## Letak kode

| Bagian | Isi |
|---|---|
| `shared/src/constants` | Semua angka balancing |
| `shared/src/world/map.ts` | Tata letak dunia, spawn, dan collider |
| `shared/src/world/movement.ts` | Satu langkah gerak pemain; dipakai klien **dan** server |
| `shared/src/world/quest.ts` | Tahap quest, dialog, dan hadiah |
| `server/src/rooms/GameRoom.ts` | Siklus hidup room, tick 20 Hz, reconnect |
| `server/src/systems` | Movement, Combat, EnemyAI, Quest |
| `client/src/systems/PredictionSystem.ts` | Prediksi dan rekonsiliasi |
| `client/src/art` | Benda dunia dilukis lewat kode saat muat, tanah dilukis saat build (`npm run ground`); `sprites.ts` memuat karakter lukisan tangan dan mengganti warnanya |
| `art-source` | Gambar asli karakter dan monster dari pemilik proyek |
| `client/src/scenes/WorldScene.ts` | Dunia, input, dan sinkronisasi tampilan |

## Jaringan

- Klien mensimulasikan gerak 60 langkah per detik dan mengirimnya dalam paket 20 kali per detik. Yang dikirim adalah arah, bukan posisi.
- Server menjalankan fungsi langkah yang sama dan membalas nomor input terakhir. Klien mengulang input yang belum dibalas dari posisi server.
- Server hanya memproses langkah sebanyak waktu nyata yang berlalu, sehingga input berlebih tidak mempercepat pemain.
- Partner dan musuh ditampilkan sekitar 105 ms di belakang server dengan interpolasi.
- Damage, cooldown, jangkauan, hadiah, dan quest diputuskan server.
- Pemain yang terputus ditahan 60 detik (5 menit kalau sendirian di dunianya), kebal, dan dapat melanjutkan setelah reload. Selama itu kursinya tetap terisi.
- Jam simulasi diukur dengan `performance.now()`. `clock.deltaTime` Colyseus tidak boleh dipakai bersama `broadcastPatch()` manual karena nilainya jauh lebih kecil dari waktu nyata.

## Menambah konten

- **Karakter dan monster:** ganti file di `art-source/` dengan nama dan susunan yang sama, lalu jalankan `npm run art`. Skrip `client/tools/build-art.mjs` menyamakan tinggi dan titik kaki, membuat peta warna, dan menghapus bayangan tanah. Peta warna mengandalkan rambut cokelat, baju terakota, dan jubah cokelat muda; kalau warna aslinya berubah, sesuaikan `classify()`.
- **Tanah:** jalankan `npm run ground` setiap kali `map.ts` atau `art/ground.ts` berubah. Kalau lupa, gambar jalan dan sungai tidak cocok dengan collision.
- **Benda dunia:** tambah gambar di `art/props.ts`, letakkan di `placeProps()`, dan beri collider di `PROP_COLLIDERS`.
- **Musuh:** tambah entri di `ENEMY`, tekstur dengan nama yang sama, dan titik di `ENEMY_SPAWNS`. Pola serangan baru ditulis di `EnemyAISystem.ts`.
- Jalankan tes setelah mengubah map: tes memastikan semua objek tetap bisa dicapai.

## Penyimpangan dari GDD

| GDD | Prototype | Alasan |
|---|---|---|
| Map dari Tiled | Tata letak di `map.ts`, tanah dilukis menerus | Collision dan prediksi berbagi satu sumber, dan tanah tidak tampak berulang |
| Aset dari Krita | Karakter dan monster dari `art-source/`, dunia dilukis lewat kode | Dapat diganti per tekstur |
| Pilihan gaya rambut | Disembunyikan dari menu | Gambar baru hanya punya satu gaya rambut |
| Pilihan kelas | Satu gaya bertarung pedang dengan dua skill | "Banyak kelas" di luar lingkup §16 |
| PostgreSQL | Belum ada; progres hilang saat room kosong | Ditunda sesuai §26 |
| Audio | Belum ada | Opsional sesuai §14 |

Tambahan di luar GDD: pemain yang kelelahan bisa dibantu berdiri oleh partner, atau bangun di desa setelah 8 detik.

## Lisensi

Phaser, Colyseus, Vite, Express, dan tsx: MIT. TypeScript: Apache-2.0. Font Gabriela dan Andika (paket Fontsource): SIL OFL 1.1. `@napi-rs/canvas` (hanya untuk mengolah gambar): MIT.

Gambar di `art-source/` diberikan oleh pemilik proyek pada 26 Desember 2026. Pembuat dan lisensinya belum dicatat; lengkapi di sini sebelum game dirilis. Gambar dunia lainnya dilukis lewat kode. Tidak ada audio pihak ketiga.
