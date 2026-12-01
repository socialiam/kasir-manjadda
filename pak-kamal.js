/* ============================================================
   MODUL KHUSUS PAK KAMAL
   - Belanja Kulakan (otomatis barang menipis + manual + kirim WA + 1-klik masuk stok)
   - Kalkulator Kemasan Dus/Lusin -> Pcs di Barang Masuk
   ============================================================ */
'use strict';

(() => {
  const KUNCI_KULAKAN = 'kasir-manjadda.kulakan.v1';

  const bacaKulakan = () => {
    try { return JSON.parse(localStorage.getItem(KUNCI_KULAKAN) || '{}'); }
    catch { return {}; }
  };
  const simpanKulakan = (data) => {
    try { localStorage.setItem(KUNCI_KULAKAN, JSON.stringify(data)); } catch {}
  };

  function api() { return window.KASIR_KAMAL; }

  /* --- 1. KALKULATOR KEMASAN DI LAYAR BARANG MASUK --- */
  function pasangKalkulatorKemasan() {
    const kKemasan = document.getElementById('k-kemasan');
    const kIsi = document.getElementById('k-isi');
    const kTotalBayar = document.getElementById('k-total-bayar');
    const kRingkas = document.getElementById('k-ringkas');
    const masukJumlah = document.getElementById('masuk-jumlah');
    const masukHarga = document.getElementById('masuk-harga');
    if (!kKemasan || !kIsi || !kTotalBayar || !masukJumlah || !masukHarga) return;

    function hitung() {
      const jmlKemasan = Math.max(0, parseInt(kKemasan.value, 10) || 0);
      const isiPer = Math.max(1, parseInt(kIsi.value, 10) || 1);
      const totalPcs = jmlKemasan * isiPer;
      const bayar = parseInt(String(kTotalBayar.value || '').replace(/\D/g, ''), 10) || 0;
      if (totalPcs > 0) {
        masukJumlah.value = totalPcs;
        if (bayar > 0) {
          const perPcs = Math.round(bayar / totalPcs);
          masukHarga.value = api()?.angka(perPcs) || String(perPcs);
          if (kRingkas) kRingkas.textContent = `= ${totalPcs} pcs · modal ${api()?.angka(perPcs) || perPcs}/pcs`;
        } else if (kRingkas) {
          kRingkas.textContent = `= ${totalPcs} pcs`;
        }
      } else if (kRingkas) {
        kRingkas.textContent = '';
      }
    }

    kKemasan.addEventListener('input', hitung);
    kIsi.addEventListener('input', hitung);
    kTotalBayar.addEventListener('input', hitung);
    document.querySelectorAll('[data-isi-cepat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        kIsi.value = btn.dataset.isiCepat;
        if (!kKemasan.value || Number(kKemasan.value) <= 0) kKemasan.value = '1';
        hitung();
      });
    });
  }

  /* --- 2. DAFTAR BELANJA KULAKAN (KHUSUS PERJALANAN KE DURI) --- */
  function petaTerjual30Hari(db) {
    const batas = Date.now() - 30 * 86400000;
    const peta = new Map();
    for (const t of (db.transaksi || [])) {
      if (t.batal || new Date(t.waktu).getTime() < batas) continue;
      for (const i of (t.item || [])) {
        peta.set(i.idBarang, (peta.get(i.idBarang) || 0) + (i.jumlah || 0));
      }
    }
    return peta;
  }

  function daftarItemKulakan() {
    const K = api();
    if (!K) return [];
    const db = K.getDb();
    const state = bacaKulakan();
    const manualIds = Array.isArray(state.manualIds) ? state.manualIds : [];
    const entries = state.entries || {};
    const larisMap = petaTerjual30Hari(db);
    const hasil = [];
    const sudah = new Set();

    for (const b of (db.barang || [])) {
      if (b.statusBarang === 'tidak-dijual') continue;
      const menipis = Boolean(b.stokDiperiksa) && b.stok <= (b.stokMinimum ?? 5);
      const dipilih = manualIds.includes(b.id);
      if (!menipis && !dipilih) continue;
      if (sudah.has(b.id)) continue;
      sudah.add(b.id);
      const saved = entries[b.id] || {};
      const terjual30 = larisMap.get(b.id) || 0;
      hasil.push({
        id: b.id,
        nama: K.namaLengkap(b),
        stok: b.stok,
        satuan: b.satuan || 'pcs',
        supplier: b.supplier || '',
        hargaBeli: b.hargaBeli || 0,
        terjual30,
        menipis,
        manual: dipilih,
        dicentang: Boolean(saved.dicentang),
        kemasan: Number(saved.kemasan || 1),
        isi: Number(saved.isi || 12),
        totalBayar: Number(saved.totalBayar || 0)
      });
    }
    return hasil.sort((a, b) =>
      (a.stok <= 0 ? 0 : 1) - (b.stok <= 0 ? 0 : 1)
      || (b.terjual30 - a.terjual30)
      || (a.stok - b.stok)
      || a.nama.localeCompare(b.nama, 'id')
    );
  }

  function isiDropdownKulakan() {
    const K = api();
    const sel = document.getElementById('kulakan-pilih-barang');
    if (!K || !sel) return;
    const db = K.getDb();
    const sorted = [...(db.barang || [])]
      .filter((b) => b.statusBarang !== 'tidak-dijual')
      .sort((a, b) => K.namaLengkap(a).localeCompare(K.namaLengkap(b), 'id'));
    sel.innerHTML = '<option value="">+ Tambah barang lain ke daftar belanja…</option>' +
      sorted.map((b) => `<option value="${b.id}">${K.aman(K.namaLengkap(b))} (stok ${K.angka(b.stok)} ${K.aman(b.satuan || 'pcs')})</option>`).join('');
  }

  function gambarKulakan() {
    const K = api();
    const wadah = document.getElementById('daftar-kulakan');
    const info = document.getElementById('info-kulakan');
    const kosong = document.getElementById('kulakan-kosong');
    if (!K || !wadah) return;

    isiDropdownKulakan();
    const items = daftarItemKulakan();
    const tercentang = items.filter((i) => i.dicentang);
    const estimasiTotal = items.reduce((sum, it) => {
      const totalPcs = Math.max(1, it.kemasan) * Math.max(1, it.isi);
      const nilai = it.totalBayar > 0 ? it.totalBayar : (it.hargaBeli > 0 ? totalPcs * it.hargaBeli : 0);
      return sum + nilai;
    }, 0);
    const totalTercentang = tercentang.reduce((sum, it) => {
      const totalPcs = Math.max(1, it.kemasan) * Math.max(1, it.isi);
      const nilai = it.totalBayar > 0 ? it.totalBayar : (it.hargaBeli > 0 ? totalPcs * it.hargaBeli : 0);
      return sum + nilai;
    }, 0);
    if (info) {
      let teks = `${items.length} barang di daftar · ${tercentang.length} dicentang`;
      if (estimasiTotal > 0) teks += ` · Estimasi modal: Rp ${K.angka(estimasiTotal)}`;
      if (tercentang.length > 0 && totalTercentang > 0) teks += ` (terbeli: Rp ${K.angka(totalTercentang)})`;
      info.textContent = teks;
    }
    if (kosong) kosong.classList.toggle('tersembunyi', items.length > 0);

    wadah.innerHTML = items.map((it) => {
      const totalPcs = Math.max(1, it.kemasan) * Math.max(1, it.isi);
      const modalPerPcs = it.totalBayar > 0 ? Math.round(it.totalBayar / totalPcs) : it.hargaBeli;
      return `<div class="kulakan-item ${it.dicentang ? 'tercentang' : ''}" data-kid="${it.id}">
        <input type="checkbox" class="kulakan-cek" data-kcek="${it.id}" ${it.dicentang ? 'checked' : ''} aria-label="Sudah dibeli">
        <div>
          <div class="kulakan-judul">
            <b>${K.aman(it.nama)} ${it.stok <= 0 ? '<span class="lencana lencana-bahaya">HABIS</span>' : ''} ${it.terjual30 > 0 ? `<span class="lencana lencana-baik">Laris ${K.angka(it.terjual30)}/bln</span>` : ''}</b>
            <small class="lemah">Sisa: <b>${K.angka(it.stok)}</b> ${K.aman(it.satuan)} ${it.supplier ? '· ' + K.aman(it.supplier) : ''}</small>
          </div>
          <div class="kulakan-kontrol">
            <label>Kemasan
              <input class="input" type="number" min="1" step="1" data-kkemasan="${it.id}" value="${it.kemasan}">
            </label>
            <label>Isi / kemasan
              <input class="input" type="number" min="1" step="1" data-kisi="${it.id}" value="${it.isi}">
            </label>
            <label>Total bayar (Rp)
              <input class="input uang" type="text" inputmode="numeric" data-kbayar="${it.id}" value="${it.totalBayar > 0 ? K.angka(it.totalBayar) : ''}" placeholder="Opsional">
            </label>
            <div>
              <small class="lemah">Masuk: <b>+${K.angka(totalPcs)} ${K.aman(it.satuan)}</b><br>Modal: ${modalPerPcs > 0 ? K.angka(modalPerPcs) : '-'}</small>
            </div>
          </div>
          <div class="kulakan-chip">
            <button type="button" data-ksetisi="${it.id}" data-val="1">Ecer (1)</button>
            <button type="button" data-ksetisi="${it.id}" data-val="6">1/2 Lusin (6)</button>
            <button type="button" data-ksetisi="${it.id}" data-val="12">1 Lusin (12)</button>
            <button type="button" data-ksetisi="${it.id}" data-val="24">1 Dus (24)</button>
            ${it.manual ? `<button type="button" data-khapus="${it.id}">Hapus dari daftar</button>` : ''}
          </div>
        </div>
      </div>`;
    }).join('');
  }

  function pasangEventKulakan() {
    const wadah = document.getElementById('daftar-kulakan');
    if (!wadah) return;

    const updateEntry = (id, patch) => {
      const state = bacaKulakan();
      state.entries = state.entries || {};
      state.entries[id] = { ...(state.entries[id] || { kemasan: 1, isi: 12, totalBayar: 0, dicentang: false }), ...patch };
      simpanKulakan(state);
    };

    wadah.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.kcek) {
        updateEntry(t.dataset.kcek, { dicentang: t.checked });
        gambarKulakan();
      } else if (t.dataset.kkemasan) {
        updateEntry(t.dataset.kkemasan, { kemasan: Math.max(1, parseInt(t.value, 10) || 1) });
        gambarKulakan();
      } else if (t.dataset.kisi) {
        updateEntry(t.dataset.kisi, { isi: Math.max(1, parseInt(t.value, 10) || 1) });
        gambarKulakan();
      } else if (t.dataset.kbayar) {
        const val = parseInt(String(t.value).replace(/\D/g, ''), 10) || 0;
        updateEntry(t.dataset.kbayar, { totalBayar: val });
        gambarKulakan();
      }
    });

    wadah.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.ksetisi) {
        updateEntry(btn.dataset.ksetisi, { isi: Number(btn.dataset.val || 1) });
        gambarKulakan();
      } else if (btn.dataset.khapus) {
        const state = bacaKulakan();
        state.manualIds = (state.manualIds || []).filter((x) => x !== btn.dataset.khapus);
        if (state.entries) delete state.entries[btn.dataset.khapus];
        simpanKulakan(state);
        gambarKulakan();
      }
    });

    document.getElementById('btn-kulakan-tambah')?.addEventListener('click', () => {
      const sel = document.getElementById('kulakan-pilih-barang');
      const id = sel?.value;
      if (!id) return;
      const state = bacaKulakan();
      state.manualIds = Array.isArray(state.manualIds) ? state.manualIds : [];
      if (!state.manualIds.includes(id)) state.manualIds.push(id);
      simpanKulakan(state);
      sel.value = '';
      gambarKulakan();
    });

    const buatTeksKulakan = () => {
      const K = api();
      if (!K) return null;
      const items = daftarItemKulakan();
      if (!items.length) { K.pesan('Daftar belanja masih kosong.', 'peringatan'); return null; }
      const tokoNama = K.getDb()?.toko?.nama || 'Toko';
      let estimasi = 0;
      const baris = items.map((it, idx) => {
        const totalPcs = Math.max(1, it.kemasan) * Math.max(1, it.isi);
        const nilai = it.totalBayar > 0 ? it.totalBayar : (it.hargaBeli > 0 ? totalPcs * it.hargaBeli : 0);
        estimasi += nilai;
        return `${idx + 1}. ${it.nama} — ${it.kemasan}x${it.isi} (${totalPcs} ${it.satuan}) [sisa: ${it.stok}]`;
      });
      const footer = estimasi > 0 ? `\n\nEstimasi modal: Rp ${K.angka(estimasi)}` : '';
      return `*DAFTAR BELANJA KULAKAN - ${tokoNama}*\n\n${baris.join('\n')}${footer}`;
    };

    document.getElementById('btn-kulakan-salin')?.addEventListener('click', async () => {
      const K = api();
      const teks = buatTeksKulakan();
      if (!teks || !K) return;
      try {
        await navigator.clipboard.writeText(teks);
        K.pesan('Daftar belanja disalin. Siap ditempel ke catatan atau WhatsApp.', 'sukses');
      } catch {
        K.pesan('Gagal menyalin otomatis. Gunakan tombol Kirim ke WhatsApp.', 'peringatan');
      }
    });

    document.getElementById('btn-kulakan-wa')?.addEventListener('click', () => {
      const teks = buatTeksKulakan();
      if (!teks) return;
      window.open(`https://wa.me/?text=${encodeURIComponent(teks)}`, '_blank', 'noopener');
    });

    document.getElementById('btn-kulakan-masuk')?.addEventListener('click', () => {
      const K = api();
      if (!K) return;
      const items = daftarItemKulakan().filter((i) => i.dicentang);
      if (!items.length) { K.pesan('Centang dulu barang yang sudah dibeli.', 'peringatan'); return; }
      const state = bacaKulakan();
      let jumlahSukses = 0;
      for (const it of items) {
        const totalPcs = Math.max(1, it.kemasan) * Math.max(1, it.isi);
        const hargaBaru = it.totalBayar > 0 ? Math.round(it.totalBayar / totalPcs) : 0;
        const ok = K.tambahStokItem({
          idBarang: it.id,
          jumlah: totalPcs,
          hargaBaru,
          supplier: it.supplier,
          catatan: `Kulakan (${it.kemasan}x${it.isi})`,
          tundaSimpan: true
        });
        if (ok) {
          jumlahSukses += 1;
          state.manualIds = (state.manualIds || []).filter((x) => x !== it.id);
          if (state.entries) delete state.entries[it.id];
        }
      }
      if (jumlahSukses > 0 && K.selesaiBatchMasuk) K.selesaiBatchMasuk();
      simpanKulakan(state);
      gambarKulakan();
      K.pesan(`${jumlahSukses} barang kulakan berhasil dimasukkan ke stok!`, 'sukses');
    });

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-buka="layar-kulakan"]');
      if (btn) setTimeout(gambarKulakan, 20);
    });
  }

  function pasangPengingatDomainBaru() {
    if (!location.hostname.endsWith('.netlify.app')) return;
    const beranda = document.getElementById('layar-beranda');
    if (!beranda || document.getElementById('info-domain-baru')) return;
    const box = document.createElement('div');
    box.id = 'info-domain-baru';
    box.className = 'pemberitahuan-domain';
    box.innerHTML = `
      <div>
        <b>Alamat utama baru sudah aktif: manjadda.pages.dev</b>
        <small>Data toko tetap sama &amp; tersinkron otomatis. Bapak bisa mulai memakai alamat baru kapan saja.</small>
      </div>
      <a class="tombol tombol-utama kecil" href="https://manjadda.pages.dev/" rel="noopener">Buka Alamat Baru &rarr;</a>
    `;
    beranda.prepend(box);
  }

  window.addEventListener('DOMContentLoaded', () => {
    pasangKalkulatorKemasan();
    pasangEventKulakan();
    pasangPengingatDomainBaru();
  });
})();
