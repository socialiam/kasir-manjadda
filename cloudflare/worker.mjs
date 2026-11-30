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

async function routeRequest(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }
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
    const result = await tangani(payload, {
      toko: d1Store(env.DB),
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
