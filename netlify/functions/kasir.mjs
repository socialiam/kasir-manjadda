/* ============================================================
   PINTU DATA TOKO

   Satu-satunya jalan menuju data toko. Browser tidak pernah memegang
   kunci penyimpanan; yang dikirimnya hanya PIN, dan PIN itu diperiksa
   DI SINI. Itulah yang membuat PIN benar-benar menjadi gerbang, bukan
   pagar hiasan seperti kalau datanya dibuka langsung dari browser.

   Yang disimpan di penyimpanan Netlify:
     toko   -> seluruh data toko, termasuk sidik PIN tiap petugas
   Sidik PIN tidak pernah ikut terkirim keluar.
   ============================================================ */
'use strict';

import { getStore } from '@netlify/blobs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const KUNCI_DATA = 'toko';
const UMUR_TOKEN_JAM = 12;

/* Gembok yang sama bentuknya dengan yang di aplikasi: lima kali salah
   masih dimaafkan, sesudah itu jedanya berlipat dua sampai seperempat
   jam. Di sini ia dihitung di server, jadi menghapus simpanan browser
   atau berpindah perangkat tidak melepaskannya. */
const GAGAL_DIMAAFKAN = 5;
const JEDA_AWAL_DETIK = 30;
const JEDA_MAKS_DETIK = 900;

/* Daftar yang hanya pernah bertambah. Dua perangkat yang berjualan
   bersamaan tidak boleh saling menghapus nota, jadi yang ini disatukan
   menurut id, bukan ditimpa. */
const DAFTAR_TAMBAH = ['transaksi', 'barangMasuk', 'barangKeluar', 'catatan', 'tutupKasir', 'tertahan'];
/* Daftar catatan yang bisa diubah dan dihapus. Disatukan menurut id juga,
   dengan isi dari pengirim yang menang bila id-nya sama. */
const DAFTAR_CATATAN = ['barang', 'petugas'];

const simpanan = () => getStore({ name: 'kasir-manjadda', consistency: 'strong' });

const KEPALA = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex'
};

const jawab = (kode, isi) => ({ statusCode: kode, headers: KEPALA, body: JSON.stringify(isi) });

/* ---------- cadangan harian ----------
   Tujuh kunci tetap, bergilir menurut hari. Jumlahnya tidak pernah
   bertambah, jadi tidak ada yang perlu dibersihkan. */
const HARI = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];

/** Tanggal menurut waktu Indonesia bagian barat, bukan menurut waktu server.
    Kalau memakai waktu server, pergantian harinya jatuh pukul tujuh pagi di
    sini -- dan cadangan subuh akan tertulis sebagai hari kemarin. */
function hariIniWib() {
  const w = new Date(Date.now() + 7 * 3600 * 1000);
  return {
    tanggal: w.toISOString().slice(0, 10),
    nama: HARI[w.getUTCDay()]
  };
}

const kunciCadangan = nama => 'cadangan-' + nama;
/* Satu tempat tetap untuk keadaan TEPAT SEBELUM dipulihkan. Selalu yang
   terakhir saja: gunanya satu langkah mundur, bukan riwayat panjang. */
const KUNCI_SEBELUM = 'cadangan-sebelum-pulih';

/** Menyimpan keadaan sekarang sebagai jalan kembali. */
async function simpanJalanKembali(toko, data) {
  const padat = zlib.gzipSync(Buffer.from(JSON.stringify(data), 'utf8')).toString('base64');
  await toko.setJSON(KUNCI_SEBELUM, {
    tanggal: hariIniWib().tanggal,
    waktu: new Date().toISOString(),
    jumlahBarang: (data.barang || []).length,
    jumlahNota: (data.transaksi || []).length,
    besar: padat.length, padat
  });
}

/** Membuat cadangan hari ini kalau belum ada. Dipanggil saat kasir dipakai,
    bukan oleh penjadwal: hari toko tutup tidak perlu menimpa salinan
    kemarin dengan isi yang sama saja. */
async function cadangkanBilaPerlu(toko, data) {
  const hari = hariIniWib();
  if (data._cadanganTanggal === hari.tanggal) return null;

  const padat = zlib.gzipSync(Buffer.from(JSON.stringify(data), 'utf8')).toString('base64');
  await toko.setJSON(kunciCadangan(hari.nama), {
    tanggal: hari.tanggal,
    waktu: new Date().toISOString(),
    jumlahBarang: (data.barang || []).length,
    jumlahNota: (data.transaksi || []).length,
    besar: padat.length,
    padat
  });
  data._cadanganTanggal = hari.tanggal;
  await toko.setJSON(KUNCI_DATA, data);
  return hari;
}

/* ---------- sidik PIN ----------
   Bentuknya sengaja sama persis dengan yang dipakai aplikasi:
   v2$garam$putaran$sidik. Dengan begitu PIN yang dibuat di browser bisa
   diperiksa di sini, dan sebaliknya, tanpa penerjemahan apa pun. */
async function sidikPbkdf2(pin, garamHeks, putaran) {
  /* Web Crypto tersedia sama-sama di Node dan Cloudflare Workers. Hindari
     pbkdf2Sync dari node:crypto: API itu ada saat pengujian Node, tetapi
     tidak diimplementasikan penuh oleh runtime Workers. */
  const webcrypto = globalThis.crypto?.subtle ? globalThis.crypto : crypto.webcrypto;
  const teks = new TextEncoder();
  const garam = Uint8Array.from(garamHeks.match(/../g) || [], h => parseInt(h, 16));
  const kunci = await webcrypto.subtle.importKey(
    'raw', teks.encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
  const bit = await webcrypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: garam, iterations: Number(putaran), hash: 'SHA-256' },
    kunci, 256);
  return Buffer.from(bit).toString('hex');
}

async function sidikCocok(pin, tersimpan) {
  if (!tersimpan) return false;
  const bagian = String(tersimpan).split('$');
  if (bagian.length !== 4 || bagian[0] !== 'v2') return false;
  const dihitung = await sidikPbkdf2(pin, bagian[1], Number(bagian[2]));
  // Dibandingkan dengan waktu tetap, supaya lamanya menjawab tidak
  // membocorkan seberapa dekat tebakan itu.
  const a = Buffer.from(dihitung, 'hex');
  const b = Buffer.from(bagian[3], 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* ---------- token giliran ----------
   Ditandatangani dengan rahasia yang hanya ada di server, jadi tidak bisa
   dibuat-buat dari browser. Isinya terbuka dan memang tidak rahasia: siapa
   dan sampai kapan. */
function rahasia(lingkungan = process.env) {
  const r = lingkungan.KASIR_RAHASIA;
  if (!r || r.length < 24) throw new Error('KASIR_RAHASIA belum dipasang di Netlify');
  return r;
}

function buatToken(petugasId, peran, lingkungan = process.env) {
  const sampai = Date.now() + UMUR_TOKEN_JAM * 3600 * 1000;
  const isi = `${petugasId}.${peran}.${sampai}`;
  const tanda = crypto.createHmac('sha256', rahasia(lingkungan)).update(isi).digest('hex');
  return `${Buffer.from(isi).toString('base64url')}.${tanda}`;
}

export function bacaToken(token, lingkungan = process.env) {
  if (!token) return null;
  const [bagian, tanda] = String(token).split('.');
  if (!bagian || !tanda) return null;
  let isi;
  try { isi = Buffer.from(bagian, 'base64url').toString('utf8'); } catch (e) { return null; }
  const benar = crypto.createHmac('sha256', rahasia(lingkungan)).update(isi).digest('hex');
  const a = Buffer.from(tanda, 'hex');
  const b = Buffer.from(benar, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const [petugasId, peran, sampai] = isi.split('.');
  if (Number(sampai) < Date.now()) return null;
  return { petugasId, peran };
}

/* ---------- penyatuan dua salinan ----------
   Dipanggil setiap kali ada yang menyimpan. Tanpa ini, perangkat yang
   menyimpan belakangan akan menghapus penjualan perangkat yang lain --
   kesalahan yang paling mahal dan paling sulit disadari di sebuah kasir. */
function satukanDaftar(diServer = [], dariPengirim = [], pengirimMenang) {
  const peta = new Map();
  diServer.forEach(x => { if (x && x.id) peta.set(x.id, x); });
  dariPengirim.forEach(x => {
    if (!x || !x.id) return;
    if (!peta.has(x.id) || pengirimMenang) peta.set(x.id, x);
  });
  return [...peta.values()];
}

/** Nisan dari kedua sisi disatukan, lalu dipakai membuang. */
function satukanNisan(lama = {}, baru = {}) {
  return {
    barang: { ...(lama.barang || {}), ...(baru.barang || {}) },
    petugas: { ...(lama.petugas || {}), ...(baru.petugas || {}) }
  };
}

function satukan(lama, baru) {
  if (!lama) return baru;
  const hasil = { ...lama, ...baru };
  DAFTAR_TAMBAH.forEach(k => { hasil[k] = satukanDaftar(lama[k], baru[k], false); });
  DAFTAR_CATATAN.forEach(k => { hasil[k] = satukanDaftar(lama[k], baru[k], true); });

  /* Yang sudah dinisankan dibuang SESUDAH penyatuan. Urutannya penting:
     kalau dibuang lebih dulu, salinan dari perangkat yang belum tahu
     penghapusannya akan memasukkannya kembali. */
  hasil.dihapus = satukanNisan(lama.dihapus, baru.dihapus);
  DAFTAR_CATATAN.forEach(k => {
    const nisan = hasil.dihapus[k] || {};
    hasil[k] = (hasil[k] || []).filter(x => !nisan[x.id]);
  });
  hasil.arsip = { ...(lama.arsip || {}), ...(baru.arsip || {}) };
  // Nomor nota tidak boleh mundur, kalau tidak dua nota bisa bernomor sama.
  hasil.nomorTerakhir = Math.max(Number(lama.nomorTerakhir) || 0, Number(baru.nomorTerakhir) || 0);
  return hasil;
}

/* ---------- cap versi ----------
   _v  : versi saat catatan ini terakhir berubah
   _vk : versi tiap KOLOM, khusus barang

   Keduanya diawali garis bawah supaya jelas ia bukan isi toko, melainkan
   pembukuan penyelarasan. */

/** Membubuhkan cap pada seluruh data. Dipakai saat perangkat mengirim
    semuanya sekaligus -- pemulihan cadangan, atau penyelarasan pertama. */
function capSemua(data, versi) {
  DAFTAR_TAMBAH.forEach(k => {
    (data[k] || []).forEach(x => { if (!x._v) x._v = versi; });
  });
  (data.barang || []).forEach(b => { b._v = versi; b._vk = b._vk || {}; });
  (data.petugas || []).forEach(p => { p._v = versi; });
  data._vMeta = versi;
  return data;
}

/** Menerapkan tambalan satu barang: HANYA kolom yang disebut, bukan
    seluruh catatannya. Inilah yang membuat dua perangkat bisa menang
    dua-duanya selama yang mereka ubah berbeda kolom. */
function terapkanTambalanBarang(lama, tambalan, versi) {
  const hasil = lama ? { ...lama } : { id: tambalan.id };
  hasil._vk = { ...((lama && lama._vk) || {}) };

  const kolom = Array.isArray(tambalan._ubah)
    ? tambalan._ubah
    : Object.keys(tambalan).filter(k => k !== 'id' && k !== '_ubah' && k[0] !== '_');

  kolom.forEach(k => {
    if (k === 'riwayatModal') {
      /* Riwayat harga hanya pernah BERTAMBAH, jadi ia disatukan, bukan
         ditimpa. Tanpa ini, harga survei yang dicatat di HP akan hilang
         begitu laptop menyimpan barang yang sama. */
      hasil.riwayatModal = satukanDaftar(hasil.riwayatModal, tambalan.riwayatModal, false);
    } else if (k in tambalan) {
      hasil[k] = tambalan[k];
    }
    hasil._vk[k] = versi;
  });
  hasil._v = versi;
  return hasil;
}

/** Apa saja yang berubah sesudah versi tertentu. Inilah yang membuat
    kiriman balik ikut ringan. */
function perubahanSejak(data, sejak) {
  const hasil = { versi: data.versi, petugas: tanpaRahasia(data).petugas };
  DAFTAR_TAMBAH.forEach(k => {
    hasil[k] = (data[k] || []).filter(x => (x._v || 0) > sejak);
  });
  hasil.barang = (data.barang || []).filter(b => (b._v || 0) > sejak);
  hasil.dihapus = data.dihapus || { barang: {}, petugas: {} };
  if ((data._vMeta || 0) > sejak) {
    hasil.toko = data.toko;
    hasil.arsip = data.arsip;
    hasil.nomorTerakhir = data.nomorTerakhir;
  }
  return hasil;
}

/** Sidik angka daftar barang: murah, dan cukup untuk menyadari ada nilai
    yang berbeda antara perangkat dan server. Dijumlahkan, jadi urutan
    daftarnya tidak berpengaruh. */
function sidikBarang(daftar) {
  let n = 0;
  (daftar || []).forEach(b => {
    n = (n + (Number(b.stok) || 0) * 31 + (Number(b.hargaJual) || 0) * 7
         + (Number(b.hargaBeli) || 0) * 13 + String(b.nama || '').length * 3
         + String(b.supplier || '').length) % 2147483647;
  });
  return n;
}

/* ---------- muatan yang boleh keluar ----------
   Sidik PIN, hitungan gagal, dan gembok tidak pernah dikirim ke browser.
   Browser tidak membutuhkannya: pemeriksaan PIN terjadi di sini. */
function tanpaRahasia(data) {
  const salinan = { ...data };
  salinan.petugas = (data.petugas || []).map(p => ({
    id: p.id, nama: p.nama, peran: p.peran,
    adaPin: !!p.pin, pinBawaan: !!p.pinBawaan,
    /* Panjang PIN bukan rahasia -- titik-titiknya sudah terlihat di layar --
       dan perangkat baru membutuhkannya supaya PIN terkirim sendiri begitu
       panjangnya pas, bukan menunggu tombol MASUK. Sengaja TIDAK ikut di
       jawaban 'keadaan', yang terbuka tanpa PIN. */
    panjangPin: Number(p.panjangPin) || 0
  }));
  return salinan;
}

/* ---------- gembok di server ---------- */
function sisaKunci(p) {
  if (!p || !p.kunciSampai) return 0;
  return Math.max(0, Math.ceil((p.kunciSampai - Date.now()) / 1000));
}

function catatGagal(p) {
  p.gagalPin = (p.gagalPin || 0) + 1;
  const lewat = p.gagalPin - GAGAL_DIMAAFKAN;
  if (lewat > 0) {
    p.kunciSampai = Date.now() +
      Math.min(JEDA_AWAL_DETIK * Math.pow(2, lewat - 1), JEDA_MAKS_DETIK) * 1000;
  }
}

/* ============================================================ */

/** Inti pintu, terpisah dari bentuk HTTP-nya supaya bisa diuji langsung. */
export async function tangani(minta, layanan = {}) {
  const toko = layanan.toko || simpanan();
  const lingkungan = layanan.lingkungan || process.env;

  try {
    /* --- apakah toko ini sudah dipasang? Tidak ada rahasia di jawabannya,
           hanya supaya aplikasi tahu harus menawarkan pemasangan atau tidak. */
    if (minta.aksi === 'keadaan') {
      const ada = await toko.get(KUNCI_DATA, { type: 'json' });
      return jawab(200, {
        terpasang: !!ada,
        petugas: ada ? (ada.petugas || []).map(p => ({
          id: p.id, nama: p.nama, peran: p.peran, adaPin: !!p.pin
        })) : []
      });
    }

    /* --- pemasangan pertama. Hanya sekali seumur hidup toko ini, dan
           menuntut kunci yang hanya ada di pengaturan Netlify. */
    if (minta.aksi === 'pasang') {
      const kunci = lingkungan.KASIR_KUNCI_PASANG;
      if (!kunci || kunci.length < 12) return jawab(500, { galat: 'KASIR_KUNCI_PASANG belum dipasang' });
      if (minta.kunci !== kunci) return jawab(403, { galat: 'Kunci pemasangan salah' });
      const ada = await toko.get(KUNCI_DATA, { type: 'json' });
      if (ada) return jawab(409, { galat: 'Toko ini sudah pernah dipasang' });
      if (!minta.data || !Array.isArray(minta.data.petugas)) {
        return jawab(400, { galat: 'Data awal tidak lengkap' });
      }
      const data = { ...minta.data, versi: 1, diperbaruiPada: new Date().toISOString() };
      await toko.setJSON(KUNCI_DATA, data);
      return jawab(200, { terpasang: true, versi: 1 });
    }

    /* --- masuk dengan PIN --- */
    if (minta.aksi === 'masuk') {
      const data = await toko.get(KUNCI_DATA, { type: 'json' });
      if (!data) return jawab(404, { galat: 'Toko ini belum dipasang' });

      const p = (data.petugas || []).find(x => x.id === minta.petugasId);
      if (!p) return jawab(404, { galat: 'Petugas tidak dikenal' });

      const sisa = sisaKunci(p);
      if (sisa > 0) return jawab(429, { galat: 'Terlalu banyak salah', tungguDetik: sisa });

      /* Petugas tanpa PIN tetap bisa masuk, sama seperti di aplikasi.
         Itu keputusan pemilik, bukan kelalaian: PIN karyawan diberikan
         oleh pemilik lewat Pengaturan. */
      if (p.pin && !await sidikCocok(minta.pin || '', p.pin)) {
        catatGagal(p);
        await toko.setJSON(KUNCI_DATA, data);
        const baru = sisaKunci(p);
        return jawab(401, {
          galat: 'PIN salah',
          sisaPercobaan: Math.max(0, GAGAL_DIMAAFKAN - p.gagalPin),
          tungguDetik: baru
        });
      }

      if (p.gagalPin || p.kunciSampai) {
        p.gagalPin = 0; p.kunciSampai = 0;
        await toko.setJSON(KUNCI_DATA, data);
      }
      return jawab(200, {
        token: buatToken(p.id, p.peran, lingkungan),
        petugas: { id: p.id, nama: p.nama, peran: p.peran },
        versi: data.versi || 1
      });
    }

    /* --- semua di bawah ini menuntut token yang sah --- */
    const giliran = bacaToken(minta.token, lingkungan);
    if (!giliran) return jawab(401, { galat: 'Giliran sudah habis, masuk lagi dengan PIN' });

    if (minta.aksi === 'ambil') {
      const data = await toko.get(KUNCI_DATA, { type: 'json' });
      if (!data) return jawab(404, { galat: 'Toko ini belum dipasang' });
      return jawab(200, { versi: data.versi || 1, data: tanpaRahasia(data) });
    }

    if (minta.aksi === 'simpan') {
      const lama = await toko.get(KUNCI_DATA, { type: 'json' });
      if (!lama) return jawab(404, { galat: 'Toko ini belum dipasang' });
      if (!minta.data) return jawab(400, { galat: 'Tidak ada data yang dikirim' });

      /* Sidik PIN tidak pernah dikirim ke browser, jadi ia juga tidak boleh
         ikut kembali dari browser. Yang di server selalu yang dipakai. */
      /* Kalau id-nya tidak dikenal, pencocokan jatuh ke NAMA. Ini bukan
         kelonggaran, justru sebaliknya: memulihkan cadangan membawa daftar
         petugas dengan id lamanya, dan tanpa pencocokan nama setiap
         pemulihan melahirkan akun kembar ber-PIN kosong -- yang artinya
         siapa pun bisa masuk memakai nama pemilik.

         Satu nama hanya boleh dipakai satu kali, supaya dua baris bernama
         sama tidak sama-sama mewarisi PIN orang yang sama. */
      const sudahDipakai = new Set();
      const petugasAman = (minta.data.petugas || []).map(baru => {
        let di = (lama.petugas || []).find(x => x.id === baru.id);
        if (!di) di = (lama.petugas || []).find(x => x.nama === baru.nama && !sudahDipakai.has(x.id));
        if (!di) return { ...baru, pin: '', panjangPin: 0, pinBawaan: false, gagalPin: 0, kunciSampai: 0 };
        sudahDipakai.add(di.id);
        return { ...baru, id: di.id, pin: di.pin, panjangPin: di.panjangPin,
                 pinBawaan: di.pinBawaan, gagalPin: di.gagalPin, kunciSampai: di.kunciSampai };
      });

      const gabung = satukan(lama, { ...minta.data, petugas: petugasAman });
      gabung.versi = (lama.versi || 1) + 1;
      /* Penyimpanan penuh membubuhkan cap pada apa pun yang belum punya.
         Tanpa ini, catatan lama tidak akan pernah terbawa saat perangkat
         bertanya "apa yang berubah sesudah versi sekian". */
      capSemua(gabung, gabung.versi);
      gabung.diperbaruiPada = new Date().toISOString();
      gabung.diperbaruiOleh = giliran.petugasId;
      await toko.setJSON(KUNCI_DATA, gabung);

      return jawab(200, {
        versi: gabung.versi,
        // Hasil penyatuan dikirim balik, supaya perangkat ini langsung
        // memegang gabungan dengan perangkat lain tanpa menunggu.
        data: tanpaRahasia(gabung)
      });
    }

    /* --- mengganti PIN. Hanya diri sendiri, atau pemilik untuk siapa pun. */
    if (minta.aksi === 'gantiPin') {
      /* Pada backend Cloudflare PIN dikunci setelah migrasi. Sidik PIN lama
         tetap dipakai persis seperti semula; tidak ada reset diam-diam dan
         tidak ada perangkat yang dapat menggantinya sendiri. */
      if (lingkungan.PIN_CHANGE_ENABLED !== 'true') {
        return jawab(403, { galat: 'PIN tetap dikunci dan tidak dapat diubah dari aplikasi' });
      }
      const data = await toko.get(KUNCI_DATA, { type: 'json' });
      if (!data) return jawab(404, { galat: 'Toko ini belum dipasang' });
      const sasaran = (data.petugas || []).find(x => x.id === minta.petugasId);
      if (!sasaran) return jawab(404, { galat: 'Petugas tidak dikenal' });
      if (giliran.peran !== 'pemilik' && giliran.petugasId !== sasaran.id) {
        return jawab(403, { galat: 'Hanya pemilik yang boleh mengganti PIN orang lain' });
      }
      if (giliran.petugasId === sasaran.id && sasaran.pin && !await sidikCocok(minta.pinLama || '', sasaran.pin)) {
        return jawab(401, { galat: 'PIN Anda sekarang salah' });
      }
      if (minta.sidikBaru && !/^v2\$[0-9a-f]+\$\d+\$[0-9a-f]+$/.test(minta.sidikBaru)) {
        return jawab(400, { galat: 'Bentuk sidik PIN tidak dikenal' });
      }
      sasaran.pin = minta.sidikBaru || '';
      sasaran.panjangPin = Number(minta.panjangBaru) || 0;
      sasaran.pinBawaan = false;
      sasaran.gagalPin = 0;
      sasaran.kunciSampai = 0;
      data.versi = (data.versi || 1) + 1;
      await toko.setJSON(KUNCI_DATA, data);
      return jawab(200, { versi: data.versi });
    }

    /* --- menarik HANYA yang berubah --- */
    if (minta.aksi === 'tarikPerubahan') {
      const data = await toko.get(KUNCI_DATA, { type: 'json' });
      if (!data) return jawab(404, { galat: 'Toko ini belum dipasang' });
      const sejak = Number(minta.dariVersi) || 0;

      /* Perangkat yang belum pernah menyelaraskan, atau yang versinya lebih
         tinggi daripada server (datanya pernah diganti), harus menarik
         semuanya sekali. Inilah jaring pengamannya: selisih tidak bisa
         menumpuk diam-diam, sebab perangkat selalu bisa tahu ia ketinggalan. */
      if (!sejak || sejak > (data.versi || 1)) {
        return jawab(200, { penuh: true, versi: data.versi || 1, data: tanpaRahasia(data) });
      }
      return jawab(200, { penuh: false, perubahan: perubahanSejak(data, sejak) });
    }

    /* --- mengirim HANYA yang berubah --- */
    if (minta.aksi === 'kirimPerubahan') {
      const lama = await toko.get(KUNCI_DATA, { type: 'json' });
      if (!lama) return jawab(404, { galat: 'Toko ini belum dipasang' });
      const p = minta.perubahan || {};
      const versi = (lama.versi || 1) + 1;
      const hasil = { ...lama, versi };

      // Daftar yang hanya bertambah: disatukan, tidak pernah menimpa.
      DAFTAR_TAMBAH.forEach(k => {
        const masuk = (p[k] || []).map(x => ({ ...x, _v: versi }));
        hasil[k] = satukanDaftar(lama[k], masuk, false);
      });

      // Barang: ditambal per kolom, bukan ditimpa utuh.
      const petaBarang = new Map((lama.barang || []).map(b => [b.id, b]));
      (p.barang || []).forEach(t => {
        if (!t || !t.id) return;
        petaBarang.set(t.id, terapkanTambalanBarang(petaBarang.get(t.id), t, versi));
      });
      hasil.barang = [...petaBarang.values()];

      // Nisan, lalu membuang yang sudah dinisankan.
      hasil.dihapus = satukanNisan(lama.dihapus, p.dihapus);
      hasil.barang = hasil.barang.filter(b => !hasil.dihapus.barang[b.id]);
      hasil.petugas = (lama.petugas || []).filter(x => !hasil.dihapus.petugas[x.id]);

      if (p.toko) { hasil.toko = { ...lama.toko, ...p.toko }; hasil._vMeta = versi; }
      if (p.arsip) { hasil.arsip = { ...(lama.arsip || {}), ...p.arsip }; hasil._vMeta = versi; }
      if (p.nomorTerakhir !== undefined) {
        hasil.nomorTerakhir = Math.max(Number(lama.nomorTerakhir) || 0, Number(p.nomorTerakhir) || 0);
        hasil._vMeta = versi;
      }

      hasil.diperbaruiPada = new Date().toISOString();
      hasil.diperbaruiOleh = giliran.petugasId;
      await toko.setJSON(KUNCI_DATA, hasil);

      /* Dijawab dengan apa yang berubah sejak versi yang dipegang pengirim,
         supaya ia langsung memegang gabungan dengan perangkat lain tanpa
         menunggu tarikan berikutnya. */
      const sejak = Number(minta.dariVersi) || 0;
      /* Jumlah tiap daftar ikut dikirim balik. Dari situ perangkat bisa tahu
         kalau ia ternyata memegang lebih banyak daripada server -- pertanda
         ada perubahan yang tidak tertandai dan karena itu tidak terkirim.
         Murah: beberapa angka saja. */
      const jumlah = { barang: hasil.barang.length, sidikBarang: sidikBarang(hasil.barang) };
      DAFTAR_TAMBAH.forEach(k => { jumlah[k] = (hasil[k] || []).length; });
      return jawab(200, {
        versi, jumlah,
        perubahan: sejak ? perubahanSejak(hasil, sejak) : null,
        penuh: !sejak ? tanpaRahasia(hasil) : null
      });
    }

    /* --- menyimpan keadaan sekarang sebagai jalan kembali ---
       Dipanggil aplikasi tepat sebelum memulihkan dari berkas unduhan. */
    if (minta.aksi === 'simpanJalanKembali') {
      const data = await toko.get(KUNCI_DATA, { type: 'json' });
      if (!data) return jawab(404, { galat: 'Toko ini belum dipasang' });
      await simpanJalanKembali(toko, data);
      return jawab(200, { disimpan: true });
    }

    /* --- membuat cadangan hari ini kalau belum ada --- */
    if (minta.aksi === 'cadangkanHarian') {
      const data = await toko.get(KUNCI_DATA, { type: 'json' });
      if (!data) return jawab(404, { galat: 'Toko ini belum dipasang' });
      const hari = await cadangkanBilaPerlu(toko, data);
      return jawab(200, { dibuat: !!hari, hari: hari ? hari.nama : null });
    }

    /* --- daftar pelanggan katalog & status blokir --- */
    if (minta.aksi === 'daftarPelangganKatalog') {
      const isi = (await toko.get('pelanggan_katalog', { type: 'json' })) || { daftar: [] };
      return jawab(200, { daftar: Array.isArray(isi.daftar) ? isi.daftar : [] });
    }
    if (minta.aksi === 'ubahPelangganKatalog') {
      const wa = String(minta.whatsapp || '').trim();
      if (!wa) return jawab(400, { galat: 'Nomor WhatsApp wajib diisi.' });
      const isi = (await toko.get('pelanggan_katalog', { type: 'json' })) || { daftar: [] };
      const daftar = Array.isArray(isi.daftar) ? isi.daftar : [];
      const idx = daftar.findIndex(x => x && x.whatsapp === wa);
      if (idx < 0) return jawab(404, { galat: 'Pelanggan tidak ditemukan.' });
      if (minta.hapus === true) {
        daftar.splice(idx, 1);
      } else {
        if (typeof minta.diblokir === 'boolean') daftar[idx].diblokir = minta.diblokir;
        if (typeof minta.catatan === 'string') daftar[idx].catatan = minta.catatan.trim().slice(0, 120);
      }
      await toko.setJSON('pelanggan_katalog', { daftar });
      return jawab(200, { daftar });
    }

    /* --- apa saja cadangan yang ada --- */
    if (minta.aksi === 'daftarCadangan') {
      const daftar = [];
      const kembali = await toko.get(KUNCI_SEBELUM, { type: 'json' });
      if (kembali) daftar.push({
        hari: 'sebelum-pulih', jalanKembali: true, tanggal: kembali.tanggal,
        waktu: kembali.waktu, jumlahBarang: kembali.jumlahBarang,
        jumlahNota: kembali.jumlahNota, besar: kembali.besar
      });
      for (const nama of HARI) {
        const c = await toko.get(kunciCadangan(nama), { type: 'json' });
        if (c) daftar.push({
          hari: nama, tanggal: c.tanggal, waktu: c.waktu,
          jumlahBarang: c.jumlahBarang, jumlahNota: c.jumlahNota, besar: c.besar
        });
      }
      /* Jalan kembali selalu di atas, berapa pun waktunya: ia bukan salinan
         harian melainkan pintu darurat, dan harus paling mudah ditemukan. */
      const harian = daftar.filter(x => !x.jalanKembali)
        .sort((a, b) => String(b.waktu).localeCompare(String(a.waktu)));
      return jawab(200, { daftar: [...daftar.filter(x => x.jalanKembali), ...harian] });
    }

    /* --- memulihkan dari cadangan --- */
    if (minta.aksi === 'pulihkanCadangan') {
      if (giliran.peran !== 'pemilik') return jawab(403, { galat: 'Hanya pemilik' });
      const c = await toko.get(minta.hari === 'sebelum-pulih'
        ? KUNCI_SEBELUM : kunciCadangan(minta.hari), { type: 'json' });
      if (!c || !c.padat) return jawab(404, { galat: 'Cadangan hari itu tidak ada' });

      const sekarang = await toko.get(KUNCI_DATA, { type: 'json' });
      /* Keadaan sekarang disimpan DULU, sebelum apa pun diganti. Kalau
         hari yang dipilih ternyata salah, masih ada satu langkah mundur. */
      await simpanJalanKembali(toko, sekarang);
      let dipulihkan;
      try {
        dipulihkan = JSON.parse(zlib.gunzipSync(Buffer.from(c.padat, 'base64')).toString('utf8'));
      } catch (e) {
        return jawab(500, { galat: 'Cadangan itu tidak terbaca' });
      }

      /* PIN yang berlaku SEKARANG dipertahankan, bukan yang ada di cadangan.
         Cadangan ini soal data toko, bukan soal kunci. Tanpa aturan ini,
         memulihkan isi minggu lalu akan mengembalikan PIN minggu lalu --
         dan pemiliknya bisa terkunci di luar tokonya sendiri. */
      dipulihkan.petugas = sekarang.petugas;
      dipulihkan.versi = (sekarang.versi || 1) + 1;
      dipulihkan._cadanganTanggal = sekarang._cadanganTanggal;
      capSemua(dipulihkan, dipulihkan.versi);
      dipulihkan.diperbaruiPada = new Date().toISOString();
      dipulihkan.diperbaruiOleh = giliran.petugasId;

      await toko.setJSON(KUNCI_DATA, dipulihkan);
      return jawab(200, {
        versi: dipulihkan.versi,
        jumlahBarang: (dipulihkan.barang || []).length,
        jumlahNota: (dipulihkan.transaksi || []).length
      });
    }

    return jawab(400, { galat: 'Perintah tidak dikenal' });
  } catch (e) {
    return jawab(500, { galat: e.message });
  }
}

/* ---------- bungkus HTTP ----------
   Bentuk baru Netlify, yang memang bentuk inilah yang mendapat sambungan
   ke penyimpanan secara sendirinya. Bentuk lama (exports.handler) berjalan
   tetapi tidak pernah diberi sambungan itu, dan itulah sebabnya pintu ini
   semula menjawab "belum dikonfigurasi". */
export default async function (permintaan) {
  if (permintaan.method !== 'POST') {
    return new Response(JSON.stringify({ galat: 'Hanya POST' }), {
      status: 405, headers: KEPALA
    });
  }
  let minta;
  try { minta = await permintaan.json(); }
  catch (e) {
    return new Response(JSON.stringify({ galat: 'Permintaan tidak terbaca' }), {
      status: 400, headers: KEPALA
    });
  }
  const hasil = await tangani(minta);
  return new Response(hasil.body, { status: hasil.statusCode, headers: hasil.headers });
}
