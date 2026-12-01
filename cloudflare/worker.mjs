import { tangani } from '../netlify/functions/kasir.mjs';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow'
};

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || 'https://kasir-manjadda.netlify.app')
    .split(',').map(x => x.trim()).filter(Boolean);
  return allowed.includes(origin) ? {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  } : {};
}

function d1Store(db) {
  return {
    async get(key, options = {}) {
      const row = await db.prepare('SELECT value FROM kasir_kv WHERE key = ?1')
        .bind(key).first();
      if (!row) return null;
      return options.type === 'json' ? JSON.parse(row.value) : row.value;
    },

    async setJSON(key, value) {
      const text = JSON.stringify(value);
      await db.prepare(`
        INSERT INTO kasir_kv (key, value, updated_at)
        VALUES (?1, ?2, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET
          value = excluded.value,
          updated_at = excluded.updated_at
      `).bind(key, text).run();
    }
  };
}

const keHeks = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

async function buatSidikCloudflare(pin) {
  const garam = crypto.getRandomValues(new Uint8Array(16));
  const kunci = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
  const bit = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: garam, iterations: 100000, hash: 'SHA-256' },
    kunci, 256);
  return `v2$${keHeks(garam)}$100000$${keHeks(new Uint8Array(bit))}`;
}

/**
 * Cadangan lama memakai PBKDF2 200.000 putaran, sedangkan Workers membatasi
 * Web Crypto pada 100.000. Hanya pada login pertama, minta backend lama
 * memeriksa PIN. Jika benar, simpan ulang SIDIK untuk PIN yang sama dengan
 * 100.000 putaran. Angka PIN tidak pernah dicatat atau dikirim ke browser.
 */
async function migrasikanSidikLama(payload, env, store) {
  if (payload.aksi !== 'masuk') return null;
  const data = await store.get('toko', { type: 'json' });
  const petugas = (data?.petugas || []).find(p => p.id === payload.petugasId);
  const bagian = String(petugas?.pin || '').split('$');
  if (bagian[0] !== 'v2' || Number(bagian[2]) <= 100000) return null;

  const legacyUrl = env.LEGACY_AUTH_URL
    || 'https://kasir-manjadda.netlify.app/.netlify/functions/kasir';
  let lama;
  try {
    lama = await fetch(legacyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch {
    return { statusCode: 503, body: JSON.stringify({ galat: 'Pemeriksaan PIN lama belum tersedia. Coba lagi.' }) };
  }
  if (lama.status !== 200) {
    let isi = {};
    try { isi = await lama.json(); } catch { /* jawaban generik di bawah */ }
    return {
      statusCode: lama.status === 429 ? 429 : 401,
      body: JSON.stringify({
        galat: isi.galat || 'PIN salah',
        sisaPercobaan: isi.sisaPercobaan,
        tungguDetik: isi.tungguDetik || 0
      })
    };
  }

  petugas.pin = await buatSidikCloudflare(payload.pin || '');
  petugas.panjangPin = String(payload.pin || '').length;
  petugas.gagalPin = 0;
  petugas.kunciSampai = 0;
  await store.setJSON('toko', data);
  return { migrated: true };
}

async function importBackup(request, env) {
  if (env.MIGRATION_ENABLED !== 'true') {
    return new Response(JSON.stringify({ galat: 'Migrasi tidak aktif' }), {
      status: 404, headers: JSON_HEADERS
    });
  }
  const supplied = request.headers.get('X-Migration-Secret') || '';
  if (!env.MIGRATION_SECRET || supplied !== env.MIGRATION_SECRET) {
    return new Response(JSON.stringify({ galat: 'Tidak diizinkan' }), {
      status: 403, headers: JSON_HEADERS
    });
  }
  const body = await request.json();
  const data = body && body.data;
  if (!data || !Array.isArray(data.barang) || !Array.isArray(data.petugas)) {
    return new Response(JSON.stringify({ galat: 'Cadangan tidak sah' }), {
      status: 400, headers: JSON_HEADERS
    });
  }
  const store = d1Store(env.DB);
  const existing = await store.get('toko', { type: 'json' });
  if (existing && body.replace !== true) {
    return new Response(JSON.stringify({ galat: 'Data tujuan sudah ada' }), {
      status: 409, headers: JSON_HEADERS
    });
  }
  await store.setJSON('toko', data);
  return new Response(JSON.stringify({
    tersimpan: true,
    jumlahBarang: data.barang.length,
    jumlahNota: (data.transaksi || []).length,
    jumlahPetugas: data.petugas.length,
    versi: data.versi || 1
  }), { status: 200, headers: JSON_HEADERS });
}

/** Etalase publik hanya menerima salinan bidang yang memang ditujukan untuk
 * pembeli. Fungsi ini sengaja berada di server: browser katalog tidak pernah
 * mengunduh data toko lalu menyembunyikan harga modal dengan CSS. */
async function publicCatalog(env) {
  const data = await d1Store(env.DB).get('toko', { type: 'json' });
  if (!data) return new Response(JSON.stringify({ galat: 'Katalog belum tersedia' }), {
    status: 404, headers: JSON_HEADERS
  });
  const barang = (data.barang || [])
    .filter(b => b.publik === true && b.statusBarang !== 'tidak-dijual')
    .map(b => ({
      id: String(b.id || ''),
      nama: String(b.namaPublik || b.nama || ''),
      deskripsi: String(b.deskripsiPublik || ''),
      merek: String(b.merek || ''),
      tipe: String(b.tipe || ''),
      satuan: String(b.satuan || 'pcs'),
      gambar: String(b.gambar || ''),
      statusKetersediaan: (() => {
        const mode = ['otomatis', 'tersedia', 'konfirmasi', 'sembunyikan'].includes(b.katalogStokMode) ? b.katalogStokMode : 'otomatis';
        if (mode === 'sembunyikan') return '';
        if (mode === 'tersedia') return 'tersedia';
        if (mode === 'konfirmasi') return 'konfirmasi';
        if (b.stokDiperiksa !== true) return 'konfirmasi';
        if (Number(b.stok) <= 0) return 'habis';
        if (Number(b.stok) <= Math.max(1, Number(b.stokMinimum) || 5)) return 'terbatas';
        return 'tersedia';
      })(),
      tersedia: b.stokDiperiksa === true && Number(b.stok) > 0,
      unggulan: b.unggulan === true,
      ...(() => {
        const modeHarga = ['tanya', 'pasti', 'mulai'].includes(b.hargaPublikMode) ? b.hargaPublikMode : 'tanya';
        const angkaHarga = Number(b.hargaPublik) > 0
          ? Math.round(Number(b.hargaPublik))
          : Math.max(0, Math.round(Number(b.hargaJual) || 0));
        const tampilHarga = modeHarga !== 'tanya' && angkaHarga > 0;
        return { hargaMode: tampilHarga ? modeHarga : 'tanya', harga: tampilHarga ? angkaHarga : 0 };
      })()
    }));
  const pembayaranPublik = (() => {
    const p = data.toko?.pembayaran;
    if (!p || p.aktif !== true) return null;
    const rekening = Array.isArray(p.rekening)
      ? p.rekening
          .filter(r => r && r.aktif !== false && (String(r.bank || '').trim() || String(r.nomor || '').trim()))
          .map(r => ({
            bank: String(r.bank || '').trim(),
            nomor: String(r.nomor || '').trim(),
            atasNama: String(r.atasNama || '').trim()
          }))
      : [];
    const qris = (p.qris && p.qris.aktif === true && p.qris.gambar)
      ? { gambar: String(p.qris.gambar), label: String(p.qris.label || 'QRIS Toko') }
      : null;
    if (!rekening.length && !qris) return null;
    return {
      catatan: String(p.catatan || 'Konfirmasi stok dan total harga lewat WhatsApp terlebih dahulu sebelum transfer.'),
      rekening,
      qris
    };
  })();
  return new Response(JSON.stringify({
    toko: {
      nama: String(data.toko?.nama || 'Toko Man Jadda Wajada Kubu'),
      alamat: String(data.toko?.alamat || ''),
      whatsapp: String(data.toko?.whatsapp || data.toko?.telepon || ''),
      facebook: String(data.toko?.facebook || 'https://facebook.com/tokopecahbelahkubu/'),
      instagram: String(data.toko?.instagram || ''),
      tiktok: String(data.toko?.tiktok || ''),
      jamBuka: String(data.toko?.jamBuka || 'Setiap hari, 08.00–21.00'),
      peta: String(data.toko?.peta || ''),
      pengumuman: String(data.toko?.pengumuman || ''),
      pembayaran: pembayaranPublik,
      koleksi: data.toko?.koleksi || null
    },
    barang,
    diperbaruiPada: data.diperbaruiPada || null
  }), { status: 200, headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=180, stale-while-revalidate=600',
    'Access-Control-Allow-Origin': '*',
    'X-Content-Type-Options': 'nosniff'
  }});
}

const SAUDARA_SALT = 'mjw-kubu-2026-saudara:';
const HASH_SAUDARA_SERVER = [
  '4954649526e062755292d91b66c48f0b2f3e4d7e45893ae5afb43add95583b83',
  '1d5f99c179b88f1308a30ec639501fc7c549cd541405b8881c5045483897b608',
  '819e16a5791f59342d31afe2ec9cabf94d8597d43f19da21329992faa10374b5',
  '9b41c6337a3e096262df47a21e14f1e92aa7f4c61d0e7de7b5f64ddbb1933a49',
  '5a8ea4329e3e434c93839f697e718d4557924df88da141ccfe31a5b25b731fe7',
  '048407137fb3a4246eba616e50e03cf72f91d95ab3cf4ba62c667246b7d68d84'
];
const KAMPUNG_SALT = 'mjw-kubu-2026-kampung:';
const HASH_KAMPUNG_SERVER = [
  '30ada0d91f59c1cc8131de2101fbc56824ad6096136647fd1906b78362a96301',
  '07a068f062fb0ba506b761f6a5b2c8927e3cdc33f206f0c76ebbbeebb9f26200',
  'f22e5bb2db572a9062fdfcb5c1ef839a6df4d16a6e914c6530748a15b71c2bed',
  'b422a5cd731a298013c57793f25e893e858ee8a5731b19123b28ff98f5da21ad',
  'ef95beb58de414859db468993f64770275602d88ab80f3ab309f0d5e3bb46de2',
  '260eafa68d98a1310b3162382d57e3977c39d0ad231153cdc0a2d0ec112a3208',
  '21021c178e035ad97112ae5d8b1abce2d8261dde5ee74ba2ee879ebf44711b65',
  'eaffe8db17f3d3581690541984f23b70669f2cea89950a4b21daa9fcc6dd0df6'
];
const saudaraBatas = { salah: 0, kunciSampai: 0, terakhir: 0 };
const kampungBatas = { salah: 0, kunciSampai: 0, terakhir: 0 };

async function sha256Hex(teks) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(teks));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function tandaToken(jenis, exp, env) {
  const kunci = env.SAUDARA_SECRET || 'mjw-kubu-hmac-key-2026';
  return sha256Hex(`${kunci}:${jenis}:${exp}`);
}

async function verifikasiToken(token, jenis, env) {
  const [expStr, sig] = String(token || '').split('.');
  const exp = Number(expStr);
  if (!exp || !sig || Date.now() > exp) return false;
  return sig === await tandaToken(jenis, exp, env);
}

async function cekInputBerbatas(nilai, salt, daftarHash, batas) {
  const sekarang = Date.now();
  if (sekarang < batas.kunciSampai) {
    const tungguDetik = Math.max(1, Math.ceil((batas.kunciSampai - sekarang) / 1000));
    return { status: 429, body: { cocok: false, tungguDetik, galat: `Terlalu banyak percobaan keliru. Tunggu ${tungguDetik} detik.` } };
  }
  if (sekarang - batas.terakhir < 350) {
    return { status: 429, body: { cocok: false, tungguDetik: 1, galat: 'Terlalu cepat. Coba sebentar lagi.' } };
  }
  batas.terakhir = sekarang;

  const bersih = String(nilai || '').trim().toLowerCase().replace(/\s+/g, '');
  const hash = bersih ? await sha256Hex(salt + bersih) : '';
  if (!daftarHash.includes(hash)) {
    batas.salah += 1;
    if (batas.salah >= 5) {
      batas.salah = 0;
      batas.kunciSampai = sekarang + 30000;
      return { status: 429, body: { cocok: false, tungguDetik: 30, sisaPercobaan: 0, galat: 'Terlalu banyak percobaan keliru. Tunggu 30 detik.' } };
    }
    return { status: 401, body: { cocok: false, sisaPercobaan: 5 - batas.salah, galat: 'Belum sesuai.' } };
  }
  batas.salah = 0;
  batas.kunciSampai = 0;
  return { status: 200 };
}

async function tanganiCekSaudara(payload, env, cors) {
  const cek = await cekInputBerbatas(payload?.nama, SAUDARA_SALT, HASH_SAUDARA_SERVER, saudaraBatas);
  if (cek.status !== 200) {
    return new Response(JSON.stringify(cek.body), { status: cek.status, headers: { ...JSON_HEADERS, ...cors } });
  }
  const exp = Date.now() + 15 * 60 * 1000;
  const sig = await tandaToken('saudara', exp, env);
  return new Response(JSON.stringify({ cocok: true, saudaraToken: `${exp}.${sig}` }), {
    status: 200, headers: { ...JSON_HEADERS, ...cors }
  });
}

async function tanganiCekKampung(payload, env, cors) {
  if (!(await verifikasiToken(payload?.saudaraToken, 'saudara', env))) {
    return new Response(JSON.stringify({ cocok: false, galat: 'Langkah 1 (nama saudara) diperlukan lebih dulu.' }), {
      status: 403, headers: { ...JSON_HEADERS, ...cors }
    });
  }
  const cek = await cekInputBerbatas(payload?.kampung, KAMPUNG_SALT, HASH_KAMPUNG_SERVER, kampungBatas);
  if (cek.status !== 200) {
    return new Response(JSON.stringify(cek.body), { status: cek.status, headers: { ...JSON_HEADERS, ...cors } });
  }
  const exp = Date.now() + 15 * 60 * 1000;
  const sig = await tandaToken('kampung', exp, env);
  return new Response(JSON.stringify({ cocok: true, kampungToken: `${exp}.${sig}` }), {
    status: 200, headers: { ...JSON_HEADERS, ...cors }
  });
}

async function routeRequest(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }
    if (url.pathname === '/katalog' && request.method === 'GET') return publicCatalog(env);
    if (url.pathname === '/admin/import' && request.method === 'POST') {
      const response = await importBackup(request, env);
      const headers = new Headers(response.headers);
      Object.entries(cors).forEach(([key, value]) => headers.set(key, value));
      return new Response(response.body, { status: response.status, headers });
    }
    if (!['/', '/kasir'].includes(url.pathname) || request.method !== 'POST') {
      return new Response(JSON.stringify({ galat: 'Tidak ditemukan' }), {
        status: 404, headers: { ...JSON_HEADERS, ...cors }
      });
    }
    let payload;
    try {
      payload = await request.json();
    } catch {
      return new Response(JSON.stringify({ galat: 'Permintaan tidak terbaca' }), {
        status: 400, headers: { ...JSON_HEADERS, ...cors }
      });
    }
    if (payload?.aksi === 'cekSaudara') {
      return tanganiCekSaudara(payload, env, cors);
    }
    if (payload?.aksi === 'cekKampung') {
      return tanganiCekKampung(payload, env, cors);
    }
    if (payload?.aksi === 'masuk' && env.REQUIRE_SAUDARA_TOKEN === 'true') {
      const sahSaudara = await verifikasiToken(payload.saudaraToken, 'saudara', env);
      const sahKampung = await verifikasiToken(payload.kampungToken, 'kampung', env);
      if (!sahSaudara || !sahKampung) {
        return new Response(JSON.stringify({ galat: 'Verifikasi nama saudara & kampung diperlukan terlebih dahulu.' }), {
          status: 403, headers: { ...JSON_HEADERS, ...cors }
        });
      }
    }
    const store = d1Store(env.DB);
    const migration = await migrasikanSidikLama(payload, env, store);
    if (migration && !migration.migrated) {
      return new Response(migration.body, {
        status: migration.statusCode,
        headers: { ...JSON_HEADERS, ...cors }
      });
    }
    const result = await tangani(payload, {
      toko: store,
      lingkungan: env
    });
    return new Response(result.body, {
      status: result.statusCode,
      headers: { ...result.headers, ...cors }
    });
}

/**
 * Satu objek untuk satu toko. Semua permintaan perubahan dilewatkan melalui
 * antrean ini, sehingga dua perangkat yang menyimpan pada saat bersamaan
 * tidak dapat membaca versi lama yang sama lalu saling menimpa di D1.
 */
export class KasirCoordinator {
  constructor(_state, env) {
    this.env = env;
    this.tail = Promise.resolve();
  }

  fetch(request) {
    const run = () => routeRequest(request, this.env);
    const result = this.tail.then(run, run);
    this.tail = result.then(() => undefined, () => undefined);
    return result;
  }
}

export default {
  async fetch(request, env) {
    /* Preflight tidak membaca/menulis data dan tidak perlu masuk antrean. */
    if (request.method === 'OPTIONS') return routeRequest(request, env);

    /* Impor hanya dibuka sesaat dengan dua kunci (variabel + secret), dan
       dijalankan langsung agar perubahan konfigurasi sementara tidak
       tertahan oleh instance koordinator dari deploy sebelumnya. */
    if (new URL(request.url).pathname === '/admin/import') {
      return routeRequest(request, env);
    }

    /* Fallback hanya untuk unit test yang menyuntikkan D1 palsu. Deploy
       Cloudflare selalu mempunyai binding COORDINATOR. */
    if (!env.COORDINATOR) return routeRequest(request, env);
    const id = env.COORDINATOR.idFromName('toko-utama');
    return env.COORDINATOR.get(id).fetch(request);
  }
};
