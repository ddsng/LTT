# Template karakter

Buka file `.ora` di Krita, atau pakai PNG di folder `png/` sebagai lapisan di aplikasi lain.

## Lapisan (atas ke bawah)
| Lapisan | Kegunaan |
|---|---|
| PANDUAN | Kotak frame, titik kaki (merah), garis tinggi kepala (biru) |
| MASK | Awalnya tersembunyi. Warna rata tanpa anti-alias: `#FF0000` pakaian, `#00FF00` rambut, `#0000FF` kulit |
| GARIS, WARNA | Melukis di sini. Pakaian, rambut, dan kulit dalam abu-abu terang |
| Pose lama | Untuk dijiplak |
| Latar | Warna rumput, supaya kontras terlihat |

## Aturan
- Titik kaki selalu di x = 128, y = 216 dalam tiap kotak 256 x 256. Untuk `dead`, tengah badan yang berada di titik itu.
- Gambar tidak boleh melewati garis putus-putus merah.
- Jangan mengubah ukuran kanvas.
- Jangan menggambar bayangan di tanah atau efek tebasan.
- Nenek Maren (`maren_idle`, `maren_potret`) berwarna penuh, tanpa mask.

## Ekspor
1. Tampilkan hanya GARIS dan WARNA, ekspor sebagai `walk.png` (sesuai nama template).
2. Tampilkan hanya MASK, ekspor sebagai `walk_mask.png`.
3. PNG transparan, sRGB, 8-bit. Simpan ke folder `hasil/`.

Mulai dari `depan.ora`: satu frame, lengkap dengan contoh gambar utama dan mask.

## Monster
| Template | Kanvas | Titik kaki | Isi |
|---|---|---|---|
| `slime.ora` | 256 x 256 | x = 128, y = 216 | Badan tanpa wajah |
| `penjaga_lumut.ora` | 384 x 384 | x = 192, y = 324 | Badan tanpa wajah |
| `wajah_monster.ora` | 768 x 160 | tengah tiap kotak 256 x 160 | Wajah tenang, marah, kesakitan |

- Satu gambar per file, menghadap depan, berwarna penuh, tanpa mask.
- Bagian bawah badan boleh sedikit melewati garis kaki, seperti gambar lama.
- Biarkan area wajah (kotak ungu) polos. Wajah ditempel dan digeser oleh game.
- Saat ekspor, tampilkan hanya GARIS dan WARNA.
