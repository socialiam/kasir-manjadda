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
      tersedia: b.stokDiperiksa === true && Number(b.stok) > 0
    }));
  return new Response(JSON.stringify({
    toko: {
      nama: String(data.toko?.nama || 'Toko Man Jadda Wajada Kubu'),
      alamat: String(data.toko?.alamat || ''),
      whatsapp: String(data.toko?.whatsapp || data.toko?.telepon || ''),
      facebook: String(data.toko?.facebook || 'https://facebook.com/tokopecahbelahkubu/'),
      jamBuka: String(data.toko?.jamBuka || 'Setiap hari, 08.00–21.00'),
      peta: String(data.toko?.peta || '')
    },
    barang,
    diperbaruiPada: data.diperbaruiPada || null
  }), { status: 200, headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
    'Access-Control-Allow-Origin': '*',
    'X-Content-Type-Options': 'nosniff'
  }});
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
