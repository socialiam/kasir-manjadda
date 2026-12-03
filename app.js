/* ============================================================
   KASIR TOKO - seluruh logika aplikasi
   JavaScript murni, tanpa kerangka kerja apa pun.

   Susunan berkas ini:
     1. Alat bantu umum (uang, tanggal, pesan, modal)
     2. Data dan penyimpanan
     3. Perpindahan layar
     4. Layar masuk dan beranda
     5. Layar jual + struk
     6. Layar daftar barang
     7. Layar barang masuk
     8. Layar laporan
     9. Layar pengaturan
    10. Penyalaan pertama
   ============================================================ */
'use strict';

/* ========== 1. ALAT BANTU UMUM ========== */

const $  = (pemilih, induk = document) => induk.querySelector(pemilih);
const $$ = (pemilih, induk = document) => Array.from(induk.querySelectorAll(pemilih));

const pemformatAngka = new Intl.NumberFormat('id-ID');
const angka  = n => pemformatAngka.format(Math.round(Number(n) || 0));
const rupiah = n => 'Rp ' + angka(n);
const idBaru = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Nama toko yang aman dipakai sebagai nama berkas unduhan. */
const slugToko = () => (db.toko?.nama || 'toko').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'toko';

/** Mengamankan teks dari pengguna sebelum dimasukkan ke HTML. */
const aman = teks => String(teks ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Angka bulat dari sebuah kotak isian, apa pun format tampilannya. */
const nilaiAngka = el => parseInt(String(el?.value ?? '').replace(/\D/g, ''), 10) || 0;
const isiUang    = (el, nilai) => { el.value = nilai ? angka(nilai) : ''; };

/** yyyy-mm-dd menurut waktu setempat, bukan UTC. */
function kunciTanggal(tgl = new Date()) {
  const d = new Date(tgl);
  const dua = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;
}
const tanggalPanjang = tgl => new Date(tgl).toLocaleDateString('id-ID',
  { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const waktuSingkat = tgl => new Date(tgl).toLocaleString('id-ID',
  { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Pesan melayang di pojok kanan bawah. */
function pesan(teks, jenis = 'info', lama = 2800) {
  const el = document.createElement('div');
  el.className = 'toast toast-' + jenis;
  el.textContent = teks;
  $('#tumpukan-pesan').appendChild(el);
  setTimeout(() => { el.classList.add('pergi'); setTimeout(() => el.remove(), 300); }, lama);
}

/** Jendela kecil serbaguna: dipakai untuk formulir, tanya-jawab, dan struk. */
function bukaModal({ judul, isi, aksi = [] }) {
  $('#modal-judul').textContent = judul;
  $('#modal-isi').innerHTML = isi;
  const kotakAksi = $('#modal-aksi');
  kotakAksi.innerHTML = '';
  aksi.forEach(a => {
    const b = document.createElement('button');
    b.className = 'tombol ' + (a.kelas || 'tombol-netral');
    b.textContent = a.label;
    b.onclick = a.saatKlik;
    kotakAksi.appendChild(b);
  });
  $('#latar-modal').classList.remove('tersembunyi');
  const fokus = $('#modal-isi input, #modal-isi select');
  if (fokus) setTimeout(() => fokus.focus(), 60);
}
function tutupModal() {
  $('#latar-modal').classList.add('tersembunyi');
  $('#modal-isi').innerHTML = '';
  $('#modal-aksi').innerHTML = '';
}

/* Tombol instalasi hanya muncul ketika benar-benar berguna. Chrome/Edge
   menyediakan dialog pemasangan sendiri; Safari iPhone memerlukan petunjuk
   Tambahkan ke Layar Utama. Saat aplikasi sudah terpasang tombol menghilang. */
let permintaanInstalAplikasi = null;
const aplikasiSudahTerpasang = () => window.matchMedia('(display-mode: standalone)').matches
  || window.navigator.standalone === true;
const perangkatIOS = () => /iPad|iPhone|iPod/i.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function perbaruiTombolInstal() {
  $$('[data-install-app]').forEach(tombol => {
    tombol.hidden = aplikasiSudahTerpasang();
    tombol.classList.toggle('siap-instal', Boolean(permintaanInstalAplikasi));
  });
}

async function pasangAplikasi() {
  if (aplikasiSudahTerpasang()) {
    perbaruiTombolInstal();
    pesan('Aplikasi sudah terpasang di perangkat ini.', 'info');
    return;
  }
  if (permintaanInstalAplikasi) {
    const permintaan = permintaanInstalAplikasi;
    permintaanInstalAplikasi = null;
    await permintaan.prompt();
    const pilihan = await permintaan.userChoice;
    perbaruiTombolInstal();
    if (pilihan.outcome === 'accepted') pesan('Aplikasi sedang dipasang.', 'sukses');
    return;
  }
  if (perangkatIOS()) {
    bukaModal({
      judul: 'Pasang aplikasi di iPhone',
      isi: `<div class="petunjuk-instal-ios">
        <span class="ikon-petunjuk-instal">&#8679;</span>
        <div><b>1. Ketuk tombol Bagikan di Safari</b><p class="lemah kecil">Tombol berbentuk kotak dengan panah ke atas.</p></div>
        <span class="ikon-petunjuk-instal">&#65291;</span>
        <div><b>2. Pilih “Tambahkan ke Layar Utama”</b><p class="lemah kecil">Lalu ketuk Tambah. Ikon kasir akan muncul seperti aplikasi biasa.</p></div>
      </div>`,
      aksi: [{ label: 'Mengerti', kelas: 'tombol-utama', saatKlik: tutupModal }]
    });
    return;
  }
  bukaModal({
    judul: 'Instal aplikasi Manjadda',
    isi: `<div class="petunjuk-instal-ios">
      <span class="ikon-petunjuk-instal">&#8681;</span>
      <div><b>Gunakan menu pemasangan browser</b>
      <p>Di Chrome atau Edge, buka menu <b>&#8942;</b>, lalu pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>. Jika pilihan belum muncul, muat ulang halaman satu kali.</p></div>
    </div>`,
    aksi: [{ label: 'Mengerti', kelas: 'tombol-utama', saatKlik: tutupModal }]
  });
}

window.addEventListener('beforeinstallprompt', peristiwa => {
  peristiwa.preventDefault();
  permintaanInstalAplikasi = peristiwa;
  perbaruiTombolInstal();
});
window.addEventListener('appinstalled', () => {
  permintaanInstalAplikasi = null;
  perbaruiTombolInstal();
  pesan('Aplikasi berhasil dipasang.', 'sukses');
});

/** Pertanyaan ya/tidak. Mengembalikan janji (Promise) berisi true atau false. */
function konfirmasi(judul, teks, labelYa = 'Ya, lanjutkan', bahaya = true) {
  return new Promise(selesai => {
    bukaModal({
      judul,
      isi: `<p>${teks}</p>`,
      aksi: [
        { label: 'Batal', kelas: 'tombol-netral', saatKlik: () => { tutupModal(); selesai(false); } },
        { label: labelYa, kelas: bahaya ? 'tombol-bahaya' : 'tombol-utama', saatKlik: () => { tutupModal(); selesai(true); } }
      ]
    });
  });
}

/** Mengunduh berkas apa pun tanpa server. */
function unduhBerkas(namaBerkas, isi, tipe) {
  const gumpalan = new Blob([isi], { type: tipe });
  const tautan = document.createElement('a');
  tautan.href = URL.createObjectURL(gumpalan);
  tautan.download = namaBerkas;
  document.body.appendChild(tautan);
  tautan.click();
  tautan.remove();
  setTimeout(() => URL.revokeObjectURL(tautan.href), 2000);
}


/* ========== 2. DATA DAN PENYIMPANAN ========== */

const KUNCI_SIMPAN = 'kasirToko.v1';

/* Tanggal pembaruan kode. Dipakai untuk memastikan halaman yang terbuka
   benar-benar yang terbaru: angkanya terlihat di layar Pengaturan paling bawah.
   Kalau angka di layar tidak sama dengan yang disebutkan, berarti browser masih
   memakai simpanan lama dan perlu dimuat ulang dengan Ctrl+Shift+R. */
const VERSI_APLIKASI = '3 Desember 2026 - pembaruan 54 (galeri dan video produk)';

/** Isi awal saat aplikasi pertama kali dibuka. Semua bisa diubah dari dalam aplikasi. */
function dataAwal() {
  const brg = (kode, nama, beli, jual, stok, satuan = 'pcs') =>
    /* Id-nya TETAP, diturunkan dari kodenya, bukan acak. Kalau acak, tiap
       perangkat baru melahirkan dua puluh barang contoh dengan id yang
       berbeda, dan penyatuan antar perangkat menyimpan semuanya -- dua
       perangkat jadi empat puluh barang. Dengan id yang sama, salinannya
       bertemu dan menyatu.

       Penandanya dipakai untuk aturan di awan.js: barang contoh buatan
       perangkat sendiri tidak boleh ikut disetorkan ke toko yang sudah
       berisi. */
    ({ id: 'contoh-' + kode, contoh: true, kode, nama, satuan,
       hargaBeli: beli, hargaJual: jual, stok, stokMinimum: 5, gambar: '' });
  return {
    versi: 1,
    toko: {
      nama: 'Toko Man Jadda Wajada Kubu', jenis: 'Toko Pecah Belah',
      alamat: 'Jln. Jend Sudirman, Pasar Pelita Kubu', telepon: '0813-7189-7171',
      whatsapp: '0813-7189-7171',
      facebook: 'https://facebook.com/tokopecahbelahkubu/',
      jamBuka: 'Setiap hari, 08.00–21.00', peta: '',
      catatanStruk: 'Terima kasih sudah berbelanja', tema: 'terang',
      urutBarang: 'nama-az'
    },
    /* Satu orang saja: pemiliknya. Karyawan sengaja tidak ada, supaya
       dasarnya mudah dipahami lebih dulu; menambahkannya nanti jauh lebih
       mudah daripada membongkar yang sudah terlanjur rumit.

       PIN tetap ada sebagai tahap terakhir setelah dua pemeriksaan identitas.
       Ketiga lapisan ini menjaga data ketika aplikasi dibuka dari perangkat lain. */
    petugas: [
      { id: idBaru(), nama: 'Bpk Kamal', peran: 'pemilik', pin: acakPin('123456'),
        panjangPin: 6, pinBawaan: true, gagalPin: 0, kunciSampai: 0 }
    ],
    /* Daftar awal: lima barang pertama diambil dari daftar WhatsApp toko,
       sisanya barang pecah belah yang umum. SEMUA HARGA DI SINI PERKIRAAN
       untuk keperluan uji coba; pemilik membetulkannya lewat Daftar Barang. */
    barang: [
      brg('B01', 'Lemari pakaian Plastik', 380000, 465000, 4),
      brg('B02', 'Lemari plastik TwinnPan', 420000, 520000, 3),
      brg('B03', 'Lemari Plastik BESTPLAST', 510000, 615000, 2),
      brg('B04', 'Rak piring Aluminium merek Master', 155000, 195000, 6),
      brg('B05', 'Rak susun plastik Panen', 210000, 265000, 5),
      brg('B06', 'Kuali besar', 45000, 65000, 8),
      brg('B07', 'Kompor 2 tungku', 110000, 145000, 4),
      brg('B08', 'Gelas kaca bening', 3500, 5000, 96),
      brg('B09', 'Piring makan melamin', 7000, 10000, 60),
      brg('B10', 'Mangkuk sayur melamin', 9000, 13000, 36),
      brg('B11', 'Sendok makan plastik', 800, 1500, 240),
      brg('B12', 'Baskom besar', 12000, 18000, 15),
      brg('B13', 'Baskom kecil', 5000, 8000, 24),
      brg('B14', 'Ember 20 liter', 22000, 32000, 18),
      brg('B15', 'Gayung plastik', 4000, 7000, 40),
      brg('B16', 'Galon kosong', 45000, 58000, 12),
      brg('B17', 'Sabut cuci piring', 300, 1000, 200),
      brg('B18', 'Sikat gosok lantai', 2500, 5000, 35),
      brg('B19', 'Sapu lidi', 3000, 6000, 28),
      brg('B20', 'Toples kue bulat', 11000, 16000, 24)
    ],
    transaksi: [],
    barangMasuk: [],
    barangKeluar: [],
    tertahan: [],     // keranjang yang ditahan sementara
    arsip: {},        // rekap bulanan dari nota yang sudah diringkas
    catatan: [],      // buku catatan: siapa mengubah apa, kapan
    tutupKasir: [],   // setoran akhir giliran
    nomorTerakhir: 0,
    terakhirCadangan: null
  };
}

/** Menambal bidang yang hilang, supaya cadangan versi lama tetap bisa dipakai. */
function lengkapi(data) {
  const awal = dataAwal();
  const hasil = Object.assign({}, awal, data);
  hasil.toko = Object.assign({}, awal.toko, data.toko || {});
  /* Nisan: id yang sengaja dibuang, beserta waktunya. Tanpa ini,
     penghapusan tidak pernah menular ke perangkat lain. */
  hasil.dihapus = { barang: {}, petugas: {}, ...(data.dihapus || {}) };

  /* Karyawan dibuang sekali jalan, dan nisannya ditinggalkan supaya
     penghapusan itu ikut menular ke perangkat lain. Yang disisakan adalah
     yang PERTAMA, yaitu akun pemilik, bukan yang kebetulan paling akhir. */
  if (hasil.petugas.length > 1) {
    const pemilik = hasil.petugas.find(p => p.peran === 'pemilik') || hasil.petugas[0];
    hasil.petugas.forEach(p => {
      if (p.id !== pemilik.id) hasil.dihapus.petugas[p.id] = new Date().toISOString();
    });
    hasil.petugas = [pemilik];
  }
  ['petugas', 'barang', 'transaksi', 'barangMasuk', 'barangKeluar', 'catatan', 'tutupKasir',
    'tertahan'].forEach(k => {
    if (!Array.isArray(hasil[k])) hasil[k] = [];
  });

  /* Toko online dibuang pada pembaruan 26. Sepuluh bidang di bawah ini ikut
     mati, tetapi data yang sudah tersimpan di browser pemilik masih
     membawanya. Dibersihkan sekali di sini, supaya cadangan yang diunduh
     dan hitungan penyimpanan tidak memuat sampah yang tidak dipakai. */
  ['katalogOtomatis', 'katalogTerbitPada', 'katalogJumlah', 'katalogSidik',
    'katalogLewatBerkas', 'kodeTerbit', 'wilayahAntar', 'catatanAntar',
    'slogan', 'bukaJam', 'tutupJam', 'hariLibur', 'promo',
    'petaTautan', 'sejakTahun'].forEach(mati => { delete hasil.toko[mati]; });
  if (!String(hasil.toko.facebook || '').trim()) {
    hasil.toko.facebook = 'https://facebook.com/tokopecahbelahkubu/';
  }
  if (!String(hasil.toko.jamBuka || '').trim()) {
    hasil.toko.jamBuka = 'Setiap hari, 08.00–21.00';
  }
  delete hasil.pelanggan;
  hasil.petugas.forEach(p => {
    p.id ??= idBaru();
    p.pin = p.pin || '';
    p.gagalPin ??= 0;
    p.kunciSampai ??= 0;
    p.panjangPin ??= 0;
    /* Catatan lama tidak punya penanda ini, jadi dihitung sekali saja dari
       sidik lamanya -- sesudah itu ia berdiri sendiri. */
    if (p.pinBawaan === undefined) p.pinBawaan = !!p.pin && p.pin === acakPin('123456');
    p.peran = 'pemilik';     // hanya ada satu peran sekarang
  });
  /* Dulu PIN hanya satu untuk seluruh toko. Sekarang melekat pada orangnya,
     jadi PIN lama itu dipindahkan ke akun pemilik, sekali saja. */
  if (hasil.toko.pinPemilik && !hasil.toko.pinDipindah) {
    hasil.petugas.forEach(p => {
      if (p.peran === 'pemilik' && !p.pin) p.pin = hasil.toko.pinPemilik;
    });
    hasil.toko.pinDipindah = true;
  }
  if (hasil.petugas.length && !hasil.petugas.some(p => p.peran === 'pemilik')) {
    hasil.petugas[0].peran = 'pemilik';   // harus selalu ada satu pemilik
  }
  hasil.barang.forEach(b => {
    b.id ??= idBaru();
    b.satuan ??= 'pcs';
    // Tiga tingkat pengenalan barang. Data lama hanya punya nama, dan itu
    // tetap sah: ia jadi barang bertingkat satu.
    b.merek ??= '';
    b.tipe ??= '';
    b.warna ??= '';
    b.lokasi ??= '';
    b.alias ??= '';
    /* Nol pada data Excel lama belum tentu berarti habis; sering kali artinya
       belum sempat dihitung. Hanya stok yang pernah dikonfirmasi yang boleh
       masuk daftar belanja. */
    b.stokDiperiksa ??= b.stok > 0;
    b.statusBarang ??= 'aktif';
    b.publik ??= false;
    b.namaPublik ??= '';
    b.deskripsiPublik ??= '';
    b.hargaPublikMode ??= 'harga';
    b.hargaPublik ??= 0;
    b.katalogStokMode ??= 'otomatis';
    b.supplier ??= '';               // dari mana harga modal yang berlaku sekarang
    b.riwayatModal ??= [];           // { tanggal, supplier, harga, asal }
    b.gambar ??= '';   // kosong berarti ikon ditebak dari nama barang
    b.gambarKatalog = (Array.isArray(b.gambarKatalog) ? b.gambarKatalog : [])
      .filter(x => /^(data:image\/|https?:\/\/)/i.test(String(x || ''))).slice(0, 4);
    b.videoKatalog = /^(data:video\/|https?:\/\/)/i.test(String(b.videoKatalog || ''))
      ? String(b.videoKatalog) : '';
    // Harga borongan dibuang pada pembaruan 27. Sisa bidangnya di data lama
    // dibersihkan supaya cadangan tidak membawa yang tidak dipakai lagi.
    delete b.grosirJumlah; delete b.grosirSatuan; delete b.grosirHarga;
    b.stokMinimum ??= 5;
    b.stok = Number(b.stok) || 0;
    b.hargaBeli = Number(b.hargaBeli) || 0;
    b.hargaJual = Number(b.hargaJual) || 0;
  });
  if (!hasil.arsip || typeof hasil.arsip !== 'object') hasil.arsip = {};
  hasil.nomorTerakhir = Number(hasil.nomorTerakhir) || 0;
  return hasil;
}

let perluPanduanAwal = false;   // benar hanya saat aplikasi dibuka pertama kali
let db = muatData();
let petugasSekarang = null;
let keranjang = [];

function muatData() {
  try {
    const teks = localStorage.getItem(KUNCI_SIMPAN);
    if (teks) return lengkapi(JSON.parse(teks));
  } catch (e) {
    console.error('Gagal membaca data tersimpan:', e);
  }
  const baru = dataAwal();
  perluPanduanAwal = true;
  simpanData(baru);
  return baru;
}

function simpanData(data = db) {
  try {
    localStorage.setItem(KUNCI_SIMPAN, JSON.stringify(data));
    return true;
  } catch (e) {
    pesan('Data GAGAL disimpan: ' + e.message, 'bahaya', 6000);
    return false;
  }
}

const cariBarang = id => db.barang.find(b => b.id === id);

/* ========== MENANDAI PERUBAHAN ==========
   Dipakai lapisan data bersama untuk menyusun kiriman: hanya yang bertanda
   yang dikirim, dan untuk barang hanya KOLOM yang bertanda.

   Kalau aplikasi dipakai tanpa data bersama, tanda ini cuma menumpang di
   dalam data dan tidak melakukan apa-apa. */

/** Menandai kolom mana saja dari satu barang yang baru saja berubah. */
function tandaiUbah(barang, ...kolom) {
  if (!barang) return;
  barang._ubah = barang._ubah || {};
  kolom.forEach(k => { barang._ubah[k] = 1; });
}

/** Menandai satu catatan baru pada daftar yang hanya pernah bertambah. */
const tandaiBaru = x => { if (x) x._baru = 1; return x; };

/** Barang yang baru lahir: seluruh kolomnya dianggap berubah, sebab server
    belum mengenal satu pun di antaranya. */
function tandaiSemua(barang) {
  barang._ubah = {};
  Object.keys(barang).forEach(k => { if (k !== 'id' && k[0] !== '_') barang._ubah[k] = 1; });
  return barang;
}

/** Menandai bahwa pengaturan toko atau nomor nota berubah. */
function tandaiMeta() { db._metaBerubah = 1; }

/** Menandai satu id sebagai sengaja dibuang, supaya ia tidak hidup lagi
    saat data perangkat ini disatukan dengan data perangkat lain. */
function tandaiDihapus(jenis, id) {
  db.dihapus = db.dihapus || { barang: {}, petugas: {} };
  db.dihapus[jenis] = db.dihapus[jenis] || {};
  db.dihapus[jenis][id] = new Date().toISOString();
}

/* ========== TIGA TINGKAT PENGENALAN BARANG ==========
   Berkas induk toko mengenali barang dari tiga kolom, bukan satu nama:

       NAMA PRODUK        MEREK      TIPE/UKURAN
       BASKOM STAINLESS   DALAM      24 CM

   Itu memang cara orang pecah belah berpikir, dan itu pula yang membuat
   memilih barang di depan pembeli jadi tiga ketukan pendek, bukan
   menggulir dua ribu baris yang awalnya sama semua.

   Merek dan tipe BOLEH KOSONG. Barang yang hanya punya nama tetap bekerja
   seperti dulu: ia langsung masuk keranjang tanpa ditanya apa-apa. */

/** Saran isian dari barang yang sudah ada di toko ini. Dengan ribuan
    barang, mengetik ulang "GM PLASTICK" berkali-kali adalah cara tercepat
    melahirkan tiga merek berbeda yang sebenarnya satu. */
function daftarSaranBarang() {
  const unik = ambil => [...new Set(db.barang.map(ambil).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  const pilihan = daftar => daftar.map(x => `<option value="${aman(x)}">`).join('');
  return `<datalist id="daftar-nama">${pilihan(unik(b => b.nama))}</datalist>
    <datalist id="daftar-merek">${pilihan(unik(b => b.merek))}</datalist>
    <datalist id="daftar-tipe">${pilihan(unik(b => b.tipe))}</datalist>
    <datalist id="daftar-kode">${pilihan(unik(b => b.kode))}</datalist>
    <datalist id="daftar-satuan">${pilihan(satuanTersedia())}</datalist>
    ${daftarSaranSupplier()}`;
}

/* Satuan yang lazim di toko pecah belah. Bukan daftar tertutup -- isian
   satuan tetap menerima tulisan apa saja, ini cuma supaya yang sering
   dipakai tidak perlu diketik ulang, dan supaya satu satuan tidak lahir
   dalam dua ejaan. */
const SATUAN_LAZIM = ['pcs', 'set', 'lusin', 'pak', 'box', 'unit', 'buah', 'kodi', 'lembar', 'meter', 'kg'];

/** Satuan bawaan: yang PALING SERING dipakai di toko ini sendiri.

    Dulu selalu 'pcs'. Itu salah untuk toko yang kebanyakan menjual per
    set: tiap kali mendaftarkan barang, pemiliknya harus membetulkan
    satuan yang sudah terisi -- pekerjaan kecil yang berulang ratusan kali.

    Tidak perlu diatur siapa pun. Ia mengikuti kebiasaan toko dengan
    sendirinya, dan berubah sendiri kalau kebiasaannya berubah. */
function satuanBawaan() {
  const hitung = new Map();
  db.barang.forEach(b => {
    const s = (b.satuan || '').trim();
    if (s) hitung.set(s, (hitung.get(s) || 0) + 1);
  });
  if (!hitung.size) return 'pcs';           // toko baru, belum ada kebiasaan
  return [...hitung.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

/** Satuan lazim ditambah satuan yang memang sudah dipakai di toko ini. */
function satuanTersedia() {
  const kumpul = new Set(SATUAN_LAZIM);
  db.barang.forEach(b => { if (b.satuan) kumpul.add(b.satuan); });
  return [...kumpul];
}

/** Saran pemasok, dikumpulkan dari barang dan dari riwayat pembeliannya,
    supaya satu pemasok tidak lahir dalam tiga ejaan. */
function daftarSaranSupplier() {
  const kumpul = new Set();
  db.barang.forEach(b => {
    if (b.supplier) kumpul.add(b.supplier);
    (b.riwayatModal || []).forEach(h => { if (h.supplier) kumpul.add(h.supplier); });
  });
  (db.barangMasuk || []).forEach(m => { if (m.supplier) kumpul.add(m.supplier); });
  return `<datalist id="daftar-supplier">${[...kumpul]
    .sort((a, b) => a.localeCompare(b, 'id'))
    .map(x => `<option value="${aman(x)}">`).join('')}</datalist>`;
}

/** Nama utuh satu barang, untuk struk, laporan, dan pencarian. */
const namaLengkap = b => [b.nama, b.merek, b.tipe].filter(Boolean).join(' ');

/* ========== HARGA MODAL ==========
   Lihat keterangan panjang di riwayat perubahan. Ringkasnya: modal
   dihitung rata-rata tertimbang dari pembelian yang benar-benar terjadi,
   survei hanya untuk dibandingkan, dan angka yang diketik pemilik sendiri
   selalu menang. */

/** Modal baru sesudah barang masuk. Stok lama ikut diperhitungkan, sebab
    barang yang sudah di rak tetap dibeli dengan harga lamanya. */
function modalRataRata(stokLama, modalLama, jumlahMasuk, hargaMasuk) {
  const total = stokLama + jumlahMasuk;
  if (total <= 0) return hargaMasuk;
  // Stok minus atau modal kosong: tidak ada yang bisa dirata-ratakan.
  if (stokLama <= 0 || !(modalLama > 0)) return hargaMasuk;
  return Math.round((stokLama * modalLama + jumlahMasuk * hargaMasuk) / total);
}

/** Mencatat satu harga ke riwayat barang. Yang terbaru di depan. */
function catatHargaModal(barang, { harga, supplier = '', asal = 'beli' }) {
  if (!(harga > 0)) return;
  barang.riwayatModal = barang.riwayatModal || [];
  barang.riwayatModal.unshift({
    id: idBaru(), tanggal: new Date().toISOString(),
    supplier: supplier.trim(), harga, asal
  });
  // Lima puluh baris sudah lebih dari cukup untuk membandingkan harga.
  if (barang.riwayatModal.length > 50) barang.riwayatModal.length = 50;
  tandaiUbah(barang, 'riwayatModal');
}

/** Harga termurah yang masih layak dipercaya. Harga yang terlalu tua bukan
    lagi bukti bahwa di sana lebih murah hari ini -- harga naik seiring
    waktu, jadi angka tahun lalu tidak boleh ditampilkan seolah berlaku. */
const UMUR_HARGA_HARI = 90;
function hargaTermurah(barang) {
  const batas = Date.now() - UMUR_HARGA_HARI * 86400000;
  const layak = (barang.riwayatModal || [])
    .filter(h => h.harga > 0 && new Date(h.tanggal).getTime() >= batas);

  /* Tiap pemasok diwakili harga TERBARUNYA saja. Tanpa ini, harga lama dari
     pemasok yang sama masih ikut dibandingkan -- dan aplikasi akan berkata
     "di Toko Aminah cuma 4.000" padahal pembelian terakhir di sana sudah
     5.000. Harga yang sudah digantikan bukan lagi tawaran. */
  const terbaru = new Map();
  layak.forEach(h => {
    const kunci = (h.supplier || '').toLowerCase();
    const ada = terbaru.get(kunci);
    if (!ada || new Date(h.tanggal) > new Date(ada.tanggal)) terbaru.set(kunci, h);
  });
  return [...terbaru.values()].sort((a, b) => a.harga - b.harga)[0] || null;
}

/** Bagian yang membedakan satu barang dari saudaranya satu merek. */
const namaPembeda = b => b.tipe || b.merek || b.nama;
const barangAktif = () => db.barang.filter(b => b.statusBarang !== 'tidak-dijual');
const barangBelumDihitung = () => barangAktif().filter(b => !b.stokDiperiksa);
const barangMenipis = () => barangAktif().filter(b => b.stokDiperiksa && b.stok <= (b.stokMinimum ?? 5));


/* ========== PENYIMPANAN DAN PENGARSIPAN ==========
   Penyimpanan browser hanya sekitar 5 MB, sedangkan satu nota memakan
   kira-kira 630 huruf. Pada 60 nota sehari jatah itu habis dalam empat
   bulan, dan begitu penuh penjualan berikutnya GAGAL tersimpan. Karena itu
   nota lama diringkas sendiri jadi rekap bulanan: omzet, untung, jumlah
   nota, dan barang terjual tetap utuh untuk laporan, hanya rinciannya yang
   dipadatkan. Cadangan lengkap selalu diunduh lebih dulu. */

const BATAS_HURUF = 2400000;      // kira-kira 5 MB dalam huruf
const AMBANG_PERINGATAN = 70;     // persen, mulai mengingatkan
const AMBANG_RAPIKAN = 85;        // persen, mulai merapikan sendiri
const SASARAN_SETELAH = 60;       // persen, berhenti merapikan bila sudah di bawah ini

function ukuranData() {
  try { return JSON.stringify(db).length; } catch (e) { return 0; }
}
function persenPenyimpanan() {
  return Math.min(100, Math.round(ukuranData() / BATAS_HURUF * 100));
}

const kunciBulan = waktu => String(waktu).slice(0, 7);   // '2026-09'

/** Memindahkan satu nota ke rekap bulanan. Nota batal cukup dibuang. */
function ringkasKeArsip(trx) {
  const bulan = kunciBulan(trx.waktu);
  db.arsip = db.arsip || {};
  const rekap = db.arsip[bulan] = db.arsip[bulan] ||
    { omzet: 0, laba: 0, jumlahNota: 0, jumlahBarang: 0, perPetugas: {}, perBarang: {} };

  rekap.omzet += trx.total;
  rekap.laba += labaTransaksi(trx);
  rekap.jumlahNota += 1;
  trx.item.forEach(i => {
    const biji = i.jumlah * (i.pengali || 1);
    rekap.jumlahBarang += biji;
    const b = rekap.perBarang[i.nama] = rekap.perBarang[i.nama] || { jumlah: 0, omzet: 0 };
    b.jumlah += biji;
    b.omzet += i.hargaJual * i.jumlah;
  });
  const p = rekap.perPetugas[trx.petugas] = rekap.perPetugas[trx.petugas] || { nota: 0, omzet: 0 };
  p.nota += 1;
  p.omzet += trx.total;
}

function arsipkanSebelum(batasWaktu) {
  const sisa = [];
  let jumlah = 0;
  db.transaksi.forEach(t => {
    if (new Date(t.waktu).getTime() < batasWaktu) {
      if (!t.batal) ringkasKeArsip(t);
      jumlah += 1;
    } else sisa.push(t);
  });
  db.transaksi = sisa;
  return jumlah;
}

function pangkas(nama, batas) {
  const daftar = db[nama];
  if (Array.isArray(daftar) && daftar.length > batas) daftar.splice(0, daftar.length - batas);
}

function rapikanPenyimpanan(paksa = false) {
  if (!paksa && persenPenyimpanan() < AMBANG_RAPIKAN) return 0;

  unduhCadangan(true);   // cadangan lengkap dulu, tanpa pesan

  let diarsipkan = 0;
  for (const bulan of [6, 3, 1]) {
    if (persenPenyimpanan() < SASARAN_SETELAH) break;
    diarsipkan += arsipkanSebelum(Date.now() - bulan * 30 * 86400000);
  }
  pangkas('barangMasuk', 1500);
  pangkas('barangKeluar', 1500);
  pangkas('catatan', 3000);
  pangkas('tutupKasir', 500);

  if (diarsipkan) {
    catat('sistem', `Merapikan penyimpanan: ${diarsipkan} nota lama diringkas jadi rekap bulanan`);
  }
  simpanData();
  return diarsipkan;
}

/** Dijalankan saat petugas masuk, bukan saat sedang melayani pembeli. */
function periksaPenyimpanan() {
  const persen = persenPenyimpanan();
  if (persen >= AMBANG_RAPIKAN) {
    const jumlah = rapikanPenyimpanan(true);
    if (jumlah) {
      pesan(`Penyimpanan dirapikan: ${angka(jumlah)} nota lama diringkas. Cadangan lengkapnya terunduh.`,
        'sukses', 8000);
    }
    return;
  }
  if (persen >= AMBANG_PERINGATAN && db.toko.peringatanPenyimpanan !== kunciTanggal()) {
    db.toko.peringatanPenyimpanan = kunciTanggal();
    simpanData();
    pesan(`Penyimpanan terpakai ${persen}%. Nota lama akan diringkas sendiri sebentar lagi.`,
      'peringatan', 8000);
  }
}

/* ----- peran ----- */
const labelPeran = () => 'Pemilik';   // hanya ada satu peran sekarang
/* Dulu ini membedakan pemilik dari karyawan. Sekarang yang memakai kasir
   hanya pemilik, jadi yang ditanyakan tinggal: sudah masuk atau belum. */
const bolehPemilik = () => !!petugasSekarang;

/** Layar yang hanya boleh dibuka pemilik. */
const LAYAR_PEMILIK = ['layar-pengaturan', 'layar-catatan', 'layar-atur-katalog', 'layar-isi-banyak'];

/* ----- buku catatan -----
   Catatan hanya ditambah, tidak pernah diubah. Dibatasi 3.000 baris terakhir
   supaya jatah penyimpanan browser tidak habis dan penjualan tetap bisa
   tersimpan; yang terlama gugur lebih dulu. */
const BATAS_CATATAN = 3000;

function catat(jenis, teks) {
  db.catatan.push(tandaiBaru({
    id: idBaru(),
    waktu: new Date().toISOString(),
    petugas: petugasSekarang?.nama || 'Sistem',
    peran: petugasSekarang ? labelPeran(petugasSekarang) : '-',
    jenis, teks
  }));
  if (db.catatan.length > BATAS_CATATAN) db.catatan.splice(0, db.catatan.length - BATAS_CATATAN);
}


/* ========== 3. PERPINDAHAN LAYAR ========== */

/** Dipanggil tepat saat sebuah layar ditampilkan. */
const saatTampil = {
  'layar-beranda': () => gambarBeranda(),
  'layar-jual': () => {
    gambarKategoriJual(); gambarPilihanBarang(); gambarKeranjang(); gambarTertahan();
    setTimeout(() => $('#cari-barang-jual').focus(), 80);
  },
  'layar-barang': () => {
    gambarTabelBarang();
    setTimeout(() => $('#cari-barang').focus(), 80);
  },
  'layar-isi-banyak': () => siapkanIsiBanyak(),
  'layar-masuk-barang': () => {
    gambarPilihanMasuk(); gambarRiwayatMasuk();
    $('#saran-supplier').innerHTML = daftarSaranSupplier();
  },
  'layar-keluar-barang': () => {
    gambarPilihanKeluar(); gambarRiwayatKeluar(); perbaruiRingkasKeluar();
  },
  'layar-stok-opname': () => gambarStokOpname(),
  'layar-atur-katalog': () => gambarAturKatalog(),
  'layar-laporan': () => gambarLaporan(),
  'layar-tutup-kasir': () => gambarTutupKasir(),
  'layar-catatan': () => gambarCatatan(),
  'layar-pengaturan': () => gambarPengaturan()
};

function gantiLayar(idLayar) {
  if (LAYAR_PEMILIK.includes(idLayar) && !bolehPemilik()) {
    pesan('Menu itu hanya untuk pemilik toko.', 'peringatan');
    idLayar = 'layar-beranda';
  }
  $$('.layar').forEach(l => l.classList.toggle('aktif', l.id === idLayar));
  $('#bilah-atas').classList.toggle('tersembunyi',
    idLayar === 'layar-masuk' || idLayar === 'layar-kunci');
  window.scrollTo(0, 0);
  saatTampil[idLayar]?.();
}


/* ========== 4. LAYAR MASUK DAN BERANDA ========== */

/** Dua huruf awal untuk lingkaran nama, misalnya "Mr Kamal" jadi "MK". */
function inisial(nama) {
  const kata = String(nama || '?').trim().split(/\s+/);
  return ((kata[0]?.[0] || '') + (kata[1]?.[0] || '')).toUpperCase() || '?';
}

/** Pemilik toko: satu-satunya orang di aplikasi ini sekarang. */
const pemilikToko = () => db.petugas[0] || null;

/** Mengunci kasir. Karena hanya ada satu orang, tidak ada lagi yang perlu
    dipilih -- langsung ke papan angka. Kalau PIN-nya kosong, langsung
    masuk, sebab tidak ada yang perlu ditanyakan. */
function kunciKasir() {
  const p = pemilikToko();
  if (!p) { gantiLayar('layar-masuk'); return; }
  if (p.pin) mintaPinPetugas(p);
  else lanjutkanMasuk(p);
}

function gambarLayarMasuk() {
  $('#judul-masuk').textContent = db.toko.nama || 'Kasir Toko';
  $('#judul-jenis').textContent = db.toko.jenis || '';
  $('#logo-toko img').alt = `Logo ${db.toko.nama || 'Toko'}`;
  const kotak = $('#pilihan-petugas');
  kotak.innerHTML = '';
  db.petugas.forEach(p => {
    const b = document.createElement('button');
    b.className = 'tombol-petugas' + (p.peran === 'pemilik' ? ' pemilik' : '');
    b.innerHTML = `<span class="avatar">${inisial(p.nama)}</span>
      <span class="petugas-teks"><b>${aman(p.nama)}</b>
        <span class="lemah kecil">${labelPeran(p)}</span></span>
      <span class="panah">&rsaquo;</span>`;
    b.onclick = () => masukSebagai(p);
    kotak.appendChild(b);
  });
  if (!db.petugas.length) {
    kotak.innerHTML = '<p class="lemah">Belum ada petugas. Muat ulang halaman untuk memakai data contoh.</p>';
  }
}

/* ----- PIN petugas -----
   Tetap pagar ketertiban, bukan brankas: orang yang bisa menjalankan kode di
   alat pengembang browser tetap dapat melewatinya, dan itu memang disengaja
   supaya PIN yang terlupa tidak pernah mengunci data toko (lihat
   petunjukLupaPin). Yang dijaga di sini adalah dua hal yang nyata:
   orang yang menebak-nebak di papan angka, dan orang yang mengintip isi
   penyimpanan browser. */

/** Sidik lama, djb2. Dipertahankan HANYA untuk memeriksa PIN yang tersimpan
    sebelum pembaruan ini. Jangan dipakai membuat sidik baru: hasilnya cuma
    32 bit dan rumusnya ada di berkas ini juga, jadi seluruh sejuta
    kemungkinan PIN enam angka bisa dicoba dalam sekejap. */
function acakPin(pin) {
  let nilai = 5381;
  const bahan = 'manjadda' + pin + 'kubu';
  for (let i = 0; i < bahan.length; i++) nilai = ((nilai * 33) ^ bahan.charCodeAt(i)) >>> 0;
  return nilai.toString(36);
}

/* Sidik baru. Tiap orang punya garam acak sendiri, jadi dua orang ber-PIN
   sama tidak terlihat sama, dan daftar sidik siap pakai tidak berguna.
   Putarannya banyak, supaya mencoba sejuta kemungkinan menjadi pekerjaan
   berhari-hari, bukan sekejap. */
const PIN_PUTARAN = 200000;
const PIN_PUTARAN_SEDERHANA = 120000;

const adaCryptoKuat = () => typeof crypto !== 'undefined'
  && crypto.subtle && typeof crypto.subtle.deriveBits === 'function';

const keHeks = larik => Array.from(larik, b => b.toString(16).padStart(2, '0')).join('');

function garamBaru() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);          // tersedia juga di luar sambungan aman
  return keHeks(b);
}

async function sidikPbkdf2(pin, garamHeks, putaran) {
  const teks = new TextEncoder();
  const garam = Uint8Array.from(garamHeks.match(/../g).map(h => parseInt(h, 16)));
  const kunci = await crypto.subtle.importKey('raw', teks.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bit = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: garam, iterations: putaran, hash: 'SHA-256' }, kunci, 256);
  return keHeks(new Uint8Array(bit));
}

/* Jalan cadangan untuk halaman yang dibuka langsung dari berkas (file://),
   karena di sana crypto.subtle tidak ada sama sekali. Ini JELAS lebih lemah
   daripada PBKDF2 -- tujuannya hanya supaya tidak ada yang gagal masuk, dan
   supaya membalikkannya tetap mahal, bukan sekejap. */
function sidikSederhana(pin, garamHeks, putaran) {
  let a = 0x811c9dc5, b = 0x1b873593;
  const bahan = garamHeks + '|' + pin + '|manjadda';
  for (let i = 0; i < bahan.length; i++) {
    a = Math.imul(a ^ bahan.charCodeAt(i), 16777619) >>> 0;
    b = Math.imul(b + bahan.charCodeAt(i), 2654435761) >>> 0;
  }
  for (let i = 0; i < putaran; i++) {
    a = Math.imul(a ^ (b >>> 13), 2246822519) >>> 0;
    b = Math.imul(b ^ (a >>> 7), 3266489917) >>> 0;
    a = (a + i) >>> 0;
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}

/** Membuat sidik baru dari sebuah PIN. Hasilnya bertanda cara pembuatannya,
    supaya catatan lama dan baru bisa hidup berdampingan tanpa menebak-nebak. */
async function buatSidikPin(pin) {
  const garam = garamBaru();
  if (adaCryptoKuat()) return `v2$${garam}$${PIN_PUTARAN}$${await sidikPbkdf2(pin, garam, PIN_PUTARAN)}`;
  return `v2s$${garam}$${PIN_PUTARAN_SEDERHANA}$${sidikSederhana(pin, garam, PIN_PUTARAN_SEDERHANA)}`;
}

/** Mencocokkan PIN yang diketik dengan sidik tersimpan, cara lama atau baru. */
async function sidikCocok(pin, tersimpan) {
  if (!tersimpan) return false;
  const bagian = String(tersimpan).split('$');
  if (bagian.length !== 4) return acakPin(pin) === tersimpan;   // catatan lama
  const [cara, garam, putaran, sidik] = bagian;
  if (cara === 'v2') {
    if (!adaCryptoKuat()) throw new Error('perlu sambungan aman');
    return await sidikPbkdf2(pin, garam, Number(putaran)) === sidik;
  }
  return sidikSederhana(pin, garam, Number(putaran)) === sidik;
}

/** Catatan lama diperbarui diam-diam begitu pemiliknya berhasil masuk, sebab
    hanya pada saat itulah aplikasi tahu angka aslinya. */
async function perbaruiSidikPin(p, pin) {
  if (String(p.pin).includes('$')) return;
  p.pin = await buatSidikPin(pin);
  p.panjangPin = pin.length;
  simpanData();
}

/* ----- gembok berjenjang -----
   Inilah pagar yang sebenarnya. Hitungan gagal menempel pada orangnya dan
   ikut tersimpan, jadi menekan "Pilih petugas lain", menutup halaman, atau
   memuat ulang tidak menghapusnya. Lima kali salah masih dimaafkan, sesudah
   itu jedanya berlipat dua setiap kali sampai seperempat jam.

   Batas seperempat jam itu disengaja: gembok ini harus bisa ditunggu.
   Pemilik yang salah ketik berkali-kali tidak boleh terkunci selamanya dari
   tokonya sendiri. */
const PIN_GAGAL_DIMAAFKAN = 5;
const PIN_JEDA_AWAL_DETIK = 30;
const PIN_JEDA_MAKS_DETIK = 900;

let pencacahKunci = null;          // penghitung mundur di layar kunci
let sedangMemeriksaPin = false;    // menahan ketukan selagi sidik dihitung

/** Sisa gembok dalam detik; 0 berarti tidak terkunci. */
function sisaKunciPin(p) {
  if (!p || !p.kunciSampai) return 0;
  return Math.max(0, Math.ceil((p.kunciSampai - Date.now()) / 1000));
}

function katakanSisaKunci(detik) {
  if (detik >= 60) {
    const menit = Math.floor(detik / 60), sisa = detik % 60;
    return `${menit} menit${sisa ? ' ' + sisa + ' detik' : ''}`;
  }
  return `${detik} detik`;
}

function catatGagalPin(p) {
  p.gagalPin = (p.gagalPin || 0) + 1;
  const lewat = p.gagalPin - PIN_GAGAL_DIMAAFKAN;
  if (lewat > 0) {
    const detik = Math.min(PIN_JEDA_AWAL_DETIK * Math.pow(2, lewat - 1), PIN_JEDA_MAKS_DETIK);
    p.kunciSampai = Date.now() + detik * 1000;
  }
  simpanData();
}

function bersihkanGagalPin(p) {
  if (!p) return;
  p.gagalPin = 0;
  p.kunciSampai = 0;
  simpanData();
}

function hentikanPencacahKunci() {
  if (pencacahKunci) { clearInterval(pencacahKunci); pencacahKunci = null; }
}

/** Menyalakan atau memadamkan papan angka sesuai keadaan gembok. */
function gambarKeadaanKunci() {
  const sisa = sisaKunciPin(petugasMenunggu);
  const papan = $('#papan-angka');
  if (!papan) return;
  papan.querySelectorAll('button').forEach(b => { b.disabled = sisa > 0; });
  if (sisa > 0) {
    $('#kunci-pesan').textContent = `Terlalu banyak salah. Tunggu ${katakanSisaKunci(sisa)}.`;
    if (!pencacahKunci) pencacahKunci = setInterval(gambarKeadaanKunci, 1000);
  } else {
    hentikanPencacahKunci();
    if (($('#kunci-pesan').textContent || '').startsWith('Terlalu banyak salah')) {
      $('#kunci-pesan').textContent = 'Gembok terbuka. Silakan coba lagi.';
    }
  }
}

/* ----- layar PIN -----
   Satu PIN untuk satu pemilik. Diperiksa di server kalau ada sinyal,
   di perangkat sendiri kalau tidak -- lihat keterangan di cobaBukaKunci. */

let ketikanPin = '';
let petugasMenunggu = null;       // orang yang sedang diminta PIN-nya

/* Dulu ini dihitung dengan membandingkan sidik PIN terhadap sidik 123456.
   Sidik sekarang bergaram, jadi dua orang ber-PIN sama pun berbeda sidiknya
   -- justru itu gunanya. Maka penandanya disimpan sendiri, dan dipadamkan
   begitu PIN benar-benar diganti. */
const pinBawaanMasih = p => !!p && !!p.pin && p.pinBawaan === true;

function mintaPinPetugas(p) {
  petugasMenunggu = p;
  gambarLayarKunci();
  gantiLayar('layar-kunci');
  gambarKeadaanKunci();
}

function gambarLayarKunci() {
  const p = petugasMenunggu;
  $('#kunci-logo img').alt = `Logo ${db.toko.nama || 'Toko'}`;
  $('#kunci-nama').textContent = p?.nama || '';
  $('#kunci-jenis').textContent = p ? `${labelPeran(p)} · ${db.toko.nama || ''}` : '';
  $('#kunci-catatan').textContent = '';
  if ($('#gerbang-sapa')) {
    $('#gerbang-sapa').textContent = `${salamWaktu()} — Selamat datang di ${db.toko.nama || 'Toko Man Jadda Wajada'}`;
  }
  $('#gerbang-masuk')?.classList.remove('tersembunyi');
  $('#kotak-verifikasi')?.classList.add('tersembunyi');
  $('#area-pelapis-nama')?.classList.remove('tersembunyi');
  $('#area-pelapis-kampung')?.classList.add('tersembunyi');
  $('#area-pin-masuk')?.classList.add('tersembunyi');
  if ($('#input-pelapis-nama')) $('#input-pelapis-nama').value = '';
  if ($('#input-pelapis-kampung')) $('#input-pelapis-kampung').value = '';
  if ($('#pelapis-pesan')) $('#pelapis-pesan').textContent = '';
  if ($('#kampung-pesan')) $('#kampung-pesan').textContent = '';

  $('#papan-angka').innerHTML =
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-angka="${n}">${n}</button>`).join('') +
    '<button class="kecil-teks" data-pin-hapus>HAPUS</button>' +
    '<button data-angka="0">0</button>' +
    '<button class="kecil-teks" data-pin-buka>MASUK</button>';

  ketikanPin = '';
  gambarTitikPin();
}

function gambarTitikPin() {
  $('#titik-pin').innerHTML = Array.from({ length: 6 },
    (v, i) => `<i class="${i < ketikanPin.length ? 'isi' : ''}"></i>`).join('');
}

const pinCocok = async () => !!petugasMenunggu
  && ketikanPin.length >= 4 && await sidikCocok(ketikanPin, petugasMenunggu.pin);

async function ketikPin(angka) {
  if (sedangMemeriksaPin || sisaKunciPin(petugasMenunggu) > 0) return;
  if (ketikanPin.length >= 6) return;
  ketikanPin += angka;
  $('#kunci-pesan').textContent = '';
  gambarTitikPin();
  /* Dicoba sendiri begitu panjangnya pas, supaya PIN pendek tidak perlu
     menekan MASUK. Panjangnya diingat justru supaya tiap kali masuk hanya
     terhitung SATU percobaan; kalau dicoba di tiap ketukan, mengetik PIN
     sendiri dengan benar pun akan menghabiskan jatah gembok. */
  const panjang = petugasMenunggu?.panjangPin || 0;
  if (ketikanPin.length === panjang || ketikanPin.length === 6) await cobaBukaKunci();
}

async function cobaBukaKunci() {
  if (sedangMemeriksaPin) return;
  if (sisaKunciPin(petugasMenunggu) > 0) { gambarKeadaanKunci(); return; }
  if (ketikanPin.length < 4) { $('#kunci-pesan').textContent = 'PIN paling sedikit empat angka.'; return; }

  sedangMemeriksaPin = true;
  let cocok = false;

  /* Kalau data toko dipakai bersama, PIN diperiksa di SERVER, sebab di
     sanalah data yang hendak dibuka berada. Kalau server tidak terjangkau
     -- sinyal hilang, atau toko ini memang hanya memakai perangkat sendiri
     -- pemeriksaan jatuh ke perangkat ini. Itu bukan kelonggaran: yang bisa
     dibuka tanpa server cuma salinan yang sudah ada di perangkat ini juga. */
  const kataServer = (typeof awanMasuk === 'function')
    ? await awanMasuk(petugasMenunggu, ketikanPin).catch(() => null)
    : null;

  if (kataServer && kataServer.terkunci) {
    sedangMemeriksaPin = false;
    petugasMenunggu.kunciSampai = Date.now() + (kataServer.tungguDetik || 30) * 1000;
    simpanData();
    ketikanPin = '';
    gambarTitikPin();
    gambarKeadaanKunci();
    return;
  }

  if (kataServer && kataServer.perluVerifikasi) {
    sedangMemeriksaPin = false;
    ketikanPin = '';
    gambarTitikPin();
    $('#area-pin-masuk')?.classList.add('tersembunyi');
    $('#area-pelapis-kampung')?.classList.add('tersembunyi');
    $('#area-pelapis-nama')?.classList.remove('tersembunyi');
    if ($('#pelapis-pesan')) $('#pelapis-pesan').textContent = kataServer.galat;
    return;
  }

  if (kataServer && kataServer.errorServer) {
    sedangMemeriksaPin = false;
    ketikanPin = '';
    gambarTitikPin();
    $('#kunci-pesan').textContent = kataServer.galat;
    return;
  }

  if (kataServer === true) {
    cocok = true;
  } else if (kataServer && kataServer.salah) {
    cocok = false;
  } else if (typeof awan === 'object' && awan.tersedia && (!petugasMenunggu?.pin || petugasMenunggu?.pinBawaan)) {
    sedangMemeriksaPin = false;
    ketikanPin = '';
    gambarTitikPin();
    $('#kunci-pesan').textContent = 'Tidak dapat terhubung ke server untuk memeriksa PIN. Periksa koneksi internet Anda.';
    return;
  } else {
    try { cocok = await pinCocok(); }
    catch (e) {
      $('#kunci-pesan').textContent = 'PIN ini dibuat di halaman yang aman. Bukalah lewat alamat https.';
      sedangMemeriksaPin = false;
      return;
    }
  }
  sedangMemeriksaPin = false;

  if (cocok) {
    await perbaruiSidikPin(petugasMenunggu, ketikanPin);
    bukaKunci();
    return;
  }

  catatGagalPin(petugasMenunggu);
  const sisa = sisaKunciPin(petugasMenunggu);
  const tersisa = PIN_GAGAL_DIMAAFKAN - petugasMenunggu.gagalPin;
  ketikanPin = '';
  gambarTitikPin();
  $('#kunci-pesan').textContent = sisa > 0
    ? `Terlalu banyak salah. Tunggu ${katakanSisaKunci(sisa)}.`
    : (tersisa <= 2 ? `PIN salah. Sisa ${tersisa} percobaan sebelum terkunci sementara.`
      : 'PIN salah. Coba lagi.');
  gambarKeadaanKunci();

  const kotak = $('.kunci-kotak');
  kotak.classList.remove('salah');
  void kotak.offsetWidth;          // memaksa gambar ulang supaya goyangnya terulang
  kotak.classList.add('salah');
}

function bukaKunci() {
  const p = petugasMenunggu;
  bersihkanGagalPin(p);
  hentikanPencacahKunci();
  ketikanPin = '';
  petugasMenunggu = null;
  $('#kunci-pesan').textContent = '';
  lanjutkanMasuk(p);
}

/* ----- mengunci kasir -----
   Menekan Kunci Kasir berarti meninggalkan meja. Membukanya kembali
   menuntut PIN. Tiga hal wajib ikut dibersihkan, kalau tidak sisa giliran
   sebelumnya terbawa ke giliran berikutnya. */
function keluarDariGiliran() {
  hentikanPencacahKunci();
  petugasSekarang = null;
  petugasMenunggu = null;
  kosongkanKeranjang();          // ikut mengosongkan diskon dan bayar
  kunciKasir();
  pesan('Kasir dikunci. Masukkan PIN untuk melanjutkan.', 'info', 4000);
}

function gantiPetugas() {
  if (!keranjang.length) { keluarDariGiliran(); return; }

  const jumlah = keranjang.reduce((j, i) => j + i.jumlah, 0);
  const nilai = keranjang.reduce((j, i) => j + i.hargaJual * i.jumlah, 0);

  bukaModal({
    judul: 'Keranjang masih terisi',
    isi: `<p>Ada <b>${angka(jumlah)} barang</b> senilai <b>${rupiah(nilai)}</b> yang belum dibayar.</p>
      <p style="margin-top:12px" class="lemah">Menahannya lebih aman: keranjang disimpan utuh dan
      bisa dilanjutkan siapa pun lewat tombol <b>Ditahan</b> di layar Jual.</p>`,
    aksi: [
      { label: 'Batal', kelas: 'tombol-netral', saatKlik: tutupModal },
      {
        label: 'Buang keranjang', kelas: 'tombol-bahaya', saatKlik: () => {
          tutupModal();
          keluarDariGiliran();
        }
      },
      {
        label: '⏸ Tahan dulu', kelas: 'tombol-utama', saatKlik: () => {
          tutupModal();
          tahanTransaksi();      // masih atas nama petugas yang sekarang
          keluarDariGiliran();
        }
      }
    ]
  });
}

/* Dulu ada pintu masuk kedua di sini, mintaPinLama, berupa kotak isian.
   Tidak ada yang memanggilnya lagi sejak layar kunci dengan papan angka
   dibuat, dan ia tidak ikut berpagar. Satu pintu lebih mudah dijaga daripada
   dua; riwayat git tetap menyimpan kodenya. */

function masukSebagai(p) {
  if (p.pin) { mintaPinPetugas(p); return; }
  lanjutkanMasuk(p);
}

function lanjutkanMasuk(p) {
  petugasSekarang = p;
  $('#bilah-nama-toko').textContent = db.toko.nama || 'Kasir Toko';
  $('#bilah-petugas').textContent = p.nama + ' - ' + labelPeran(p);
  $('#bilah-tanggal').textContent = tanggalPanjang(new Date());
  terapkanHakAkses();
  gantiLayar('layar-beranda');
  pesan(`${salamWaktu()}, ${p.nama}. Selamat bekerja!`, 'sukses', 4000);
  // Dua pemeriksaan ini sengaja di sini: saat petugas baru masuk, bukan
  // saat sedang melayani pembeli.
  setTimeout(() => { periksaPenyimpanan(); ingatkanCadangan(); }, 1200);
}

/* ----- cadangan mingguan -----
   Aplikasi tidak bisa menyimpan berkas ke komputer tanpa persetujuan, jadi
   yang dilakukan adalah mengingatkan dengan tegas dan menyediakan satu
   ketukan. Peringatan hanya muncul sekali sehari, dan hanya untuk pemilik. */
function ingatkanCadangan() {
  if (!bolehPemilik()) return;
  if (!db.transaksi.length) return;
  if (db.toko.ingatCadangan === kunciTanggal()) return;

  const hari = db.terakhirCadangan
    ? Math.floor((Date.now() - new Date(db.terakhirCadangan).getTime()) / 86400000)
    : null;
  if (hari !== null && hari < 7) return;

  db.toko.ingatCadangan = kunciTanggal();
  simpanData();

  bukaModal({
    judul: 'Saatnya mencadangkan data',
    isi: `<p>${hari === null
      ? 'Catatan toko <b>belum pernah dicadangkan</b> sama sekali.'
      : `Cadangan terakhir <b>${angka(hari)} hari</b> yang lalu.`}</p>
      <p style="margin-top:12px">Seluruh data toko hanya tersimpan di browser perangkat ini.
      Kalau riwayat browser dibersihkan atau perangkatnya rusak, catatan
      <b>${angka(db.transaksi.length)} nota</b> ikut hilang dan tidak bisa dikembalikan.</p>
      <p class="lemah kecil" style="margin-top:12px">Berkasnya masuk ke folder Unduhan.
      Simpanlah di flashdisk atau Google Drive.</p>`,
    aksi: [
      { label: 'Nanti saja', kelas: 'tombol-netral', saatKlik: tutupModal },
      {
        label: 'Unduh Cadangan Sekarang', kelas: 'tombol-sukses', saatKlik: () => {
          unduhCadangan();
          tutupModal();
        }
      }
    ]
  });
}

/** Menyembunyikan menu dan tombol yang hanya boleh dipakai pemilik. */
function terapkanHakAkses() {
  const pemilik = bolehPemilik();
  $$('[data-peran="pemilik"]').forEach(el => el.classList.toggle('tersembunyi', !pemilik));
  const multiPetugas = (db.petugas || []).length > 1;
  $$('[data-buka="layar-tutup-kasir"], [data-buka="layar-catatan"]').forEach(el => {
    el.classList.toggle('tersembunyi', !multiPetugas);
  });
}

/* ----- sapaan di beranda -----
   Sapaan yang baik membawa kabar, bukan sekadar basa-basi. Pemilik langsung
   tahu keadaan tokonya pada baris pertama, tanpa perlu membuka laporan. */

function salamWaktu() {
  const jam = new Date().getHours();
  if (jam < 11) return 'Selamat pagi';
  if (jam < 15) return 'Selamat siang';
  if (jam < 18) return 'Selamat sore';
  return 'Selamat malam';
}

/** Menampilkan cadangan harian yang ada di server. Pemiliknya harus bisa
    MELIHAT SENDIRI bahwa cadangannya ada -- cadangan yang bekerja diam-diam
    tanpa pernah terlihat tidak menenangkan siapa pun. */
async function gambarCadanganAwan() {
  const kartu = $('#kartu-cadangan-awan');
  if (!kartu) return;
  const bersama = typeof awan !== 'undefined' && awan.tersedia;
  kartu.classList.toggle('tersembunyi', !bersama);
  if (!bersama) return;

  const kotak = $('#daftar-cadangan-awan');
  kotak.innerHTML = '<p class="lemah">Memeriksa...</p>';
  const daftar = await awanDaftarCadangan();
  if (!daftar) { kotak.innerHTML = '<p class="lemah">Belum bisa diperiksa. Coba lagi nanti.</p>'; return; }
  if (!daftar.length) {
    kotak.innerHTML = '<p class="lemah">Belum ada cadangan. Yang pertama dibuat begitu ada perubahan hari ini.</p>';
    return;
  }
  /* Jalan kembali diberi nama yang bisa dimengerti siapa pun, bukan nama
     kuncinya. Ia pintu darurat, dan pintu darurat harus terbaca sebagai
     pintu darurat. */
  const harian = daftar.filter(c => !c.jalanKembali);
  kotak.innerHTML = daftar.map(c => {
    const terbaru = !c.jalanKembali && c === harian[0];
    return `<div class="baris-daftar">
      <span><b style="text-transform:capitalize">${c.jalanKembali ? 'Sebelum pemulihan terakhir' : aman(c.hari)}</b>` +
      (terbaru ? ' <span class="lencana lencana-baik">terbaru</span>' : '') +
      (c.jalanKembali ? ' <span class="lencana lencana-peringatan">jalan kembali</span>' : '') +
      `<br><span class="lemah kecil">${waktuSingkat(c.waktu)} &middot;
          ${angka(c.jumlahBarang)} barang, ${angka(c.jumlahNota)} nota</span></span>
      <button class="tombol tombol-netral kecil" data-pulih-awan="${aman(c.hari)}">Pulihkan</button>
    </div>`;
  }).join('');
}

/** Memulihkan isi toko dari satu cadangan harian. Ditanyakan dua kali,
    sebab ia mengganti SELURUH data toko di semua perangkat sekaligus. */
async function pulihkanCadanganAwan(hari) {
  const ya = await konfirmasi('Pulihkan dari cadangan ' + hari,
    `Seluruh data toko akan diganti dengan isi cadangan hari <b>${aman(hari)}</b>,
     <b>di semua perangkat sekaligus</b>.<br><br>
     Penjualan sesudah cadangan itu dibuat akan hilang. PIN tidak ikut berubah.`,
    'Ya, pulihkan');
  if (!ya) return;
  const galat = await awanPulihkanCadangan(hari);
  if (galat) { pesan('Gagal memulihkan: ' + (galat.galat || '-'), 'bahaya', 6000); return; }
  catat('sistem', `Memulihkan seluruh data dari cadangan otomatis hari ${hari}`);
  simpanData();
  gambarPengaturan();
  pesan('Data dipulihkan dari cadangan ' + hari + '.', 'sukses', 6000);
}

/** Menjelaskan arti penanda keadaan data, dengan kalimat yang bisa dipahami
    tanpa tahu apa itu server. Yang penting bukan istilahnya, melainkan satu
    hal: apakah yang saya lihat ini sama dengan yang dilihat perangkat lain. */
function jelaskanKeadaanData() {
  const ada = typeof awan !== 'undefined';
  const bersama = ada && awan.tersedia;
  const menunggu = ada && awan.adaYangBelumTerkirim;
  bukaModal({
    judul: bersama ? 'Penyimpanan data' : 'Penyimpanan perangkat',
    isi: bersama
      ? `<p>Data toko <b>tersimpan aman secara online</b>. Barang yang diubah di sini
           dapat muncul juga di perangkat lain yang memakai toko ini.</p>
         <p style="margin-top:12px">${menunggu
           ? '<b>Sedang menunggu sambungan.</b> Perubahan tetap tersimpan di perangkat ini dan akan diselaraskan otomatis.'
           : 'Perubahan terakhir sudah tersimpan.'}</p>
         <p class="lemah kecil" style="margin-top:12px">Ini bukan katalog publik. Pembeli tidak dapat melihat data internal toko.</p>`
      : `<p>Data toko <b>tersimpan di perangkat ini</b> dan belum tersambung ke perangkat lain.</p>
         <p class="lemah kecil" style="margin-top:12px">Karena itu cadangan penting: kalau browser dibersihkan
           atau perangkatnya rusak, datanya ikut hilang. Pengaturan &rarr; Unduh Cadangan.</p>`,
    aksi: [{ label: 'Mengerti', kelas: 'tombol-utama', saatKlik: tutupModal }]
  });
}

/** Panduan hari pertama. Hilang sendiri begitu ada satu barang terdaftar,
    dan tidak pernah muncul lagi. Tanpa ini, Beranda terlihat sama persis
    entah tokonya kosong entah berisi dua ribu barang -- dan orang yang
    baru pertama kali tidak punya petunjuk harus mulai dari mana. */
function gambarLangkahPertama() {
  const kotak = $('#langkah-pertama');
  if (!kotak) return;
  const kosong = !db.barang.length;
  kotak.classList.toggle('tersembunyi', !kosong);
  if (!kosong) return;
  kotak.innerHTML = `<h4>Selamat datang. Tiga langkah untuk mulai.</h4>
    <ol>
      <li><b>Isi daftar barang.</b> Cukup namanya dulu; harga bisa menyusul.
          Kalau barangnya banyak, pakai <b>Isi Cepat</b> &mdash; satu baris satu barang.</li>
      <li><b>Isi harganya.</b> Barang tanpa harga ditandai kuning dan belum bisa dijual,
          supaya tidak ada yang terjual nol rupiah karena terlupa.</li>
      <li><b>Mulai melayani</b> lewat menu Jual Barang.</li>
    </ol>
    <div class="baris-alat">
      <button class="tombol tombol-utama" data-buka="layar-barang">Mulai dari Langkah 1</button>
      <button class="tombol tombol-netral" id="btn-panduan-beranda">Lihat Panduan</button>
    </div>`;
  $('#btn-panduan-beranda').onclick = panduanAwal;
}

function kabarToko(pemilik, trxHariIni, omzet, menipis) {
  const kabar = [];
  if (!trxHariIni.length) {
    kabar.push(pemilik ? 'Belum ada penjualan hari ini.' : 'Belum ada nota atas nama Anda hari ini.');
  } else {
    kabar.push(`${angka(trxHariIni.length)} nota hari ini, ${rupiah(omzet)}.`);
  }
  if (pemilik) {
    if (menipis.length) kabar.push(`${angka(menipis.length)} barang perlu dibelanjakan.`);
    const tertahan = (db.tertahan || []).length;
    if (tertahan) kabar.push(`${angka(tertahan)} keranjang masih ditahan.`);
  }
  return kabar.join(' ');
}

function gambarSapaan(pemilik, trxHariIni, omzet, menipis) {
  const nama = petugasSekarang?.nama || '';
  const tanggal = new Date().toLocaleDateString('id-ID',
    { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  $('#sapaan-beranda').innerHTML = `
    <div class="sapaan ${pemilik ? 'pemilik' : ''}">
      <span class="avatar-sapaan">${aman(inisial(nama || 'P'))}</span>
      <div class="isi-sapaan">
        <b>${salamWaktu()}, ${aman(nama)}</b>
        <span class="tanggal-sapaan">${aman(tanggal)}</span>
        <span class="kabar-sapaan">${aman(kabarToko(pemilik, trxHariIni, omzet, menipis))}</span>
      </div>
      ${pemilik ? '<span class="lencana lencana-baik">Pemilik</span>' : ''}
    </div>`;
}

function gambarBeranda() {
  gambarLangkahPertama();
  const hariIni = kunciTanggal();
  const pemilik = bolehPemilik();
  const trxHariIni = db.transaksi.filter(t => !t.batal && kunciTanggal(t.waktu) === hariIni);

  const omzet = trxHariIni.reduce((j, t) => j + t.total, 0);
  const laba = trxHariIni.reduce((j, t) => j + labaTransaksi(t), 0);
  const menipis = barangMenipis();
  const belumDihitung = barangBelumDihitung();
  const aktif = barangAktif();
  const stokAman = aktif.filter(b => b.stokDiperiksa && b.stok > (b.stokMinimum ?? 5));
  const siapJual = aktif.filter(b => b.stok > 0 && b.hargaJual > 0);
  gambarSapaan(pemilik, trxHariIni, omzet, menipis);

  // Hitung barang laris 30 hari terakhir untuk asisten belanja Pak Kamal
  const batas30 = Date.now() - 30 * 86400000;
  const terjual30 = new Map();
  db.transaksi.forEach(t => {
    if (t.batal || new Date(t.waktu).getTime() < batas30) return;
    (t.item || []).forEach(i => {
      terjual30.set(i.idBarang, (terjual30.get(i.idBarang) || 0) + (i.jumlah || 0));
    });
  });
  const topLaris = [...terjual30.entries()]
    .map(([id, qty]) => ({ b: cariBarang(id), qty }))
    .filter(x => x.b && x.b.statusBarang !== 'tidak-dijual')
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const semuaBelumDihitung = aktif.length > 0 && belumDihitung.length === aktif.length;
  $('#ringkas-beranda').innerHTML = `
    <div class="ringkas klik" data-buka="layar-barang"><div class="label">Total Barang</div>
      <div class="nilai">${angka(aktif.length)}</div>
      <div class="kecil lemah">${angka(siapJual.length)} siap dijual</div></div>
    <div class="ringkas klik" data-buka="layar-kulakan"><div class="label">Perlu Beli (Duri)</div>
      <div class="nilai ${menipis.length ? 'jingga' : ''}">${semuaBelumDihitung ? 'Belum terdata' : angka(menipis.length) + ' barang'}</div></div>
    <div class="ringkas klik" data-buka="layar-laporan"><div class="label">Penjualan Hari Ini</div>
      <div class="nilai hijau">${rupiah(omzet)}</div>
      ${pemilik ? `<div class="kecil lemah">Untung: ${rupiah(laba)}</div>` : ''}</div>
    <div class="ringkas klik" data-buka="layar-stok-opname"><div class="label">Stok Aman / Belum Hitung</div>
      <div class="nilai">${angka(stokAman.length)} aman</div>
      <div class="kecil ${belumDihitung.length ? 'jingga' : 'lemah'}">${angka(belumDihitung.length)} belum dihitung</div></div>`;

  const catatan = [];
  if (menipis.length) {
    const habis = menipis.filter(b => b.stok <= 0).length;
    catatan.push(`<div class="kartu asisten-beranda">
      <div><b>Asisten Kulakan ke Duri:</b> ${angka(menipis.length)} barang perlu dibeli${habis ? ` (${angka(habis)} sudah habis)` : ''}:
        ${menipis.slice(0, 5).map(b => `${aman(namaLengkap(b))} <span class="lencana lencana-peringatan">sisa ${b.stok}</span>`).join(', ')}${menipis.length > 5 ? ', dan lainnya' : ''}.</div>
      <button class="tombol tombol-utama kecil" data-buka="layar-kulakan">Buka Daftar Belanja &rarr;</button>
    </div>`);
  }
  if (topLaris.length) {
    catatan.push(`<div class="kartu"><b>Barang Paling Laris (30 hari):</b> ${
      topLaris.map(x => `${aman(namaLengkap(x.b))} <span class="lencana lencana-baik">terjual ${angka(x.qty)}</span>`).join(', ')
    }.</div>`);
  }
  if (belumDihitung.length) {
    catatan.push(`<div class="kartu pemberitahuan-opname"><b>${angka(belumDihitung.length)} barang belum diisi stok &amp; harganya.</b>
      <span>Pak Kamal bisa mengisi bertahap lewat <button class="tautan-tombol" data-buka="layar-barang">Stok &amp; Harga Barang</button>,
      <button class="tautan-tombol" data-buka="layar-stok-opname">Hitung Stok</button>, atau langsung dari layar <b>Kasir</b> saat barang ditanyakan pembeli.</span></div>`);
  }
  $('#catatan-beranda').innerHTML = catatan.join('');
  ringkasanKatalog();
}


/* Pustaka ikon barang ada di berkas terpisah ikon-barang.js. */

/* ========== 5. LAYAR JUAL ========== */

/* Nota lama boleh membawa pengali dari masa harga borongan masih ada, jadi
   setiap hitungan stok tetap mengalikannya. Nota baru selalu berpengali 1,
   tetapi pembacaan ini tidak boleh dicabut: tanpa itu setiap nota lusinan
   yang sudah pernah terjadi akan salah hitung untuk selamanya. */
function stokTersedia(barang) {
  const diKeranjang = keranjang
    .filter(i => i.idBarang === barang.id)
    .reduce((j, i) => j + i.jumlah * (i.pengali || 1), 0);
  return barang.stok - diKeranjang;
}

let kategoriJual = 'Semua';

/** Baris kategori di layar jual, disusun dari barang yang benar-benar ada. */
function gambarKategoriJual() {
  const ada = [...new Set(db.barang.map(kategoriBarang))].sort();
  if (!ada.includes(kategoriJual)) kategoriJual = 'Semua';
  $('#kategori-jual').innerHTML = ['Semua', ...ada].map(k =>
    `<button class="chip ${k === kategoriJual ? 'aktif' : ''}" data-kategori-jual="${aman(k)}">${aman(k)}</button>`).join('');
  $('#kategori-jual').classList.toggle('tersembunyi', ada.length < 2);
}

/* ----- penelusuran tiga tingkat di layar Jual -----
   Tanpa ini, dua ribu barang yang namanya berawalan sama harus digulir
   satu per satu di depan pembeli. Dengan ini: ketuk nama, ketuk merek,
   ketuk ukuran. Tiga ketukan pendek, tidak ada yang perlu dibaca sampai
   ujung baris. */

const TANPA_MEREK = '(tanpa merek)';
let pilihNama = null;    // NAMA PRODUK yang sedang dibuka
let pilihMerek = null;   // MEREK yang sedang dibuka

function lupakanPenelusuran() { pilihNama = null; pilihMerek = null; }

function kembaliSatuTingkat() {
  if (pilihMerek !== null) pilihMerek = null; else pilihNama = null;
  gambarPilihanBarang();
}

/** Kartu satu barang: sekali ketuk langsung masuk keranjang. */
function kartuBarang(b, label) {
  const sisa = stokTersedia(b);
  const kelas = sisa <= 0 ? 'habis' : (sisa <= (b.stokMinimum ?? 5) ? 'menipis' : '');
  return `<button class="kartu-barang" data-tambah="${b.id}" ${sisa <= 0 ? 'disabled' : ''}>
    ${ikonBarang(b)}
    <span class="nama">${aman(label)}</span>
    <span class="harga">${b.hargaJual > 0 ? rupiah(b.hargaJual)
      : '<span class="belum-harga">belum ada harga</span>'}</span>
    <span class="stok ${kelas}">${sisa <= 0 ? 'Stok habis' : 'Sisa ' + angka(sisa) + ' ' + aman(b.satuan)}</span>
  </button>`;
}

/** Kartu kelompok: sekali ketuk membuka isinya, belum masuk keranjang. */
function kartuKelompok(label, isi, tingkat) {
  const sisa = isi.reduce((j, b) => j + stokTersedia(b), 0);
  return `<button class="kartu-barang kartu-kelompok" data-buka-${tingkat}="${aman(label)}">
    ${ikonBarang(isi[0])}
    <span class="nama">${aman(label)}</span>
    <span class="lanjut">${angka(isi.length)} pilihan &rsaquo;</span>
    <span class="stok ${sisa <= 0 ? 'habis' : ''}">${sisa <= 0 ? 'Semua habis' : 'Sisa ' + angka(sisa)}</span>
  </button>`;
}

function aturCepatBarang(idBarang) {
  const b = cariBarang(idBarang);
  if (!b) return;
  bukaModal({
    judul: 'Atur Cepat — ' + namaLengkap(b),
    isi: `<p class="lemah">Isi stok &amp; harga langsung di sini agar barang siap dijual di kasir.</p>
      <div class="form-grid" style="margin-top:8px">
        <label>Stok sekarang (${aman(b.satuan || 'pcs')})
          <input id="cepat-stok" class="input" type="number" min="0" step="1" value="${b.stok || 0}">
        </label>
        <label>Harga modal (Rp)
          <input id="cepat-beli" class="input uang" type="text" inputmode="numeric" value="${b.hargaBeli > 0 ? angka(b.hargaBeli) : ''}" placeholder="Opsional">
        </label>
        <label>Harga jual (Rp)
          <input id="cepat-jual" class="input uang" type="text" inputmode="numeric" value="${b.hargaJual > 0 ? angka(b.hargaJual) : ''}" placeholder="Wajib diisi">
        </label>
      </div>`,
    aksi: [
      { label: 'Batal', kelas: 'tombol-netral', saatKlik: tutupModal },
      { label: 'Simpan', kelas: 'tombol-utama', saatKlik: () => {
        const stok = Math.max(0, parseInt($('#cepat-stok').value, 10) || 0);
        const beli = nilaiAngka($('#cepat-beli'));
        const jual = nilaiAngka($('#cepat-jual'));
        b.stok = stok;
        b.stokDiperiksa = true;
        if (beli > 0) b.hargaBeli = beli;
        if (jual > 0) b.hargaJual = jual;
        tandaiUbah(b, 'stok', 'stokDiperiksa', 'hargaBeli', 'hargaJual');
        simpanData();
        tutupModal();
        gambarPilihanBarang();
        gambarBeranda();
        pesan(`${namaLengkap(b)} diperbarui (stok ${stok}, jual ${rupiah(b.hargaJual)}).`, 'sukses');
      }}
    ]
  });
}

let halamanJual = 1;
let perHalamanJual = 50; // 25, 50, 100, atau 0 (Semua)

function gambarPilihanBarang() {
  const cari = $('#cari-barang-jual').value.trim().toLowerCase();
  const kotak = $('#grid-barang-jual');
  const jejak = $('#jejak-barang');

  const cocok = b => !cari
    || namaLengkap(b).toLowerCase().includes(cari)
    || (b.kode || '').toLowerCase().includes(cari);
  const sekategori = b => kategoriJual === 'Semua' || kategoriBarang(b) === kategoriJual;
  const semua = db.barang.filter(b => b.statusBarang !== 'tidak-dijual' && sekategori(b) && cocok(b));

  const urutNama = (a, b) => namaLengkap(a).localeCompare(namaLengkap(b), 'id', { numeric: true });
  const siap = b => stokTersedia(b) > 0 && b.hargaJual > 0 ? 0 : 1;
  const terurut = semua.slice().sort((a, b) => siap(a) - siap(b) || urutNama(a, b));

  const totalItem = terurut.length;
  const ukuran = perHalamanJual > 0 ? perHalamanJual : Math.max(1, totalItem);
  const totalHal = Math.max(1, Math.ceil(totalItem / ukuran));
  if (halamanJual > totalHal) halamanJual = totalHal;
  if (halamanJual < 1) halamanJual = 1;
  const mulaiIdx = (halamanJual - 1) * ukuran;
  const tampil = perHalamanJual > 0 ? terurut.slice(mulaiIdx, mulaiIdx + ukuran) : terurut;

  const htmlKontrol = totalItem ? `
    <div class="paginasi-kasir">
      <span class="lemah kecil">Menampilkan <b>${angka(mulaiIdx + 1)}–${angka(mulaiIdx + tampil.length)}</b> dari <b>${angka(totalItem)}</b> barang</span>
      <div class="paginasi-aksi">
        <select id="pilih-per-hal-jual" class="input kecil" aria-label="Jumlah barang per halaman">
          <option value="10" ${perHalamanJual === 10 ? 'selected' : ''}>10 / hal</option>
          <option value="25" ${perHalamanJual === 25 ? 'selected' : ''}>25 / hal</option>
          <option value="50" ${perHalamanJual === 50 ? 'selected' : ''}>50 / hal</option>
          <option value="100" ${perHalamanJual === 100 ? 'selected' : ''}>100 / hal</option>
          <option value="0" ${perHalamanJual === 0 ? 'selected' : ''}>Semua (${angka(totalItem)})</option>
        </select>
        ${totalHal > 1 ? `
          <button type="button" class="tombol tombol-netral kecil" data-hal-jual="${halamanJual - 1}" ${halamanJual <= 1 ? 'disabled' : ''}>&lsaquo;</button>
          <span class="kecil">Hal ${halamanJual}/${totalHal}</span>
          <button type="button" class="tombol tombol-netral kecil" data-hal-jual="${halamanJual + 1}" ${halamanJual >= totalHal ? 'disabled' : ''}>&rsaquo;</button>
        ` : ''}
      </div>
    </div>` : '';

  jejak.innerHTML = htmlKontrol;
  jejak.classList.toggle('tersembunyi', !totalItem);

  if (!tampil.length) {
    kotak.innerHTML = db.barang.length
      ? '<div class="kosong">Barang tidak ditemukan.<br>Coba kata lain, atau daftarkan lewat <b>Stok &amp; Harga Barang</b>.</div>'
      : '';
  } else {
    kotak.innerHTML = `<div class="daftar-kasir-cepat">${tampil.map(b => {
      const sisa = stokTersedia(b);
      const bisaJual = sisa > 0 && b.hargaJual > 0;
      const kelasStok = sisa <= 0 ? 'habis' : (sisa <= (b.stokMinimum ?? 5) ? 'menipis' : 'aman');
      const teksStok = sisa <= 0 ? 'Stok 0' : `Sisa ${angka(sisa)} ${aman(b.satuan || 'pcs')}`;
      return `<div class="baris-kasir-cepat ${bisaJual ? '' : 'belum-siap'}">
        <div class="kasir-info">
          <b>${aman(namaLengkap(b))}</b>
          <small>${aman(kategoriBarang(b))}${b.kode ? ' · ' + aman(b.kode) : ''}</small>
        </div>
        <div class="kasir-meta">
          <span class="stok-pil ${kelasStok}">${teksStok}</span>
          <span class="harga-pil">${b.hargaJual > 0 ? rupiah(b.hargaJual) : '<span class="belum-harga">Belum ada harga</span>'}</span>
        </div>
        <div class="kasir-aksi">
          ${bisaJual
            ? `<button type="button" class="tombol tombol-sukses kecil" data-tambah="${b.id}">+ Jual</button>`
            : `<button type="button" class="tombol tombol-netral kecil" data-atur-cepat="${b.id}">Atur</button>`}
        </div>
      </div>`;
    }).join('')}</div>${totalHal > 1 ? `<div class="paginasi-bawah">
      <button type="button" class="tombol tombol-netral kecil" data-hal-jual="${halamanJual - 1}" ${halamanJual <= 1 ? 'disabled' : ''}>&larr; Sebelumnya</button>
      <span class="kecil lemah">Halaman ${halamanJual} dari ${totalHal}</span>
      <button type="button" class="tombol tombol-netral kecil" data-hal-jual="${halamanJual + 1}" ${halamanJual >= totalHal ? 'disabled' : ''}>Berikutnya &rarr;</button>
    </div>` : ''}`;
  }

  const kosongSekali = !db.barang.length;
  const ajakan = $('#ajakan-isi-barang');
  ajakan.classList.toggle('tersembunyi', !kosongSekali);
  if (kosongSekali) {
    ajakan.innerHTML = `<h4>Daftar barang masih kosong</h4>
      <p>Kasir butuh daftar barang dulu sebelum bisa melayani pembeli.
         Mendaftarkannya cukup dengan <b>namanya saja</b> &mdash; harga dan stok bisa menyusul.</p>
      <div class="baris-alat">
        <button class="tombol tombol-utama" data-buka="layar-barang">Isi Daftar Barang</button>
      </div>`;
  }
}

/** Menambahkan satu barang ke keranjang. Selalu per satuan barang itu. */
function tambahKeKeranjang(idBarang, jumlah = 1) {
  const barang = cariBarang(idBarang);
  if (!barang) return;

  /* Penjaga harga. Barang boleh didaftarkan tanpa harga, tetapi tidak boleh
     terjual tanpa harga -- tanpa penjaga ini ia masuk keranjang seharga Rp 0
     dan baru ketahuan sesudah uangnya diterima. */
  if (!(barang.hargaJual > 0)) {
    pesan(`Harga ${namaLengkap(barang)} belum diisi. Isi dulu lewat Daftar Barang.`, 'peringatan', 5000);
    return;
  }

  if (stokTersedia(barang) < jumlah) {
    pesan(`Stok ${namaLengkap(barang)} tinggal ${stokTersedia(barang)} ${barang.satuan}.`, 'peringatan', 4000);
    return;
  }

  const adaDiKeranjang = keranjang.find(i => i.idBarang === idBarang);
  if (adaDiKeranjang) {
    adaDiKeranjang.jumlah += jumlah;
    barisTerakhirDitambah = keranjang.indexOf(adaDiKeranjang);
  } else {
    keranjang.push({
      idBarang, kode: barang.kode, nama: namaLengkap(barang),
      satuan: barang.satuan,
      hargaJual: barang.hargaJual,
      hargaBeli: barang.hargaBeli,
      jumlah
    });
    barisTerakhirDitambah = keranjang.length - 1;
  }
  gambarKeranjang();
  gambarPilihanBarang();
  const daftar = $('#daftar-keranjang');
  if (daftar) daftar.scrollTop = daftar.scrollHeight;
}

function ubahJumlah(indeks, jumlahBaru) {
  const item = keranjang[indeks];
  if (!item) return;
  const barang = cariBarang(item.idBarang);
  const pengali = item.pengali || 1;
  // sisa stok untuk baris ini, tanpa menghitung baris ini sendiri
  const dipakaiBarisLain = keranjang
    .filter((x, u) => x.idBarang === item.idBarang && u !== indeks)
    .reduce((j, x) => j + x.jumlah * (x.pengali || 1), 0);
  const batas = barang ? Math.floor((barang.stok - dipakaiBarisLain) / pengali) : item.jumlah;

  if (jumlahBaru <= 0) { keranjang.splice(indeks, 1); }
  else if (jumlahBaru > batas) {
    item.jumlah = Math.max(batas, 0);
    if (batas <= 0) keranjang.splice(indeks, 1);
    pesan(`Stok ${item.nama} hanya cukup untuk ${angka(Math.max(batas, 0))} ${item.satuan}.`, 'peringatan', 4000);
  } else item.jumlah = jumlahBaru;
  gambarKeranjang();
  gambarPilihanBarang();
}

let barisTerakhirDitambah = -1;   // untuk sorotan sekejap pada barang yang baru masuk

function gambarKeranjang() {
  $('#daftar-keranjang').innerHTML = keranjang.map((item, i) => {
    const barang = cariBarang(item.idBarang);
    return `<div class="baris-keranjang ${i === barisTerakhirDitambah ? 'baru' : ''}">
      ${ikonBarang(barang || { nama: item.nama })}
      <div class="rincian">
        <b>${aman(item.nama)}</b>
        <small>${item.hargaAsli && item.hargaAsli !== item.hargaJual ? `<span class="harga-coret">${angka(item.hargaAsli)}</span>` : ''}${angka(item.hargaJual)} per ${aman(item.satuan || 'pcs')}<button type="button" class="tombol-nego" data-nego="${i}" title="Sesuaikan harga tawar untuk transaksi ini">Nego</button></small>
      </div>
      <div class="kanan-baris">
        <span class="jumlah-rp">${angka(item.hargaJual * item.jumlah)}</span>
        <div class="sel-jumlah">
          <button data-kurang="${i}" aria-label="Kurangi">&minus;</button>
          <input type="text" inputmode="numeric" value="${item.jumlah}" data-jumlah="${i}" aria-label="Jumlah">
          <button data-tambah-satu="${i}" aria-label="Tambah">+</button>
          <button class="tombol-ikon" data-hapus="${i}" aria-label="Hapus">&times;</button>
        </div>
      </div>
    </div>`;
  }).join('');
  barisTerakhirDitambah = -1;

  const jumlahBarang = keranjang.reduce((j, i) => j + i.jumlah, 0);
  $('#keranjang-kosong').classList.toggle('tersembunyi', keranjang.length > 0);
  $('#jumlah-keranjang').textContent = angka(jumlahBarang);
  $('#jumlah-keranjang').classList.toggle('tersembunyi', keranjang.length === 0);
  $('#bilah-jumlah').textContent = angka(jumlahBarang) + ' barang';
  $('#bilah-keranjang').classList.toggle('tampil', keranjang.length > 0);
  if (!keranjang.length) document.body.classList.remove('keranjang-terbuka');
  hitungTotal();
}

function negoHargaKeranjang(indeks) {
  const item = keranjang[indeks];
  if (!item) return;
  const hargaAsli = item.hargaAsli || item.hargaJual;
  bukaModal({
    judul: 'Harga Nego — ' + item.nama,
    isi: `<p class="lemah">Harga normal: <b>${rupiah(hargaAsli)}</b> / ${aman(item.satuan || 'pcs')}</p>
      <label class="form-grid" style="grid-template-columns:1fr;margin-top:8px">Harga deal per ${aman(item.satuan || 'pcs')} (Rp)
        <input id="input-harga-nego" class="input uang" type="text" inputmode="numeric" value="${angka(item.hargaJual)}">
      </label>`,
    aksi: [
      { label: 'Batal', kelas: 'tombol-netral', saatKlik: tutupModal },
      { label: 'Kembalikan Normal', kelas: 'tombol-netral', saatKlik: () => {
        item.hargaJual = hargaAsli;
        delete item.hargaAsli;
        tutupModal();
        gambarKeranjang();
      }},
      { label: 'Pakai Harga Nego', kelas: 'tombol-utama', saatKlik: () => {
        const hargaBaru = nilaiAngka($('#input-harga-nego'));
        if (hargaBaru <= 0) { pesan('Harga nego harus lebih dari 0.', 'peringatan'); return; }
        if (!item.hargaAsli) item.hargaAsli = hargaAsli;
        item.hargaJual = hargaBaru;
        tutupModal();
        gambarKeranjang();
        pesan(`Harga ${item.nama} disepakati ${rupiah(hargaBaru)}.`, 'sukses');
      }}
    ]
  });
}

let modeDiskon = 'rp';   // 'rp' atau 'persen'

function hitungTotal() {
  const subtotal = keranjang.reduce((j, i) => j + i.hargaJual * i.jumlah, 0);
  let diskon;
  if (modeDiskon === 'persen') {
    let persen = nilaiAngka($('#diskon'));
    if (persen > 100) { persen = 100; $('#diskon').value = '100'; }
    diskon = Math.round(subtotal * persen / 100);
  } else {
    diskon = nilaiAngka($('#diskon'));
    // Diskon rupiah tidak boleh melebihi belanjaan. Isian hanya ditulis ulang
    // bila ada belanjaan, supaya angka yang sedang diketik tidak terhapus.
    if (diskon > subtotal) {
      diskon = subtotal;
      if (subtotal > 0) isiUang($('#diskon'), diskon);
    }
  }
  const total = subtotal - diskon;
  const bayar = nilaiAngka($('#bayar'));
  const kembalian = bayar - total;

  $('#teks-subtotal').textContent = rupiah(subtotal);
  $('#teks-total').textContent = rupiah(total);
  $('#bilah-total').textContent = rupiah(total);
  $('#teks-kembalian').textContent = (bayar === 0 && total > 0) ? 'Rp 0' : rupiah(kembalian);
  $('#teks-kembalian').style.color = kembalian < 0 ? 'var(--bahaya)' : '';
  return { subtotal, diskon, total, bayar, kembalian };
}

function kosongkanKeranjang() {
  keranjang = [];
  lupakanPenelusuran();
  $('#diskon').value = '';
  $('#bayar').value = '';
  gambarKeranjang();
  gambarPilihanBarang();
}

/* ----- menahan transaksi -----
   Pembeli lupa bawa uang, atau perlu mengambil barang lain dulu. Keranjangnya
   ditahan, kasir melayani pembeli berikutnya, lalu dilanjutkan kembali. */

function gambarTertahan() {
  const jumlah = (db.tertahan || []).length;
  $('#btn-tertahan').classList.toggle('tersembunyi', jumlah === 0);
  $('#jumlah-tertahan').textContent = angka(jumlah);
}

function tahanTransaksi() {
  if (!keranjang.length) { pesan('Keranjang masih kosong.', 'peringatan'); return; }
  db.tertahan = db.tertahan || [];
  db.tertahan.push(tandaiBaru({
    id: idBaru(), waktu: new Date().toISOString(),
    petugas: petugasSekarang?.nama || '-',
    item: keranjang.map(i => ({ ...i })),
    diskon: $('#diskon').value, modeDiskon
  }));
  simpanData();
  kosongkanKeranjang();
  gambarTertahan();
  pesan('Keranjang ditahan. Lanjutkan lewat tombol Ditahan di atas.', 'sukses', 4500);
}

function daftarTertahan() {
  const daftar = db.tertahan || [];
  if (!daftar.length) { pesan('Tidak ada keranjang yang ditahan.', 'info'); return; }
  bukaModal({
    judul: 'Keranjang Ditahan',
    isi: daftar.map(t => {
      const total = t.item.reduce((j, i) => j + i.hargaJual * i.jumlah, 0);
      return `<div class="baris-daftar">
        <span><b>${rupiah(total)}</b> &middot; ${angka(t.item.reduce((j, i) => j + i.jumlah, 0))} barang
          <br><span class="lemah kecil">${waktuSingkat(t.waktu)} &middot; ${aman(t.petugas)}
          &middot; ${aman(t.item.slice(0, 3).map(i => i.nama).join(', '))}${t.item.length > 3 ? ', ...' : ''}</span></span>
        <span style="white-space:nowrap">
          <button class="tombol tombol-utama kecil" data-lanjut="${t.id}">Lanjutkan</button>
          <button class="tombol-ikon" data-buang-tahan="${t.id}" title="Buang">&times;</button>
        </span>
      </div>`;
    }).join(''),
    aksi: [{ label: 'Tutup', kelas: 'tombol-netral', saatKlik: tutupModal }]
  });
}

async function lanjutkanTertahan(id) {
  const simpanan = (db.tertahan || []).find(t => t.id === id);
  if (!simpanan) return;
  if (keranjang.length) {
    const ya = await konfirmasi('Keranjang sedang terisi',
      'Keranjang yang sekarang akan ditahan dulu, lalu yang dipilih dilanjutkan. Teruskan?',
      'Ya, tukar', false);
    if (!ya) return;
    tahanTransaksi();
  }
  keranjang = simpanan.item.map(i => ({ ...i }));
  modeDiskon = simpanan.modeDiskon || 'rp';
  $$('.saklar-diskon button').forEach(b => b.classList.toggle('aktif', b.dataset.diskon === modeDiskon));
  $('#diskon').value = simpanan.diskon || '';
  db.tertahan = db.tertahan.filter(t => t.id !== id);
  simpanData();
  gambarTertahan();
  gambarKeranjang();
  gambarPilihanBarang();
  tutupModal();
  pesan('Keranjang dilanjutkan.', 'sukses');
}

function nomorTransaksiBaru() {
  db.nomorTerakhir += 1;
  return 'TRX' + kunciTanggal().replace(/-/g, '') + '-' + String(db.nomorTerakhir).padStart(4, '0');
}

function selesaikanTransaksi() {
  if (!keranjang.length) { pesan('Keranjang masih kosong.', 'peringatan'); return; }

  // Stok dicek ulang, siapa tahu sudah berubah sejak barang dimasukkan keranjang.
  const butuhPerBarang = {};
  for (const item of keranjang) {
    const barang = cariBarang(item.idBarang);
    if (!barang) { pesan(`Barang ${item.nama} sudah tidak ada di daftar.`, 'bahaya'); return; }
    butuhPerBarang[item.idBarang] = (butuhPerBarang[item.idBarang] || 0) + item.jumlah * (item.pengali || 1);
  }
  for (const [id, butuh] of Object.entries(butuhPerBarang)) {
    const barang = cariBarang(id);
    if (barang.stok < butuh) {
      pesan(`Stok ${barang.nama} tinggal ${barang.stok} ${barang.satuan}, kurangi dulu jumlahnya.`, 'bahaya', 5000);
      return;
    }
  }

  const { subtotal, diskon, total, bayar, kembalian } = hitungTotal();
  if (bayar < total) { pesan('Uang yang diterima belum cukup.', 'peringatan'); $('#bayar').focus(); return; }

  const trx = {
    id: idBaru(),
    nomor: nomorTransaksiBaru(),
    waktu: new Date().toISOString(),
    petugas: petugasSekarang ? petugasSekarang.nama : '-',
    item: keranjang.map(i => ({ ...i })),
    subtotal, diskon, total, bayar, kembalian, batal: false
  };

  keranjang.forEach(i => {
    const b = cariBarang(i.idBarang);
    if (b) { b.stok -= i.jumlah * (i.pengali || 1); b.stokDiperiksa = true; tandaiUbah(b, 'stok', 'stokDiperiksa'); }
  });
  db.transaksi.push(tandaiBaru(trx));
  tandaiMeta();   // nomor nota ikut maju
  simpanData();

  kosongkanKeranjang();
  tampilkanStruk(trx);
  pesan('Transaksi tersimpan. Kembalian ' + rupiah(kembalian), 'sukses');
}

/* ----- struk ----- */

function htmlStruk(trx) {
  const t = db.toko;
  const baris = trx.item.map(i => `
    <tr><td colspan="2">${aman(i.nama)}</td></tr>
    <tr><td>${angka(i.jumlah)} ${aman(i.satuan || '')} x ${angka(i.hargaJual)}</td><td class="kanan">${angka(i.hargaJual * i.jumlah)}</td></tr>`).join('');
  return `<div class="struk">
    <div class="tengah tebal">${aman(t.nama || 'TOKO')}</div>
    ${t.jenis ? `<div class="tengah">${aman(t.jenis)}</div>` : ''}
    ${t.alamat ? `<div class="tengah">${aman(t.alamat)}</div>` : ''}
    ${t.telepon ? `<div class="tengah">Telp. ${aman(t.telepon)}</div>` : ''}
    <hr>
    <table>
      <tr><td>No.</td><td class="kanan">${aman(trx.nomor)}</td></tr>
      <tr><td>Waktu</td><td class="kanan">${waktuSingkat(trx.waktu)}</td></tr>
      <tr><td>Kasir</td><td class="kanan">${aman(trx.petugas)}</td></tr>
      ${trx.pelangganNama ? `<tr><td>Pembeli</td><td class="kanan">${aman(trx.pelangganNama)}</td></tr>` : ''}
    </table>
    <hr>
    <table>${baris}</table>
    <hr>
    <table>
      <tr><td>Subtotal</td><td class="kanan">${angka(trx.subtotal)}</td></tr>
      ${trx.diskon ? `<tr><td>Diskon</td><td class="kanan">-${angka(trx.diskon)}</td></tr>` : ''}
      <tr class="tebal"><td>TOTAL</td><td class="kanan">${angka(trx.total)}</td></tr>
      <tr><td>Tunai</td><td class="kanan">${angka(trx.bayar)}</td></tr>
      <tr><td>Kembali</td><td class="kanan">${angka(trx.kembalian)}</td></tr>
    </table>
    <hr>
    <div class="tengah">${aman(t.catatanStruk || 'Terima kasih')}</div>
  </div>`;
}

function cetakStruk(trx) {
  $('#area-cetak').innerHTML = htmlStruk(trx);
  window.print();
}

function tampilkanStruk(trx) {
  bukaModal({
    judul: 'Struk ' + trx.nomor,
    isi: htmlStruk(trx),
    aksi: [
      { label: 'Tutup', kelas: 'tombol-netral', saatKlik: tutupModal },
      { label: 'Cetak Struk', kelas: 'tombol-utama', saatKlik: () => cetakStruk(trx) }
    ]
  });
}


/* ========== 6. LAYAR DAFTAR BARANG ========== */

let saringBarang = 'semua';
let halamanBarang = 1;
let jumlahPerHalamanBarang = 25;
let tundaCariBarang = 0;

/** Pembanding untuk mengurutkan daftar barang.
    `posisi` menyimpan urutan asli pemasukan barang, dipakai untuk
    "paling baru" dan "paling lama" tanpa perlu menyimpan tanggal. */
function pembandingBarang(cara, posisi) {
  // Nama utuh, supaya saudara satu merek berderet rapi; numeric, supaya
  // ukuran 9 CM tidak mendahului 20 CM seperti pada urutan huruf biasa.
  const abjad = (a, b) => namaLengkap(a).localeCompare(namaLengkap(b), 'id', { numeric: true });
  const untung = b => b.hargaJual - b.hargaBeli;
  switch (cara) {
    case 'nama-za': return (a, b) => abjad(b, a);
    case 'jual-murah': return (a, b) => (a.hargaJual - b.hargaJual) || abjad(a, b);
    case 'jual-mahal': return (a, b) => (b.hargaJual - a.hargaJual) || abjad(a, b);
    case 'untung-besar': return (a, b) => (untung(b) - untung(a)) || abjad(a, b);
    case 'stok-sedikit': return (a, b) => (a.stok - b.stok) || abjad(a, b);
    case 'stok-banyak': return (a, b) => (b.stok - a.stok) || abjad(a, b);
    case 'baru': return (a, b) => posisi.get(b.id) - posisi.get(a.id);
    case 'lama': return (a, b) => posisi.get(a.id) - posisi.get(b.id);
    default: return abjad;
  }
}

/* ----- susunan kolom daftar barang -----
   Satu daftar untuk kepala DAN isi, jadi keduanya tidak mungkin bergeser.

   'dipakai' menentukan kolom itu muncul atau tidak. Kolom tanpa 'dipakai'
   selalu muncul. Yang tidak muncul sel-nya tidak ditulis sama sekali,
   sehingga kolom lain melebar mengisi tempatnya -- bukan menyisakan ruang
   kosong. */
const KOLOM_BARANG = [
  { kunci: 'kode', judul: 'Kode', kelas: 'lemah',
    dipakai: d => d.some(b => b.kode),
    isi: b => aman(b.kode || '-') },

  { kunci: 'nama', judul: 'Nama Barang',
    isi: b => `<span class="sel-nama">${ikonBarang(b, 'ikon-mini')}<span><b>${aman(b.nama)}</b><small class="meta-mobile">${aman([b.kode, b.merek, b.tipe].filter(Boolean).join(' · ') || 'Tanpa kode')}</small><small class="harga-mobile">${b.hargaJual > 0 ? `Harga jual ${angka(b.hargaJual)}` : 'Harga jual belum diisi'}</small></span></span>` },

  { kunci: 'merek', judul: 'Merek', kelas: 'lemah',
    dipakai: d => d.some(b => b.merek),
    isi: b => aman(b.merek || '-') },

  { kunci: 'tipe', judul: 'Tipe/Ukuran', kelas: 'lemah',
    dipakai: d => d.some(b => b.tipe),
    isi: b => aman(b.tipe || '-') },

  { kunci: 'modal', judul: 'Harga Modal', kelas: 'kanan', isi: b => angka(b.hargaBeli) },

  { kunci: 'jual', judul: 'Harga Jual', kelas: 'kanan',
    isi: b => (b.hargaJual > 0
      ? `<b>${angka(b.hargaJual)}</b>`
      : '<span class="lencana lencana-peringatan">belum ada harga</span>') },

  { kunci: 'untung', judul: 'Untung', kelas: 'kanan',
    isi: b => {
      const untung = b.hargaJual - b.hargaBeli;
      return b.hargaJual > 0
        ? `<span style="color:${untung >= 0 ? 'var(--sukses)' : 'var(--bahaya)'}">${angka(untung)}</span>`
        : '&mdash;';
    } },

  { kunci: 'stok', judul: 'Stok', kelas: 'tengah',
    isi: b => {
      const lencana = !b.stokDiperiksa
        ? '<span class="lencana">belum dihitung</span>'
        : b.stok <= 0
        ? '<span class="lencana lencana-bahaya">habis</span>'
        : (b.stok <= (b.stokMinimum ?? 5) ? '<span class="lencana lencana-peringatan">menipis</span>' : '');
      return `${angka(b.stok)} ${aman(b.satuan)} ${lencana}`;
    } },

  { kunci: 'supplier', judul: 'Supplier', kelas: 'lemah',
    /* Muncul juga kalau ada riwayat harga, sebab di situlah tanda "ada yang
       lebih murah" ditampilkan -- dan tanda itu tidak berguna kalau
       kolomnya tidak ada. */
    dipakai: d => d.some(b => b.supplier || (b.riwayatModal || []).length),
    isi: b => {
      const termurah = hargaTermurah(b);
      const murah = (termurah && b.hargaBeli > 0 && termurah.harga < b.hargaBeli) ? termurah : null;
      return aman(b.supplier || '-') + (murah
        ? ` <span class="lencana lencana-baik" title="${aman(murah.supplier || 'tempat lain')} ` +
          `${angka(murah.harga)} pada ${waktuSingkat(murah.tanggal)}">&darr; ${angka(b.hargaBeli - murah.harga)}</span>`
        : '');
    } },

  { kunci: 'aksi', judul: 'Aksi', kelas: 'tengah', gaya: 'white-space:nowrap',
    isi: b => (bolehPemilik() ? `
      <span class="aksi-sel-barang">
      <button class="tombol-ikon" data-detail-barang="${b.id}" title="Lihat detail barang">&#128065;</button>
      <button class="tombol-ikon" data-riwayat-harga="${b.id}" title="Riwayat harga dan pemasok">&#128202;</button>
      <button class="tombol-ikon" data-ubah-barang="${b.id}" title="Ubah">&#9998;</button>
      <button class="tombol-ikon" data-hapus-barang="${b.id}" title="Hapus">&#128465;</button></span>`
      : '<span class="lemah kecil">&mdash;</span>') }
];

/** Menyamakan tulisan pencarian. Pengguna boleh mengetik kata-katanya dalam
    urutan apa pun, misalnya "merah baskom 24" atau "24 baskom merah". */
function teksCari(nilai) {
  return String(nilai || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function cocokCariBarang(b, pertanyaan) {
  const isi = teksCari([
    namaLengkap(b), b.kode, b.supplier, b.warna, b.lokasi, b.alias
  ].filter(Boolean).join(' '));
  return teksCari(pertanyaan).split(/\s+/).filter(Boolean).every(kata => isi.includes(kata));
}

/** Kolom mana saja yang pantas muncul untuk isi toko ini.

    Diputuskan dari SELURUH barang, bukan dari yang sedang tersaring. Kalau
    dari yang tersaring, kolomnya akan muncul dan hilang sendiri tiap kali
    mencari -- dan tabel yang berubah bentuk saat diketik membingungkan. */
function kolomTerpakai() {
  return KOLOM_BARANG.filter(k => !k.dipakai || k.dipakai(db.barang));
}

function gambarTabelBarang() {
  const cari = $('#cari-barang').value.trim();
  $('#urut-barang').value = db.toko.urutBarang || 'nama-az';
  const posisi = new Map(db.barang.map((b, i) => [b.id, i]));
  let daftar = db.barang.slice();
  if (cari) daftar = daftar.filter(b => cocokCariBarang(b, cari));
  if (saringBarang === 'menipis') daftar = daftar.filter(b => b.statusBarang !== 'tidak-dijual' && b.stokDiperiksa && b.stok <= (b.stokMinimum ?? 5) && b.stok > 0);
  if (saringBarang === 'habis') daftar = daftar.filter(b => b.statusBarang !== 'tidak-dijual' && b.stokDiperiksa && b.stok <= 0);
  if (saringBarang === 'belum-harga') daftar = daftar.filter(b => !(b.hargaJual > 0));
  daftar.sort(pembandingBarang(db.toko.urutBarang || 'nama-az', posisi));

  const jumlahStok = daftar.reduce((j, b) => j + b.stok, 0);
  const semuaPerHalaman = jumlahPerHalamanBarang === Infinity;
  const jumlahHalaman = semuaPerHalaman ? 1 : Math.max(1, Math.ceil(daftar.length / jumlahPerHalamanBarang));
  halamanBarang = Math.min(Math.max(1, halamanBarang), jumlahHalaman);
  const indeksAwal = semuaPerHalaman ? 0 : (halamanBarang - 1) * jumlahPerHalamanBarang;
  const daftarTerlihat = semuaPerHalaman ? daftar : daftar.slice(indeksAwal, indeksAwal + jumlahPerHalamanBarang);
  const indeksAkhir = indeksAwal + daftarTerlihat.length;
  // Barang boleh didaftarkan tanpa harga, jadi harus ada yang mengingatkan
  // berapa yang masih menunggu diberi harga -- kalau tidak, ia tercecer.
  const belumBerharga = db.barang.filter(b => !(b.hargaJual > 0)).length;
  $('#info-barang').innerHTML = daftar.length
    ? `Menampilkan <b>${angka(indeksAwal + 1)}–${angka(indeksAkhir)}</b> dari <b>${angka(daftar.length)}</b> hasil
       <span class="info-stok-ringkas">· total stok ${angka(jumlahStok)}</span>` +
      (belumBerharga ? ` <span class="lencana lencana-peringatan">${angka(belumBerharga)} belum ada harga</span>` : '')
    : '';

  const kolom = kolomTerpakai();
  $('#kepala-barang').innerHTML = kolom
    .map(k => `<th class="kolom-${k.kunci}${k.kelas ? ` ${k.kelas}` : ''}">${k.judul}</th>`).join('');

  $('#tabel-barang tbody').innerHTML = daftarTerlihat.map(b => '<tr>' + kolom
    .map(k => `<td class="kolom-${k.kunci}${k.kelas ? ` ${k.kelas}` : ''}"` +
      `${k.gaya ? ` style="${k.gaya}"` : ''}>${k.isi(b)}</td>`).join('') + '</tr>').join('');

  $('#barang-kosong').textContent = daftar.length ? '' :
    (db.barang.length ? 'Tidak ada barang yang cocok dengan pencarian.' : 'Belum ada barang. Klik "Tambah Barang".');
  $('#tabel-barang').classList.toggle('tersembunyi', daftar.length === 0);
  const navigasi = $('#navigasi-barang');
  navigasi.classList.toggle('tersembunyi', daftar.length === 0 || semuaPerHalaman || jumlahHalaman <= 1);
  $('#info-halaman-barang').textContent = `Halaman ${angka(halamanBarang)} dari ${angka(jumlahHalaman)}`;
  $$('[data-halaman]', navigasi).forEach(tombol => {
    const keBelakang = tombol.dataset.halaman === 'awal' || tombol.dataset.halaman === 'sebelumnya';
    tombol.disabled = keBelakang ? halamanBarang <= 1 : halamanBarang >= jumlahHalaman;
  });
}

/* ----- riwayat harga modal -----
   Satu daftar menampung dua hal yang bentuknya sama: harga berbeda antar
   pemasok, dan harga yang naik seiring waktu. Karena itu tidak ada "fitur
   pembanding pemasok" tersendiri di sini -- yang ada cuma riwayat.

   Harga survei TIDAK PERNAH mengubah harga modal. Modal hanya berubah oleh
   pembelian yang benar-benar terjadi, lewat layar Barang Masuk. Kalau survei
   ikut menentukan, laporan untung jadi lebih manis daripada kenyataan. */
function formRiwayatHarga(id) {
  const b = cariBarang(id);
  if (!b) return;
  const daftar = b.riwayatModal || [];
  const murah = hargaTermurah(b);

  const baris = daftar.length
    ? daftar.map(h => `<div class="baris-daftar">
        <span><b>${angka(h.harga)}</b>
          <span class="lencana ${h.asal === 'survei' ? 'lencana-peringatan' : 'lencana-baik'}">${h.asal === 'survei' ? 'survei' : 'dibeli'}</span>
          <br><span class="lemah kecil">${aman(h.supplier || 'tanpa nama pemasok')} &middot; ${waktuSingkat(h.tanggal)}</span></span>
      </div>`).join('')
    : '<p class="lemah">Belum ada catatan harga. Harga akan tercatat sendiri setiap kali barang masuk.</p>';

  const sorot = (murah && b.hargaBeli > 0 && murah.harga < b.hargaBeli)
    ? `<p class="lemah kecil" style="margin-top:10px"><b>Ada yang lebih murah:</b>
        ${aman(murah.supplier || 'tempat lain')} ${angka(murah.harga)},
        selisih ${angka(b.hargaBeli - murah.harga)} dari modal sekarang.</p>`
    : '';

  bukaModal({
    judul: 'Riwayat Harga ' + namaLengkap(b),
    isi: `<p class="lemah">Harga modal sekarang <b>${angka(b.hargaBeli)}</b>${b.supplier ? ' dari <b>' + aman(b.supplier) + '</b>' : ''}.
        Dihitung rata-rata tertimbang dari pembelian yang benar-benar terjadi.</p>
      ${sorot}
      <div class="daftar-sederhana" style="margin-top:14px">${baris}</div>
      <div class="form-grid" style="margin:18px 0 0">
        <label>Harga di tempat lain
          <input id="rh-harga" class="input uang" type="text" inputmode="numeric" placeholder="0"></label>
        <label>Nama pemasok
          <input id="rh-supplier" class="input" type="text" list="daftar-supplier"
                 placeholder="Contoh: Pasar Senen"></label>
      </div>
      <p class="lemah kecil">Ini harga <b>survei</b> &mdash; hasil bertanya atau melihat-lihat, bukan membeli.
        Ia hanya untuk dibandingkan dan <b>tidak mengubah harga modal</b>. Modal baru berubah kalau
        barangnya benar-benar dibeli, lewat menu Barang Masuk.</p>
      ${daftarSaranSupplier()}`,
    aksi: [
      { label: 'Tutup', kelas: 'tombol-netral', saatKlik: tutupModal },
      { label: 'Simpan Harga Survei', kelas: 'tombol-utama', saatKlik: () => simpanHargaSurvei(b.id) }
    ]
  });
}

function simpanHargaSurvei(id) {
  const b = cariBarang(id);
  if (!b) return;
  const harga = nilaiAngka($('#rh-harga'));
  const pemasok = $('#rh-supplier').value.trim();
  if (!(harga > 0)) { pesan('Isi dulu harganya.', 'peringatan'); $('#rh-harga').focus(); return; }

  catatHargaModal(b, { harga, supplier: pemasok, asal: 'survei' });
  catat('barang', `Harga survei ${namaLengkap(b)}: ${angka(harga)}` + (pemasok ? ` di ${pemasok}` : ''));
  simpanData();
  tutupModal();
  gambarTabelBarang();
  pesan('Harga survei dicatat. Harga modal tidak berubah.', 'sukses', 4500);
}

/** Satu halaman ringkas untuk menjawab tiga pertanyaan pemilik: barangnya
    yang mana, diletakkan di mana, dan stoknya berubah karena apa. */
function detailBarang(id) {
  const b = cariBarang(id);
  if (!b) return;
  const gerak = [];
  (db.barangMasuk || []).filter(x => x.idBarang === id).forEach(x => gerak.push({
    waktu: x.waktu, jumlah: Number(x.jumlah) || 0, jenis: 'Barang masuk',
    catatan: [x.supplier, x.catatan].filter(Boolean).join(' · ')
  }));
  (db.barangKeluar || []).filter(x => x.idBarang === id).forEach(x => gerak.push({
    waktu: x.waktu, jumlah: -(Number(x.jumlah) || 0),
    jenis: ALASAN_KELUAR[x.alasan] || 'Barang keluar', catatan: x.catatan || ''
  }));
  (db.transaksi || []).filter(t => !t.batal).forEach(t => {
    (t.item || []).filter(x => x.idBarang === id).forEach(x => gerak.push({
      waktu: t.waktu, jumlah: -((Number(x.jumlah) || 0) * (Number(x.pengali) || 1)),
      jenis: 'Terjual', catatan: t.nomor || ''
    }));
  });
  gerak.sort((a, z) => String(z.waktu).localeCompare(String(a.waktu)));
  const riwayat = gerak.slice(0, 20).map(g => `<div class="baris-daftar">
      <span><b>${aman(g.jenis)}</b><br><span class="lemah kecil">${waktuSingkat(g.waktu)}${g.catatan ? ' · ' + aman(g.catatan) : ''}</span></span>
      <b style="color:${g.jumlah >= 0 ? 'var(--sukses)' : 'var(--bahaya)'}">${g.jumlah >= 0 ? '+' : ''}${angka(g.jumlah)} ${aman(b.satuan)}</b>
    </div>`).join('') || '<p class="lemah">Belum ada pergerakan stok yang tercatat.</p>';
  const keterangan = [
    b.lokasi && ['Lokasi', b.lokasi], b.warna && ['Warna', b.warna],
    b.alias && ['Nama lain', b.alias], b.supplier && ['Supplier', b.supplier],
    b.kode && ['Kode', b.kode]
  ].filter(Boolean).map(x => `<div><span class="lemah kecil">${x[0]}</span><br><b>${aman(x[1])}</b></div>`).join('');

  bukaModal({
    judul: namaLengkap(b),
    isi: `<div class="detail-barang-atas">${ikonBarang(b, 'ikon-detail')}
        <div><span class="lemah kecil">STOK SEKARANG</span><div class="detail-stok">${angka(b.stok)} <small>${aman(b.satuan)}</small></div>
        <span class="lemah kecil">Modal ${rupiah(b.hargaBeli)} · Jual ${rupiah(b.hargaJual)}</span></div></div>
      ${keterangan ? `<div class="detail-barang-grid">${keterangan}</div>` : ''}
      <h3 style="margin:20px 0 8px">Riwayat barang</h3>
      <div class="daftar-sederhana">${riwayat}</div>`,
    aksi: [
      { label: 'Tutup', kelas: 'tombol-netral', saatKlik: tutupModal },
      { label: '+ Barang Masuk', kelas: 'tombol-netral', saatKlik: () => bukaGerakBarang('masuk', id) },
      { label: '− Barang Keluar', kelas: 'tombol-utama', saatKlik: () => bukaGerakBarang('keluar', id) }
    ]
  });
}

function bukaGerakBarang(jenis, id) {
  tutupModal();
  const masuk = jenis === 'masuk';
  gantiLayar(masuk ? 'layar-masuk-barang' : 'layar-keluar-barang');
  const pilih = $(masuk ? '#masuk-barang' : '#keluar-barang');
  pilih.value = id;
  if (!masuk) perbaruiRingkasKeluar();
  setTimeout(() => $(masuk ? '#masuk-jumlah' : '#keluar-jumlah').focus(), 80);
}

function formBarang(id = null) {
  const b = id ? cariBarang(id) : null;
  bukaModal({
    judul: b ? 'Ubah Barang' : 'Tambah Barang Baru',
    isi: `<div class="form-grid" style="margin:0">
        <label class="lebar-penuh">Nama barang
          <input id="f-nama" class="input" type="text" value="${aman(b?.nama || '')}"
                 list="daftar-nama" placeholder="Contoh: Baskom Stainless"></label>
        <label>Merek <span class="lemah kecil">(boleh kosong)</span>
          <input id="f-merek" class="input" type="text" value="${aman(b?.merek || '')}"
                 list="daftar-merek" placeholder="Contoh: Dalam"></label>
        <label>Tipe / Ukuran <span class="lemah kecil">(boleh kosong)</span>
          <input id="f-tipe" class="input" type="text" value="${aman(b?.tipe || '')}"
                 list="daftar-tipe" placeholder="Contoh: 24 CM"></label>
        <label>Kode <span class="lemah kecil">(boleh kosong)</span>
          <input id="f-kode" class="input" type="text" value="${aman(b?.kode || '')}"
                 list="daftar-kode"></label>
        <label>Satuan
          <input id="f-satuan" class="input" type="text" value="${aman(b?.satuan || satuanBawaan())}"
                 list="daftar-satuan" placeholder="pcs / set / lusin"></label>
        <label class="lebar-penuh">Supplier <span class="lemah kecil">(boleh kosong)</span>
          <input id="f-supplier" class="input" type="text" value="${aman(b?.supplier || '')}"
                 list="daftar-supplier" placeholder="Dari mana biasanya dibeli"></label>
        <label>Warna <span class="lemah kecil">(boleh kosong)</span>
          <input id="f-warna" class="input" type="text" value="${aman(b?.warna || '')}"
                 placeholder="Contoh: merah"></label>
        <label>Lokasi barang <span class="lemah kecil">(boleh kosong)</span>
          <input id="f-lokasi" class="input" type="text" value="${aman(b?.lokasi || '')}"
                 placeholder="Contoh: Rak A2"></label>
        <label class="lebar-penuh">Nama lain / kata panggilan <span class="lemah kecil">(boleh kosong)</span>
          <input id="f-alias" class="input" type="text" value="${aman(b?.alias || '')}"
                 placeholder="Contoh: rantang, tempat nasi"></label>
        <label>Status barang
          <select id="f-status" class="input">
            <option value="aktif" ${b?.statusBarang !== 'tidak-dijual' ? 'selected' : ''}>Aktif dijual</option>
            <option value="tidak-dijual" ${b?.statusBarang === 'tidak-dijual' ? 'selected' : ''}>Tidak dijual lagi</option>
          </select></label>
        <label>Harga modal
          <input id="f-beli" class="input uang" type="text" inputmode="numeric" value="${b ? angka(b.hargaBeli) : ''}"></label>
        <label>Harga jual
          <input id="f-jual" class="input uang" type="text" inputmode="numeric" value="${b ? angka(b.hargaJual) : ''}"></label>
        <label>Stok saat ini
          <input id="f-stok" class="input" type="number" min="0" step="1" value="${b ? b.stok : 0}"></label>
        <label class="cek-publik"><input id="f-stok-diperiksa" type="checkbox" ${b?.stokDiperiksa ? 'checked' : ''}>
          Stok ini sudah dihitung nyata</label>
        <label>Ingatkan bila stok tinggal
          <input id="f-minimum" class="input" type="number" min="0" step="1" value="${b ? (b.stokMinimum ?? 5) : 5}"></label>
      </div>
      <p class="lemah kecil" style="margin-top:12px">Nama, merek, dan tipe adalah tiga tingkat
        pengenalan barang &mdash; sama seperti buku induk toko. Merek dan tipe boleh dikosongkan.
        Untung dihitung sendiri dari harga jual dikurangi harga beli.</p>
      ${daftarSaranBarang()}
      <p style="margin-top:14px"><b>Gambar barang</b>
        <span class="lemah kecil">&mdash; kalau dibiarkan Otomatis, gambar dipilih sendiri dari nama barang</span></p>
      <input type="hidden" id="f-gambar" value="${aman(b?.gambar || '')}">
      <div class="pilih-gambar">
        <button type="button" data-pilih-gambar="" class="${b?.gambar ? '' : 'terpilih'}">
          <span class="ikon-barang">${bingkaiSvg(
            '<path d="M24 5l4.5 14.5L43 24l-14.5 4.5L24 43l-4.5-14.5L5 24l14.5-4.5z" ' + isiLembut + '/>' +
            '<path d="M24 5l4.5 14.5L43 24l-14.5 4.5L24 43l-4.5-14.5L5 24l14.5-4.5z"/>')}</span>
          Otomatis</button>
        ${Object.keys(GAMBAR_BARANG).map(k => `<button type="button" data-pilih-gambar="${k}"
          class="${b?.gambar === k ? 'terpilih' : ''}">${ikonBarang({ gambar: k })}${NAMA_GAMBAR[k]}</button>`).join('')}
      </div>
      <details class="bagian-publik-form" ${b?.publik ? 'open' : ''}>
        <summary><b>Pajangan publik</b> <span class="lemah kecil">&mdash; terpisah dari data internal</span></summary>
        <label class="cek-publik"><input id="f-publik" type="checkbox" ${b?.publik ? 'checked' : ''}>
          Tampilkan barang ini di katalog publik</label>
        <div class="form-grid">
          <label class="lebar-penuh">Nama untuk pembeli <span class="lemah kecil">(kosong = nama barang)</span>
            <input id="f-nama-publik" class="input" type="text" value="${aman(b?.namaPublik || '')}"></label>
          <label class="lebar-penuh">Keterangan singkat
            <input id="f-deskripsi-publik" class="input" type="text" value="${aman(b?.deskripsiPublik || '')}"
              placeholder="Contoh: tersedia berbagai warna"></label>
          <label>Status ketersediaan publik
            <select id="f-katalog-stok-mode" class="input">
              <option value="otomatis" ${!b || !['tersedia', 'konfirmasi', 'sembunyikan'].includes(b.katalogStokMode) ? 'selected' : ''}>Ikuti stok toko (status saja)</option>
              <option value="tersedia" ${b?.katalogStokMode === 'tersedia' ? 'selected' : ''}>Tampilkan “Tersedia”</option>
              <option value="konfirmasi" ${b?.katalogStokMode === 'konfirmasi' ? 'selected' : ''}>Perlu konfirmasi</option>
              <option value="sembunyikan" ${b?.katalogStokMode === 'sembunyikan' ? 'selected' : ''}>Sembunyikan status</option>
            </select></label>
          <label>Harga publik
            <select id="f-harga-publik-mode" class="input"><option value="tanya" selected>Tanyakan harga</option></select></label>
        </div>
        <p class="lemah kecil">Katalog hanya menerima nama, gambar, keterangan, dan status ketersediaan.
          Harga modal, supplier, jumlah stok, transaksi, dan laporan tidak pernah dikirim.</p>
      </details>`,
    aksi: [
      { label: 'Batal', kelas: 'tombol-netral', saatKlik: tutupModal },
      { label: b ? 'Simpan Perubahan' : 'Tambahkan', kelas: 'tombol-utama', saatKlik: () => simpanBarang(id) }
    ]
  });
}

function simpanBarang(id) {
  if (!bolehPemilik()) { pesan('Hanya pemilik yang boleh mengubah barang dan harga.', 'peringatan'); return; }
  const nama = $('#f-nama').value.trim();
  if (!nama) { pesan('Nama barang belum diisi.', 'peringatan'); $('#f-nama').focus(); return; }
  const isian = {
    nama,
    merek: $('#f-merek').value.trim(),
    tipe: $('#f-tipe').value.trim(),
    kode: $('#f-kode').value.trim(),
    supplier: $('#f-supplier').value.trim(),
    warna: $('#f-warna').value.trim(),
    lokasi: $('#f-lokasi').value.trim(),
    alias: $('#f-alias').value.trim(),
    statusBarang: $('#f-status').value === 'tidak-dijual' ? 'tidak-dijual' : 'aktif',
    stokDiperiksa: $('#f-stok-diperiksa').checked || (parseInt($('#f-stok').value, 10) || 0) > 0,
    publik: $('#f-publik').checked,
    namaPublik: $('#f-nama-publik').value.trim(),
    deskripsiPublik: $('#f-deskripsi-publik').value.trim(),
    hargaPublikMode: 'tanya',
    hargaPublik: 0,
    katalogStokMode: ['otomatis', 'tersedia', 'konfirmasi', 'sembunyikan'].includes($('#f-katalog-stok-mode').value)
      ? $('#f-katalog-stok-mode').value : 'otomatis',
    satuan: $('#f-satuan').value.trim() || satuanBawaan(),
    hargaBeli: nilaiAngka($('#f-beli')),
    hargaJual: nilaiAngka($('#f-jual')),
    stok: Math.max(0, parseInt($('#f-stok').value, 10) || 0),
    stokMinimum: Math.max(0, parseInt($('#f-minimum').value, 10) || 0),
    gambar: $('#f-gambar').value || ''
  };
  /* Harga sengaja TIDAK diwajibkan. Pemilik boleh mendaftarkan ratusan barang
     dengan nama dan kode saja lebih dulu, harganya menyusul. Yang menjaga
     supaya barang tanpa harga tidak terjual gratis ada di tambahKeKeranjang. */

  if (id) {
    const lama = cariBarang(id);
    // Yang dicatat hanya yang benar-benar berubah, supaya buku catatan tetap terbaca.
    const ubahan = [];
    if (namaLengkap(lama) !== namaLengkap(isian)) {
      ubahan.push(`nama "${namaLengkap(lama)}" jadi "${namaLengkap(isian)}"`);
    }
    if (lama.hargaJual !== isian.hargaJual) ubahan.push(`harga jual ${angka(lama.hargaJual)} jadi ${angka(isian.hargaJual)}`);
    if (lama.hargaBeli !== isian.hargaBeli) ubahan.push(`harga beli ${angka(lama.hargaBeli)} jadi ${angka(isian.hargaBeli)}`);
    if (lama.stok !== isian.stok) ubahan.push(`stok ${angka(lama.stok)} jadi ${angka(isian.stok)}`);
    if (ubahan.length) catat('barang', `Mengubah ${isian.nama}: ` + ubahan.join(', '));
    Object.assign(lama, isian);
    tandaiUbah(lama, ...Object.keys(isian));
    /* Sekali diubah pemilik, ia bukan barang contoh lagi -- ia barang toko ini.
       Tanpa baris ini, barang contoh yang harganya sudah dibetulkan tetap
       dianggap karangan, dan aturan di awan.js akan membuangnya diam-diam
       saat dipulihkan di perangkat lain. */
    delete lama.contoh;
  } else {
    db.barang.push(tandaiSemua({ id: idBaru(), ...isian }));
    catat('barang', `Menambah barang baru "${namaLengkap(isian)}", jual ${angka(isian.hargaJual)}, stok awal ${angka(isian.stok)}`);
  }

  simpanData();
  tutupModal();
  gambarTabelBarang();
  pesan(id ? 'Barang diperbarui.' : 'Barang ditambahkan.', 'sukses');
}

async function hapusBarang(id) {
  const b = cariBarang(id);
  if (!b) return;
  if (!bolehPemilik()) { pesan('Hanya pemilik yang boleh menghapus barang.', 'peringatan'); return; }
  const ya = await konfirmasi('Hapus barang',
    `Hapus <b>${aman(b.nama)}</b> dari daftar? Riwayat penjualan yang sudah terjadi tetap tersimpan.`,
    'Ya, hapus');
  if (!ya) return;
  db.barang = db.barang.filter(x => x.id !== id);
  tandaiDihapus('barang', id);
  keranjang = keranjang.filter(i => i.idBarang !== id);
  catat('barang', `Menghapus barang "${b.nama}" (stok terakhir ${angka(b.stok)})`);
  simpanData();
  gambarTabelBarang();
  pesan('Barang dihapus.', 'sukses');
}


/* ----- isi banyak barang sekaligus (halaman penuh gaya Excel, tanpa popup) ----- */

let barisIsiBanyak = [];
const barisKosongBaru = () => ({ nama: '', merek: '', tipe: '', kode: '', jual: '', beli: '', stok: '', supplier: '' });

function formImporBarang() {
  if (!bolehPemilik()) { pesan('Hanya pemilik yang boleh mengisi daftar barang.', 'peringatan'); return; }
  gantiLayar('layar-isi-banyak');
}

function siapkanIsiBanyak() {
  if (!barisIsiBanyak.length) {
    barisIsiBanyak = Array.from({ length: 8 }, barisKosongBaru);
  }
  gambarTabelIsiBanyak();
}

function cariBarangSerupa(b) {
  const kunci = namaLengkap(b).toLowerCase();
  return kunci ? db.barang.find(x => namaLengkap(x).toLowerCase() === kunci) : null;
}

function perbaruiRingkasIsiBanyak() {
  let baru = 0, ubah = 0;
  barisIsiBanyak.forEach(b => {
    if (!b.nama.trim()) return;
    if (cariBarangSerupa(b)) ubah++;
    else baru++;
  });
  if ($('#ringkas-isi-banyak')) {
    $('#ringkas-isi-banyak').innerHTML = (baru || ubah)
      ? `Siap disimpan: <b>${angka(baru)} barang baru</b>, <b>${angka(ubah)} perbarui barang lama</b>. (Baris kosong diabaikan)`
      : 'Ketik data barang di tabel di bawah, atau gunakan tombol Excel/CSV di atas.';
  }
}

function gambarTabelIsiBanyak() {
  const tbody = $('#tabel-isi-banyak tbody');
  if (!tbody) return;
  tbody.innerHTML = barisIsiBanyak.map((b, i) => {
    const ada = b.nama.trim() ? cariBarangSerupa(b) : null;
    const statusHtml = !b.nama.trim()
      ? '<span class="lemah kecil">-</span>'
      : (ada ? '<span class="lencana lencana-info">Perbarui lama</span>' : '<span class="lencana lencana-baik">Barang baru</span>');
    return `<tr data-ib-row="${i}">
      <td class="tengah lemah">${i + 1}</td>
      <td><input class="input" data-ib="nama" value="${aman(b.nama)}" placeholder="Nama barang"></td>
      <td><input class="input" data-ib="merek" value="${aman(b.merek)}" placeholder="Merek"></td>
      <td><input class="input" data-ib="tipe" value="${aman(b.tipe)}" placeholder="Ukuran/Tipe"></td>
      <td><input class="input" data-ib="kode" value="${aman(b.kode)}" placeholder="Kode"></td>
      <td><input class="input uang" data-ib="jual" inputmode="numeric" value="${aman(b.jual)}" placeholder="0"></td>
      <td><input class="input uang" data-ib="beli" inputmode="numeric" value="${aman(b.beli)}" placeholder="0"></td>
      <td><input class="input" data-ib="stok" type="number" min="0" step="1" value="${aman(b.stok)}" placeholder="-"></td>
      <td><input class="input" data-ib="supplier" value="${aman(b.supplier)}" placeholder="Supplier"></td>
      <td data-ib-status="${i}">${statusHtml}</td>
      <td><button type="button" class="tombol-ikon" data-ib-hapus="${i}" aria-label="Hapus baris">&times;</button></td>
    </tr>`;
  }).join('');
  perbaruiRingkasIsiBanyak();
}

function uraiTeksKeBaris(teks) {
  const lines = String(teks || '').replace(/^\uFEFF/, '').split(/\r?\n/);
  const hasil = [];
  const belah = t => {
    const sep = t.includes('\t') ? '\t' : (t.includes(';') ? ';' : ',');
    return t.split(sep).map(x => x.trim().replace(/^"(.*)"$/s, '$1').replace(/""/g, '"').trim());
  };
  lines.forEach((line, idx) => {
    if (!line.trim()) return;
    let [nama, merek, tipe, kode, jual, beli, stok, supplier] = belah(line);
    if (idx === 0 && /^nama(\s+barang)?$/i.test(nama)) return;
    if (jual === undefined && merek !== undefined && /^[\d.,]*$/.test(merek) && /^[\d.,]*$/.test(tipe || '') && /^[\d.,]*$/.test(kode || '')) {
      [jual, beli, stok] = [merek, tipe, kode];
      merek = tipe = kode = '';
    }
    if (!nama) return;
    hasil.push({
      nama, merek: merek || '', tipe: tipe || '', kode: kode || '',
      jual: jual ? angka(parseInt(String(jual).replace(/\D/g, ''), 10) || 0) : '',
      beli: beli ? angka(parseInt(String(beli).replace(/\D/g, ''), 10) || 0) : '',
      stok: stok !== undefined && stok !== '' ? String(parseInt(String(stok).replace(/\D/g, ''), 10) || 0) : '',
      supplier: supplier || ''
    });
  });
  return hasil;
}

function muatBarisDariTeks(teks) {
  const baru = uraiTeksKeBaris(teks);
  if (!baru.length) { pesan('Tidak ada baris barang yang terbaca.', 'peringatan'); return; }
  const isiSekarang = barisIsiBanyak.filter(b => b.nama.trim());
  barisIsiBanyak = [...isiSekarang, ...baru, barisKosongBaru(), barisKosongBaru()];
  gambarTabelIsiBanyak();
  pesan(`${angka(baru.length)} baris berhasil dimuat ke tabel kerja.`, 'sukses');
}

function unduhTemplateCsv() {
  const bom = '\uFEFF';
  const isi = bom + [
    'Nama Barang;Merek;Ukuran/Tipe;Kode;Harga Jual;Harga Modal;Stok;Supplier',
    'Baskom Stainless;Dalam;24 CM;BSD24;35000;27000;12;Grosir Duri',
    'Ember Plastik Besar;;80 Liter;;45000;36000;6;'
  ].join('\r\n');
  const blob = new Blob([isi], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'template-barang-pak-kamal.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function imporBarang() {
  const keAngka = t => parseInt(String(t ?? '').replace(/\D/g, ''), 10) || 0;
  const tambah = [], perbarui = [];
  barisIsiBanyak.forEach(b => {
    const nama = b.nama.trim();
    if (!nama) return;
    const isian = {
      nama, merek: b.merek.trim(), tipe: b.tipe.trim(), kode: b.kode.trim(),
      supplier: b.supplier.trim(),
      hargaJual: keAngka(b.jual), hargaBeli: keAngka(b.beli),
      stokStr: String(b.stok ?? '').trim(),
      stok: keAngka(b.stok)
    };
    const sudahAda = cariBarangSerupa(isian);
    (sudahAda ? perbarui : tambah).push({ ...isian, lama: sudahAda });
  });

  if (!tambah.length && !perbarui.length) {
    pesan('Isi minimal satu nama barang di tabel terlebih dahulu.', 'peringatan');
    return;
  }

  tambah.forEach(x => db.barang.push(tandaiSemua({
    id: idBaru(), kode: x.kode, nama: x.nama, merek: x.merek, tipe: x.tipe,
    supplier: x.supplier, riwayatModal: [], satuan: satuanBawaan(),
    hargaBeli: x.hargaBeli, hargaJual: x.hargaJual, stok: x.stok, stokMinimum: 5,
    stokDiperiksa: x.stokStr !== '', statusBarang: 'aktif', publik: false
  })));

  perbarui.forEach(x => {
    const stokDiisi = x.stokStr !== '';
    Object.assign(x.lama, {
      kode: x.kode || x.lama.kode,
      supplier: x.supplier || x.lama.supplier,
      hargaJual: x.hargaJual || x.lama.hargaJual,
      hargaBeli: x.hargaBeli || x.lama.hargaBeli,
      stok: stokDiisi ? x.stok : x.lama.stok,
      stokDiperiksa: stokDiisi || x.lama.stokDiperiksa
    });
    tandaiUbah(x.lama, 'kode', 'supplier', 'hargaJual', 'hargaBeli', 'stok', 'stokDiperiksa');
  });

  catat('barang', `Isi banyak barang: ${tambah.length} barang baru, ${perbarui.length} diperbarui`);
  simpanData();
  barisIsiBanyak = Array.from({ length: 8 }, barisKosongBaru);
  gantiLayar('layar-barang');
  pesan(`Tersimpan: ${tambah.length} barang baru, ${perbarui.length} diperbarui.`, 'sukses', 4500);
}

function unduhDaftarBarang() {
  if (!db.barang.length) { pesan('Daftar barang masih kosong.', 'peringatan'); return; }
  const sel = n => `"${String(n).replace(/"/g, '""')}"`;
  // Tujuh kolom pertama sengaja persis seurutan dengan Isi Cepat, supaya
  // berkas ini bisa dibetulkan di Excel lalu ditempel balik apa adanya.
  const baris = [['Nama Barang', 'Merek', 'Tipe/Ukuran', 'Kode', 'Harga Jual', 'Harga Modal', 'Stok',
    'Supplier', 'Satuan', 'Untung', 'Stok Minimum'].map(sel).join(';')];
  db.barang.slice()
    .sort((a, b) => namaLengkap(a).localeCompare(namaLengkap(b), 'id', { numeric: true }))
    .forEach(b => {
      baris.push([b.nama, b.merek || '', b.tipe || '', b.kode || '', b.hargaJual, b.hargaBeli, b.stok,
        b.supplier || '', b.satuan, b.hargaJual - b.hargaBeli, b.stokMinimum ?? 5].map(sel).join(';'));
    });
  unduhBerkas(`daftar-barang-${slugToko()}-${kunciTanggal()}.csv`, 'ï»¿' + baris.join('\r\n'), 'text/csv;charset=utf-8');
  pesan('Daftar barang diunduh. Bisa dibuka dengan Excel.', 'sukses');
}


/* ========== 7. LAYAR BARANG MASUK ========== */

function gambarPilihanMasuk() {
  const pilih = $('#masuk-barang');
  const terpilih = pilih.value;
  const daftar = db.barang.slice()
    .sort((a, b) => namaLengkap(a).localeCompare(namaLengkap(b), 'id', { numeric: true }));
  pilih.innerHTML = '<option value="">-- Pilih barang --</option>' +
    daftar.map(b => `<option value="${b.id}">${aman(namaLengkap(b))} (stok ${angka(b.stok)})</option>`).join('');
  if (terpilih) pilih.value = terpilih;
}

function tambahStok() {
  const id = $('#masuk-barang').value;
  const jumlah = parseInt($('#masuk-jumlah').value, 10) || 0;
  const hargaBaru = nilaiAngka($('#masuk-harga'));
  const catatan = $('#masuk-catatan').value.trim();
  const pemasok = $('#masuk-supplier').value.trim();
  const barang = cariBarang(id);

  if (!barang) { pesan('Pilih barangnya dulu.', 'peringatan'); return; }
  if (jumlah <= 0) { pesan('Jumlah masuk harus lebih dari 0.', 'peringatan'); return; }

  const stokLama = barang.stok;
  barang.stok += jumlah;
  barang.stokDiperiksa = true;
  tandaiUbah(barang, 'stok', 'stokDiperiksa');

  if (hargaBaru > 0) {
    /* Rata-rata tertimbang, bukan harga terakhir. Barang yang sudah di rak
       tetap dibeli dengan harga lamanya, jadi ia ikut diperhitungkan. */
    const modalLama = barang.hargaBeli;
    barang.hargaBeli = modalRataRata(stokLama, modalLama, jumlah, hargaBaru);
    barang.supplier = pemasok || barang.supplier || '';
    tandaiUbah(barang, 'hargaBeli', 'supplier');
    catatHargaModal(barang, { harga: hargaBaru, supplier: pemasok, asal: 'beli' });
    if (barang.hargaBeli !== modalLama) {
      catat('barang', `Harga modal ${barang.nama} jadi ${angka(barang.hargaBeli)} ` +
        `(rata-rata ${angka(stokLama)} @${angka(modalLama)} dan ${angka(jumlah)} @${angka(hargaBaru)}` +
        (pemasok ? ` dari ${pemasok}` : '') + ')');
    }
  } else if (pemasok) {
    barang.supplier = pemasok;
    tandaiUbah(barang, 'supplier');
  }
  catat('stok', `Barang masuk: ${barang.nama} +${angka(jumlah)}, stok ${angka(stokLama)} jadi ${angka(barang.stok)}` +
    (catatan ? ` (${catatan})` : ''));
  db.barangMasuk.push(tandaiBaru({
    id: idBaru(), waktu: new Date().toISOString(), idBarang: barang.id, nama: barang.nama,
    jumlah, hargaBeli: hargaBaru > 0 ? hargaBaru : barang.hargaBeli,
    supplier: pemasok, catatan, petugas: petugasSekarang?.nama || '-'
  }));
  simpanData();

  $('#masuk-jumlah').value = 1;
  $('#masuk-harga').value = '';
  $('#masuk-catatan').value = '';
  $('#masuk-supplier').value = '';
  gambarPilihanMasuk();
  gambarRiwayatMasuk();
  pesan(`${barang.nama} bertambah ${jumlah}. Stok sekarang ${barang.stok}.`, 'sukses', 3500);
}

function gambarRiwayatMasuk() {
  const daftar = db.barangMasuk.slice().reverse().slice(0, 30);
  $('#tabel-masuk tbody').innerHTML = daftar.map(m => `<tr>
      <td class="lemah">${waktuSingkat(m.waktu)}</td>
      <td>${aman(m.nama)}</td>
      <td class="tengah"><b>+${angka(m.jumlah)}</b></td>
      <td class="kanan">${angka(m.hargaBeli)}</td>
      <td class="lemah">${aman(m.supplier || '-')}</td>
      <td class="lemah">${aman(m.catatan || '-')}</td>
    </tr>`).join('');
  $('#masuk-kosong').textContent = daftar.length ? '' : 'Belum ada catatan barang masuk.';
  $('#tabel-masuk').classList.toggle('tersembunyi', daftar.length === 0);
}


/* ========== 7B. BARANG KELUAR DI LUAR PENJUALAN ========== */

const ALASAN_KELUAR = {
  rusak: 'Rusak / pecah',
  dipakai: 'Dipakai sendiri',
  hilang: 'Hilang',
  retur: 'Retur ke pemasok',
  koreksi: 'Koreksi hasil hitung',
  lain: 'Lainnya'
};

function gambarPilihanKeluar() {
  const pilih = $('#keluar-barang');
  const terpilih = pilih.value;
  const daftar = db.barang.slice()
    .sort((a, b) => namaLengkap(a).localeCompare(namaLengkap(b), 'id', { numeric: true }));
  pilih.innerHTML = '<option value="">-- Pilih barang --</option>' +
    daftar.map(b => `<option value="${b.id}">${aman(namaLengkap(b))} (stok ${angka(b.stok)})</option>`).join('');
  if (terpilih) pilih.value = terpilih;
}

function perbaruiRingkasKeluar() {
  const barang = cariBarang($('#keluar-barang').value);
  const jumlah = Math.max(0, parseInt($('#keluar-jumlah').value, 10) || 0);
  const kotak = $('#keluar-ringkas');
  kotak.classList.remove('berbahaya');
  if (!barang) {
    kotak.innerHTML = 'Pilih barang untuk melihat stok sebelum dan sesudah.';
    return;
  }
  const sesudah = barang.stok - jumlah;
  if (jumlah > barang.stok) {
    kotak.classList.add('berbahaya');
    kotak.innerHTML = `Jumlah terlalu banyak. Stok <b>${aman(barang.nama)}</b> hanya ` +
      `<b>${angka(barang.stok)} ${aman(barang.satuan)}</b>.`;
    return;
  }
  kotak.innerHTML = `<span>Stok <b>${aman(barang.nama)}</b>:</span>` +
    `<span class="panah-stok">${angka(barang.stok)} &rarr; ${angka(sesudah)}</span>` +
    `<span>${aman(barang.satuan)}</span>`;
}

function catatBarangKeluar() {
  const barang = cariBarang($('#keluar-barang').value);
  const jumlah = parseInt($('#keluar-jumlah').value, 10) || 0;
  const alasan = $('#keluar-alasan').value;
  const catatan = $('#keluar-catatan').value.trim();
  if (!barang) { pesan('Pilih barangnya dulu.', 'peringatan'); return; }
  if (jumlah <= 0) { pesan('Jumlah keluar harus lebih dari 0.', 'peringatan'); return; }
  if (jumlah > barang.stok) {
    pesan(`Stok ${barang.nama} hanya ${barang.stok} ${barang.satuan}.`, 'bahaya', 4500);
    perbaruiRingkasKeluar();
    return;
  }

  const stokLama = barang.stok;
  barang.stok -= jumlah;
  barang.stokDiperiksa = true;
  tandaiUbah(barang, 'stok', 'stokDiperiksa');
  const label = ALASAN_KELUAR[alasan] || ALASAN_KELUAR.lain;
  db.barangKeluar.push(tandaiBaru({
    id: idBaru(), waktu: new Date().toISOString(), idBarang: barang.id,
    nama: barang.nama, jumlah, alasan, catatan,
    petugas: petugasSekarang?.nama || '-'
  }));
  catat('stok', `Barang keluar: ${barang.nama} -${angka(jumlah)} (${label}), ` +
    `stok ${angka(stokLama)} jadi ${angka(barang.stok)}` + (catatan ? ` — ${catatan}` : ''));
  simpanData();

  $('#keluar-jumlah').value = 1;
  $('#keluar-catatan').value = '';
  gambarPilihanKeluar();
  gambarRiwayatKeluar();
  perbaruiRingkasKeluar();
  pesan(`${barang.nama} berkurang ${jumlah}. Stok sekarang ${barang.stok}.`, 'sukses', 4000);
}

function gambarRiwayatKeluar() {
  const daftar = db.barangKeluar.slice().reverse().slice(0, 30);
  $('#tabel-keluar tbody').innerHTML = daftar.map(k => `<tr>
      <td class="lemah">${waktuSingkat(k.waktu)}</td>
      <td>${aman(k.nama)}</td>
      <td class="tengah"><b>-${angka(k.jumlah)}</b></td>
      <td>${aman(ALASAN_KELUAR[k.alasan] || k.alasan || '-')}</td>
      <td class="lemah">${aman(k.catatan || '-')}</td>
      <td class="lemah">${aman(k.petugas || '-')}</td>
    </tr>`).join('');
  $('#keluar-kosong').textContent = daftar.length ? '' : 'Belum ada catatan barang keluar.';
  $('#tabel-keluar').classList.toggle('tersembunyi', daftar.length === 0);
}


/* ========== 7C. STOK OPNAME ========== */

function gambarStokOpname() {
  const cari = $('#cari-opname').value.trim();
  const terpilih = $('#opname-barang').value;
  let daftar = barangAktif().slice();
  if (cari) daftar = daftar.filter(b => cocokCariBarang(b, cari));
  daftar.sort((a, b) => Number(a.stokDiperiksa) - Number(b.stokDiperiksa)
    || namaLengkap(a).localeCompare(namaLengkap(b), 'id', { numeric: true }));
  $('#opname-barang').innerHTML = daftar.map(b => `<option value="${b.id}">${b.stokDiperiksa ? '' : 'BELUM DIHITUNG · '}${aman(namaLengkap(b))} · catatan ${angka(b.stok)} ${aman(b.satuan)}</option>`).join('');
  if (terpilih && daftar.some(b => b.id === terpilih)) $('#opname-barang').value = terpilih;
  const belum = barangBelumDihitung();
  $('#opname-kemajuan').textContent = belum.length ? `${angka(belum.length)} belum dihitung` : 'Semua sudah dihitung';
  $('#daftar-belum-dihitung').innerHTML = belum.length
    ? belum.slice(0, 40).map(b => `<button class="baris-daftar baris-pilih-opname" data-pilih-opname="${b.id}">
        <span>${ikonBarang(b, 'ikon-mini')} <b>${aman(namaLengkap(b))}</b></span><span class="lemah kecil">Hitung sekarang &rsaquo;</span></button>`).join('')
    : '<p class="lemah">Semua barang aktif sudah pernah dihitung. Lakukan hitung ulang secara berkala untuk menjaga stok tetap benar.</p>';
  perbaruiRingkasOpname();
}

function perbaruiRingkasOpname() {
  const barang = cariBarang($('#opname-barang').value);
  $('#opname-tercatat').value = barang ? `${angka(barang.stok)} ${barang.satuan}` : '-';
  const nyataTeks = $('#opname-nyata').value;
  if (!barang) { $('#opname-ringkas').innerHTML = 'Pilih barang yang akan dihitung.'; return; }
  if (nyataTeks === '') {
    $('#opname-ringkas').innerHTML = `Stok di aplikasi: <b>${angka(barang.stok)} ${aman(barang.satuan)}</b>. Masukkan jumlah yang ada di toko.`;
    return;
  }
  const nyata = Math.max(0, parseInt(nyataTeks, 10) || 0);
  const selisih = nyata - barang.stok;
  $('#opname-ringkas').innerHTML = selisih === 0
    ? `<b>Cocok.</b> Stok tetap ${angka(nyata)} ${aman(barang.satuan)}.`
    : `Stok akan dikoreksi <b>${angka(barang.stok)} &rarr; ${angka(nyata)} ${aman(barang.satuan)}</b>
       (${selisih > 0 ? '+' : ''}${angka(selisih)}).`;
}

function simpanStokOpname() {
  const barang = cariBarang($('#opname-barang').value);
  if (!barang) { pesan('Pilih barang yang sudah dihitung.', 'peringatan'); return; }
  if ($('#opname-nyata').value === '') { pesan('Isi jumlah yang ada di toko.', 'peringatan'); $('#opname-nyata').focus(); return; }
  const nyata = Math.max(0, parseInt($('#opname-nyata').value, 10) || 0);
  const lama = barang.stok;
  const selisih = nyata - lama;
  const catatan = $('#opname-catatan').value.trim();
  barang.stok = nyata;
  barang.stokDiperiksa = true;
  tandaiUbah(barang, 'stok', 'stokDiperiksa');
  const dasar = `Hasil hitung stok: ${barang.nama} ${angka(lama)} jadi ${angka(nyata)}`;
  if (selisih > 0) {
    db.barangMasuk.push(tandaiBaru({ id: idBaru(), waktu: new Date().toISOString(), idBarang: barang.id,
      nama: barang.nama, jumlah: selisih, hargaBeli: barang.hargaBeli, supplier: '',
      catatan: 'Penyesuaian hasil hitung stok' + (catatan ? ` · ${catatan}` : ''), petugas: petugasSekarang?.nama || '-' }));
  } else if (selisih < 0) {
    db.barangKeluar.push(tandaiBaru({ id: idBaru(), waktu: new Date().toISOString(), idBarang: barang.id,
      nama: barang.nama, jumlah: Math.abs(selisih), alasan: 'koreksi',
      catatan: 'Penyesuaian hasil hitung stok' + (catatan ? ` · ${catatan}` : ''), petugas: petugasSekarang?.nama || '-' }));
  }
  catat('stok', dasar + (catatan ? ` (${catatan})` : ''));
  simpanData();
  $('#opname-nyata').value = '';
  $('#opname-catatan').value = '';
  gambarStokOpname();
  pesan(selisih ? `Stok ${barang.nama} dikoreksi menjadi ${angka(nyata)}.` : `Stok ${barang.nama} sudah cocok.`, 'sukses');
}


/* ========== 8. LAYAR LAPORAN ========== */

const labaTransaksi = trx =>
  trx.item.reduce((j, i) => j + (i.hargaJual - (i.hargaBeli || 0)) * i.jumlah, 0) - (trx.diskon || 0);

function setRentang(nama) {
  const kini = new Date();
  let dari = new Date(kini), sampai = new Date(kini);
  if (nama === 'kemarin') { dari.setDate(dari.getDate() - 1); sampai = new Date(dari); }
  if (nama === '7hari') dari.setDate(dari.getDate() - 6);
  if (nama === 'bulan-ini') dari = new Date(kini.getFullYear(), kini.getMonth(), 1);
  if (nama === 'semua') {
    const paling = db.transaksi.reduce((p, t) => Math.min(p, new Date(t.waktu).getTime()), Date.now());
    dari = new Date(paling);
  }
  $('#dari-tanggal').value = kunciTanggal(dari);
  $('#sampai-tanggal').value = kunciTanggal(sampai);
}

function transaksiTerpilih() {
  const dari = $('#dari-tanggal').value || kunciTanggal();
  const sampai = $('#sampai-tanggal').value || kunciTanggal();
  const a = new Date(dari + 'T00:00:00').getTime();
  const b = new Date(sampai + 'T23:59:59.999').getTime();
  return db.transaksi
    .filter(t => { const w = new Date(t.waktu).getTime(); return w >= a && w <= b; })
    .sort((x, y) => new Date(y.waktu) - new Date(x.waktu));
}

function gambarLaporan() {
  if (!$('#dari-tanggal').value) setRentang('hari-ini');
  const semua = transaksiTerpilih();
  const sah = semua.filter(t => !t.batal);

  const omzet = sah.reduce((j, t) => j + t.total, 0);
  const laba = sah.reduce((j, t) => j + labaTransaksi(t), 0);
  const jumlahBarang = sah.reduce((j, t) => j + t.item.reduce((k, i) => k + i.jumlah * (i.pengali || 1), 0), 0);
  const rata = sah.length ? omzet / sah.length : 0;

  $('#ringkas-laporan').innerHTML = `
    <div class="ringkas"><div class="label">${bolehPemilik() ? 'Omzet' : 'Penjualan Saya'}</div>
      <div class="nilai hijau">${rupiah(omzet)}</div></div>
    ${bolehPemilik() ? `<div class="ringkas"><div class="label">Untung Kotor</div><div class="nilai">${rupiah(laba)}</div></div>` : ''}
    <div class="ringkas"><div class="label">Transaksi</div><div class="nilai">${angka(sah.length)}</div></div>
    <div class="ringkas"><div class="label">Barang Terjual</div><div class="nilai">${angka(jumlahBarang)}</div></div>
    <div class="ringkas"><div class="label">Rata-rata per Nota</div><div class="nilai">${rupiah(rata)}</div></div>`;

  // barang terlaris
  const hitung = {};
  sah.forEach(t => t.item.forEach(i => {
    hitung[i.nama] ??= { jumlah: 0, omzet: 0 };
    hitung[i.nama].jumlah += i.jumlah;
    hitung[i.nama].omzet += i.hargaJual * i.jumlah;
  }));
  const terlaris = Object.entries(hitung).sort((a, b) => b[1].jumlah - a[1].jumlah).slice(0, 6);
  const puncak = terlaris[0]?.[1].jumlah || 1;
  $('#terlaris').innerHTML = terlaris.length ? terlaris.map(([nama, d]) => `
      <div class="batang-bungkus">
        <div class="batang-label"><span>${aman(nama)}</span><b>${angka(d.jumlah)} pcs &middot; ${rupiah(d.omzet)}</b></div>
        <div class="batang"><i style="width:${(d.jumlah / puncak * 100).toFixed(1)}%"></i></div>
      </div>`).join('') : '<div class="kosong">Belum ada penjualan pada rentang ini.</div>';

  // per petugas
  const perOrang = {};
  sah.forEach(t => {
    perOrang[t.petugas] ??= { jumlah: 0, omzet: 0 };
    perOrang[t.petugas].jumlah += 1;
    perOrang[t.petugas].omzet += t.total;
  });
  const daftarOrang = Object.entries(perOrang).sort((a, b) => b[1].omzet - a[1].omzet);
  $('#per-petugas').innerHTML = daftarOrang.length ? daftarOrang.map(([nama, d]) => `
      <div class="baris-daftar"><span><b>${aman(nama)}</b><br><span class="lemah kecil">${angka(d.jumlah)} transaksi</span></span>
      <b>${rupiah(d.omzet)}</b></div>`).join('') : '<div class="kosong">Belum ada data.</div>';

  // daftar transaksi
  $('#tabel-transaksi tbody').innerHTML = semua.map(t => `
    <tr class="${t.batal ? 'batal' : ''}">
      <td>${aman(t.nomor)}${t.batal ? ' <span class="lencana lencana-bahaya">batal</span>' : ''}</td>
      <td class="lemah">${waktuSingkat(t.waktu)}</td>
      <td>${aman(t.petugas)}</td>
      <td class="tengah">${angka(t.item.reduce((j, i) => j + i.jumlah, 0))}</td>
      <td class="kanan"><b>${angka(t.total)}</b></td>
      <td class="tengah" style="white-space:nowrap">
        <button class="tombol-ikon" data-detail="${t.id}" title="Lihat detail">&#128065;</button>
        ${t.batal ? '' : `<button class="tombol-ikon" data-batalkan="${t.id}" title="Batalkan transaksi">&#8630;</button>`}
      </td>
    </tr>`).join('');
  gambarArsip();
  $('#transaksi-kosong').textContent = semua.length ? '' : 'Tidak ada transaksi pada rentang tanggal ini.';
  $('#tabel-transaksi').classList.toggle('tersembunyi', semua.length === 0);
}

/** Rekap bulan yang notanya sudah diringkas. */
function gambarArsip() {
  const arsip = db.arsip || {};
  const bulan = Object.keys(arsip).sort().reverse();
  $('#kartu-arsip').classList.toggle('tersembunyi', bulan.length === 0 || !bolehPemilik());
  if (!bulan.length) return;

  const namaBulan = kunci => {
    const [tahun, bln] = kunci.split('-');
    return new Date(Number(tahun), Number(bln) - 1, 1)
      .toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  };

  $('#tabel-arsip tbody').innerHTML = bulan.map(k => {
    const r = arsip[k];
    const terlaris = Object.entries(r.perBarang || {})
      .sort((a, b) => b[1].jumlah - a[1].jumlah).slice(0, 2)
      .map(([nama, d]) => `${aman(nama)} (${angka(d.jumlah)})`).join(', ');
    return `<tr>
      <td><b>${aman(namaBulan(k))}</b></td>
      <td class="tengah">${angka(r.jumlahNota)}</td>
      <td class="kanan">${angka(r.omzet)}</td>
      <td class="kanan">${angka(r.laba)}</td>
      <td class="tengah">${angka(r.jumlahBarang)}</td>
      <td class="lemah kecil">${terlaris || '-'}</td>
    </tr>`;
  }).join('');
}

function detailTransaksi(id) {
  const t = db.transaksi.find(x => x.id === id);
  if (!t) return;
  bukaModal({
    judul: 'Transaksi ' + t.nomor,
    isi: htmlStruk(t) + (t.batal ? `<p style="color:var(--bahaya);text-align:center"><b>Transaksi ini dibatalkan</b><br>
      <span class="kecil">${aman(t.alasanBatal || '')}</span></p>` : ''),
    aksi: [
      { label: 'Tutup', kelas: 'tombol-netral', saatKlik: tutupModal },
      { label: 'Cetak Ulang', kelas: 'tombol-utama', saatKlik: () => cetakStruk(t) }
    ]
  });
}

async function batalkanTransaksi(id) {
  const t = db.transaksi.find(x => x.id === id);
  if (!t || t.batal) return;
  const ya = await konfirmasi('Batalkan transaksi',
    `Batalkan <b>${aman(t.nomor)}</b> senilai ${rupiah(t.total)}?<br>
     Stok barangnya akan dikembalikan, dan nota ini tidak lagi dihitung dalam laporan.`,
    'Ya, batalkan');
  if (!ya) return;
  t.item.forEach(i => {
    const b = cariBarang(i.idBarang);
    if (b) { b.stok += i.jumlah * (i.pengali || 1); b.stokDiperiksa = true; tandaiUbah(b, 'stok', 'stokDiperiksa'); }
  });
  t.batal = true;
  t.waktuBatal = new Date().toISOString();
  t.alasanBatal = 'Dibatalkan oleh ' + (petugasSekarang?.nama || '-');
  catat('nota', `Membatalkan nota ${t.nomor} senilai ${angka(t.total)} (penjual: ${t.petugas}), stok dikembalikan`);
  simpanData();
  gambarLaporan();
  pesan('Transaksi dibatalkan, stok dikembalikan.', 'sukses');
}

function unduhCsv() {
  const daftar = transaksiTerpilih();
  if (!daftar.length) { pesan('Tidak ada transaksi untuk diunduh.', 'peringatan'); return; }
  const sel = n => `"${String(n).replace(/"/g, '""')}"`;
  const pemilik = bolehPemilik();
  const judul = ['Nomor', 'Waktu', 'Petugas', 'Barang', 'Jumlah', 'Harga Jual'];
  if (pemilik) judul.push('Harga Modal');
  judul.push('Subtotal Barang', 'Diskon Nota', 'Total Nota', 'Status');
  const baris = [judul.map(sel).join(';')];
  daftar.forEach(t => t.item.forEach(i => {
    const kolom = [t.nomor, waktuSingkat(t.waktu), t.petugas, i.nama, i.jumlah, i.hargaJual];
    if (pemilik) kolom.push(i.hargaBeli || 0);
    kolom.push(i.hargaJual * i.jumlah, t.diskon || 0, t.total, t.batal ? 'BATAL' : 'SAH');
    baris.push(kolom.map(sel).join(';'));
  }));
  unduhBerkas(`laporan-${slugToko()}-${$('#dari-tanggal').value}-sampai-${$('#sampai-tanggal').value}.csv`,
    'ï»¿' + baris.join('\r\n'), 'text/csv;charset=utf-8');
  pesan('Berkas laporan diunduh.', 'sukses');
}


/* ========== 8b. LAYAR TUTUP KASIR ========== */

/** Awal giliran jaga: tutup kasir terakhir petugas ini, atau tengah malam tadi. */
function mulaiGiliran() {
  const nama = petugasSekarang?.nama || '-';
  const punyaSaya = db.tutupKasir.filter(k => k.petugas === nama);
  const awalHari = new Date(kunciTanggal() + 'T00:00:00').toISOString();
  if (!punyaSaya.length) return awalHari;
  const terakhir = punyaSaya[punyaSaya.length - 1].waktu;
  return new Date(terakhir) > new Date(awalHari) ? terakhir : awalHari;
}

function transaksiGiliran() {
  const nama = petugasSekarang?.nama || '-';
  const mulai = new Date(mulaiGiliran()).getTime();
  return db.transaksi.filter(t => !t.batal && t.petugas === nama && new Date(t.waktu).getTime() >= mulai);
}

function hitungSelisihKasir() {
  const total = transaksiGiliran().reduce((j, t) => j + t.total, 0);
  const modal = nilaiAngka($('#tutup-modal-awal'));
  const uang = nilaiAngka($('#tutup-uang'));
  const kotak = $('#tutup-selisih');
  if (!uang) { kotak.style.display = 'none'; return 0; }
  const selisih = (uang - modal) - total;
  kotak.style.display = 'flex';
  kotak.innerHTML = `<span>${selisih === 0 ? 'UANG PAS' : (selisih > 0 ? 'UANG LEBIH' : 'UANG KURANG')}</span>
    <b>${rupiah(Math.abs(selisih))}</b>`;
  kotak.style.color = selisih === 0 ? 'var(--sukses)' : 'var(--bahaya)';
  return selisih;
}

function gambarTutupKasir() {
  const trx = transaksiGiliran();
  const total = trx.reduce((j, t) => j + t.total, 0);
  $('#tutup-ringkas').innerHTML = `
    <div class="ringkas"><div class="label">Giliran Dimulai</div>
      <div class="nilai" style="font-size:18px">${waktuSingkat(mulaiGiliran())}</div></div>
    <div class="ringkas"><div class="label">Nota Giliran Ini</div><div class="nilai">${angka(trx.length)}</div></div>
    <div class="ringkas"><div class="label">Penjualan Tercatat</div><div class="nilai hijau">${rupiah(total)}</div></div>`;
  hitungSelisihKasir();
  gambarRiwayatTutup();
}

async function simpanTutupKasir() {
  const trx = transaksiGiliran();
  const total = trx.reduce((j, t) => j + t.total, 0);
  const modal = nilaiAngka($('#tutup-modal-awal'));
  const uang = nilaiAngka($('#tutup-uang'));
  if (!uang) { pesan('Isi dulu jumlah uang yang ada di laci.', 'peringatan'); $('#tutup-uang').focus(); return; }

  const selisih = (uang - modal) - total;
  const kata = selisih === 0 ? 'PAS' : (selisih > 0 ? `LEBIH ${rupiah(selisih)}` : `KURANG ${rupiah(-selisih)}`);
  const ya = await konfirmasi('Catat tutup kasir',
    `Penjualan tercatat: <b>${rupiah(total)}</b> dari ${trx.length} nota.<br>
     Uang di laci: <b>${rupiah(uang)}</b>, modal awal ${rupiah(modal)}.<br><br>
     Hasil hitungan: <b>${kata}</b>.<br><br>
     Catatan ini masuk buku catatan dan tidak bisa dihapus dari dalam aplikasi.`,
    'Ya, catat sekarang', false);
  if (!ya) return;

  const keterangan = $('#tutup-catatan').value.trim();
  db.tutupKasir.push(tandaiBaru({
    id: idBaru(), waktu: new Date().toISOString(), petugas: petugasSekarang?.nama || '-',
    mulai: mulaiGiliran(), jumlahNota: trx.length, totalSistem: total,
    modalAwal: modal, uangDihitung: uang, selisih, catatan: keterangan
  }));
  catat('kasir', `Tutup kasir: sistem ${angka(total)} dari ${trx.length} nota, laci ${angka(uang)}, hasil ${kata}` +
    (keterangan ? ` (${keterangan})` : ''));
  simpanData();

  $('#tutup-uang').value = '';
  $('#tutup-modal-awal').value = '';
  $('#tutup-catatan').value = '';
  gambarTutupKasir();
  pesan('Tutup kasir tercatat. Hasil: ' + kata, selisih === 0 ? 'sukses' : 'peringatan', 5000);
}

function gambarRiwayatTutup() {
  let daftar = db.tutupKasir.slice().reverse();
  if (!bolehPemilik()) daftar = daftar.filter(k => k.petugas === petugasSekarang?.nama);
  daftar = daftar.slice(0, 40);

  $('#tabel-tutup tbody').innerHTML = daftar.map(k => {
    const warna = k.selisih === 0 ? 'var(--sukses)' : 'var(--bahaya)';
    const kata = k.selisih === 0 ? 'pas' : (k.selisih > 0 ? 'lebih' : 'kurang');
    return `<tr>
      <td class="lemah">${waktuSingkat(k.waktu)}</td>
      <td>${aman(k.petugas)}</td>
      <td class="kanan">${angka(k.totalSistem)}</td>
      <td class="kanan">${angka(k.uangDihitung)}</td>
      <td class="kanan" style="color:${warna}"><b>${angka(Math.abs(k.selisih))}</b> ${kata}</td>
      <td class="lemah">${aman(k.catatan || '-')}</td>
    </tr>`;
  }).join('');
  $('#tutup-kosong').textContent = daftar.length ? '' : 'Belum ada riwayat tutup kasir.';
  $('#tabel-tutup').classList.toggle('tersembunyi', daftar.length === 0);
}


/* ========== 8c. LAYAR BUKU CATATAN ========== */

let saringCatatan = 'semua';

function gambarCatatan() {
  let daftar = db.catatan.slice().reverse();
  if (saringCatatan !== 'semua') daftar = daftar.filter(c => c.jenis === saringCatatan);
  const jumlahSemua = daftar.length;
  daftar = daftar.slice(0, 300);

  $('#daftar-catatan').innerHTML = daftar.map(c => `
    <div class="catatan-baris ${aman(c.jenis)}">
      <span class="waktu">${waktuSingkat(c.waktu)}</span>
      <span><span class="siapa">${aman(c.petugas)}</span>
        <span class="lemah kecil">${aman(c.peran || '')}</span><br>${aman(c.teks)}</span>
    </div>`).join('') + (jumlahSemua > 300
      ? `<p class="lemah kecil" style="margin-top:10px">Menampilkan 300 catatan terbaru dari ${angka(jumlahSemua)}.</p>` : '');

  $('#catatan-kosong').textContent = daftar.length ? '' : 'Belum ada catatan pada saringan ini.';
}


/* ========== 9. LAYAR PENGATURAN ========== */

function gambarPenyimpanan() {
  const persen = persenPenyimpanan();
  const batang = $('#meteran-isi');
  batang.style.width = Math.max(2, persen) + '%';
  batang.className = persen >= AMBANG_RAPIKAN ? 'bahaya'
    : (persen >= AMBANG_PERINGATAN ? 'peringatan' : '');
  const bulanArsip = Object.keys(db.arsip || {}).length;
  $('#info-penyimpanan').innerHTML =
    `Terpakai <b>${persen}%</b> (${(ukuranData() / 1024).toFixed(0)} KB) &middot;
     <b>${angka(db.transaksi.length)}</b> nota rinci tersimpan` +
    (bulanArsip ? ` &middot; ${angka(bulanArsip)} bulan sudah diringkas` : '');
}

const PIN_MUDAH_DITEBAK = ['123456', '1234', '000000', '0000', '111111', '1111',
  '123123', '654321', '4321', '121212'];

function gambarPin() {
  const p = pemilikToko();
  let teks;
  if (!p || !p.pin) {
    teks = `<span class="lencana lencana-bahaya">Perlu bantuan</span>
      Kasir ini <b>belum punya PIN</b>. Hubungi pengelola sistem untuk pemasangan
      PIN tanpa mengubah data toko.`;
  } else {
    teks = `<span class="lencana lencana-sukses">Terkunci</span>
      PIN yang sekarang tetap berlaku dan tidak dapat diganti dari aplikasi.`;
  }
  $('#ringkas-pin').innerHTML = teks;
}

/** Pemilik memberikan atau mengganti PIN seorang petugas. Mengganti PIN diri
    sendiri menuntut PIN lama, supaya orang lain yang menemukan kasir dalam
    keadaan terbuka tidak dapat mengunci pemiliknya di luar. */
function formPinPetugas(id) {
  const p = db.petugas.find(x => x.id === id);
  if (!p) return;
  const diriSendiri = !!(petugasSekarang && petugasSekarang.id === p.id);
  const adaPin = !!p.pin;

  const isianLama = (diriSendiri && adaPin)
    ? `<label class="lebar-penuh">PIN Anda sekarang
         <input id="pp-lama" class="input" type="password" inputmode="numeric" maxlength="6"
                autocomplete="off" placeholder="••••••"></label>`
    : '';

  const aksi = [{ label: 'Batal', kelas: 'tombol-netral', saatKlik: tutupModal }];
  if (adaPin) {
    aksi.push({
      label: 'Kosongkan PIN', kelas: 'tombol-netral',
      saatKlik: () => hapusPinPetugas(p, diriSendiri)
    });
  }
  aksi.push({
    label: adaPin ? 'Ganti PIN' : 'Beri PIN', kelas: 'tombol-utama',
    saatKlik: () => simpanPinPetugas(p, diriSendiri)
  });

  bukaModal({
    judul: 'PIN untuk ' + p.nama,
    isi: `<p class="lemah">${adaPin
        ? 'Orang ini sudah punya PIN. Isi PIN baru untuk menggantinya.'
        : 'Orang ini belum punya PIN, jadi siapa pun bisa masuk memakai namanya.'}</p>
      <div class="form-grid" style="margin:16px 0 0">
        ${isianLama}
        <label>PIN baru <span class="lemah kecil">(4 sampai 6 angka)</span>
          <input id="pp-baru" class="input" type="password" inputmode="numeric" maxlength="6"
                 autocomplete="off" placeholder="••••••"></label>
        <label>Ulangi PIN
          <input id="pp-ulang" class="input" type="password" inputmode="numeric" maxlength="6"
                 autocomplete="off" placeholder="••••••"></label>
      </div>
      <p id="pp-pesan" class="kecil" style="color:var(--bahaya);min-height:18px;margin-top:10px"></p>
      <p class="lemah kecil">Sampaikan angkanya langsung kepada yang bersangkutan.
        Aplikasi tidak pernah menampilkannya lagi setelah disimpan.</p>`,
    aksi
  });

  $$('#modal-isi input').forEach(el => {
    el.addEventListener('input', () => { el.value = el.value.replace(/\D/g, ''); });
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter') simpanPinPetugas(p, diriSendiri);
    });
  });
}

/* Pintu ini memakai gembok yang sama dengan layar kunci. Tanpa itu, ia
   menjadi tempat menebak PIN tanpa batas bagi siapa pun yang menemukan
   kasir dalam keadaan terbuka. */
async function pinLamaSah(p, diriSendiri) {
  if (!diriSendiri || !p.pin) return true;
  const sisa = sisaKunciPin(p);
  if (sisa > 0) {
    $('#pp-pesan').textContent = `Terlalu banyak salah. Tunggu ${katakanSisaKunci(sisa)}.`;
    return false;
  }
  const lama = ($('#pp-lama')?.value || '').replace(/\D/g, '');
  let cocok = false;
  try { cocok = await sidikCocok(lama, p.pin); } catch (e) { cocok = false; }
  if (!cocok) {
    catatGagalPin(p);
    const baru = sisaKunciPin(p);
    $('#pp-pesan').textContent = baru > 0
      ? `Terlalu banyak salah. Tunggu ${katakanSisaKunci(baru)}.`
      : 'PIN Anda sekarang salah.';
    return false;
  }
  bersihkanGagalPin(p);
  return true;
}

async function simpanPinPetugas(p, diriSendiri) {
  // Disimpan sebelum isiannya dikosongkan, sebab server menuntut PIN lama.
  const lamaUntukServer = ($('#pp-lama')?.value || '').replace(/\D/g, '');
  if (!await pinLamaSah(p, diriSendiri)) return;
  const baru = $('#pp-baru').value.replace(/\D/g, '');
  const ulang = $('#pp-ulang').value.replace(/\D/g, '');
  if (baru.length < 4 || baru.length > 6) {
    $('#pp-pesan').textContent = 'PIN harus empat sampai enam angka.';
    return;
  }
  if (baru !== ulang) { $('#pp-pesan').textContent = 'Dua isian PIN belum sama.'; return; }
  if (PIN_MUDAH_DITEBAK.includes(baru)) {
    $('#pp-pesan').textContent = 'Pilih angka yang tidak mudah ditebak, bukan 123456 atau 0000.';
    return;
  }
  p.pin = await buatSidikPin(baru);
  p.panjangPin = baru.length;
  p.pinBawaan = false;
  bersihkanGagalPin(p);
  /* Sidik PIN tidak pernah ikut terkirim lewat penyimpanan biasa -- server
     selalu mengabaikannya di sana. Jadi penggantian PIN harus lewat pintunya
     sendiri, kalau tidak PIN baru ini hanya berlaku di perangkat ini. */
  if (typeof awanGantiPin === 'function') {
    const hasil = await awanGantiPin(p, lamaUntukServer, p.pin, baru.length);
    if (hasil === false) {
      $('#pp-pesan').textContent = 'Server menolak penggantian PIN. Coba lagi.';
      return;
    }
  }
  catat('sistem', `Memberi atau mengganti PIN untuk ${p.nama}`);
  simpanData();
  tutupModal();
  gambarPengaturan();
  pesan(`PIN ${p.nama} tersimpan. Sampaikan angkanya kepada yang bersangkutan.`, 'sukses', 6000);
}

async function hapusPinPetugas(p, diriSendiri) {
  if (!await pinLamaSah(p, diriSendiri)) return;
  tutupModal();
  const ya = await konfirmasi('Kosongkan PIN',
    `Setelah dikosongkan, siapa pun bisa masuk memakai nama <b>${aman(p.nama)}</b>
     tanpa ditanya apa pun.`, 'Ya, kosongkan');
  if (!ya) return;
  p.pin = '';
  p.panjangPin = 0;
  p.pinBawaan = false;
  bersihkanGagalPin(p);
  catat('sistem', `Mengosongkan PIN ${p.nama}`);
  simpanData();
  gambarPengaturan();
  pesan('PIN dikosongkan.', 'sukses');
}

function petunjukLupaPin() {
  bukaModal({
    judul: 'Lupa PIN',
    isi: `<p>PIN tidak bisa dilihat dari dalam aplikasi, tetapi <b>data toko tidak ikut hilang
        karenanya.</b> Ada dua jalan keluar:</p>
      <p style="margin-top:14px"><b>1. Pulihkan cadangan lama.</b><br>
        <span class="lemah">Pengaturan &rarr; Pulihkan dari Cadangan, pilih berkas yang dibuat
        sebelum PIN itu dipasang. Penjualan setelah tanggal cadangan itu akan hilang.</span></p>
      <p style="margin-top:12px"><b>2. Minta bantuan yang memasang aplikasi ini.</b><br>
        <span class="lemah">PIN dapat dihapus lewat alat pengembang browser tanpa menghilangkan
        satu pun data penjualan. Caranya tersimpan di berkas
        <b>Cara Reset PIN Kasir.txt</b> di Desktop.</span></p>
      <p class="lemah kecil" style="margin-top:14px">Karena jalan kedua itu ada, PIN ini memang
        pagar ketertiban, bukan brankas. Yang dijaganya sungguh-sungguh ada dua:
        menebak-nebak di papan angka &mdash; lima kali salah dan jedanya berlipat dua
        sampai seperempat jam &mdash; dan mengintip isi penyimpanan browser, sebab
        angkanya tidak pernah tersimpan di sana.</p>`,
    aksi: [{ label: 'Mengerti', kelas: 'tombol-utama', saatKlik: tutupModal }]
  });
}

/* ========== KATALOG PUBLIK (DIKELOLA DARI AREA INTERNAL) ========== */

function barangKatalogTersaring() {
  const q = ($('#cari-katalog-admin')?.value || '').trim().toLowerCase();
  const saring = $('#saring-katalog-admin')?.value || 'semua';
  return db.barang.filter(b => {
    const cocok = !q || [b.nama, b.merek, b.tipe, b.kode, b.alias, b.namaPublik]
      .some(x => String(x || '').toLowerCase().includes(q));
    if (!cocok) return false;
    if (saring === 'belum') return !b.publik;
    if (saring === 'tayang') return b.publik && b.statusBarang !== 'tidak-dijual';
    if (saring === 'tersedia') return b.statusBarang !== 'tidak-dijual' && b.stokDiperiksa && b.stok > 0;
    return true;
  });
}

function ringkasanKatalog() {
  const aktif = db.barang.filter(b => b.statusBarang !== 'tidak-dijual');
  const tayang = aktif.filter(b => b.publik);
  const teks = `<b>${angka(tayang.length)} dari ${angka(aktif.length)} barang dipajang untuk pembeli.</b>`;
  if ($('#ringkas-katalog-beranda')) $('#ringkas-katalog-beranda').innerHTML = teks;
  return { aktif, tayang, teks };
}

let halamanKatalogAdmin = 1;
let perHalamanKatalogAdmin = 25;

function gambarAturKatalog() {
  const { aktif, tayang, teks } = ringkasanKatalog();
  const hasil = barangKatalogTersaring();
  const total = hasil.length;
  const ukuran = perHalamanKatalogAdmin > 0 ? perHalamanKatalogAdmin : Math.max(1, total);
  const totalHal = Math.max(1, Math.ceil(total / ukuran));
  if (halamanKatalogAdmin > totalHal) halamanKatalogAdmin = totalHal;
  if (halamanKatalogAdmin < 1) halamanKatalogAdmin = 1;
  const mulaiIdx = (halamanKatalogAdmin - 1) * ukuran;
  const tampil = perHalamanKatalogAdmin > 0 ? hasil.slice(mulaiIdx, mulaiIdx + ukuran) : hasil;

  $('#ringkas-katalog-admin').innerHTML = `${teks}<br><span class="lemah">${angka(aktif.length - tayang.length)} belum dipajang.</span>`;

  const kontrolAtas = total ? `<div class="paginasi-kasir" style="margin-bottom:10px">
    <span class="lemah kecil">Menampilkan <b>${angka(mulaiIdx + 1)}–${angka(mulaiIdx + tampil.length)}</b> dari <b>${angka(total)}</b> barang</span>
    <div class="paginasi-aksi">
      <select id="katalog-admin-per-hal" class="input kecil" aria-label="Jumlah barang per halaman">
        <option value="10" ${perHalamanKatalogAdmin === 10 ? 'selected' : ''}>10 / hal</option>
        <option value="25" ${perHalamanKatalogAdmin === 25 ? 'selected' : ''}>25 / hal</option>
        <option value="50" ${perHalamanKatalogAdmin === 50 ? 'selected' : ''}>50 / hal</option>
        <option value="100" ${perHalamanKatalogAdmin === 100 ? 'selected' : ''}>100 / hal</option>
        <option value="0" ${perHalamanKatalogAdmin === 0 ? 'selected' : ''}>Semua (${angka(total)})</option>
      </select>
      ${totalHal > 1 ? `
        <button type="button" class="tombol tombol-netral kecil" data-kadmin-hal="${halamanKatalogAdmin - 1}" ${halamanKatalogAdmin <= 1 ? 'disabled' : ''}>&lsaquo;</button>
        <span class="kecil">Hal ${halamanKatalogAdmin}/${totalHal}</span>
        <button type="button" class="tombol tombol-netral kecil" data-kadmin-hal="${halamanKatalogAdmin + 1}" ${halamanKatalogAdmin >= totalHal ? 'disabled' : ''}>&rsaquo;</button>
      ` : ''}
    </div>
  </div>` : '';

  const kontrolBawah = totalHal > 1 ? `<div class="paginasi-bawah">
    <button type="button" class="tombol tombol-netral kecil" data-kadmin-hal="${halamanKatalogAdmin - 1}" ${halamanKatalogAdmin <= 1 ? 'disabled' : ''}>&larr; Sebelumnya</button>
    <span class="kecil lemah">Halaman ${halamanKatalogAdmin} dari ${totalHal}</span>
    <button type="button" class="tombol tombol-netral kecil" data-kadmin-hal="${halamanKatalogAdmin + 1}" ${halamanKatalogAdmin >= totalHal ? 'disabled' : ''}>Berikutnya &rarr;</button>
  </div>` : '';

  $('#daftar-katalog-admin').innerHTML = kontrolAtas + tampil.map(b => {
    const tidakDijual = b.statusBarang === 'tidak-dijual';
    const tersedia = b.stokDiperiksa && b.stok > 0;
    const mode = (!b.hargaPublikMode || b.hargaPublikMode === 'tanya') ? 'Tanyakan harga'
      : `${b.hargaPublikMode === 'mulai' ? 'Mulai ' : ''}${rupiah(b.hargaPublik || b.hargaJual || 0)}`;
    const fotoHtml = b.gambar && (/^data:image\//i.test(b.gambar) || /^https?:\/\//i.test(b.gambar))
      ? `<img src="${aman(b.gambar)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:8px">`
      : ikonBarang(b);
    return `<article class="baris-katalog-admin ${b.publik && !tidakDijual ? 'tayang' : ''}">
      <div class="ikon-katalog-admin">${fotoHtml}</div>
      <div class="isi-katalog-admin">
        <b>${aman(b.namaPublik || namaLengkap(b))}</b>
        <span>${tidakDijual ? 'Tidak dijual lagi' : (tersedia ? 'Tersedia' : 'Ketersediaan perlu ditanyakan')} · ${aman(mode)}</span>
      </div>
      <label class="saklar-katalog" title="Tampilkan atau sembunyikan dari katalog pembeli">
        <input type="checkbox" data-tayang-katalog="${b.id}" ${b.publik && !tidakDijual ? 'checked' : ''} ${tidakDijual ? 'disabled' : ''}>
        <span>${b.publik && !tidakDijual ? 'Dipajang' : 'Tidak dipajang'}</span>
      </label>
      <button class="tombol tombol-netral kecil" data-edit-katalog="${b.id}">Atur tampilan</button>
    </article>`;
  }).join('') + kontrolBawah;
  $('#katalog-admin-kosong').classList.toggle('tersembunyi', total > 0);
  $('#katalog-admin-kosong').textContent = total ? '' : 'Tidak ada barang yang cocok.';
}

function ubahTayangKatalog(id, tayang) {
  const b = cariBarang(id);
  if (!b || b.statusBarang === 'tidak-dijual') return;
  b.publik = !!tayang;
  tandaiUbah(b, 'publik');
  catat('barang', `${b.publik ? 'Menampilkan' : 'Menyembunyikan'} ${namaLengkap(b)} di katalog publik`);
  simpanData();
  gambarAturKatalog();
  pesan(b.publik ? 'Barang ditampilkan di katalog.' : 'Barang disembunyikan dari katalog.', 'sukses');
}

async function ubahHasilKatalog(tayang) {
  const hasil = barangKatalogTersaring().filter(b => b.statusBarang !== 'tidak-dijual' && b.publik !== tayang);
  if (!hasil.length) { pesan('Tidak ada barang yang perlu diubah.', 'info'); return; }
  const tindakan = tayang ? 'tampilkan' : 'sembunyikan';
  const ya = await konfirmasi(`${tayang ? 'Tampilkan' : 'Sembunyikan'} ${angka(hasil.length)} barang?`,
    `Semua barang dalam hasil pencarian saat ini akan <b>${tindakan}</b> di katalog pembeli. Data internal tidak berubah.`,
    `Ya, ${tindakan}`);
  if (!ya) return;
  hasil.forEach(b => { b.publik = tayang; tandaiUbah(b, 'publik'); });
  catat('barang', `${tayang ? 'Menampilkan' : 'Menyembunyikan'} ${angka(hasil.length)} barang di katalog publik`);
  simpanData();
  gambarAturKatalog();
  pesan(`${angka(hasil.length)} barang berhasil ${tayang ? 'ditampilkan' : 'disembunyikan'}.`, 'sukses');
}

let gambarKatalogSementara = '';
let galeriKatalogSementara = [];
let videoKatalogSementara = '';
const MEDIA_PINTU = 'https://kasir-manjadda-api-staging.kasir-manjadda.workers.dev';

async function unggahMediaKatalog(nilai, jenis) {
  const sumber = String(nilai || '');
  if (!/^data:(?:image|video)\//i.test(sumber)) return sumber;
  if (!awan?.token) throw new Error('Masuk sebagai pemilik dan pastikan tersambung sebelum mengunggah media.');
  const blob = await (await fetch(sumber)).blob();
  const jawaban = await fetch(`${MEDIA_PINTU}/media/upload`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${awan.token}`,
      'Content-Type': blob.type,
      'X-Media-Kind': jenis
    },
    body: blob
  });
  const hasil = await jawaban.json().catch(() => ({}));
  if (!jawaban.ok || !hasil.url) throw new Error(hasil.galat || 'Media gagal diunggah. Coba periksa sambungan lalu ulangi.');
  return hasil.url;
}

function mediaR2Katalog(nilai) {
  const cocok = String(nilai || '').match(/^https:\/\/kasir-manjadda-api-staging\.kasir-manjadda\.workers\.dev(\/media\/produk\/.+)$/i);
  return cocok ? cocok[1] : '';
}

async function hapusMediaKatalog(nilai) {
  const path = mediaR2Katalog(nilai);
  if (!path || !awan?.token) return;
  try {
    await fetch(`${MEDIA_PINTU}${path}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${awan.token}` }
    });
  } catch { /* penghapusan lama boleh dicoba lagi saat perawatan */ }
}

function fotoKatalogBarang(b) {
  const galeri = (Array.isArray(b?.gambarKatalog) ? b.gambarKatalog : [])
    .filter(x => /^(data:image\/|https?:\/\/)/i.test(String(x || ''))).slice(0, 4);
  if (!galeri.length && /^(data:image\/|https?:\/\/)/i.test(String(b?.gambar || ''))) galeri.push(b.gambar);
  return galeri;
}

function renderMediaKatalogAdmin(b) {
  const kotak = $('#ka-daftar-media');
  if (kotak) {
    kotak.innerHTML = galeriKatalogSementara.length
      ? galeriKatalogSementara.map((src, i) => `<div class="ka-media-item"><img src="${aman(src)}" alt="Foto ${i + 1}"><button type="button" data-hapus-foto-katalog="${i}" aria-label="Hapus foto ${i + 1}">&times;</button><small>${i === 0 ? 'Sampul' : `Foto ${i + 1}`}</small></div>`).join('')
      : '<span class="lemah kecil">Belum ada foto. Jika kosong, katalog memakai ikon barang.</span>';
  }
  const videoInfo = $('#ka-video-info');
  if (videoInfo) videoInfo.innerHTML = videoKatalogSementara
    ? `<span class="lencana lencana-baik">Video siap</span> <button id="ka-hapus-video" type="button" class="tombol tombol-netral kecil">Hapus video</button>`
    : '<span class="lemah kecil">Belum ada video.</span>';
  gambarKatalogSementara = galeriKatalogSementara[0] || '';
  const utama = galeriKatalogSementara[0];
  if ($('#ka-pratinjau-foto')) $('#ka-pratinjau-foto').innerHTML = utama
    ? `<img src="${aman(utama)}" alt="" style="width:52px;height:52px;object-fit:cover;border-radius:10px">`
    : ikonBarang(b);
  renderPratinjauKartuKatalog(b);
}

function bacaVideoKatalog(file) {
  return new Promise((resolve, reject) => {
    if (!/^video\/(mp4|webm)$/i.test(file?.type || '')) return reject(new Error('Gunakan video MP4 atau WebM.'));
    if (file.size > 8 * 1024 * 1024) return reject(new Error('Video maksimal 8 MB agar cepat dibuka pembeli.'));
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Video tidak dapat dibaca.')); };
    video.onloadedmetadata = () => {
      const durasi = Number(video.duration) || 0;
      URL.revokeObjectURL(url);
      if (!durasi || durasi > 15.05) { reject(new Error('Durasi video maksimal 15 detik.')); return; }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Gagal membaca video.'));
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    };
    video.src = url;
  });
}

function tautanVideoKatalogValid(nilai) {
  const url = String(nilai || '').trim();
  return !url || /^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)[A-Za-z0-9_-]{11}(?:[?&].*)?$/i.test(url)
    || /^https:\/\/[^?#]+\.(?:mp4|webm)(?:[?#].*)?$/i.test(url);
}

function kompresFotoKatalog(file, maxSisi = 420, kualitas = 0.74) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca gambar'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSisi || height > maxSisi) {
          if (width >= height) { height = Math.round(height * maxSisi / width); width = maxSisi; }
          else { width = Math.round(width * maxSisi / height); height = maxSisi; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', kualitas));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function renderPratinjauKartuKatalog(b) {
  const box = $('#ka-pratinjau-kartu');
  if (!box) return;
  const nama = ($('#ka-nama')?.value || '').trim() || namaLengkap(b);
  const desk = ($('#ka-deskripsi')?.value || '').trim() || [b.merek, b.tipe].filter(Boolean).join(' · ') || 'Pilihan barang rumah tangga.';
  const unggulan = $('#ka-unggulan')?.checked;
  const modeHarga = $('#ka-mode')?.value || 'tanya';
  const ikutInternal = $('#ka-ikut-internal')?.checked;
  const angkaHarga = ikutInternal ? Math.max(0, Number(b.hargaJual) || 0) : nilaiAngka($('#ka-harga'));
  const teksHarga = (modeHarga !== 'tanya' && angkaHarga > 0)
    ? `${modeHarga === 'mulai' ? 'Mulai ' : ''}${rupiah(angkaHarga)}`
    : 'Tanyakan harga';
  const sampul = galeriKatalogSementara[0] || gambarKatalogSementara;
  const imgHtml = sampul && (/^data:image\//i.test(sampul) || /^https?:\/\//i.test(sampul))
    ? `<img src="${aman(sampul)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:10px">`
    : ikonBarang(b);
  box.innerHTML = `<div class="ka-preview-card">
    <div class="ka-preview-thumb">${imgHtml}${unggulan ? '<span class="ka-preview-star">★ Unggulan</span>' : ''}</div>
    <div class="ka-preview-body"><b>${aman(nama)}</b><small>${aman(desk)}</small><small style="color:${modeHarga !== 'tanya' && angkaHarga > 0 ? '#ee4d2d' : '#0a58ca'};font-weight:800;margin-top:2px">${aman(teksHarga)}</small></div>
  </div>`;
}

function formTampilanKatalog(id) {
  const b = cariBarang(id);
  if (!b) return;
  galeriKatalogSementara = fotoKatalogBarang(b);
  gambarKatalogSementara = galeriKatalogSementara[0] || '';
  videoKatalogSementara = /^(data:video\/|https?:\/\/)/i.test(String(b.videoKatalog || '')) ? b.videoKatalog : '';
  const modeAwal = ['tanya', 'pasti', 'mulai'].includes(b.hargaPublikMode) ? b.hargaPublikMode : 'tanya';
  const hargaInternal = Math.max(0, Number(b.hargaJual) || 0);
  const pakaiInternalAwal = !(Number(b.hargaPublik) > 0);
  const pratinjauAwal = gambarKatalogSementara && (/^data:image\//i.test(gambarKatalogSementara) || /^https?:\/\//i.test(gambarKatalogSementara))
    ? `<img src="${aman(gambarKatalogSementara)}" alt="" style="width:52px;height:52px;object-fit:cover;border-radius:10px">`
    : ikonBarang(b);
  bukaModal({
    judul: 'Tampilan untuk Pembeli',
    isi: `<div class="pratinjau-katalog-ringkas"><div id="ka-pratinjau-foto">${pratinjauAwal}</div><div><b>${aman(namaLengkap(b))}</b><br><span class="lemah kecil">Foto &amp; keterangan ini hanya untuk etalase pembeli, tidak mengubah data stok internal.</span></div></div>
      <div class="baris-alat" style="gap:16px;flex-wrap:wrap;margin-bottom:8px">
        <label class="cek-publik" style="margin:0"><input id="ka-publik" type="checkbox" ${b.publik ? 'checked' : ''}> Tampilkan di katalog publik</label>
        <label class="cek-publik" style="margin:0"><input id="ka-unggulan" type="checkbox" ${b.unggulan ? 'checked' : ''}> ★ Tandai barang unggulan (paling atas)</label>
      </div>
      <div class="form-grid">
        <label class="lebar-penuh">Galeri foto produk <span class="lemah kecil">(maksimal 4 foto, foto pertama menjadi sampul)</span>
          <div class="baris-alat" style="margin-top:4px">
            <input id="ka-gambar-file" class="input" type="file" accept="image/*" multiple>
            <button id="ka-hapus-gambar" type="button" class="tombol tombol-netral kecil">Hapus Semua Foto</button>
          </div>
          <div id="ka-daftar-media" class="ka-media-grid"></div>
        </label>
        <label class="lebar-penuh">Video produk <span class="lemah kecil">(opsional, 1 video, maksimal 15 detik dan 8 MB)</span>
          <input id="ka-video-file" class="input" type="file" accept="video/mp4,video/webm" style="margin-top:4px">
          <input id="ka-video-url" class="input" type="url" value="${aman(/^https?:\/\//i.test(videoKatalogSementara) ? videoKatalogSementara : '')}" placeholder="Atau tempel tautan YouTube / video HTTPS" style="margin-top:6px">
          <div id="ka-video-info" class="ka-video-info"></div>
        </label>
        <label class="lebar-penuh">Nama untuk pembeli <span class="lemah kecil">(kosong = nama internal)</span>
          <input id="ka-nama" class="input" value="${aman(b.namaPublik || '')}"></label>
        <label class="lebar-penuh">Keterangan singkat
          <input id="ka-deskripsi" class="input" value="${aman(b.deskripsiPublik || '')}" placeholder="Contoh: tersedia berbagai warna"></label>
        <label>Status ketersediaan
          <select id="ka-stok-mode" class="input">
            <option value="otomatis" ${b.katalogStokMode !== 'tersedia' && b.katalogStokMode !== 'konfirmasi' && b.katalogStokMode !== 'sembunyikan' ? 'selected' : ''}>Ikuti stok toko (status saja)</option>
            <option value="tersedia" ${b.katalogStokMode === 'tersedia' ? 'selected' : ''}>Tampilkan “Tersedia”</option>
            <option value="konfirmasi" ${b.katalogStokMode === 'konfirmasi' ? 'selected' : ''}>Perlu konfirmasi</option>
            <option value="sembunyikan" ${b.katalogStokMode === 'sembunyikan' ? 'selected' : ''}>Sembunyikan status</option>
          </select></label>
        <label>Harga publik
          <select id="ka-mode" class="input">
            <option value="tanya" ${modeAwal === 'tanya' ? 'selected' : ''}>Tanyakan harga (bawaan aman)</option>
            <option value="pasti" ${modeAwal === 'pasti' ? 'selected' : ''}>Tampilkan harga pasti (Rp ...)</option>
            <option value="mulai" ${modeAwal === 'mulai' ? 'selected' : ''}>Mulai dari ... (grosir/variasi)</option>
          </select></label>
        <div id="ka-kotak-harga" class="lebar-penuh ${modeAwal === 'tanya' ? 'tersembunyi' : ''}" style="padding:10px 12px;border:1px solid var(--garis);border-radius:12px;background:var(--bg)">
          <div class="lemah kecil" style="margin-bottom:6px">Harga jual di kasir internal: <b>${hargaInternal > 0 ? rupiah(hargaInternal) : 'Belum diisi (Rp 0)'}</b></div>
          <label class="cek-publik" style="margin:0 0 8px"><input id="ka-ikut-internal" type="checkbox" ${pakaiInternalAwal ? 'checked' : ''}> Otomatis ikuti harga jual internal</label>
          <label>Harga tampil di katalog (Rp)
            <input id="ka-harga" class="input uang" type="text" inputmode="numeric" value="${aman(pakaiInternalAwal ? (hargaInternal ? angka(hargaInternal) : '') : angka(b.hargaPublik))}" ${pakaiInternalAwal ? 'disabled' : ''} placeholder="Contoh: 85000">
          </label>
        </div>
      </div>
      <div style="margin-top:12px"><span class="lemah kecil" style="display:block;margin-bottom:6px">Pratinjau di katalog pembeli:</span><div id="ka-pratinjau-kartu"></div></div>`,
    aksi: [
      { label: 'Batal', kelas: 'tombol-netral', saatKlik: tutupModal },
      { label: 'Simpan Tampilan', kelas: 'tombol-utama', saatKlik: () => simpanTampilanKatalog(id) }
    ]
  });
  renderMediaKatalogAdmin(b);
  const sinkronHargaInput = () => {
    const mode = $('#ka-mode')?.value || 'tanya';
    const kotak = $('#ka-kotak-harga');
    const ikut = $('#ka-ikut-internal');
    const inp = $('#ka-harga');
    if (kotak) kotak.classList.toggle('tersembunyi', mode === 'tanya');
    if (ikut && inp) {
      inp.disabled = ikut.checked;
      if (ikut.checked) inp.value = hargaInternal > 0 ? angka(hargaInternal) : '';
    }
    renderPratinjauKartuKatalog(b);
  };
  sinkronHargaInput();
  $('#ka-nama')?.addEventListener('input', () => renderPratinjauKartuKatalog(b));
  $('#ka-deskripsi')?.addEventListener('input', () => renderPratinjauKartuKatalog(b));
  $('#ka-unggulan')?.addEventListener('change', () => renderPratinjauKartuKatalog(b));
  $('#ka-mode')?.addEventListener('change', sinkronHargaInput);
  $('#ka-ikut-internal')?.addEventListener('change', sinkronHargaInput);
  $('#ka-harga')?.addEventListener('input', () => renderPratinjauKartuKatalog(b));
  $('#ka-gambar-file')?.addEventListener('change', async e => {
    const files = [...(e.target.files || [])];
    if (!files.length) return;
    try {
      const ruang = Math.max(0, 4 - galeriKatalogSementara.length);
      if (!ruang) throw new Error('Galeri sudah berisi 4 foto. Hapus salah satu untuk mengganti.');
      const terpilih = files.slice(0, ruang);
      const baru = [];
      for (const file of terpilih) baru.push(await kompresFotoKatalog(file, 720, 0.78));
      galeriKatalogSementara.push(...baru);
      renderMediaKatalogAdmin(b);
      pesan(`${baru.length} foto siap disimpan.`, 'sukses');
    } catch (err) {
      pesan(err.message || 'Gagal memproses foto.', 'peringatan');
    }
    e.target.value = '';
  });
  $('#ka-daftar-media')?.addEventListener('click', e => {
    const tombol = e.target.closest('[data-hapus-foto-katalog]');
    if (!tombol) return;
    galeriKatalogSementara.splice(Number(tombol.dataset.hapusFotoKatalog), 1);
    renderMediaKatalogAdmin(b);
  });
  $('#ka-hapus-gambar')?.addEventListener('click', () => {
    galeriKatalogSementara = [];
    gambarKatalogSementara = '';
    if ($('#ka-gambar-file')) $('#ka-gambar-file').value = '';
    renderMediaKatalogAdmin(b);
  });
  $('#ka-video-file')?.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      videoKatalogSementara = await bacaVideoKatalog(file);
      if ($('#ka-video-url')) $('#ka-video-url').value = '';
      renderMediaKatalogAdmin(b);
      pesan('Video 15 detik atau kurang siap disimpan.', 'sukses');
    } catch (err) {
      e.target.value = '';
      pesan(err.message || 'Gagal memproses video.', 'peringatan');
    }
  });
  $('#ka-video-url')?.addEventListener('input', e => {
    const url = e.target.value.trim();
    if (!url || tautanVideoKatalogValid(url)) videoKatalogSementara = url;
    renderMediaKatalogAdmin(b);
  });
  $('#ka-video-info')?.addEventListener('click', e => {
    if (!e.target.closest('#ka-hapus-video')) return;
    videoKatalogSementara = '';
    if ($('#ka-video-file')) $('#ka-video-file').value = '';
    if ($('#ka-video-url')) $('#ka-video-url').value = '';
    renderMediaKatalogAdmin(b);
  });
}

async function simpanTampilanKatalog(id) {
  const b = cariBarang(id);
  if (!b) return;
  const modeHarga = ['tanya', 'pasti', 'mulai'].includes($('#ka-mode')?.value) ? $('#ka-mode').value : 'tanya';
  const ikutInternal = !!$('#ka-ikut-internal')?.checked;
  const hargaCustom = ikutInternal ? 0 : nilaiAngka($('#ka-harga'));
  const hargaEfektif = ikutInternal ? Math.max(0, Number(b.hargaJual) || 0) : hargaCustom;
  if (modeHarga !== 'tanya' && hargaEfektif <= 0) {
    pesan('Harga jual masih Rp 0. Isi harga tampil dulu atau pilih "Tanyakan harga".', 'peringatan');
    return;
  }
  const mediaLama = [...fotoKatalogBarang(b), b.videoKatalog].filter(Boolean);
  let galeriTerunggah;
  let videoTerunggah;
  try {
    pesan('Mengunggah media katalogâ€¦', 'info');
    galeriTerunggah = [];
    for (const foto of galeriKatalogSementara.slice(0, 4)) {
      galeriTerunggah.push(await unggahMediaKatalog(foto, 'foto'));
    }
    videoTerunggah = await unggahMediaKatalog(videoKatalogSementara || '', 'video');
  } catch (err) {
    pesan(err.message || 'Media belum berhasil diunggah.', 'peringatan');
    return;
  }
  b.publik = $('#ka-publik').checked && b.statusBarang !== 'tidak-dijual';
  b.unggulan = !!$('#ka-unggulan')?.checked;
  b.namaPublik = $('#ka-nama').value.trim();
  b.deskripsiPublik = $('#ka-deskripsi').value.trim();
  const videoUrl = ($('#ka-video-url')?.value || '').trim();
  if (videoUrl && !tautanVideoKatalogValid(videoUrl)) {
    pesan('Gunakan tautan YouTube atau tautan langsung video MP4/WebM yang aman (https).', 'peringatan');
    return;
  }
  if (videoUrl) videoKatalogSementara = videoUrl;
  b.gambarKatalog = galeriTerunggah;
  b.gambar = b.gambarKatalog[0] || '';
  b.videoKatalog = videoTerunggah;
  b.hargaPublikMode = modeHarga;
  b.hargaPublik = modeHarga === 'tanya' ? 0 : hargaCustom;
  b.katalogStokMode = ['otomatis', 'tersedia', 'konfirmasi', 'sembunyikan'].includes($('#ka-stok-mode').value)
    ? $('#ka-stok-mode').value : 'otomatis';
  tandaiUbah(b, 'publik', 'unggulan', 'namaPublik', 'deskripsiPublik', 'gambar', 'gambarKatalog', 'videoKatalog', 'hargaPublikMode', 'hargaPublik', 'katalogStokMode');
  catat('barang', `Mengatur tampilan katalog ${namaLengkap(b)}`);
  simpanData();
  const mediaBaru = new Set([...b.gambarKatalog, b.videoKatalog].filter(Boolean));
  mediaLama.filter(url => !mediaBaru.has(url)).forEach(url => { void hapusMediaKatalog(url); });
  tutupModal();
  gambarAturKatalog();
  pesan('Tampilan katalog disimpan.', 'sukses');
}

function tambahBarangKatalogCepat() {
  if (!bolehPemilik()) { pesan('Hanya pemilik yang boleh menambah barang.', 'peringatan'); return; }
  gambarKatalogSementara = '';
  bukaModal({
    judul: 'Tambah Barang ke Katalog',
    isi: `<p class="lemah kecil" style="margin-top:0">Barang baru ini langsung masuk daftar barang toko dan tampil di katalog pembeli.</p>
      <div class="form-grid">
        <label class="lebar-penuh">Nama barang *
          <input id="kc-nama" class="input" type="text" placeholder="Contoh: Panci Kukus Stainless"></label>
        <label>Merek <span class="lemah kecil">(opsional)</span>
          <input id="kc-merek" class="input" type="text" placeholder="Contoh: Zebra"></label>
        <label>Ukuran / Tipe <span class="lemah kecil">(opsional)</span>
          <input id="kc-tipe" class="input" type="text" placeholder="Contoh: 24 cm"></label>
        <label>Satuan
          <input id="kc-satuan" class="input" type="text" value="${aman(satuanBawaan())}" placeholder="pcs"></label>
        <label>Status di katalog
          <select id="kc-stok-mode" class="input">
            <option value="tersedia">Tersedia</option>
            <option value="konfirmasi">Perlu konfirmasi</option>
          </select></label>
        <label class="lebar-penuh">Keterangan singkat untuk pembeli
          <input id="kc-deskripsi" class="input" type="text" placeholder="Contoh: bahan tebal, tersedia ukuran lain"></label>
        <label class="lebar-penuh">Foto produk <span class="lemah kecil">(opsional, otomatis diperkecil)</span>
          <div class="baris-alat" style="margin-top:4px">
            <input id="kc-gambar-file" class="input" type="file" accept="image/*">
            <span id="kc-pratinjau" class="lemah kecil">Belum ada foto</span>
          </div>
        </label>
      </div>
      <label class="cek-publik" style="margin-top:10px"><input id="kc-unggulan" type="checkbox"> ★ Tandai sebagai barang unggulan</label>`,
    aksi: [
      { label: 'Batal', kelas: 'tombol-netral', saatKlik: tutupModal },
      { label: 'Simpan & Pajang', kelas: 'tombol-utama', saatKlik: async () => {
        const nama = ($('#kc-nama')?.value || '').trim();
        if (!nama) { pesan('Nama barang belum diisi.', 'peringatan'); $('#kc-nama')?.focus(); return; }
        let gambarTerunggah = '';
        try {
          gambarTerunggah = await unggahMediaKatalog(gambarKatalogSementara || '', 'foto');
        } catch (err) {
          pesan(err.message || 'Foto belum berhasil diunggah.', 'peringatan');
          return;
        }
        const baru = {
          id: idBaru('brg'),
          nama,
          merek: ($('#kc-merek')?.value || '').trim(),
          tipe: ($('#kc-tipe')?.value || '').trim(),
          kode: '',
          supplier: '',
          warna: '',
          lokasi: '',
          alias: '',
          statusBarang: 'aktif',
          stokDiperiksa: false,
          publik: true,
          unggulan: !!$('#kc-unggulan')?.checked,
          namaPublik: '',
          deskripsiPublik: ($('#kc-deskripsi')?.value || '').trim(),
          hargaPublikMode: 'tanya',
          hargaPublik: 0,
          katalogStokMode: $('#kc-stok-mode')?.value === 'konfirmasi' ? 'konfirmasi' : 'tersedia',
          satuan: ($('#kc-satuan')?.value || '').trim() || satuanBawaan(),
          hargaBeli: 0,
          hargaJual: 0,
          stok: 0,
          stokMinimum: 0,
          gambar: gambarTerunggah,
          gambarKatalog: gambarTerunggah ? [gambarTerunggah] : []
        };
        tandaiUbah(baru, ...Object.keys(baru));
        db.barang.unshift(baru);
        catat('barang', `Menambah barang baru langsung ke katalog: ${namaLengkap(baru)}`);
        simpanData();
        tutupModal();
        gambarAturKatalog();
        pesan('Barang baru ditambahkan dan dipajang di katalog.', 'sukses');
      } }
    ]
  });
  $('#kc-gambar-file')?.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      gambarKatalogSementara = await kompresFotoKatalog(file);
      $('#kc-pratinjau').innerHTML = `<img src="${aman(gambarKatalogSementara)}" alt="" style="width:44px;height:44px;object-fit:cover;border-radius:8px;vertical-align:middle">`;
    } catch (err) {
      pesan(err.message || 'Gagal memproses foto.', 'peringatan');
    }
  });
}

function gambarPengaturan() {
  $('#set-nama').value = db.toko.nama || '';
  $('#set-jenis').value = db.toko.jenis || '';
  $('#set-telepon').value = db.toko.telepon || '';
  $('#set-whatsapp').value = db.toko.whatsapp || db.toko.telepon || '';
  $('#set-alamat').value = db.toko.alamat || '';
  $('#set-facebook').value = db.toko.facebook || 'https://facebook.com/tokopecahbelahkubu/';
  if ($('#set-instagram')) $('#set-instagram').value = db.toko.instagram || '';
  if ($('#set-tiktok')) $('#set-tiktok').value = db.toko.tiktok || '';
  if ($('#set-pengumuman')) $('#set-pengumuman').value = db.toko.pengumuman || '';
  $('#set-jam-buka').value = db.toko.jamBuka || '';
  $('#set-peta').value = db.toko.peta || '';
  $('#set-catatan').value = db.toko.catatanStruk || '';
  gambarPembayaranAdmin();
  const jumlahPublik = db.barang.filter(b => b.publik && b.statusBarang !== 'tidak-dijual').length;
  $('#ringkas-katalog').innerHTML = `<b>${angka(jumlahPublik)} barang ditampilkan.</b> ` +
    (db.toko.whatsapp || db.toko.telepon
      ? 'Pertanyaan pembeli diarahkan ke WhatsApp toko.'
      : '<span class="lencana lencana-peringatan">Isi nomor WhatsApp agar pembeli dapat menghubungi toko.</span>');
  ringkasanKatalog();


  /* Keterangan ini WAJIB menyesuaikan keadaan. Kalimat lamanya berkata data
     hanya ada di browser komputer ini -- dan itu berbohong di alamat yang
     datanya justru dipakai bersama. Keterangan yang salah tentang di mana
     data berada adalah jenis kesalahan yang baru ketahuan saat data hilang. */
  const bersama = typeof awan !== 'undefined' && awan.tersedia;
  $('#catatan-cadangan').innerHTML = bersama
    ? `Data toko ini tersimpan di internet dan dipakai bersama semua perangkat,
       jadi ia tidak ikut hilang kalau laptop ini rusak.
       <b>Cadangan tetap perlu</b> sebagai pegangan kalau suatu saat salah hapus,
       dan sebagai jalan memindahkan data dari kasir yang lama.`
    : `Semua data tersimpan di dalam browser komputer ini saja, bukan di internet.
       Kalau browser dibersihkan atau laptop rusak, data ikut hilang.
       <b>Unduh cadangan minimal seminggu sekali</b>, lalu simpan berkasnya di
       flashdisk atau Google Drive.`;

  gambarCadanganAwan();
  $('#versi-aplikasi').textContent = 'Versi aplikasi: ' + VERSI_APLIKASI;
  gambarPenyimpanan();
  gambarPin();
  $('#info-cadangan').innerHTML = db.terakhirCadangan
    ? `Cadangan terakhir diunduh: <b>${waktuSingkat(db.terakhirCadangan)}</b>.`
    : '<b>Belum pernah mengunduh cadangan.</b>';
}

let qrisSementara = '';
let rekeningSementara = [];

function pastikanPembayaranToko() {
  if (!db.toko.pembayaran || typeof db.toko.pembayaran !== 'object') {
    db.toko.pembayaran = {
      aktif: false,
      catatan: 'Konfirmasi stok dan total harga lewat WhatsApp terlebih dahulu sebelum transfer.',
      rekening: [],
      qris: { aktif: false, gambar: '', label: 'QRIS Toko' }
    };
  }
  return db.toko.pembayaran;
}

function renderDaftarRekeningAdmin() {
  const wadah = $('#daftar-rekening-admin');
  if (!wadah) return;
  if (!rekeningSementara.length) {
    wadah.innerHTML = '<p class="lemah kecil" style="margin:6px 0 12px">Belum ada rekening ditambahkan. Klik "+ Tambah Rekening" jika sudah siap.</p>';
    return;
  }
  wadah.innerHTML = rekeningSementara.map((r, i) => `<div class="baris-rekening-admin" data-rek-idx="${i}">
    <input class="input" type="text" data-rek-field="bank" placeholder="Bank (mis. BRI / BSI)" value="${aman(r.bank || '')}">
    <input class="input" type="text" data-rek-field="nomor" placeholder="Nomor Rekening" value="${aman(r.nomor || '')}">
    <input class="input" type="text" data-rek-field="atasNama" placeholder="Atas Nama" value="${aman(r.atasNama || '')}">
    <label class="kecil" style="display:flex;align-items:center;gap:4px;white-space:nowrap"><input type="checkbox" data-rek-field="aktif" ${r.aktif !== false ? 'checked' : ''}> Aktif</label>
    <button type="button" class="tombol tombol-netral kecil" data-hapus-rek="${i}" aria-label="Hapus rekening">&times;</button>
  </div>`).join('');
}

function renderPratinjauQrisAdmin() {
  const box = $('#pratinjau-qris-admin');
  if (!box) return;
  box.innerHTML = qrisSementara
    ? `<img src="${aman(qrisSementara)}" alt="Pratinjau QRIS" style="width:100%;height:100%;object-fit:contain;border-radius:10px">`
    : '<span class="lemah kecil">Belum ada QRIS</span>';
}

function gambarPembayaranAdmin() {
  const p = pastikanPembayaranToko();
  if ($('#set-bayar-aktif')) $('#set-bayar-aktif').checked = !!p.aktif;
  if ($('#set-bayar-catatan')) $('#set-bayar-catatan').value = p.catatan || 'Konfirmasi stok dan total harga lewat WhatsApp terlebih dahulu sebelum transfer.';
  rekeningSementara = Array.isArray(p.rekening) ? p.rekening.map(r => ({ ...r })) : [];
  renderDaftarRekeningAdmin();
  if ($('#set-qris-aktif')) $('#set-qris-aktif').checked = !!p.qris?.aktif;
  if ($('#set-qris-label')) $('#set-qris-label').value = p.qris?.label || 'QRIS Toko';
  qrisSementara = p.qris?.gambar || '';
  renderPratinjauQrisAdmin();
  gambarKoleksiAdmin();
}

const KOLEKSI_BAWAAN = {
  banner: [
    { id: 'bnr-1', judul: 'Spanduk Resmi Toko Man Jadda Wajada (Miyako · Rinnai · Maspion · Lion Star · Napolly)', gambar: 'aset-toko/banner-toko-1.jpg', aktif: true },
    { id: 'bnr-2', judul: 'Spanduk Mitra Merek Lengkap (Philips · Miyako · Orchid · Rinnai · Maspion · Napolly)', gambar: 'aset-toko/banner-toko-2.jpg', aktif: true },
    { id: 'bnr-3', judul: 'Titip Pesan — barang belum ada, kami bantu carikan', gambar: 'aset-toko/banner-titip-pesan.svg', aktif: true },
    { id: 'bnr-4', judul: 'Grosir dan partai untuk warung, usaha, dan hajatan', gambar: 'aset-toko/banner-grosir-partai.svg', aktif: true },
    { id: 'bnr-5', judul: 'Pesan lewat WhatsApp dan ambil di Pasar Pelita Kubu', gambar: 'aset-toko/banner-ambil-toko.svg', aktif: true }
  ],
  promo: [
    { id: 'promo-dehayuk', judul: 'Dehayuk — 18 Game Nusantara', ringkas: 'Mainkan congklak, catur, ludo, dan puzzle langsung di browser.', deskripsi: 'Koleksi game kasual bertema Nusantara yang dapat dimainkan langsung melalui browser.', gambar: 'aset-toko/dehayuk-utama.webp', url: 'https://dehayuk.online/#semua', aktif: true },
    { id: 'promo-m-nur', judul: 'Toko Pecah Belah M. Nur', ringkas: 'Jl. Sudirman, Duri', deskripsi: 'Toko Pecah Belah M. Nur menyediakan berbagai kebutuhan pecah belah di Jl. Sudirman, Duri.', gambar: 'aset-toko/pecah-belah-m-nur.webp', url: '', aktif: true }
  ],
  galeri: [
    { id: 'kol-1', judul: 'Lemari Plastik 4 Susun Anyaman Rotan', kategori: 'Perabot & Lemari', keterangan: 'Lemari susun 4 pintu bermotif anyaman rotan, kokoh, anti rayap, dan mudah dibersihkan.', gambar: 'aset-toko/lemari-rotan-4susun.jpg', aktif: true },
    { id: 'kol-2', judul: 'Lemari Plastik Karakter Napolly (BCBC-X48)', kategori: 'Perabot & Lemari', keterangan: 'Pilihan lemari karakter berlisensi resmi Napolly (Howl, MGP, Suba, Princess), kuat & mudah dirakit.', gambar: 'aset-toko/lemari-napolly-karakter.jpg', aktif: true },
    { id: 'kol-3', judul: 'Miyako Dispenser Air Galon WD-190 HC', kategori: 'Elektronik Rumah', keterangan: 'Dispenser air panas & dingin higienis dengan pengaman anak dan hemat listrik.', gambar: 'aset-toko/miyako-dispenser-wd190hc.jpg', aktif: true },
    { id: 'kol-4', judul: 'Miyako Stand Mixer SM-625', kategori: 'Elektronik Dapur', keterangan: 'Stand mixer multifungsi dengan mangkuk putar food grade, praktis untuk adonan kue & roti.', gambar: 'aset-toko/miyako-mixer-sm625.jpg', aktif: true },
    { id: 'kol-5', judul: 'Yong Ma Magic Com SMC2117 (2.0 L)', kategori: 'Elektronik Dapur', keterangan: 'Penanak nasi kapasitas 2 liter dengan inner pot marble eco ceramic tebal dan menu nasi goreng.', gambar: 'aset-toko/yongma-magiccom-smc2117.jpg', aktif: true },
    { id: 'kol-6', judul: 'Yong Ma Digital Rice Cooker Fuzzy Logic', kategori: 'Elektronik Dapur', keterangan: 'Rice cooker digital serbaguna dengan teknologi Fuzzy Logic, timer 24 jam, dan panci anti lengket.', gambar: 'aset-toko/yongma-digital-ricecooker.jpg', aktif: true },
    { id: 'kol-7', judul: 'Miyako Setrika Listrik EI-1000M', kategori: 'Elektronik Rumah', keterangan: 'Setrika ringan 450 Watt dengan pengatur suhu otomatis, cepat panas, dan hemat listrik.', gambar: 'aset-toko/miyako-setrika-ei1000m.jpg', aktif: true },
    { id: 'kol-8', judul: 'Miyako Teko Listrik MK-18S (1.8 L)', kategori: 'Elektronik Dapur', keterangan: 'Ketel listrik stainless steel kapasitas 1.8 liter dengan proteksi mati otomatis.', gambar: 'aset-toko/miyako-teko-mk18s.jpg', aktif: true },
    { id: 'kol-9', judul: 'Juicer Squeezer Buah & Jeruk Stainless Steel', kategori: 'Alat Dapur', keterangan: 'Alat peras jeruk & buah manual 100% stainless steel, kokoh, higienis, dan awet untuk rumah maupun usaha.', gambar: 'aset-toko/juicer-stainless.jpg', aktif: true },
    { id: 'kol-10', judul: 'QSC Manual Cup Sealer Machine', kategori: 'Peralatan Usaha', keterangan: 'Mesin pres tutup gelas plastik praktis untuk usaha minuman kekinian, hasil rapat dan cepat.', gambar: 'aset-toko/qsc-cup-sealer.jpg', aktif: true },
    { id: 'kol-11', judul: 'Set Sendok & Garpu 24 PCS Polkadot', kategori: 'Peralatan Makan', keterangan: 'Set alat makan stainless steel isi 24 pcs lengkap dengan wadah koper jinjing cantik.', gambar: 'aset-toko/sendok-set-24pcs.jpg', aktif: true },
    { id: 'kol-12', judul: 'Botol Minum Karakter Anak', kategori: 'Perlengkapan Anak', keterangan: 'Botol minum warna cerah motif karakter favorit anak (Hello Kitty, Spider-Man, Frozen, Mickey, Keroppi).', gambar: 'aset-toko/botol-minum-karakter.jpg', aktif: true },
    { id: 'kol-13', judul: 'Tali Pot Gantung Makrame Warna-Warni', kategori: 'Dekorasi Rumah', keterangan: 'Gantungan pot anyaman tali kuat beragam warna untuk mempercantik teras dan halaman rumah.', gambar: 'aset-toko/pot-gantung-makrame.jpg', aktif: true }
  ]
};

let bannerAdminSementara = [];
let galeriAdminSementara = [];
let promoAdminSementara = [];

function srcPratinjauKoleksi(g) {
  if (!g) return '';
  if (/^(data:image\/|https?:\/\/)/i.test(g)) return g;
  return 'katalog/' + g.replace(/^katalog\//, '');
}

function renderBarisKoleksiAdmin(jenis) {
  const wadah = $({ banner: '#daftar-banner-admin', galeri: '#daftar-galeri-admin', promo: '#daftar-promo-admin' }[jenis]);
  const daftar = jenis === 'banner' ? bannerAdminSementara : jenis === 'promo' ? promoAdminSementara : galeriAdminSementara;
  if (!wadah) return;
  if (!daftar.length) {
    wadah.innerHTML = '<p class="lemah kecil" style="margin:4px 0 10px">Daftar kosong.</p>';
    return;
  }
  wadah.innerHTML = daftar.map((item, idx) => `<div class="baris-koleksi-admin" data-kol-jenis="${jenis}" data-kol-idx="${idx}">
    <img src="${aman(srcPratinjauKoleksi(item.gambar))}" alt="">
    <div class="koleksi-admin-form">
      <input class="input" type="text" data-kol-field="judul" placeholder="Judul / nama" value="${aman(item.judul || '')}">
      ${jenis === 'galeri' ? `<div style="display:grid;grid-template-columns:1fr 1.6fr;gap:6px">
        <input class="input" type="text" data-kol-field="kategori" placeholder="Kategori" value="${aman(item.kategori || '')}">
        <input class="input" type="text" data-kol-field="keterangan" placeholder="Keterangan singkat" value="${aman(item.keterangan || '')}">
      </div>` : ''}
      ${jenis === 'promo' ? `<input class="input" type="text" data-kol-field="ringkas" placeholder="Kalimat singkat iklan" value="${aman(item.ringkas || '')}">
        <input class="input" type="text" data-kol-field="deskripsi" placeholder="Keterangan lengkap" value="${aman(item.deskripsi || '')}">
        <input class="input" type="url" data-kol-field="url" placeholder="https://alamat-tujuan.com" value="${aman(item.url || '')}">` : ''}
      <input class="input" type="file" accept="image/*" data-kol-file>
    </div>
    <div class="koleksi-admin-aksi">
      <label class="kecil" style="display:flex;align-items:center;gap:4px"><input type="checkbox" data-kol-field="aktif" ${item.aktif !== false ? 'checked' : ''}> Tampil</label>
      <button type="button" class="tombol tombol-netral kecil" data-kol-hapus>&times;</button>
    </div>
  </div>`).join('');
}

function gambarKoleksiAdmin() {
  const sumber = db.toko.koleksi && typeof db.toko.koleksi === 'object' ? db.toko.koleksi : KOLEKSI_BAWAAN;
  bannerAdminSementara = (Array.isArray(sumber.banner) ? sumber.banner : KOLEKSI_BAWAAN.banner).map(x => ({ ...x }));
  if (bannerAdminSementara.length <= 2) {
    const tambahan = KOLEKSI_BAWAAN.banner.filter(x => !bannerAdminSementara.some(y => y.id === x.id));
    bannerAdminSementara.push(...tambahan.map(x => ({ ...x })));
  }
  galeriAdminSementara = (Array.isArray(sumber.galeri) ? sumber.galeri : KOLEKSI_BAWAAN.galeri).map(x => ({ ...x }));
  promoAdminSementara = (Array.isArray(sumber.promo) ? sumber.promo : KOLEKSI_BAWAAN.promo).map(x => ({
    ...x,
    gambar: x?.id === 'promo-dehayuk' ? 'aset-toko/dehayuk-utama.webp' : x.gambar
  }));
  KOLEKSI_BAWAAN.promo.forEach(x => {
    if (!promoAdminSementara.some(y => y.id === x.id)) promoAdminSementara.push({ ...x });
  });
  renderBarisKoleksiAdmin('banner');
  renderBarisKoleksiAdmin('galeri');
  renderBarisKoleksiAdmin('promo');
}

function simpanKoleksiToko() {
  db.toko.koleksi = {
    banner: bannerAdminSementara.filter(x => x.gambar).map(x => ({
      id: x.id || idBaru('bnr'),
      judul: (x.judul || '').trim(),
      gambar: x.gambar,
      aktif: x.aktif !== false
    })),
    galeri: galeriAdminSementara.filter(x => x.gambar && (x.judul || '').trim()).map(x => ({
      id: x.id || idBaru('kol'),
      judul: (x.judul || '').trim(),
      kategori: (x.kategori || 'Koleksi Toko').trim(),
      keterangan: (x.keterangan || '').trim(),
      gambar: x.gambar,
      aktif: x.aktif !== false
    })),
    promo: promoAdminSementara.filter(x => (x.judul || '').trim()).map(x => ({
      id: x.id || idBaru('promo'),
      judul: (x.judul || '').trim(),
      ringkas: (x.ringkas || '').trim(),
      deskripsi: (x.deskripsi || '').trim(),
      gambar: x.gambar || '',
      url: /^https?:\/\//i.test((x.url || '').trim()) ? (x.url || '').trim() : '',
      aktif: x.aktif !== false
    }))
  };
  tandaiMeta();
  catat('sistem', 'Memperbarui banner, galeri, dan iklan mini katalog publik');
  simpanData();
  gambarKoleksiAdmin();
  pesan('Banner, galeri, dan iklan mini katalog disimpan.', 'sukses');
}

async function resetKoleksiToko() {
  const ya = await konfirmasi('Kembalikan Konten Visual ke Bawaan?',
    'Banner, galeri, dan iklan mini akan dikembalikan ke daftar bawaan toko.', 'Ya, kembalikan');
  if (!ya) return;
  delete db.toko.koleksi;
  tandaiMeta();
  simpanData();
  gambarKoleksiAdmin();
  pesan('Konten visual katalog dikembalikan ke bawaan.', 'sukses');
}

let pelangganKatalogCache = [];

function renderPelangganKatalogAdmin() {
  const wadah = $('#daftar-pelanggan-katalog');
  if (!wadah) return;
  const q = ($('#cari-pelanggan-katalog')?.value || '').trim().toLowerCase();
  const hasil = pelangganKatalogCache.filter(p =>
    !q || [p.nama, p.whatsapp, p.catatan].join(' ').toLowerCase().includes(q)
  );
  if (!hasil.length) {
    wadah.innerHTML = `<p class="lemah kecil" style="margin:0">${pelangganKatalogCache.length ? 'Tidak ada pelanggan yang cocok.' : 'Belum ada pelanggan katalog yang tercatat.'}</p>`;
    return;
  }
  wadah.innerHTML = hasil.map(p => {
    const blok = !!p.diblokir;
    const riw = Array.isArray(p.riwayatTerakhir) && p.riwayatTerakhir[0]
      ? `Terakhir: ${p.riwayatTerakhir[0].jenis === 'titip' ? 'Titip' : 'Tanya'} — ${p.riwayatTerakhir[0].ringkasan || '-'}`
      : 'Belum ada ringkasan barang';
    return `<div class="baris-pelanggan-katalog ${blok ? 'diblokir' : ''}" data-wa="${aman(p.whatsapp)}">
      <div class="pelanggan-info">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <b>${aman(p.nama || 'Pelanggan')}</b>
          <span class="kecil" style="font-family:monospace">${aman(p.whatsapp)}</span>
          <span class="lencana ${blok ? 'lencana-bahaya' : 'lencana-baik'}">${blok ? 'Diblokir' : `${angka(p.jumlahInteraksi || 1)}× interaksi`}</span>
        </div>
        <span class="lemah kecil">${aman(riw)} · Aktif: ${waktuSingkat(p.terakhirAktif)}</span>
        <div style="display:flex;gap:6px;margin-top:4px;max-width:460px">
          <input class="input" type="text" data-pelanggan-catatan value="${aman(p.catatan || '')}" placeholder="Catatan (mis. Langganan warung)">
          <button type="button" class="tombol tombol-netral kecil" data-simpan-catatan-wa>Simpan</button>
        </div>
      </div>
      <div class="pelanggan-aksi">
        <a class="tombol tombol-netral kecil" href="https://wa.me/${aman(p.whatsapp)}" target="_blank" rel="noopener">Chat WA</a>
        <button type="button" class="tombol ${blok ? 'tombol-utama' : 'tombol-bahaya'} kecil" data-toggle-blokir-wa>${blok ? 'Buka Blokir' : 'Blokir'}</button>
      </div>
    </div>`;
  }).join('');
}

async function muatPelangganKatalogAdmin() {
  if (typeof awanPanggil !== 'function' || !awan?.token) {
    pesan('Mode bersama/awan belum aktif.', 'peringatan');
    return;
  }
  try {
    const r = await awanPanggil({ aksi: 'daftarPelangganKatalog', token: awan.token });
    pelangganKatalogCache = Array.isArray(r?.daftar) ? r.daftar : [];
    renderPelangganKatalogAdmin();
  } catch (err) {
    pesan(err.message || 'Gagal memuat daftar pelanggan.', 'peringatan');
  }
}

async function ubahPelangganKatalogAdmin(payload) {
  if (typeof awanPanggil !== 'function' || !awan?.token) return;
  try {
    const r = await awanPanggil({ aksi: 'ubahPelangganKatalog', token: awan.token, ...payload });
    pelangganKatalogCache = Array.isArray(r?.daftar) ? r.daftar : [];
    renderPelangganKatalogAdmin();
    pesan('Data pelanggan diperbarui.', 'sukses');
  } catch (err) {
    pesan(err.message || 'Gagal memperbarui data pelanggan.', 'peringatan');
  }
}

function simpanPembayaranToko() {
  const p = pastikanPembayaranToko();
  p.aktif = !!$('#set-bayar-aktif')?.checked;
  p.catatan = ($('#set-bayar-catatan')?.value || '').trim() || 'Konfirmasi stok dan total harga lewat WhatsApp terlebih dahulu sebelum transfer.';
  p.rekening = rekeningSementara
    .filter(r => (r.bank || '').trim() || (r.nomor || '').trim())
    .map(r => ({
      id: r.id || idBaru('rek'),
      bank: (r.bank || '').trim(),
      nomor: (r.nomor || '').trim(),
      atasNama: (r.atasNama || '').trim(),
      aktif: r.aktif !== false
    }));
  p.qris = {
    aktif: !!$('#set-qris-aktif')?.checked && !!qrisSementara,
    label: ($('#set-qris-label')?.value || '').trim() || 'QRIS Toko',
    gambar: qrisSementara || ''
  };
  tandaiMeta();
  catat('sistem', 'Memperbarui pengaturan pembayaran katalog (rekening & QRIS)');
  simpanData();
  gambarPembayaranAdmin();
  pesan('Pengaturan pembayaran katalog disimpan.', 'sukses');
}

function simpanToko() {
  db.toko.nama = $('#set-nama').value.trim() || 'Toko';
  db.toko.jenis = $('#set-jenis').value.trim();
  db.toko.telepon = $('#set-telepon').value.trim();
  db.toko.whatsapp = $('#set-whatsapp').value.trim();
  db.toko.alamat = $('#set-alamat').value.trim();
  db.toko.facebook = $('#set-facebook').value.trim();
  if ($('#set-instagram')) db.toko.instagram = $('#set-instagram').value.trim();
  if ($('#set-tiktok')) db.toko.tiktok = $('#set-tiktok').value.trim();
  if ($('#set-pengumuman')) db.toko.pengumuman = $('#set-pengumuman').value.trim();
  db.toko.jamBuka = $('#set-jam-buka').value.trim();
  db.toko.peta = $('#set-peta').value.trim();
  db.toko.catatanStruk = $('#set-catatan').value.trim();
  tandaiMeta();
  catat('sistem', `Mengubah identitas toko (nama toko sekarang "${db.toko.nama}")`);
  simpanData();
  $('#bilah-nama-toko').textContent = db.toko.nama;
  document.title = 'Kasir ' + db.toko.nama;
  gambarLayarMasuk();
  pesan('Pengaturan toko disimpan.', 'sukses');
}



function unduhCadangan(diam = false) {
  db.terakhirCadangan = new Date().toISOString();
  simpanData();
  unduhBerkas(`cadangan-${slugToko()}-${kunciTanggal()}.json`, JSON.stringify(db, null, 2), 'application/json');
  if (diam) return;   // dipanggil dari perapian penyimpanan, jangan mengganggu
  if ($('#layar-pengaturan').classList.contains('aktif')) gambarPengaturan();
  pesan('Cadangan diunduh. Simpan berkasnya di tempat aman.', 'sukses', 4000);
}

function bacaCadangan(berkas) {
  const pembaca = new FileReader();
  pembaca.onload = async () => {
    let masuk;
    try { masuk = JSON.parse(pembaca.result); }
    catch { pesan('Berkas itu bukan cadangan yang sah.', 'bahaya'); return; }
    if (!masuk || !Array.isArray(masuk.barang)) { pesan('Isi berkas tidak dikenali.', 'bahaya'); return; }

    /* Kalimatnya WAJIB menyesuaikan keadaan. Dulu ia berkata "di laptop ini"
       padahal di toko yang datanya dipakai bersama, memulihkan mengganti
       data di SEMUA perangkat sekaligus. Salah kata di saat seperti ini
       lebih berbahaya daripada di tempat lain mana pun. */
    const bersama = typeof awan !== 'undefined' && awan.tersedia;
    const ya = await konfirmasi('Pulihkan data',
      `Cadangan ini berisi <b>${masuk.barang.length}</b> barang dan
       <b>${(masuk.transaksi || []).length}</b> transaksi.<br><br>
       Seluruh data toko akan <b>diganti</b> dengan isi berkas ini` +
      (bersama
        ? ', <b>di semua perangkat sekaligus</b>.<br><br>Keadaan sekarang disimpan dulu,'
          + ' jadi masih bisa dikembalikan lewat <b>Cadangan Otomatis</b> kalau ternyata salah berkas.'
        : ' di perangkat ini.') + ' Lanjutkan?',
      'Ya, ganti data sekarang');
    if (!ya) return;

    if (!await awanSimpanJalanKembali()) {
      pesan('Keadaan sekarang belum bisa disimpan sebagai jalan kembali. Coba lagi nanti.', 'bahaya', 6000);
      return;
    }

    db = lengkapi(masuk);
    /* Apa pun yang ada di cadangan adalah daftar barang toko ini, sebab
       pemiliknya sendiri yang memilih memulihkannya. Penanda contoh dilepas
       supaya tidak ada satu pun yang dibuang diam-diam saat diselaraskan. */
    db.barang.forEach(b => { delete b.contoh; });
    catat('sistem', 'Seluruh data diganti dengan isi berkas cadangan');
    simpanData();
    terapkanTema();
    gambarLayarMasuk();
    petugasSekarang = null;
    kunciKasir();
    pesan('Data berhasil dipulihkan.', 'sukses', 4000);
  };
  pembaca.readAsText(berkas);
}

async function resetData() {
  const satu = await konfirmasi('Hapus semua data',
    'Seluruh barang, transaksi, dan pengaturan akan dihapus dan kembali seperti baru. Ini tidak bisa dibatalkan.',
    'Lanjut');
  if (!satu) return;
  const dua = await konfirmasi('Yakin sekali?',
    'Sudah mengunduh cadangan? Kalau belum, tekan Batal lalu unduh dulu.',
    'Ya, hapus semuanya');
  if (!dua) return;
  db = dataAwal();
  catat('sistem', 'Semua data dihapus dan aplikasi dikembalikan seperti baru');
  simpanData();
  keranjang = [];
  petugasSekarang = null;
  terapkanTema();
  gambarLayarMasuk();
  gantiLayar('layar-masuk');
  pesan('Semua data dihapus.', 'sukses');
  setTimeout(panduanAwal, 400);
}

/** Panduan singkat saat aplikasi pertama kali dibuka, atau bila diminta ulang. */
function panduanAwal() {
  bukaModal({
    judul: 'Selamat datang',
    isi: `<p class="lemah">Dua isian singkat supaya aplikasi langsung memakai nama toko sendiri.
        Semuanya masih bisa diubah kapan saja lewat <b>Pengaturan</b>.</p>
      <div class="form-grid" style="margin:16px 0 0">
        <label class="lebar-penuh">Nama toko
          <input id="w-toko" class="input" type="text" value="${aman(db.toko.nama || 'Toko Saya')}"></label>
        <label class="lebar-penuh">Nama pemilik atau penjaga kasir
          <input id="w-pemilik" class="input" type="text" value="${aman(db.petugas[0]?.nama || 'Bapak')}"
                 placeholder="Contoh: Mr Kamal"></label>
      </div>
      <p style="margin-top:18px"><b>Daftar barangnya mau diisi bagaimana?</b></p>
      <label class="pilihan-radio"><input type="radio" name="w-isi" value="contoh" checked>
        <span>Pakai <b>8 barang contoh</b> dulu
        <span class="lemah kecil">&mdash; enak untuk mencoba, boleh dihapus kapan saja</span></span></label>
      <label class="pilihan-radio"><input type="radio" name="w-isi" value="kosong">
        <span><b>Kosongkan</b>, saya isi sendiri barang toko saya
        <span class="lemah kecil">&mdash; daftar barang mulai dari nol</span></span></label>`,
    aksi: [{ label: 'Mulai Pakai', kelas: 'tombol-utama', saatKlik: simpanPanduanAwal }]
  });
}

function simpanPanduanAwal() {
  const namaToko = $('#w-toko').value.trim() || 'Toko Saya';
  const namaPemilik = $('#w-pemilik').value.trim() || 'Pemilik';
  const kosongkan = $('input[name="w-isi"]:checked')?.value === 'kosong';

  db.toko.nama = namaToko;
  db.petugas = [{ id: idBaru(), nama: namaPemilik, peran: 'pemilik' }];
  if (kosongkan) db.barang = [];
  perluPanduanAwal = false;
  catat('sistem', `Panduan awal: toko "${namaToko}", pemilik "${namaPemilik}"` +
    (kosongkan ? ', daftar barang dikosongkan' : ', memakai barang contoh'));
  simpanData();

  document.title = 'Kasir ' + namaToko;
  $('#bilah-nama-toko').textContent = namaToko;
  petugasSekarang = null;
  gambarLayarMasuk();
  kunciKasir();
  tutupModal();
  pesan('Siap! Daftar barang bisa diisi lewat menu Daftar Barang.', 'sukses', 4500);
}

async function kosongkanDaftarBarang() {
  if (!db.barang.length) { pesan('Daftar barang memang sudah kosong.', 'info'); return; }
  const ya = await konfirmasi('Hapus semua barang',
    `Seluruh <b>${db.barang.length} barang</b> akan dihapus dari daftar, termasuk barang contoh bawaan.<br>
     Riwayat transaksi dan laporan <b>tidak</b> ikut terhapus.`,
    'Ya, kosongkan daftar barang');
  if (!ya) return;
  const jumlah = db.barang.length;
  db.barang = [];
  keranjang = [];
  catat('barang', `Mengosongkan daftar barang (${jumlah} barang dihapus sekaligus)`);
  simpanData();
  gambarPengaturan();
  pesan('Daftar barang dikosongkan. Silakan isi barang toko sendiri.', 'sukses', 4000);
}

function terapkanTema() {
  document.documentElement.dataset.tema = db.toko.tema === 'gelap' ? 'gelap' : 'terang';
}


/* ========== 10. PENYALAAN PERTAMA ========== */

function pasangPendengar() {

  /* --- perpindahan layar --- */
  document.addEventListener('click', e => {
    const menu = e.target.closest('[data-buka]');
    if (menu) gantiLayar(menu.dataset.buka);
    if (e.target.closest('[data-beranda]')) gantiLayar('layar-beranda');
    const menipis = e.target.closest('[data-buka-menipis]');
    if (menipis) {
      saringBarang = 'menipis';
      $$('#layar-barang .chip').forEach(c => c.classList.toggle('aktif', c.dataset.saring === 'menipis'));
      gantiLayar('layar-barang');
    }
  });

  $('#btn-unduh-template-csv')?.addEventListener('click', unduhTemplateCsv);
  $('#btn-unggah-csv')?.addEventListener('click', () => $('#file-impor-csv')?.click());
  $('#file-impor-csv')?.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      muatBarisDariTeks(await file.text());
    } catch { pesan('Gagal membaca file CSV.', 'bahaya'); }
    e.target.value = '';
  });
  $('#btn-buka-tempel-excel')?.addEventListener('click', () => {
    $('#kotak-tempel-excel')?.classList.toggle('tersembunyi');
    $('#impor-teks')?.focus();
  });
  $('#btn-tutup-tempel')?.addEventListener('click', () => $('#kotak-tempel-excel')?.classList.add('tersembunyi'));
  $('#btn-urai-tempel')?.addEventListener('click', () => {
    muatBarisDariTeks($('#impor-teks')?.value || '');
    if ($('#impor-teks')) $('#impor-teks').value = '';
    $('#kotak-tempel-excel')?.classList.add('tersembunyi');
  });
  $('#btn-tambah-5-baris')?.addEventListener('click', () => {
    for (let i = 0; i < 5; i++) barisIsiBanyak.push(barisKosongBaru());
    gambarTabelIsiBanyak();
  });
  $('#btn-kosongkan-isi-banyak')?.addEventListener('click', () => {
    barisIsiBanyak = Array.from({ length: 8 }, barisKosongBaru);
    gambarTabelIsiBanyak();
  });
  $('#btn-simpan-isi-banyak')?.addEventListener('click', imporBarang);
  $('#tabel-isi-banyak')?.addEventListener('input', e => {
    const tr = e.target.closest('tr[data-ib-row]');
    const field = e.target.dataset.ib;
    if (!tr || !field) return;
    const idx = Number(tr.dataset.ibRow);
    if (!barisIsiBanyak[idx]) return;
    barisIsiBanyak[idx][field] = e.target.value;
    const cell = tr.querySelector(`[data-ib-status="${idx}"]`);
    if (cell) {
      const nama = barisIsiBanyak[idx].nama.trim();
      const ada = nama ? cariBarangSerupa(barisIsiBanyak[idx]) : null;
      cell.innerHTML = !nama
        ? '<span class="lemah kecil">-</span>'
        : (ada ? '<span class="lencana lencana-info">Perbarui lama</span>' : '<span class="lencana lencana-baik">Barang baru</span>');
    }
    perbaruiRingkasIsiBanyak();
  });
  $('#tabel-isi-banyak')?.addEventListener('paste', e => {
    const text = e.clipboardData?.getData('text/plain') || '';
    if (!text.includes('\n') && !text.includes('\t')) return;
    e.preventDefault();
    muatBarisDariTeks(text);
  });
  $('#tabel-isi-banyak')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-ib-hapus]');
    if (!btn) return;
    barisIsiBanyak.splice(Number(btn.dataset.ibHapus), 1);
    if (!barisIsiBanyak.length) barisIsiBanyak.push(barisKosongBaru());
    gambarTabelIsiBanyak();
  });

  $('#btn-ganti-petugas').onclick = gantiPetugas;
  $$('[data-install-app]').forEach(tombol => { tombol.onclick = pasangAplikasi; });
  perbaruiTombolInstal();

  /* --- layar kunci --- */
  $('#papan-angka').addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.angka !== undefined) ketikPin(t.dataset.angka);
    else if (t.dataset.pinHapus !== undefined) {
      ketikanPin = ketikanPin.slice(0, -1);
      gambarTitikPin();
    } else if (t.dataset.pinBuka !== undefined) cobaBukaKunci();
  });
  document.addEventListener('keydown', e => {
    if (!$('#layar-kunci').classList.contains('aktif')) return;
    if ($('#area-pin-masuk')?.classList.contains('tersembunyi')) return;
    if (/^[0-9]$/.test(e.key)) { ketikPin(e.key); e.preventDefault(); }
    else if (e.key === 'Backspace') { ketikanPin = ketikanPin.slice(0, -1); gambarTitikPin(); e.preventDefault(); }
    else if (e.key === 'Enter') { cobaBukaKunci(); e.preventDefault(); }
  });
  const bukaPelapisMasuk = () => {
    $('#gerbang-masuk')?.classList.add('tersembunyi');
    $('#kotak-verifikasi')?.classList.remove('tersembunyi');
    $('#area-pelapis-nama')?.classList.remove('tersembunyi');
    $('#area-pelapis-kampung')?.classList.add('tersembunyi');
    $('#area-pin-masuk')?.classList.add('tersembunyi');
    if ($('#pelapis-pesan')) $('#pelapis-pesan').textContent = '';
    if ($('#kampung-pesan')) $('#kampung-pesan').textContent = '';
    setTimeout(() => $('#input-pelapis-nama')?.focus(), 60);
  };
  $('#btn-buka-pin')?.addEventListener('click', bukaPelapisMasuk);
  $('#btn-buka-pin-kartu')?.addEventListener('click', bukaPelapisMasuk);
  $('#btn-kembali-portal')?.addEventListener('click', () => {
    $('#kotak-verifikasi')?.classList.add('tersembunyi');
    $('#gerbang-masuk')?.classList.remove('tersembunyi');
  });
  $('#btn-kembali-saudara')?.addEventListener('click', () => {
    $('#area-pelapis-kampung')?.classList.add('tersembunyi');
    $('#area-pelapis-nama')?.classList.remove('tersembunyi');
    setTimeout(() => $('#input-pelapis-nama')?.focus(), 60);
  });
  $('#btn-kembali-gerbang')?.addEventListener('click', () => {
    ketikanPin = '';
    gambarTitikPin();
    $('#area-pin-masuk')?.classList.add('tersembunyi');
    $('#area-pelapis-kampung')?.classList.add('tersembunyi');
    $('#kotak-verifikasi')?.classList.add('tersembunyi');
    $('#gerbang-masuk')?.classList.remove('tersembunyi');
  });

  function pasangFormPelapis({ formId, inputId, btnId, pesanId, cekFn, teksSukses, onSukses }) {
    let timer = null;
    let jedaSampai = 0;
    $(formId)?.addEventListener('submit', async e => {
      e.preventDefault();
      if (Date.now() < jedaSampai) return;
      const nilai = ($(inputId)?.value || '').trim().toLowerCase().replace(/\s+/g, '');
      if (!nilai) return;
      const btn = $(btnId);
      const msg = $(pesanId);
      if (btn) btn.disabled = true;
      const hasil = typeof cekFn === 'function' ? await cekFn(nilai) : { offline: true };
      if (hasil.offline) {
        if (btn) btn.disabled = false;
        if (msg) msg.innerHTML = 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.';
        return;
      }
      if (hasil.ulangiSaudara) {
        if (btn) btn.disabled = false;
        $('#area-pelapis-kampung')?.classList.add('tersembunyi');
        $('#area-pelapis-nama')?.classList.remove('tersembunyi');
        if ($('#pelapis-pesan')) $('#pelapis-pesan').textContent = 'Sesi langkah 1 habis. Silakan isi ulang nama saudara.';
        return;
      }
      if (!hasil.cocok) {
        if (hasil.tungguDetik > 0) {
          jedaSampai = Date.now() + hasil.tungguDetik * 1000;
          clearInterval(timer);
          const perbarui = () => {
            const sisa = Math.ceil((jedaSampai - Date.now()) / 1000);
            if (sisa <= 0) {
              clearInterval(timer);
              if (msg) msg.textContent = 'Silakan coba ketik kembali dengan tenang.';
              if (btn) btn.disabled = false;
              return;
            }
            if (msg) msg.textContent = `Terlalu banyak percobaan keliru. Tunggu ${sisa} detik lalu coba lagi.`;
            if (btn) btn.disabled = true;
          };
          perbarui();
          timer = setInterval(perbarui, 1000);
        } else {
          if (btn) btn.disabled = false;
          if (msg) {
            msg.textContent = hasil.sisaPercobaan !== undefined
              ? `Belum sesuai (${hasil.sisaPercobaan} kesempatan sebelum jeda singkat).`
              : 'Belum sesuai. Silakan coba lagi.';
          }
        }
        $(inputId)?.select();
        return;
      }
      jedaSampai = 0;
      clearInterval(timer);
      if (msg) msg.innerHTML = `<span class="pelapis-sukses">&#10003; ${teksSukses}</span>`;
      setTimeout(() => {
        if (btn) btn.disabled = false;
        if (msg) msg.textContent = '';
        if ($(inputId)) $(inputId).value = '';
        onSukses();
      }, 420);
    });
  }

  pasangFormPelapis({
    formId: '#form-pelapis-nama',
    inputId: '#input-pelapis-nama',
    btnId: '#btn-cek-saudara',
    pesanId: '#pelapis-pesan',
    cekFn: v => (typeof awanCekSaudara === 'function' ? awanCekSaudara(v) : { offline: true }),
    teksSukses: 'Benar! Lanjut ke Langkah 2...',
    onSukses: () => {
      $('#area-pelapis-nama')?.classList.add('tersembunyi');
      $('#area-pelapis-kampung')?.classList.remove('tersembunyi');
      setTimeout(() => $('#input-pelapis-kampung')?.focus(), 60);
    }
  });

  pasangFormPelapis({
    formId: '#form-pelapis-kampung',
    inputId: '#input-pelapis-kampung',
    btnId: '#btn-cek-kampung',
    pesanId: '#kampung-pesan',
    cekFn: v => (typeof awanCekKampung === 'function' ? awanCekKampung(v) : { offline: true }),
    teksSukses: 'Benar! Membuka papan PIN...',
    onSukses: () => {
      $('#area-pelapis-kampung')?.classList.add('tersembunyi');
      $('#area-pin-masuk')?.classList.remove('tersembunyi');
    }
  });

  /* --- kotak isian uang: titik ribuan otomatis --- */
  document.addEventListener('input', e => {
    if (!e.target.classList?.contains('uang')) return;
    const bersih = e.target.value.replace(/\D/g, '');
    e.target.value = bersih ? angka(parseInt(bersih, 10)) : '';
  });

  /* --- layar jual --- */
  $('#cari-barang-jual').addEventListener('input', () => { halamanJual = 1; gambarPilihanBarang(); });
  $('#cari-barang-jual').addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const pertama = $('#grid-barang-jual [data-tambah]');
    if (pertama) { tambahKeKeranjang(pertama.dataset.tambah); e.target.select(); }
    else pesan('Tidak ada barang siap jual yang cocok.', 'peringatan');
  });

  $('#grid-barang-jual').addEventListener('click', e => {
    const tombol = e.target.closest('[data-tambah]');
    if (tombol) { tambahKeKeranjang(tombol.dataset.tambah); return; }
    const atur = e.target.closest('[data-atur-cepat]');
    if (atur) { aturCepatBarang(atur.dataset.aturCepat); return; }
    const hal = e.target.closest('[data-hal-jual]');
    if (hal) { halamanJual = Number(hal.dataset.halJual || 1); gambarPilihanBarang(); $('#grid-barang-jual').scrollTop = 0; return; }
    const bukaNama = e.target.closest('[data-buka-nama]');
    if (bukaNama) { pilihNama = bukaNama.dataset.bukaNama; pilihMerek = null; gambarPilihanBarang(); return; }
    const bukaMerek = e.target.closest('[data-buka-merek]');
    if (bukaMerek) { pilihMerek = bukaMerek.dataset.bukaMerek; gambarPilihanBarang(); }
  });
  $('#jejak-barang').addEventListener('click', e => {
    if (e.target.closest('#btn-jejak-kembali')) { kembaliSatuTingkat(); return; }
    const hal = e.target.closest('[data-hal-jual]');
    if (hal) { halamanJual = Number(hal.dataset.halJual || 1); gambarPilihanBarang(); }
  });
  $('#jejak-barang').addEventListener('change', e => {
    if (e.target.id === 'pilih-per-hal-jual') {
      perHalamanJual = Number(e.target.value);
      halamanJual = 1;
      gambarPilihanBarang();
    }
  });
  $('#btn-lupa-pin-kunci').onclick = petunjukLupaPin;
  $('#penanda-awan').onclick = jelaskanKeadaanData;
  $('#daftar-cadangan-awan').addEventListener('click', e => {
    const t = e.target.closest('[data-pulih-awan]');
    if (t) pulihkanCadanganAwan(t.dataset.pulihAwan);
  });

  $('#daftar-keranjang').addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.hapus !== undefined) ubahJumlah(+t.dataset.hapus, 0);
    else if (t.dataset.kurang !== undefined) ubahJumlah(+t.dataset.kurang, keranjang[+t.dataset.kurang].jumlah - 1);
    else if (t.dataset.tambahSatu !== undefined) ubahJumlah(+t.dataset.tambahSatu, keranjang[+t.dataset.tambahSatu].jumlah + 1);
    else if (t.dataset.nego !== undefined) negoHargaKeranjang(+t.dataset.nego);
  });
  $('#daftar-keranjang').addEventListener('change', e => {
    if (e.target.dataset.jumlah === undefined) return;
    ubahJumlah(+e.target.dataset.jumlah, parseInt(String(e.target.value).replace(/\D/g, ''), 10) || 0);
  });

  $('#diskon').addEventListener('input', hitungTotal);
  $('#bayar').addEventListener('input', hitungTotal);
  $('#bayar').addEventListener('keydown', e => { if (e.key === 'Enter') selesaikanTransaksi(); });

  const nilaiCepat = [1000, 2000, 5000, 10000, 20000, 50000, 100000];
  $('#tombol-cepat').innerHTML =
    '<button data-uang="pas">Uang pas</button>' +
    nilaiCepat.map(n => `<button data-uang="${n}">+${angka(n / 1000)}rb</button>`).join('') +
    '<button data-uang="hapus">Hapus</button>';
  $('#tombol-cepat').addEventListener('click', e => {
    const t = e.target.closest('[data-uang]');
    if (!t) return;
    const nilai = t.dataset.uang;
    const kotak = $('#bayar');
    if (nilai === 'pas') isiUang(kotak, hitungTotal().total);
    else if (nilai === 'hapus') kotak.value = '';
    else isiUang(kotak, nilaiAngka(kotak) + Number(nilai));
    hitungTotal();
  });

  /* --- kategori, penahanan, dan lembar keranjang di HP --- */
  $('#kategori-jual').addEventListener('click', e => {
    const t = e.target.closest('[data-kategori-jual]');
    if (!t) return;
    kategoriJual = t.dataset.kategoriJual;
    $$('#kategori-jual .chip').forEach(x => x.classList.toggle('aktif', x === t));
    gambarPilihanBarang();
  });

  $('#btn-tahan').onclick = tahanTransaksi;
  $('#btn-tertahan').onclick = daftarTertahan;
  $('#modal-isi').addEventListener('click', e => {
    const lanjut = e.target.closest('[data-lanjut]');
    const buang = e.target.closest('[data-buang-tahan]');
    if (lanjut) lanjutkanTertahan(lanjut.dataset.lanjut);
    if (buang) {
      db.tertahan = (db.tertahan || []).filter(t => t.id !== buang.dataset.buangTahan);
      simpanData(); gambarTertahan(); tutupModal();
      pesan('Keranjang tertahan dibuang.', 'info');
    }
  });

  $('#btn-buka-keranjang').onclick = () => document.body.classList.add('keranjang-terbuka');
  $('#btn-tutup-keranjang').onclick = () => document.body.classList.remove('keranjang-terbuka');

  /* --- diskon rupiah atau persen --- */
  $$('.saklar-diskon button').forEach(t => t.onclick = () => {
    modeDiskon = t.dataset.diskon;
    $$('.saklar-diskon button').forEach(x => x.classList.toggle('aktif', x === t));
    $('#diskon').value = '';
    $('#diskon').classList.toggle('uang', modeDiskon === 'rp');
    $('#diskon').placeholder = modeDiskon === 'rp' ? '0' : '0 %';
    hitungTotal();
  });

  /* --- pintasan papan ketik, supaya kasir tidak perlu tetikus --- */
  document.addEventListener('keydown', e => {
    if (!$('#layar-jual').classList.contains('aktif')) return;
    if (!$('#latar-modal').classList.contains('tersembunyi')) return;
    if (e.key === 'F2') { e.preventDefault(); $('#cari-barang-jual').focus(); $('#cari-barang-jual').select(); }
    if (e.key === 'F4') { e.preventDefault(); $('#bayar').focus(); $('#bayar').select(); }
    if (e.key === 'F9') { e.preventDefault(); selesaikanTransaksi(); }
  });

  $('#btn-selesai').onclick = selesaikanTransaksi;
  $('#btn-kosongkan').onclick = async () => {
    if (!keranjang.length) return;
    if (await konfirmasi('Kosongkan keranjang', 'Semua barang di keranjang akan dibuang.', 'Ya, kosongkan')) {
      kosongkanKeranjang();
      pesan('Keranjang dikosongkan.', 'info');
    }
  };

  /* --- daftar barang --- */
  $('#btn-tambah-barang').onclick = () => formBarang();
  $('#btn-impor-barang').onclick = formImporBarang;
  $('#btn-ekspor-barang').onclick = unduhDaftarBarang;
  $('#cari-barang').addEventListener('input', () => {
    halamanBarang = 1;
    clearTimeout(tundaCariBarang);
    tundaCariBarang = setTimeout(gambarTabelBarang, 120);
  });
  $('#urut-barang').addEventListener('change', e => {
    db.toko.urutBarang = e.target.value;   // pilihan urutan diingat, tanpa masuk buku catatan
    halamanBarang = 1;
    simpanData();
    gambarTabelBarang();
  });
  $$('#layar-barang .chip').forEach(c => c.onclick = () => {
    saringBarang = c.dataset.saring;
    halamanBarang = 1;
    $$('#layar-barang .chip').forEach(x => x.classList.toggle('aktif', x === c));
    gambarTabelBarang();
  });
  $('#jumlah-per-halaman').addEventListener('change', e => {
    jumlahPerHalamanBarang = e.target.value === 'semua' ? Infinity : Number(e.target.value);
    halamanBarang = 1;
    gambarTabelBarang();
  });
  $('#navigasi-barang').addEventListener('click', e => {
    const tombol = e.target.closest('[data-halaman]');
    if (!tombol || tombol.disabled) return;
    const jumlahHasil = (() => {
      const cari = $('#cari-barang').value.trim();
      let hasil = cari ? db.barang.filter(b => cocokCariBarang(b, cari)) : db.barang.slice();
      if (saringBarang === 'menipis') hasil = hasil.filter(b => b.statusBarang !== 'tidak-dijual' && b.stokDiperiksa && b.stok <= (b.stokMinimum ?? 5) && b.stok > 0);
      if (saringBarang === 'habis') hasil = hasil.filter(b => b.statusBarang !== 'tidak-dijual' && b.stokDiperiksa && b.stok <= 0);
      if (saringBarang === 'belum-harga') hasil = hasil.filter(b => !(b.hargaJual > 0));
      return hasil.length;
    })();
    const halamanAkhir = Math.max(1, Math.ceil(jumlahHasil / jumlahPerHalamanBarang));
    if (tombol.dataset.halaman === 'awal') halamanBarang = 1;
    if (tombol.dataset.halaman === 'sebelumnya') halamanBarang--;
    if (tombol.dataset.halaman === 'berikutnya') halamanBarang++;
    if (tombol.dataset.halaman === 'akhir') halamanBarang = halamanAkhir;
    gambarTabelBarang();
    $('#info-barang').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  $('#tabel-barang').addEventListener('click', e => {
    const detail = e.target.closest('[data-detail-barang]');
    if (detail) { detailBarang(detail.dataset.detailBarang); return; }
    const riwayat = e.target.closest('[data-riwayat-harga]');
    if (riwayat) { formRiwayatHarga(riwayat.dataset.riwayatHarga); return; }
    const ubah = e.target.closest('[data-ubah-barang]');
    const hapus = e.target.closest('[data-hapus-barang]');
    if (ubah) formBarang(ubah.dataset.ubahBarang);
    if (hapus) hapusBarang(hapus.dataset.hapusBarang);
  });

  /* --- barang masuk --- */
  $('#btn-tambah-stok').onclick = tambahStok;

  /* --- barang keluar di luar penjualan --- */
  $('#btn-catat-keluar').onclick = catatBarangKeluar;
  $('#keluar-barang').addEventListener('change', perbaruiRingkasKeluar);
  $('#keluar-jumlah').addEventListener('input', perbaruiRingkasKeluar);

  /* --- stok opname --- */
  $('#cari-opname').addEventListener('input', gambarStokOpname);
  $('#opname-barang').addEventListener('change', () => {
    $('#opname-nyata').value = '';
    perbaruiRingkasOpname();
  });
  $('#opname-nyata').addEventListener('input', perbaruiRingkasOpname);
  $('#btn-simpan-opname').onclick = simpanStokOpname;
  $('#daftar-belum-dihitung').addEventListener('click', e => {
    const t = e.target.closest('[data-pilih-opname]');
    if (!t) return;
    $('#opname-barang').value = t.dataset.pilihOpname;
    perbaruiRingkasOpname();
    $('#opname-nyata').focus();
  });

  /* --- katalog publik: area pengelolaan khusus, terpisah dari stok --- */
  $('#btn-tambah-katalog-cepat')?.addEventListener('click', tambahBarangKatalogCepat);
  $('#btn-muat-pelanggan-katalog')?.addEventListener('click', muatPelangganKatalogAdmin);
  $('#cari-pelanggan-katalog')?.addEventListener('input', renderPelangganKatalogAdmin);
  $('#daftar-pelanggan-katalog')?.addEventListener('click', e => {
    const baris = e.target.closest('[data-wa]');
    if (!baris) return;
    const wa = baris.dataset.wa;
    if (e.target.closest('[data-simpan-catatan-wa]')) {
      const catatan = baris.querySelector('[data-pelanggan-catatan]')?.value || '';
      ubahPelangganKatalogAdmin({ whatsapp: wa, catatan });
      return;
    }
    if (e.target.closest('[data-toggle-blokir-wa]')) {
      const entri = pelangganKatalogCache.find(x => x.whatsapp === wa);
      ubahPelangganKatalogAdmin({ whatsapp: wa, diblokir: !(entri?.diblokir) });
    }
  });
  $('#cari-katalog-admin').addEventListener('input', () => { halamanKatalogAdmin = 1; gambarAturKatalog(); });
  $('#saring-katalog-admin').addEventListener('change', () => { halamanKatalogAdmin = 1; gambarAturKatalog(); });
  $('#btn-tampilkan-hasil-katalog').onclick = () => ubahHasilKatalog(true);
  $('#btn-sembunyikan-hasil-katalog').onclick = () => ubahHasilKatalog(false);
  $('#daftar-katalog-admin').addEventListener('change', e => {
    if (e.target.id === 'katalog-admin-per-hal') {
      perHalamanKatalogAdmin = Number(e.target.value);
      halamanKatalogAdmin = 1;
      gambarAturKatalog();
      return;
    }
    const saklar = e.target.closest('[data-tayang-katalog]');
    if (saklar) ubahTayangKatalog(saklar.dataset.tayangKatalog, saklar.checked);
  });
  $('#daftar-katalog-admin').addEventListener('click', e => {
    const hal = e.target.closest('[data-kadmin-hal]');
    if (hal && !hal.disabled) {
      halamanKatalogAdmin = Number(hal.dataset.kadminHal || 1);
      gambarAturKatalog();
      return;
    }
    const edit = e.target.closest('[data-edit-katalog]');
    if (edit) formTampilanKatalog(edit.dataset.editKatalog);
  });

  /* --- laporan --- */
  $$('#layar-laporan .chip').forEach(c => c.onclick = () => {
    $$('#layar-laporan .chip').forEach(x => x.classList.toggle('aktif', x === c));
    setRentang(c.dataset.rentang);
    gambarLaporan();
  });
  $('#btn-terapkan').onclick = () => {
    $$('#layar-laporan .chip').forEach(x => x.classList.remove('aktif'));
    gambarLaporan();
  };
  $('#btn-csv').onclick = unduhCsv;
  $('#tabel-transaksi').addEventListener('click', e => {
    const detail = e.target.closest('[data-detail]');
    const batal = e.target.closest('[data-batalkan]');
    if (detail) detailTransaksi(detail.dataset.detail);
    if (batal) batalkanTransaksi(batal.dataset.batalkan);
  });

  /* --- tutup kasir --- */
  $('#btn-tutup-kasir').onclick = simpanTutupKasir;
  $('#tutup-modal-awal').addEventListener('input', hitungSelisihKasir);
  $('#tutup-uang').addEventListener('input', hitungSelisihKasir);

  /* --- buku catatan --- */
  $('#saring-catatan').addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (!c) return;
    saringCatatan = c.dataset.jenis;
    $$('#saring-catatan .chip').forEach(x => x.classList.toggle('aktif', x === c));
    gambarCatatan();
  });

  /* --- pengaturan --- */
  $('#btn-simpan-toko').onclick = simpanToko;
  $('#btn-simpan-pembayaran')?.addEventListener('click', simpanPembayaranToko);
  $('#btn-tambah-rekening')?.addEventListener('click', () => {
    rekeningSementara.push({ id: idBaru('rek'), bank: '', nomor: '', atasNama: '', aktif: true });
    renderDaftarRekeningAdmin();
  });
  $('#daftar-rekening-admin')?.addEventListener('input', e => {
    const baris = e.target.closest('[data-rek-idx]');
    const field = e.target.dataset.rekField;
    if (!baris || !field || field === 'aktif') return;
    const idx = Number(baris.dataset.rekIdx);
    if (rekeningSementara[idx]) rekeningSementara[idx][field] = e.target.value;
  });
  $('#daftar-rekening-admin')?.addEventListener('change', e => {
    const baris = e.target.closest('[data-rek-idx]');
    if (!baris || e.target.dataset.rekField !== 'aktif') return;
    const idx = Number(baris.dataset.rekIdx);
    if (rekeningSementara[idx]) rekeningSementara[idx].aktif = e.target.checked;
  });
  $('#daftar-rekening-admin')?.addEventListener('click', e => {
    const h = e.target.closest('[data-hapus-rek]');
    if (!h) return;
    rekeningSementara.splice(Number(h.dataset.hapusRek), 1);
    renderDaftarRekeningAdmin();
  });
  $('#set-qris-file')?.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      qrisSementara = await kompresFotoKatalog(file, 420, 0.85);
      renderPratinjauQrisAdmin();
      pesan('Gambar QRIS siap disimpan.', 'sukses');
    } catch (err) {
      pesan(err.message || 'Gagal memproses gambar QRIS.', 'peringatan');
    }
  });
  $('#btn-hapus-qris')?.addEventListener('click', () => {
    qrisSementara = '';
    if ($('#set-qris-file')) $('#set-qris-file').value = '';
    renderPratinjauQrisAdmin();
  });
  $('#btn-simpan-koleksi')?.addEventListener('click', simpanKoleksiToko);
  $('#btn-reset-koleksi')?.addEventListener('click', resetKoleksiToko);
  $('#btn-tambah-banner')?.addEventListener('click', () => {
    bannerAdminSementara.push({ id: idBaru('bnr'), judul: 'Banner Baru', gambar: 'aset-toko/banner-toko-1.jpg', aktif: true });
    renderBarisKoleksiAdmin('banner');
  });
  $('#btn-tambah-galeri')?.addEventListener('click', () => {
    galeriAdminSementara.unshift({ id: idBaru('kol'), judul: '', kategori: 'Koleksi Toko', keterangan: '', gambar: 'aset-toko/toko-fisik.jpg', aktif: true });
    renderBarisKoleksiAdmin('galeri');
  });
  $('#btn-tambah-promo')?.addEventListener('click', () => {
    promoAdminSementara.push({ id: idBaru('promo'), judul: '', ringkas: '', deskripsi: '', gambar: 'https://dehayuk.online/og-coffee-20261128.png', url: '', aktif: true });
    renderBarisKoleksiAdmin('promo');
  });
  ['#daftar-banner-admin', '#daftar-galeri-admin', '#daftar-promo-admin'].forEach(sel => {
    const el = $(sel);
    if (!el) return;
    el.addEventListener('input', e => {
      const b = e.target.closest('[data-kol-idx]');
      const f = e.target.dataset.kolField;
      if (!b || !f || f === 'aktif') return;
      const arr = b.dataset.kolJenis === 'banner' ? bannerAdminSementara : b.dataset.kolJenis === 'promo' ? promoAdminSementara : galeriAdminSementara;
      const it = arr[Number(b.dataset.kolIdx)];
      if (it) it[f] = e.target.value;
    });
    el.addEventListener('change', async e => {
      const b = e.target.closest('[data-kol-idx]');
      if (!b) return;
      const arr = b.dataset.kolJenis === 'banner' ? bannerAdminSementara : b.dataset.kolJenis === 'promo' ? promoAdminSementara : galeriAdminSementara;
      const idx = Number(b.dataset.kolIdx);
      const it = arr[idx];
      if (!it) return;
      if (e.target.dataset.kolField === 'aktif') {
        it.aktif = e.target.checked;
        return;
      }
      if (e.target.matches('[data-kol-file]')) {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          it.gambar = await kompresFotoKatalog(file, b.dataset.kolJenis === 'banner' ? 900 : b.dataset.kolJenis === 'promo' ? 720 : 640, 0.78);
          renderBarisKoleksiAdmin(b.dataset.kolJenis);
          pesan('Gambar diperbarui, klik Simpan Banner & Koleksi.', 'sukses');
        } catch (err) {
          pesan(err.message || 'Gagal memproses gambar.', 'peringatan');
        }
      }
    });
    el.addEventListener('click', e => {
      if (!e.target.closest('[data-kol-hapus]')) return;
      const b = e.target.closest('[data-kol-idx]');
      if (!b) return;
      const arr = b.dataset.kolJenis === 'banner' ? bannerAdminSementara : b.dataset.kolJenis === 'promo' ? promoAdminSementara : galeriAdminSementara;
      arr.splice(Number(b.dataset.kolIdx), 1);
      renderBarisKoleksiAdmin(b.dataset.kolJenis);
    });
  });
  $('#btn-tema').onclick = () => {
    db.toko.tema = db.toko.tema === 'gelap' ? 'terang' : 'gelap';
    simpanData(); terapkanTema();
  };
  // Satu tombol untuk satu PIN: tidak ada lagi daftar orang yang dipilih.
  $('#btn-ganti-pin').onclick = () => {
    const p = pemilikToko();
    if (p) formPinPetugas(p.id);
  };
  $('#btn-kosongkan-barang').onclick = kosongkanDaftarBarang;
  $('#btn-panduan').onclick = panduanAwal;

  /* --- penyimpanan dan PIN --- */
  $('#btn-rapikan').onclick = async () => {
    const ya = await konfirmasi('Rapikan penyimpanan',
      `Nota yang berumur lebih dari sebulan akan diringkas jadi rekap bulanan.<br>
       Omzet, untung, dan barang terjual tetap utuh di laporan; yang dipadatkan hanya rinciannya.<br><br>
       <b>Cadangan lengkap akan diunduh lebih dulu</b>, jadi tidak ada yang benar-benar hilang.`,
      'Ya, rapikan', false);
    if (!ya) return;
    const jumlah = rapikanPenyimpanan(true);
    gambarPenyimpanan();
    pesan(jumlah ? `${angka(jumlah)} nota lama diringkas.` : 'Tidak ada nota lama untuk diringkas.',
      'sukses', 5000);
  };
  $('#btn-lupa-pin').onclick = petunjukLupaPin;

  $('#btn-cadangan').onclick = unduhCadangan;
  $('#btn-pulihkan').onclick = () => $('#berkas-pulih').click();
  $('#berkas-pulih').onchange = e => {
    if (e.target.files[0]) bacaCadangan(e.target.files[0]);
    e.target.value = '';
  };
  $('#btn-reset').onclick = resetData;

  /* --- modal --- */
  $('#modal-isi').addEventListener('click', e => {
    const t = e.target.closest('[data-pilih-gambar]');
    if (!t || !$('#f-gambar')) return;
    $('#f-gambar').value = t.dataset.pilihGambar;
    $$('#modal-isi [data-pilih-gambar]').forEach(x => x.classList.toggle('terpilih', x === t));
  });

  $('#modal-tutup').onclick = tutupModal;
  $('#latar-modal').addEventListener('click', e => { if (e.target.id === 'latar-modal') tutupModal(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#latar-modal').classList.contains('tersembunyi')) tutupModal();
  });

  /* --- jaring pengaman: jangan sampai keranjang hilang tanpa sengaja --- */
  window.addEventListener('beforeunload', e => {
    if (keranjang.length) { e.preventDefault(); e.returnValue = ''; }
  });
}

function mulai() {
  terapkanTema();
  document.title = 'Kasir ' + (db.toko.nama || 'Toko');
  gambarLayarMasuk();
  terapkanHakAkses();   // menu pemilik tersembunyi selama belum ada yang masuk
  pasangPendengar();
  setRentang('hari-ini');
  kunciKasir();
  if (perluPanduanAwal) setTimeout(panduanAwal, 350);
}

window.KASIR_KAMAL = {
  getDb: () => db,
  cariBarang,
  simpanData,
  pesan,
  angka,
  aman,
  namaLengkap,
  catat: (jenis, teks) => catat(jenis, teks),
  tambahStokItem({ idBarang, jumlah, hargaBaru = 0, supplier = '', catatan = '', tundaSimpan = false }) {
    const barang = cariBarang(idBarang);
    const jml = parseInt(jumlah, 10) || 0;
    if (!barang || jml <= 0) return false;
    const stokLama = barang.stok;
    barang.stok += jml;
    barang.stokDiperiksa = true;
    tandaiUbah(barang, 'stok', 'stokDiperiksa');
    if (hargaBaru > 0) {
      const modalLama = barang.hargaBeli;
      barang.hargaBeli = modalRataRata(stokLama, modalLama, jml, hargaBaru);
      barang.supplier = supplier || barang.supplier || '';
      tandaiUbah(barang, 'hargaBeli', 'supplier');
      catatHargaModal(barang, { harga: hargaBaru, supplier, asal: 'beli' });
    } else if (supplier) {
      barang.supplier = supplier;
      tandaiUbah(barang, 'supplier');
    }
    catat('stok', `Barang masuk: ${barang.nama} +${angka(jml)}, stok ${angka(stokLama)} jadi ${angka(barang.stok)}` +
      (catatan ? ` (${catatan})` : ''));
    db.barangMasuk.push(tandaiBaru({
      id: idBaru(), waktu: new Date().toISOString(), idBarang: barang.id, nama: barang.nama,
      jumlah: jml, hargaBeli: hargaBaru > 0 ? hargaBaru : barang.hargaBeli,
      supplier, catatan, petugas: petugasSekarang?.nama || '-'
    }));
    if (!tundaSimpan) {
      simpanData();
      gambarPilihanMasuk();
      gambarRiwayatMasuk();
    }
    return true;
  },
  selesaiBatchMasuk() {
    simpanData();
    gambarPilihanMasuk();
    gambarRiwayatMasuk();
  }
};

mulai();
