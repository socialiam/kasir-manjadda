import { tangani, bacaToken } from '../netlify/functions/kasir.mjs';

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
    'Access-Control-Allow-Methods': 'GET, HEAD, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Media-Kind',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  } : {};
}

const MEDIA_TYPES = new Map([
  ['image/jpeg', { ext: 'jpg', jenis: 'foto', maks: 5 * 1024 * 1024 }],
  ['image/png', { ext: 'png', jenis: 'foto', maks: 5 * 1024 * 1024 }],
  ['image/webp', { ext: 'webp', jenis: 'foto', maks: 5 * 1024 * 1024 }],
  ['video/mp4', { ext: 'mp4', jenis: 'video', maks: 8 * 1024 * 1024 }],
  ['video/webm', { ext: 'webm', jenis: 'video', maks: 8 * 1024 * 1024 }]
]);

function tokenPemilik(request, env) {
  const header = request.headers.get('Authorization') || '';
  const token = header.match(/^Bearer\s+(.+)$/i)?.[1] || '';
  try {
    const giliran = bacaToken(token, env);
    return giliran?.peran === 'pemilik' ? giliran : null;
  } catch { return null; }
}

function mediaKeyDariPath(pathname) {
  const mentah = pathname.slice('/media/'.length);
  let key = '';
  try { key = decodeURIComponent(mentah); } catch { return ''; }
  return /^produk\/[0-9]{4}-[0-9]{2}\/[a-f0-9-]+\.(?:jpg|png|webp|mp4|webm)$/i.test(key) ? key : '';
}

async function bacaMedia(request, env, url) {
  if (!env.MEDIA) return new Response('Penyimpanan media belum tersedia', { status: 503 });
  const key = mediaKeyDariPath(url.pathname);
  if (!key) return new Response('Media tidak ditemukan', { status: 404 });
  const pilihan = { onlyIf: request.headers };
  if (request.headers.has('Range')) pilihan.range = request.headers;
  const objek = await env.MEDIA.get(key, pilihan);
  if (!objek) return new Response('Media tidak ditemukan', { status: 404 });
  if (objek.body === null) return new Response(null, { status: 304, headers: { ETag: objek.httpEtag } });
  const headers = new Headers();
  objek.writeHttpMetadata(headers);
  headers.set('ETag', objek.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Accept-Ranges', 'bytes');
  headers.set('X-Content-Type-Options', 'nosniff');
  if (objek.range) {
    const awal = objek.range.offset || 0;
    const panjang = objek.range.length || objek.size;
    headers.set('Content-Range', `bytes ${awal}-${awal + panjang - 1}/${objek.size}`);
  }
  return new Response(request.method === 'HEAD' ? null : objek.body, {
    status: objek.range ? 206 : 200, headers
  });
}

async function unggahMedia(request, env, cors) {
  if (!env.MEDIA) return new Response(JSON.stringify({ galat: 'Penyimpanan media belum tersedia' }), { status: 503, headers: { ...JSON_HEADERS, ...cors } });
  const giliran = tokenPemilik(request, env);
  if (!giliran) return new Response(JSON.stringify({ galat: 'Masuk sebagai pemilik untuk mengunggah media.' }), { status: 401, headers: { ...JSON_HEADERS, ...cors } });
  const tipe = String(request.headers.get('Content-Type') || '').split(';')[0].toLowerCase();
  const aturan = MEDIA_TYPES.get(tipe);
  const jenisDiminta = request.headers.get('X-Media-Kind') || '';
  if (!aturan || (jenisDiminta && jenisDiminta !== aturan.jenis)) {
    return new Response(JSON.stringify({ galat: 'Format media tidak didukung.' }), { status: 415, headers: { ...JSON_HEADERS, ...cors } });
  }
  const ukuranHeader = Number(request.headers.get('Content-Length')) || 0;
  if (ukuranHeader > aturan.maks) return new Response(JSON.stringify({ galat: `Ukuran ${aturan.jenis} terlalu besar.` }), { status: 413, headers: { ...JSON_HEADERS, ...cors } });
  const isi = await request.arrayBuffer();
  if (!isi.byteLength || isi.byteLength > aturan.maks) return new Response(JSON.stringify({ galat: `Ukuran ${aturan.jenis} kosong atau terlalu besar.` }), { status: 413, headers: { ...JSON_HEADERS, ...cors } });
  const bulan = new Date().toISOString().slice(0, 7);
  const key = `produk/${bulan}/${crypto.randomUUID()}.${aturan.ext}`;
  await env.MEDIA.put(key, isi, {
    httpMetadata: { contentType: tipe, cacheControl: 'public, max-age=31536000, immutable' },
    customMetadata: { jenis: aturan.jenis, pengunggah: giliran.petugasId }
  });
  const urlMedia = `${new URL(request.url).origin}/media/${key}`;
  return new Response(JSON.stringify({ ok: true, key, url: urlMedia }), { status: 201, headers: { ...JSON_HEADERS, ...cors } });
}

async function hapusMedia(request, env, url, cors) {
  if (!tokenPemilik(request, env)) return new Response(JSON.stringify({ galat: 'Masuk sebagai pemilik untuk menghapus media.' }), { status: 401, headers: { ...JSON_HEADERS, ...cors } });
  const key = mediaKeyDariPath(url.pathname);
  if (!key) return new Response(JSON.stringify({ galat: 'Alamat media tidak sah.' }), { status: 400, headers: { ...JSON_HEADERS, ...cors } });
  await env.MEDIA.delete(key);
  return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { ...JSON_HEADERS, ...cors } });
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
async function publicCatalog(env, request = null, url = null) {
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
      gambarGaleri: (() => {
        const sumber = Array.isArray(b.gambarKatalog) ? b.gambarKatalog : [];
        const aman = sumber.filter(x => /^(data:image\/|https:\/\/)/i.test(String(x || ''))).slice(0, 4).map(String);
        if (!aman.length && /^(data:image\/|https:\/\/)/i.test(String(b.gambar || ''))) aman.push(String(b.gambar));
        return aman;
      })(),
      video: (() => {
        const nilai = String(b.videoKatalog || '');
        if (/^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)[A-Za-z0-9_-]{11}/i.test(nilai) && nilai.length <= 2048) return nilai;
        if (/^https:\/\/[^?#]+\.(?:mp4|webm)(?:[?#].*)?$/i.test(nilai) && nilai.length <= 2048) return nilai;
        if (/^data:video\/(mp4|webm);base64,/i.test(nilai) && nilai.length <= 2.1 * 1024 * 1024) return nilai;
        return '';
      })(),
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
  const halParam = Number(url?.searchParams?.get('hal') || 0);
  const batasParam = Math.min(96, Math.max(1, Number(url?.searchParams?.get('batas') || 24)));
  const total = barang.length;
  const pakaiPaginasi = halParam >= 1;
  const totalHal = pakaiPaginasi ? Math.max(1, Math.ceil(total / batasParam)) : 1;
  const hal = pakaiPaginasi ? Math.min(halParam, totalHal) : 1;
  const barangKirim = pakaiPaginasi ? barang.slice((hal - 1) * batasParam, hal * batasParam) : barang;
  const etag = `"katalog-v${data.versi || 1}-${total}-${hal}-${pakaiPaginasi ? batasParam : 0}"`;
  if (request?.headers?.get('If-None-Match') === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        'ETag': etag,
        'Cache-Control': 'public, max-age=180, stale-while-revalidate=600',
        'Access-Control-Allow-Origin': '*'
      }
    });
  }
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
    barang: barangKirim,
    ...(pakaiPaginasi ? { paginasi: { total, hal, batas: batasParam, totalHal } } : {}),
    diperbaruiPada: data.diperbaruiPada || null
  }), { status: 200, headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=180, stale-while-revalidate=600',
    'ETag': etag,
    'Access-Control-Allow-Origin': '*',
    'X-Content-Type-Options': 'nosniff'
  }});
}

const SAUDARA_SALT = 'mjw-kubu-2026-saudara:';
const HASH_SAUDARA_SERVER = [
  '819e16a5791f59342d31afe2ec9cabf94d8597d43f19da21329992faa10374b5',
  'c18b986d9a484ade6fb70c359f681207875b8053f8ac41d23390d6253fe2400a',
  '0415c636eae0ed948f21e64fac5d8b90cf10f95bd41557e74dd69215e45b33b4'
];
const KAMPUNG_SALT = 'mjw-kubu-2026-kampung:';
const HASH_KAMPUNG_SERVER = [
  '4dfdc47231f478db8e067419542b1f0cb740b4c1f0d5972b479b48f15f2f6a30',
  '80013c9e3fcbf782a41eeaaf7211711036811570c4202250feb5a3e792a17a66'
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

function normalisasiWa(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return /^628\d{7,13}$/.test(d) ? d : '';
}

const interaksiBatas = new Map();
function cekBatasInteraksi(kunci) {
  const kini = Date.now();
  const entri = interaksiBatas.get(kunci);
  if (!entri || kini - entri.mulai > 60000) {
    interaksiBatas.set(kunci, { mulai: kini, hitung: 1 });
    return true;
  }
  if (entri.hitung >= 15) return false;
  entri.hitung += 1;
  return true;
}

async function tanganiInteraksiKatalog(request, env) {
  const headersPublik = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store'
  };
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ galat: 'Permintaan tidak terbaca.' }), { status: 400, headers: headersPublik });
  }
  const wa = normalisasiWa(body?.whatsapp);
  if (!wa) {
    return new Response(JSON.stringify({
      galat: 'Format nomor WhatsApp belum valid. Contoh: 0812 3456 7890, +62812..., atau 812...'
    }), { status: 400, headers: headersPublik });
  }
  const ip = request.headers.get('CF-Connecting-IP') || 'umum';
  if (!cekBatasInteraksi(`${ip}:${wa}`)) {
    return new Response(JSON.stringify({ galat: 'Terlalu sering mengirim dalam 1 menit. Tunggu sebentar ya.' }), {
      status: 429, headers: headersPublik
    });
  }
  const nama = String(body?.nama || '').trim().slice(0, 60) || 'Pelanggan';
  const jenis = body?.jenis === 'titip' ? 'titip' : 'tanya';
  const ringkasan = String(body?.ringkasan || '').trim().slice(0, 140);
  const store = d1Store(env.DB);
  const tersimpan = (await store.get('pelanggan_katalog', { type: 'json' })) || { daftar: [] };
  const daftar = Array.isArray(tersimpan.daftar) ? tersimpan.daftar : [];
  const idx = daftar.findIndex(x => x && x.whatsapp === wa);
  if (idx >= 0 && daftar[idx].diblokir === true) {
    return new Response(JSON.stringify({ galat: 'Maaf, nomor WhatsApp ini sedang dibatasi oleh toko.' }), {
      status: 403, headers: headersPublik
    });
  }
  const kini = new Date().toISOString();
  const entriRiwayat = { waktu: kini, jenis, ringkasan };
  let jumlahInteraksi = 1;
  let kembali = false;
  if (idx >= 0) {
    const lama = daftar[idx];
    jumlahInteraksi = (Number(lama.jumlahInteraksi) || 0) + 1;
    kembali = true;
    lama.nama = nama !== 'Pelanggan' ? nama : (lama.nama || nama);
    lama.jumlahInteraksi = jumlahInteraksi;
    lama.terakhirAktif = kini;
    const riw = Array.isArray(lama.riwayatTerakhir) ? lama.riwayatTerakhir : [];
    if (ringkasan) lama.riwayatTerakhir = [entriRiwayat, ...riw].slice(0, 5);
  } else {
    daftar.unshift({
      whatsapp: wa,
      nama,
      catatan: '',
      diblokir: false,
      jumlahInteraksi: 1,
      pertamaAktif: kini,
      terakhirAktif: kini,
      riwayatTerakhir: ringkasan ? [entriRiwayat] : []
    });
    if (daftar.length > 500) {
      const buangIdx = daftar.findLastIndex(x => !x.diblokir);
      if (buangIdx >= 0) daftar.splice(buangIdx, 1);
      else daftar.length = 500;
    }
  }
  await store.setJSON('pelanggan_katalog', { daftar });
  return new Response(JSON.stringify({ ok: true, nama, whatsapp: wa, kembali, jumlahInteraksi }), {
    status: 200, headers: headersPublik
  });
}

async function routeRequest(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/media/') && ['GET', 'HEAD'].includes(request.method)) {
      return bacaMedia(request, env, url);
    }
    if (url.pathname === '/katalog/interaksi') {
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Max-Age': '86400'
          }
        });
      }
      if (request.method === 'POST') return tanganiInteraksiKatalog(request, env);
    }
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }
    if (url.pathname === '/media/upload' && request.method === 'POST') return unggahMedia(request, env, cors);
    if (url.pathname.startsWith('/media/') && request.method === 'DELETE') return hapusMedia(request, env, url, cors);
const beritaCache = { data: null, exp: 0 };

function bersihkanEntitasXml(teks) {
  return String(teks || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRssItems(xml, kategori, maks = 4) {
  const hasil = [];
  const cocokItem = String(xml || '').match(/<item>[\s\S]*?<\/item>/gi) || [];
  for (const blok of cocokItem) {
    if (hasil.length >= maks) break;
    const rawJudul = (blok.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '';
    const rawLink = (blok.match(/<link>([\s\S]*?)<\/link>/i) || [])[1] || '';
    const rawSumber = (blok.match(/<source[^>]*>([\s\S]*?)<\/source>/i) || [])[1] || '';
    let judul = bersihkanEntitasXml(rawJudul);
    const sumber = bersihkanEntitasXml(rawSumber);
    if (sumber && judul.endsWith(` - ${sumber}`)) judul = judul.slice(0, -(` - ${sumber}`).length).trim();
    const link = bersihkanEntitasXml(rawLink);
    if (judul && /^https?:\/\//i.test(link)) {
      hasil.push({ judul, url: link, sumber: sumber || kategori, kategori });
    }
  }
  return hasil;
}

async function ambilBeritaPublik() {
  const kini = Date.now();
  if (beritaCache.data && kini < beritaCache.exp) {
    return new Response(JSON.stringify(beritaCache.data), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=1800, stale-while-revalidate=3600',
        'Access-Control-Allow-Origin': '*'
      }
    });
  }
  const ambilFeed = async (u, kategori, maks) => {
    try {
      const r = await fetch(u, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'Accept': 'application/rss+xml, application/xml, text/xml, */*'
        }
      });
      if (!r.ok) return [];
      return parseRssItems(await r.text(), kategori, maks);
    } catch { return []; }
  };
  let [lokal, bisnis] = await Promise.all([
    ambilFeed(`https://news.google.com/rss/search?q=${encodeURIComponent('Duri Bengkalis Riau')}&hl=id&gl=ID&ceid=ID:id`, 'Duri · Bengkalis', 5),
    ambilFeed(`https://news.google.com/rss/search?q=${encodeURIComponent('UMKM usaha dagang bisnis viral')}&hl=id&gl=ID&ceid=ID:id`, 'Usaha & Viral', 4)
  ]);
  if (!lokal.length) {
    lokal = await ambilFeed('https://riau.antaranews.com/rss/terkini.xml', 'Riau · Terkini', 5);
  }
  if (!bisnis.length) {
    bisnis = await ambilFeed('https://www.antaranews.com/rss/ekonomi-bisnis.xml', 'Usaha & Bisnis', 4);
  }
  const gabung = [];
  const maksLen = Math.max(lokal.length, bisnis.length);
  for (let i = 0; i < maksLen; i++) {
    if (lokal[i]) gabung.push(lokal[i]);
    if (bisnis[i]) gabung.push(bisnis[i]);
  }
  const isi = { items: gabung, diperbaruiPada: new Date().toISOString() };
  if (gabung.length) {
    beritaCache.data = isi;
    beritaCache.exp = kini + 30 * 60 * 1000;
  }
  return new Response(JSON.stringify(isi), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=1800, stale-while-revalidate=3600',
      'Access-Control-Allow-Origin': '*'
    }
  });
}

    if (url.pathname === '/katalog' && request.method === 'GET') return publicCatalog(env, request, url);
    if (url.pathname === '/berita' && request.method === 'GET') return ambilBeritaPublik();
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
        return new Response(JSON.stringify({ galat: 'Verifikasi nama saudara & Mak Uncu diperlukan terlebih dahulu.' }), {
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

    /* Berkas R2 tidak mengubah data kasir, jadi tidak perlu memakai antrean
       Durable Object. Ini menghemat operasi dan mempercepat foto/video. */
    if (new URL(request.url).pathname.startsWith('/media/')) {
      return routeRequest(request, env);
    }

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
