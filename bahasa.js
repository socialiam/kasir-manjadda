/* ============================================================
   BAHASA ANTARMUKA
   Indonesia tetap menjadi bahasa awal. Pilihan hanya tersimpan di
   perangkat/browser dan tidak pernah masuk ke data toko.
   ============================================================ */
'use strict';

(() => {
  const KUNCI = 'kasirToko.bahasa';
  const EN = new Map(Object.entries({
    'Kembali ke beranda': 'Back to home',
    'Beranda': 'Home',
    'Pilih bahasa': 'Choose language',
    'Petugas': 'Staff',
    'Kunci Kasir': 'Lock Register',
    'Instal': 'Install',
    'Masukkan PIN Anda': 'Enter your PIN',
    'Lupa PIN?': 'Forgot PIN?',
    'Siapa yang jaga toko hari ini?': 'Who is managing the store today?',
    'JUAL BARANG': 'SELL ITEMS',
    'Layani pembeli, hitung kembalian': 'Serve customers and calculate change',
    'DAFTAR BARANG': 'ITEM LIST',
    'Nama, harga, stok, gambar': 'Names, prices, stock and images',
    'CARI BARANG': 'FIND ITEMS',
    'Stok, harga, merek, dan ukuran': 'Stock, prices, brands and sizes',
    'BARANG MASUK': 'STOCK IN',
    'Kiriman pemasok, tambah stok': 'Supplier deliveries and stock additions',
    'BARANG KELUAR': 'STOCK OUT',
    'Rusak, dipakai, hilang, atau retur': 'Damaged, used, lost or returned',
    'LAPORAN': 'REPORTS',
    'Omzet, untung, barang terlaris': 'Revenue, profit and best sellers',
    'TUTUP KASIR': 'CLOSE REGISTER',
    'Hitung uang laci, cari selisih': 'Count the drawer and find differences',
    'BUKU CATATAN': 'ACTIVITY LOG',
    'Siapa mengubah apa dan kapan': 'Who changed what and when',
    'PENGATURAN': 'SETTINGS',
    'Toko, petugas, cadangan data': 'Store, staff and data backups',
    'Jual Barang': 'Sell Items',
    'Transaksi Kasir': 'Register Transaction',
    'Area internal — pilih barang untuk dimasukkan ke nota penjualan.': 'Internal area — select items to add to the sales receipt.',
    'Kasir Internal Bapak Kamal': 'Mr Kamal Internal Register',
    'Bagian ini bukan katalog pembeli. Gunakan untuk melayani transaksi langsung di toko.': 'This is not the customer catalog. Use it to handle in-store transactions.',
    'Ditahan': 'Held',
    'Keranjang': 'Cart',
    'Keranjang masih kosong.\nPilih barang di sebelah untuk menambah.': 'Your cart is empty.\nSelect an item to add it.',
    'Subtotal': 'Subtotal',
    'Diskon': 'Discount',
    'TOTAL': 'TOTAL',
    'Uang diterima': 'Cash received',
    'KEMBALIAN': 'CHANGE',
    'SELESAI & CETAK': 'COMPLETE & PRINT',
    'Lihat & Bayar': 'View & Pay',
    'Daftar Barang': 'Item List',
    'Isi Cepat Banyak Barang': 'Bulk Add Items',
    'Unduh Daftar': 'Download List',
    'Tambah Barang': 'Add Item',
    'Urutkan': 'Sort',
    'Semua': 'All',
    'Stok menipis': 'Low stock',
    'Stok habis': 'Out of stock',
    'Belum ada harga': 'No price',
    'Barang Masuk': 'Stock In',
    'Barang Keluar': 'Stock Out',
    'Jumlah keluar': 'Quantity out',
    'Alasan': 'Reason',
    'Rusak / pecah': 'Damaged / broken',
    'Dipakai sendiri': 'Used internally',
    'Hilang': 'Lost',
    'Retur ke pemasok': 'Returned to supplier',
    'Koreksi hasil hitung': 'Stock count correction',
    'Lainnya': 'Other',
    'Catat Barang Keluar': 'Save Stock Out',
    'Riwayat Barang Keluar': 'Stock Out History',
    'Barang': 'Item',
    'Jumlah masuk': 'Quantity received',
    'Supplier': 'Supplier',
    'Nama barang': 'Item name',
    'Merek': 'Brand',
    'Tipe / Ukuran': 'Type / Size',
    'Satuan': 'Unit',
    'Warna': 'Color',
    'Lokasi barang': 'Item location',
    'Nama lain / kata panggilan': 'Other names / search words',
    'Riwayat barang': 'Item history',
    'Barang masuk': 'Stock in',
    'Terjual': 'Sold',
    'Lihat detail barang': 'View item details',
    '+ Barang Masuk': '+ Stock In',
    '− Barang Keluar': '− Stock Out',
    'Persediaan toko': 'Store inventory',
    'Alur utama untuk mencari dan memperbarui stok': 'Main flow for finding and updating stock',
    'HITUNG STOK': 'COUNT STOCK',
    'Hitung barang yang ada, perbaiki jumlahnya': 'Count available items and correct quantities',
    'Penjualan & administrasi': 'Sales & administration',
    'Transaksi, laporan, catatan, dan pengaturan': 'Transactions, reports, notes and settings',
    'Hitung Stok': 'Count Stock',
    'Hitung barang di toko': 'Count items in the shop',
    'Pilih barang, hitung yang benar-benar ada di toko, lalu simpan. Jumlah di aplikasi akan diperbaiki otomatis.': 'Select an item, count what is actually in the shop, then save. The quantity in the app will be corrected automatically.',
    'Cari dan pilih barang': 'Find and select an item',
    'Stok di aplikasi': 'Recorded stock',
    'Jumlah yang ada di toko': 'Quantity in the shop',
    'Stok di aplikasi:': 'Stock in the app:',
    'Masukkan jumlah yang ada di toko.': 'Enter the quantity currently in the shop.',
    'Isi jumlah yang ada di toko.': 'Enter the quantity currently in the shop.',
    'Simpan Hasil Hitung': 'Save Stock Count',
    'Yang perlu dihitung lebih dulu': 'Items to count first',
    'Terpisah dari data internal': 'Separate from internal data',
    'Etalase untuk pembeli': 'Customer showcase',
    'Pilih barang yang boleh dilihat publik. Pembeli bertanya dan menyepakati harga lewat WhatsApp.': 'Choose which items the public may see. Customers ask and agree on prices through WhatsApp.',
    'Atur Katalog': 'Manage Catalog',
    'Lihat sebagai Pembeli': 'View as Customer',
    'Atur Katalog Publik': 'Manage Public Catalog',
    'Hanya barang yang Anda tampilkan di sini yang dapat dilihat pembeli.': 'Customers can only see items you publish here.',
    'Semua barang': 'All items',
    'Belum dipajang': 'Not displayed',
    'Sudah dipajang': 'Displayed',
    'Stok tersedia': 'In stock',
    'Tampilkan hasil pencarian': 'Display search results',
    'Sembunyikan hasil pencarian': 'Hide search results',
    'Tombol di atas hanya memengaruhi barang yang sedang terlihat dalam hasil pencarian. Harga modal, supplier, jumlah stok, transaksi, dan laporan tidak pernah ditampilkan kepada publik.': 'The buttons above only affect items visible in the current search. Cost prices, suppliers, exact stock, transactions, and reports are never shown publicly.',
    'Barang Aktif': 'Active Items',
    'Belum Dihitung': 'Not Counted',
    'Penjualan Hari Ini': "Today's Sales",
    'Status barang': 'Item status',
    'Aktif dijual': 'Active',
    'Tidak dijual lagi': 'Discontinued',
    'Pajangan publik': 'Public Display',
    'Tampilkan barang ini di katalog publik': 'Show this item in the public catalog',
    'Nama untuk pembeli': 'Customer-facing name',
    'Keterangan singkat': 'Short description',
    'Harga yang ditampilkan': 'Displayed price',
    'Tampilkan harga': 'Show price',
    'Mulai dari': 'Starting from',
    'Tanyakan harga': 'Ask for price',
    'Harga publik': 'Public price',
    'WhatsApp katalog': 'Catalog WhatsApp',
    'Katalog Publik': 'Public Catalog',
    'Lihat Katalog Publik': 'View Public Catalog',
    'Simpan Barang Masuk': 'Save Stock In',
    'Laporan': 'Reports',
    'Hari ini': 'Today',
    'Minggu ini': 'This week',
    'Bulan ini': 'This month',
    'Omzet': 'Revenue',
    'Untung': 'Profit',
    'Transaksi': 'Transactions',
    'Tutup Kasir': 'Close Register',
    'Buku Catatan': 'Activity Log',
    'Pengaturan': 'Settings',
    'Data Bersama': 'Shared Data',
    'Cadangan Data': 'Data Backup',
    'Unduh Cadangan': 'Download Backup',
    'Pulihkan Cadangan': 'Restore Backup',
    'Mulai dari Nol': 'Start Fresh',
    'Ulangi Panduan Awal': 'Restart Setup Guide',
    'Hapus Semua Barang': 'Delete All Items',
    'Hapus Semua Data': 'Delete All Data',
    'Batal': 'Cancel',
    'Simpan': 'Save',
    'Tutup': 'Close',
    'Hapus': 'Delete',
    'Ubah': 'Edit',
    'Cetak': 'Print',
    'Cari': 'Search',
    'Nama': 'Name',
    'Harga': 'Price',
    'Stok': 'Stock',
    'Jumlah': 'Quantity',
    'Catatan': 'Notes',
    'Memuat aplikasi': 'Loading application',
    'Memuat kasir...': 'Loading register...',
    'Pemilik': 'Owner',
    'Tersimpan aman': 'Saved securely',
    'Menyimpan...': 'Saving...',
    'Tersimpan di perangkat': 'Saved on this device',
    'Penyimpanan data': 'Data storage',
    'Penyimpanan perangkat': 'Device storage',
    'Belum ada penjualan hari ini.': 'No sales yet today.',
    'OMZET HARI INI': "TODAY'S REVENUE",
    'UNTUNG HARI INI': "TODAY'S PROFIT",
    'TRANSAKSI HARI INI': "TODAY'S TRANSACTIONS",
    'STOK MENIPIS': 'LOW STOCK',
    'Tambah Stok': 'Add Stock',
    'Harga modal baru': 'New cost price',
    'Catatan Barang Masuk': 'Stock Receipt History',
    'Waktu': 'Time',
    'Harga Modal': 'Cost Price',
    'Kemarin': 'Yesterday',
    '7 hari terakhir': 'Last 7 days',
    'Dari': 'From',
    'Sampai': 'To',
    'Terapkan': 'Apply',
    'Barang Terlaris': 'Best-Selling Items',
    'Penjualan per Petugas': 'Sales by Staff',
    'Riwayat Transaksi': 'Transaction History',
    'Unduh Excel/CSV': 'Download Excel/CSV',
    'Catatan Sistem': 'System Total',
    'Uang Dihitung': 'Counted Cash',
    'Selisih': 'Difference',
    'Keterangan': 'Description',
    'Catat Tutup Kasir': 'Save Register Close',
    'Barang & Harga': 'Items & Prices',
    'Nota Dibatalkan': 'Cancelled Receipts',
    'Petugas & Sistem': 'Staff & System',
    'Nama toko': 'Store name',
    'Jenis usaha': 'Business type',
    'Nomor telepon': 'Phone number',
    'Alamat': 'Address',
    'Kalimat penutup struk': 'Receipt footer',
    'Ganti Terang / Gelap': 'Switch Light / Dark',
    'Penyimpanan': 'Storage',
    'Rapikan Sekarang': 'Clean Up Now',
    'Keamanan PIN': 'PIN Security',
    'Cadangan Otomatis': 'Automatic Backup',
    'Berjalan sendiri': 'Runs automatically',
    'Penting': 'Important',
    'Mulai dari Awal': 'Start Over',
    'Aksi': 'Actions',
    'Kode': 'Code',
    'Harga Jual': 'Selling Price',
    'Harga Modal': 'Cost Price',
    'Satuan': 'Unit',
    'Merek': 'Brand',
    'Tipe / Ukuran': 'Type / Size',
    'Semua data tersimpan': 'All data saved',
    'Memeriksa...': 'Checking...',
    'Belum ada catatan barang masuk.': 'No stock receipts yet.',
    'Tidak ada transaksi pada rentang tanggal ini.': 'No transactions in this date range.',
    'Belum ada riwayat tutup kasir.': 'No register closing history yet.',
    'Belum ada catatan pada saringan ini.': 'No activity matches this filter.'
  }));

  const PLACEHOLDER = {
    'Ketik nama atau pindai barcode, lalu Enter': 'Type a name or scan a barcode, then press Enter',
    'Cari nama atau kode barang...': 'Search item name or code...',
    'Contoh: dari Toko Grosir Jaya': 'Example: from Jaya Wholesale Store',
    'Contoh: 2 piring pecah saat dipindahkan': 'Example: 2 plates broke while being moved',
    'Cari catatan...': 'Search activity...'
  };

  let bahasa = localStorage.getItem(KUNCI) === 'en' ? 'en' : 'id';
  const asli = new WeakMap();
  const atributAsli = new WeakMap();
  let menerapkan = false;

  function terjemahkanTeks(node) {
    if (node.nodeType !== Node.TEXT_NODE || !node.parentElement) return;
    if (node.parentElement.closest('script,style,#area-cetak')) return;
    if (!asli.has(node)) asli.set(node, node.nodeValue);
    const sumber = asli.get(node);
    if (bahasa === 'id') { node.nodeValue = sumber; return; }
    const bersih = sumber.trim();
    const hasil = EN.get(bersih);
    if (hasil) node.nodeValue = sumber.replace(bersih, hasil);
  }

  function terjemahkanAtribut(el) {
    if (!atributAsli.has(el)) atributAsli.set(el, {
      placeholder: el.getAttribute('placeholder'),
      title: el.getAttribute('title'),
      aria: el.getAttribute('aria-label')
    });
    const a = atributAsli.get(el);
    for (const [nama, nilai] of Object.entries(a)) {
      const attr = nama === 'aria' ? 'aria-label' : nama;
      if (nilai === null) continue;
      el.setAttribute(attr, bahasa === 'en' ? (PLACEHOLDER[nilai] || EN.get(nilai) || nilai) : nilai);
    }
  }

  function terjemahkanElemen(el) {
    if (!(el instanceof Element)) return;
    terjemahkanAtribut(el);
    el.childNodes.forEach(terjemahkanTeks);
    el.querySelectorAll('*').forEach(x => {
      terjemahkanAtribut(x);
      x.childNodes.forEach(terjemahkanTeks);
    });
  }

  function terapkan() {
    menerapkan = true;
    document.documentElement.lang = bahasa;
    document.title = bahasa === 'en' ? 'Man Jadda Wajada Kubu Point of Sale' : 'Kasir Toko Man Jadda Wajada Kubu';
    terjemahkanElemen(document.body);
    document.querySelectorAll('[data-bahasa]').forEach(btn => {
      const aktif = btn.dataset.bahasa === bahasa;
      btn.classList.toggle('aktif', aktif);
      btn.setAttribute('aria-pressed', String(aktif));
    });
    menerapkan = false;
  }

  document.querySelectorAll('[data-bahasa]').forEach(btn => {
    btn.addEventListener('click', () => {
      bahasa = btn.dataset.bahasa;
      localStorage.setItem(KUNCI, bahasa);
      terapkan();
    });
  });

  new MutationObserver(perubahan => {
    if (menerapkan) return;
    menerapkan = true;
    perubahan.forEach(p => {
      p.addedNodes.forEach(n => {
        if (n.nodeType === Node.TEXT_NODE) terjemahkanTeks(n);
        else if (n.nodeType === Node.ELEMENT_NODE) terjemahkanElemen(n);
      });
    });
    menerapkan = false;
  }).observe(document.body, { childList: true, subtree: true });

  terapkan();
})();
