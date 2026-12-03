-- Dua produk contoh video katalog. Aman dijalankan ulang: ID yang sudah ada tidak digandakan.
UPDATE kasir_kv
SET value = json_set(
  value,
  '$.barang', json_insert(
    json_extract(value, '$.barang'), '$[#]',
    json_object(
      'id', 'contoh_barang_9',
      'nama', 'CONTOH 9 - Inspirasi Produk Rumah Tangga Miyako',
      'namaPublik', 'CONTOH 9 - Inspirasi Produk Rumah Tangga Miyako',
      'deskripsiPublik', 'Contoh tampilan video produk. Tanyakan model, ketersediaan, dan harga melalui WhatsApp.',
      'merek', 'MIYAKO', 'tipe', 'Video Produk', 'satuan', 'pcs',
      'gambar', 'https://i.ytimg.com/vi/2zrycieupEA/hqdefault.jpg',
      'gambarKatalog', json_array('https://i.ytimg.com/vi/2zrycieupEA/hqdefault.jpg'),
      'videoKatalog', 'https://www.youtube.com/watch?v=2zrycieupEA',
      'publik', json('true'), 'unggulan', json('false'), 'statusBarang', 'aktif',
      'stokDiperiksa', json('false'), 'stok', 0, 'stokMinimum', 5,
      'katalogStokMode', 'konfirmasi', 'hargaPublikMode', 'tanya',
      'hargaPublik', 0, 'hargaJual', 0, 'hargaBeli', 0
    )
  ),
  '$.versi', COALESCE(json_extract(value, '$.versi'), 0) + 1
)
WHERE key = 'toko'
  AND NOT EXISTS (
    SELECT 1 FROM json_each(json_extract(value, '$.barang')) AS e
    WHERE json_extract(e.value, '$.id') = 'contoh_barang_9'
  );

UPDATE kasir_kv
SET value = json_set(
  value,
  '$.barang', json_insert(
    json_extract(value, '$.barang'), '$[#]',
    json_object(
      'id', 'contoh_barang_10',
      'nama', 'CONTOH 10 - Kipas Modern Miyako',
      'namaPublik', 'CONTOH 10 - Kipas Modern Miyako',
      'deskripsiPublik', 'Contoh video kipas rumah tangga modern. Tanyakan varian, stok, dan harga terbaik melalui WhatsApp.',
      'merek', 'MIYAKO', 'tipe', 'Kipas Modern', 'satuan', 'pcs',
      'gambar', 'https://i.ytimg.com/vi/4_aUFyUwQ8A/hqdefault.jpg',
      'gambarKatalog', json_array('https://i.ytimg.com/vi/4_aUFyUwQ8A/hqdefault.jpg'),
      'videoKatalog', 'https://www.youtube.com/watch?v=4_aUFyUwQ8A',
      'publik', json('true'), 'unggulan', json('false'), 'statusBarang', 'aktif',
      'stokDiperiksa', json('false'), 'stok', 0, 'stokMinimum', 5,
      'katalogStokMode', 'konfirmasi', 'hargaPublikMode', 'tanya',
      'hargaPublik', 0, 'hargaJual', 0, 'hargaBeli', 0
    )
  ),
  '$.versi', COALESCE(json_extract(value, '$.versi'), 0) + 1
)
WHERE key = 'toko'
  AND NOT EXISTS (
    SELECT 1 FROM json_each(json_extract(value, '$.barang')) AS e
    WHERE json_extract(e.value, '$.id') = 'contoh_barang_10'
  );
