import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { tangani } from '../netlify/functions/kasir.mjs';
import worker, { KasirCoordinator } from '../cloudflare/worker.mjs';

const env = {
  KASIR_RAHASIA: 'rahasia-pengujian-minimal-24-karakter',
  KASIR_KUNCI_PASANG: 'kunci-pasang-uji',
  ALLOWED_ORIGINS: 'https://kasir-manjadda.netlify.app,https://manjadda.pages.dev',
  MIGRATION_ENABLED: 'true',
  MIGRATION_SECRET: 'rahasia-migrasi-uji',
  PIN_CHANGE_ENABLED: 'false'
};

function memoryStore() {
  const values = new Map();
  return {
    values,
    async get(key, options = {}) {
      if (!values.has(key)) return null;
      const value = values.get(key);
      return options.type === 'json' ? structuredClone(value) : JSON.stringify(value);
    },
    async setJSON(key, value) { values.set(key, structuredClone(value)); }
  };
}

function body(result) { return JSON.parse(result.body); }

function hashPin(pin) {
  const salt = '00112233445566778899aabbccddeeff';
  const rounds = 1000;
  const hash = crypto.pbkdf2Sync(String(pin), Buffer.from(salt, 'hex'), rounds, 32, 'sha256').toString('hex');
  return `v2$${salt}$${rounds}$${hash}`;
}

test('daftar barang memakai render bertahap dan kontrol halaman lengkap', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const js = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  for (const ukuran of ['10', '25', '50', '100', 'semua']) {
    assert.match(html, new RegExp(`<option value="${ukuran}"`));
  }
  assert.match(html, /id="navigasi-barang"/);
  assert.match(js, /daftar\.slice\(indeksAwal, indeksAwal \+ jumlahPerHalamanBarang\)/);
  assert.match(js, /halamanBarang = 1/);
});

test('PWA menyediakan akses instal yang terlihat sejak halaman depan', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const js = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
  assert.match(html, /id="btn-install-app"[^>]*hidden/);
  assert.match(html, /id="btn-install-portal"[^>]*data-install-app/);
  assert.match(js, /beforeinstallprompt/);
  assert.match(js, /appinstalled/);
  assert.match(js, /Tambahkan ke Layar Utama/);
  assert.match(js, /Instal aplikasi|Tambahkan ke layar utama/);
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.some(ikon => ikon.sizes === '192x192'));
  assert.ok(manifest.icons.some(ikon => ikon.sizes === '512x512'));
});

test('pengaturan menjelaskan tiga tahap pengaman secara akurat', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /PIN adalah satu-satunya yang menjaga/);
  assert.match(html, /Area Internal · 3 Tahap Pengaman/);
  assert.match(html, /Nama saudara/);
  assert.match(html, /Nama paman \(Mak Uncu\)/);
  assert.match(html, /PIN petugas/);
});

test('dashboard membuka alat tambahan dan footer katalog tidak mengulang lokasi', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const katalog = readFileSync(new URL('../katalog/index.html', import.meta.url), 'utf8');
  assert.match(html, /class="menu-lainnya panel-operasional"/);
  assert.doesNotMatch(html, /<details class="menu-lainnya"/);
  assert.doesNotMatch(katalog, /<h4>Lokasi &amp; Jam Buka<\/h4>/);
  for (const id of ['maps-footer', 'fb-footer', 'ig-footer', 'tiktok-footer', 'wa-footer']) {
    assert.match(katalog, new RegExp(`id="${id}"[^>]*class="sosial-link`));
  }
  assert.match(katalog, /aria-label="Hubungi dan ikuti toko"/);
});

test('media katalog membatasi empat foto dan satu video singkat', () => {
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const katalog = readFileSync(new URL('../katalog/katalog.js', import.meta.url), 'utf8');
  assert.match(app, /gambarKatalog.*slice\(0, 4\)/s);
  assert.match(app, /Durasi video maksimal 15 detik/);
  assert.match(app, /Video maksimal 8 MB/);
  assert.match(app, /\/media\/upload/);
  assert.match(app, /Bearer \$\{awan\.token\}/);
  assert.match(katalog, /youtube-nocookie\.com\/embed/);
  assert.match(katalog, /video\.currentTime >= 15/);
});

test('alur inti tetap sama: pasang, masuk, ambil, dan simpan', async () => {
  const toko = memoryStore();
  const layanan = { toko, lingkungan: env };
  const awal = {
    toko: { nama: 'Toko Uji' },
    petugas: [{ id: 'p1', nama: 'Pemilik', peran: 'pemilik', pin: '' }],
    barang: [{ id: 'b1', nama: 'Beras', stok: 2 }],
    transaksi: [], barangMasuk: [], barangKeluar: [], catatan: [], tutupKasir: [], tertahan: []
  };

  let hasil = await tangani({ aksi: 'keadaan' }, layanan);
  assert.equal(body(hasil).terpasang, false);

  hasil = await tangani({ aksi: 'pasang', kunci: 'salah', data: awal }, layanan);
  assert.equal(hasil.statusCode, 403);
  hasil = await tangani({ aksi: 'pasang', kunci: env.KASIR_KUNCI_PASANG, data: awal }, layanan);
  assert.equal(hasil.statusCode, 200);

  hasil = await tangani({ aksi: 'masuk', petugasId: 'p1', pin: '' }, layanan);
  assert.equal(hasil.statusCode, 200);
  const token = body(hasil).token;
  assert.ok(token);

  hasil = await tangani({ aksi: 'ambil', token }, layanan);
  assert.equal(body(hasil).data.barang[0].stok, 2);

  hasil = await tangani({
    aksi: 'simpan', token,
    data: { ...awal, barang: [{ id: 'b1', nama: 'Beras', stok: 7 }] }
  }, layanan);
  assert.equal(hasil.statusCode, 200);
  assert.equal(body(hasil).data.barang[0].stok, 7);
  assert.equal(body(hasil).data.petugas[0].pin, undefined);
});

class FakeD1Statement {
  constructor(db, sql) { this.db = db; this.sql = sql; this.args = []; }
  bind(...args) { this.args = args; return this; }
  async first() {
    const value = this.db.values.get(this.args[0]);
    return value === undefined ? null : { value };
  }
  async run() { this.db.values.set(this.args[0], this.args[1]); return { success: true }; }
}

class FakeD1 {
  constructor() { this.values = new Map(); }
  prepare(sql) { return new FakeD1Statement(this, sql); }
}

class FakeR2 {
  constructor() { this.objects = new Map(); }
  async put(key, value, options = {}) {
    this.objects.set(key, { bytes: new Uint8Array(value), options });
  }
  async get(key) {
    const item = this.objects.get(key);
    if (!item) return null;
    return {
      body: item.bytes,
      size: item.bytes.byteLength,
      httpEtag: '"uji-etag"',
      range: null,
      writeHttpMetadata(headers) {
        headers.set('Content-Type', item.options.httpMetadata?.contentType || 'application/octet-stream');
      }
    };
  }
  async delete(key) { this.objects.delete(key); }
}

test('R2 menerima media pemilik, menyajikannya publik, dan menolak unggahan anonim', async () => {
  const toko = memoryStore();
  const data = {
    toko: { nama: 'Toko Media' },
    petugas: [{ id: 'p1', nama: 'Pemilik', peran: 'pemilik', pin: '' }],
    barang: [], transaksi: [], barangMasuk: [], barangKeluar: [], catatan: [], tutupKasir: [], tertahan: []
  };
  await tangani({ aksi: 'pasang', kunci: env.KASIR_KUNCI_PASANG, data }, { toko, lingkungan: env });
  const masuk = await tangani({ aksi: 'masuk', petugasId: 'p1', pin: '' }, { toko, lingkungan: env });
  const token = body(masuk).token;
  const cf = { ...env, DB: new FakeD1(), MEDIA: new FakeR2() };
  const media = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);

  let response = await worker.fetch(new Request('https://uji.workers.dev/media/upload', {
    method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'X-Media-Kind': 'foto' }, body: media
  }), cf);
  assert.equal(response.status, 401);

  response = await worker.fetch(new Request('https://uji.workers.dev/media/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'image/jpeg', 'X-Media-Kind': 'foto', Authorization: `Bearer ${token}` },
    body: media
  }), cf);
  assert.equal(response.status, 201);
  const unggahan = await response.json();
  assert.match(unggahan.url, /\/media\/produk\/\d{4}-\d{2}\/[a-f0-9-]+\.jpg$/);

  response = await worker.fetch(new Request(unggahan.url), cf);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Type'), 'image/jpeg');
  assert.match(response.headers.get('Cache-Control'), /immutable/);

  response = await worker.fetch(new Request(unggahan.url, {
    method: 'DELETE', headers: { Authorization: `Bearer ${token}` }
  }), cf);
  assert.equal(response.status, 200);
  response = await worker.fetch(new Request(unggahan.url), cf);
  assert.equal(response.status, 404);
});

test('Worker menolak origin asing dan impor tidak menimpa data', async () => {
  const cf = { ...env, DB: new FakeD1() };
  const data = {
    toko: { nama: 'Toko Uji' },
    petugas: [{ id: 'p1', nama: 'Pemilik', peran: 'pemilik', pin: '' }],
    barang: [{ id: 'b1', nama: 'Beras', stok: 2 }], transaksi: []
  };
  const request = (origin, payload) => new Request('https://uji.workers.dev/admin/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin, 'X-Migration-Secret': env.MIGRATION_SECRET },
    body: JSON.stringify(payload)
  });

  let response = await worker.fetch(request('https://kasir-manjadda.netlify.app', { data }), cf);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'https://kasir-manjadda.netlify.app');

  response = await worker.fetch(new Request('https://uji.workers.dev/', {
    method: 'OPTIONS', headers: { Origin: 'https://manjadda.pages.dev' }
  }), cf);
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'https://manjadda.pages.dev');

  response = await worker.fetch(request('https://jahat.example', { data }), cf);
  assert.equal(response.status, 409);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), null);
});

test('katalog publik hanya mengirim bidang aman dan barang yang dipilih', async () => {
  const cf = { ...env, DB: new FakeD1() };
  const data = {
    toko: { nama: 'Toko Uji', alamat: 'Kubu', whatsapp: '08123', rahasia: 'jangan-keluar' },
    petugas: [{ id: 'p1', nama: 'Pemilik', pin: 'rahasia-pin' }],
    barang: [
      { id: 'b1', nama: 'Baskom', publik: true, stokDiperiksa: true, stok: 3,
        hargaBeli: 5000, hargaJual: 9000, supplier: 'Pemasok Rahasia', gambar: 'baskom',
        gambarKatalog: ['https://contoh.test/a.jpg', 'javascript:alert(1)'],
        videoKatalog: 'https://www.youtube.com/watch?v=contoh12345' },
      { id: 'b2', nama: 'Barang Internal', publik: false, stok: 7, hargaBeli: 10 }
    ], transaksi: [{ id: 'trx-rahasia' }]
  };
  let response = await worker.fetch(new Request('https://uji.workers.dev/admin/import', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Migration-Secret': env.MIGRATION_SECRET },
    body: JSON.stringify({ data })
  }), cf);
  assert.equal(response.status, 200);
  response = await worker.fetch(new Request('https://uji.workers.dev/katalog'), cf);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
  const katalog = await response.json();
  assert.equal(katalog.barang.length, 1);
  assert.equal(katalog.barang[0].nama, 'Baskom');
  assert.equal(katalog.barang[0].tersedia, true);
  assert.deepEqual(katalog.barang[0].gambarGaleri, ['https://contoh.test/a.jpg']);
  assert.equal(katalog.barang[0].video, 'https://www.youtube.com/watch?v=contoh12345');
  assert.equal(katalog.toko.facebook, 'https://facebook.com/tokopecahbelahkubu/');
  assert.equal(katalog.toko.jamBuka, 'Setiap hari, 08.00–21.00');
  const teks = JSON.stringify(katalog);
  assert.doesNotMatch(teks, /hargaBeli|supplier|petugas|transaksi|rahasia-pin|Barang Internal/);
});

test('koordinator mengantrekan dua penulisan yang tiba bersamaan', async () => {
  const cf = { ...env, DB: new FakeD1() };
  const coordinator = new KasirCoordinator(null, cf);
  const call = payload => coordinator.fetch(new Request('https://uji.workers.dev/', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  }));
  const data = {
    toko: { nama: 'Toko Serentak' },
    petugas: [{ id: 'p1', nama: 'Pemilik', peran: 'pemilik', pin: '' }],
    barang: [{ id: 'b1', nama: 'Beras', stok: 2, hargaJual: 12000 }],
    transaksi: [], barangMasuk: [], barangKeluar: [], catatan: [], tutupKasir: [], tertahan: []
  };
  let response = await coordinator.fetch(new Request('https://uji.workers.dev/admin/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Migration-Secret': env.MIGRATION_SECRET },
    body: JSON.stringify({ data })
  }));
  assert.equal(response.status, 200);
  response = await call({ aksi: 'masuk', petugasId: 'p1', pin: '' });
  const token = (await response.json()).token;

  const [a, b] = await Promise.all([
    call({ aksi: 'kirimPerubahan', token, dariVersi: 1,
      perubahan: { barang: [{ id: 'b1', stok: 9, _ubah: ['stok'] }] } }),
    call({ aksi: 'kirimPerubahan', token, dariVersi: 1,
      perubahan: { barang: [{ id: 'b1', hargaJual: 17000, _ubah: ['hargaJual'] }] } })
  ]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  response = await call({ aksi: 'ambil', token });
  const barang = (await response.json()).data.barang[0];
  assert.equal(barang.stok, 9);
  assert.equal(barang.hargaJual, 17000);
});

test('PIN diperiksa di server, kesalahan pulih, dan rahasia tidak bocor', async () => {
  const toko = memoryStore();
  const layanan = { toko, lingkungan: env };
  const data = {
    toko: { nama: 'Toko Aman' },
    petugas: [
      { id: 'pemilik', nama: 'Pemilik', peran: 'pemilik', pin: hashPin('2468'), panjangPin: 4 },
      { id: 'kasir', nama: 'Kasir', peran: 'kasir', pin: hashPin('1357'), panjangPin: 4 }
    ],
    barang: [], transaksi: [], barangMasuk: [], barangKeluar: [], catatan: [], tutupKasir: [], tertahan: []
  };
  await tangani({ aksi: 'pasang', kunci: env.KASIR_KUNCI_PASANG, data }, layanan);

  let hasil = await tangani({ aksi: 'masuk', petugasId: 'pemilik', pin: '0000' }, layanan);
  assert.equal(hasil.statusCode, 401);
  assert.equal(body(hasil).sisaPercobaan, 4);

  hasil = await tangani({ aksi: 'masuk', petugasId: 'pemilik', pin: '2468' }, layanan);
  assert.equal(hasil.statusCode, 200);
  const pemilikToken = body(hasil).token;
  hasil = await tangani({ aksi: 'ambil', token: pemilikToken }, layanan);
  assert.equal(body(hasil).data.petugas[0].pin, undefined);
  assert.equal(body(hasil).data.petugas[0].panjangPin, 4);

  hasil = await tangani({ aksi: 'masuk', petugasId: 'kasir', pin: '1357' }, layanan);
  const kasirToken = body(hasil).token;
  hasil = await tangani({
    aksi: 'gantiPin', token: kasirToken, petugasId: 'pemilik', sidikBaru: hashPin('9999'), panjangBaru: 4
  }, layanan);
  assert.equal(hasil.statusCode, 403);
  hasil = await tangani({
    aksi: 'gantiPin', token: pemilikToken, petugasId: 'pemilik', pinLama: '2468',
    sidikBaru: hashPin('9999'), panjangBaru: 4
  }, layanan);
  assert.equal(hasil.statusCode, 403);
  assert.match(body(hasil).galat, /PIN tetap dikunci/);
});

test('perubahan dua perangkat pada kolom berbeda tetap menyatu', async () => {
  const toko = memoryStore();
  const layanan = { toko, lingkungan: env };
  const data = {
    toko: { nama: 'Toko Sinkron' },
    petugas: [{ id: 'p1', nama: 'Pemilik', peran: 'pemilik', pin: '' }],
    barang: [{ id: 'b1', nama: 'Beras', stok: 2, hargaJual: 12000 }],
    transaksi: [], barangMasuk: [], barangKeluar: [], catatan: [], tutupKasir: [], tertahan: []
  };
  await tangani({ aksi: 'pasang', kunci: env.KASIR_KUNCI_PASANG, data }, layanan);
  const masuk = await tangani({ aksi: 'masuk', petugasId: 'p1', pin: '' }, layanan);
  const token = body(masuk).token;

  let hasil = await tangani({
    aksi: 'kirimPerubahan', token, dariVersi: 1,
    perubahan: {
      barang: [{ id: 'b1', stok: 7, _ubah: ['stok'] }],
      barangKeluar: [{ id: 'k1', idBarang: 'b1', nama: 'Beras', jumlah: 1, alasan: 'rusak' }]
    }
  }, layanan);
  assert.equal(hasil.statusCode, 200);
  hasil = await tangani({
    aksi: 'kirimPerubahan', token, dariVersi: 1,
    perubahan: { barang: [{ id: 'b1', hargaJual: 15000, _ubah: ['hargaJual'] }] }
  }, layanan);
  assert.equal(hasil.statusCode, 200);

  hasil = await tangani({ aksi: 'ambil', token }, layanan);
  const barang = body(hasil).data.barang[0];
  assert.equal(barang.stok, 7);
  assert.equal(barang.hargaJual, 15000);
  assert.equal(barang.nama, 'Beras');
  assert.equal(body(hasil).data.barangKeluar.length, 1);
  assert.equal(body(hasil).data.barangKeluar[0].alasan, 'rusak');
});

test('cadangan harian dibuat satu kali dan dapat didaftarkan', async () => {
  const toko = memoryStore();
  const layanan = { toko, lingkungan: env };
  const data = {
    toko: { nama: 'Toko Cadangan' },
    petugas: [{ id: 'p1', nama: 'Pemilik', peran: 'pemilik', pin: '' }],
    barang: [{ id: 'b1', nama: 'Beras', stok: 2 }],
    transaksi: [], barangMasuk: [], barangKeluar: [], catatan: [], tutupKasir: [], tertahan: []
  };
  await tangani({ aksi: 'pasang', kunci: env.KASIR_KUNCI_PASANG, data }, layanan);
  const masuk = await tangani({ aksi: 'masuk', petugasId: 'p1', pin: '' }, layanan);
  const token = body(masuk).token;
  let hasil = await tangani({ aksi: 'cadangkanHarian', token }, layanan);
  assert.equal(body(hasil).dibuat, true);
  hasil = await tangani({ aksi: 'cadangkanHarian', token }, layanan);
  assert.equal(body(hasil).dibuat, false);
  hasil = await tangani({ aksi: 'daftarCadangan', token }, layanan);
  assert.equal(body(hasil).daftar.length, 1);
  assert.equal(body(hasil).daftar[0].jumlahBarang, 1);
});

test('verifikasi nama saudara di server menghasilkan token dan menolak PIN tanpa token', async () => {
  const envKetat = { ...env, DB: new FakeD1(), REQUIRE_SAUDARA_TOKEN: 'true' };
  const tanpaToken = await worker.fetch(new Request('https://api.test/kasir', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://manjadda.pages.dev' },
    body: JSON.stringify({ aksi: 'masuk', petugasId: 'p1', pin: '' })
  }), envKetat);
  assert.equal(tanpaToken.status, 403);

  const salah = await worker.fetch(new Request('https://api.test/kasir', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://manjadda.pages.dev' },
    body: JSON.stringify({ aksi: 'cekSaudara', nama: 'bukan-saudara' })
  }), envKetat);
  assert.equal(salah.status, 401);

  await new Promise(r => setTimeout(r, 380));
  const benar = await worker.fetch(new Request('https://api.test/kasir', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://manjadda.pages.dev' },
    body: JSON.stringify({ aksi: 'cekSaudara', nama: 'Bang Ganti' })
  }), envKetat);
  assert.equal(benar.status, 200);
  const isi = await benar.json();
  assert.equal(isi.cocok, true);
  assert.ok(isi.saudaraToken);

  const kampungTanpaSaudara = await worker.fetch(new Request('https://api.test/kasir', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://manjadda.pages.dev' },
    body: JSON.stringify({ aksi: 'cekKampung', kampung: 'cong', saudaraToken: '' })
  }), envKetat);
  assert.equal(kampungTanpaSaudara.status, 403);

  const kampungBenar = await worker.fetch(new Request('https://api.test/kasir', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://manjadda.pages.dev' },
    body: JSON.stringify({ aksi: 'cekKampung', kampung: 'Si Cong', saudaraToken: isi.saudaraToken })
  }), envKetat);
  assert.equal(kampungBenar.status, 200);
  const isiKampung = await kampungBenar.json();
  assert.equal(isiKampung.cocok, true);
  assert.ok(isiKampung.kampungToken);
});

test('interaksi WA katalog menormalisasi semua format nomor dan memblokir nomor nakal', async () => {
  const cf = { ...env, DB: new FakeD1() };
  const formatUji = ['0812 3456 7890', '62812 3456 7890', '+62812 3456 7890', '812 3456 7890'];
  for (let i = 0; i < formatUji.length; i++) {
    const r = await worker.fetch(new Request('https://api.test/katalog/interaksi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nama: 'Ibu Ani', whatsapp: formatUji[i], jenis: 'tanya', ringkasan: 'Baskom' })
    }), cf);
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.whatsapp, '6281234567890');
    assert.equal(j.jumlahInteraksi, i + 1);
    assert.equal(j.kembali, i > 0);
  }
  const simpan = JSON.parse(cf.DB.values.get('pelanggan_katalog'));
  assert.equal(simpan.daftar.length, 1);
  simpan.daftar[0].diblokir = true;
  cf.DB.values.set('pelanggan_katalog', JSON.stringify(simpan));

  const ditolak = await worker.fetch(new Request('https://api.test/katalog/interaksi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nama: 'Ibu Ani', whatsapp: '+62812 3456 7890', jenis: 'titip', ringkasan: 'Spam' })
  }), cf);
  assert.equal(ditolak.status, 403);
});

test('carousel katalog memiliki layanan tambahan dan promosi mini yang dapat dibuka', () => {
  const html = readFileSync(new URL('../katalog/index.html', import.meta.url), 'utf8');
  const js = readFileSync(new URL('../katalog/katalog.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../katalog/katalog.css', import.meta.url), 'utf8');
  assert.match(html, /id="promo-mini"/);
  assert.match(html, /id="promo-mini-dialog"/);
  assert.ok(html.indexOf('id="berita-ticker"') < html.indexOf('id="banner-showcase"'), 'info berjalan harus berada sebelum banner toko');
  assert.doesNotMatch(html, /promo-mini-(prev|next|dots)/);
  assert.match(js, /BANNER_LAYANAN_BAWAAN/);
  assert.match(js, /renderPromoMini\(\)/);
  assert.match(js, /dehayuk\.online\/#semua/);
  assert.match(js, /aset-toko\/dehayuk-utama\.webp/);
  assert.match(js, /Toko Pecah Belah M\. Nur/);
  assert.match(js, /aset-toko\/pecah-belah-m-nur\.webp/);
  assert.match(js, /5000/);
  assert.match(js, /const jumlahPerHalaman = 2/);
  assert.match(css, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css, /@keyframes cincinIklan/);
  assert.match(css, /conic-gradient\(from var\(--sudut-iklan\),#ff6a1a/);
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.promo-mini-item::before\{animation:none\}/);
  assert.match(js, /\^https\?:\$/);
  assert.match(js, /touchstart/);
  assert.match(css, /\.promo-mini-item\.aktif\{display:grid\}/);
  assert.match(css, /\.promo-mini\{[^}]*border:0[^}]*background:transparent[^}]*box-shadow:none/);
  for (const nama of ['banner-titip-pesan.svg', 'banner-grosir-partai.svg', 'banner-ambil-toko.svg']) {
    const svg = readFileSync(new URL(`../katalog/aset-toko/${nama}`, import.meta.url), 'utf8');
    assert.match(svg, /<svg/);
    assert.match(svg, /<title/);
  }
});
