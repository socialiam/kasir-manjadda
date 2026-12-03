'use strict';

const PINTU = 'https://kasir-manjadda-api-staging.kasir-manjadda.workers.dev/katalog';
const $ = s => document.querySelector(s);
const aman = nilai => String(nilai ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
let data = { toko: {}, barang: [] };
let kategoriAktif = 'Semua';
const dipilih = new Map();
const BANNER_LAYANAN_BAWAAN = [
  { id: 'bnr-3', judul: 'Titip Pesan — barang belum ada, kami bantu carikan', gambar: 'aset-toko/banner-titip-pesan.svg', aksi: 'titip' },
  { id: 'bnr-4', judul: 'Grosir dan partai untuk warung, usaha, dan hajatan', gambar: 'aset-toko/banner-grosir-partai.svg', aksi: 'wa' },
  { id: 'bnr-5', judul: 'Pesan lewat WhatsApp dan ambil di Pasar Pelita Kubu', gambar: 'aset-toko/banner-ambil-toko.svg', aksi: 'lokasi' }
];
const PROMO_MINI_BAWAAN = [
  { id: 'promo-dehayuk', judul: 'Dehayuk — 18 Game Nusantara', ringkas: 'Mainkan congklak, catur, ludo, dan puzzle langsung di browser.', deskripsi: 'Dehayuk menghadirkan koleksi game kasual bertema Nusantara yang dapat dimainkan langsung melalui browser.', gambar: 'aset-toko/dehayuk-utama.webp', url: 'https://dehayuk.online/#semua', aktif: true },
  { id: 'promo-m-nur', judul: 'Toko Pecah Belah M. Nur', ringkas: 'Jl. Sudirman, Duri', deskripsi: 'Toko Pecah Belah M. Nur menyediakan berbagai kebutuhan pecah belah di Jl. Sudirman, Duri.', gambar: 'aset-toko/pecah-belah-m-nur.webp', url: '', aktif: true }
];

function promoDenganAsetTerbaru(list) {
  const hasil = list.map(x => x?.id === 'promo-dehayuk' ? { ...x, gambar: 'aset-toko/dehayuk-utama.webp' } : x);
  PROMO_MINI_BAWAAN.forEach(x => { if (!hasil.some(y => y?.id === x.id)) hasil.push({ ...x }); });
  return hasil;
}

function nomorWa(nilai) {
  let n = String(nilai || '').replace(/\D/g, '');
  if (n.startsWith('0')) n = '62' + n.slice(1);
  return n;
}

function tautanWa(teks) {
  const nomor = nomorWa(data.toko.whatsapp);
  return nomor ? `https://wa.me/${nomor}?text=${encodeURIComponent(teks)}` : '#';
}

function pesanUmum() {
  return `Assalamu'alaikum Pak Kamal. Saya melihat katalog ${data.toko.nama || 'Toko Man Jadda Wajada'}. Saya ingin bertanya tentang barang yang tersedia.`;
}

function fotoProduk(b) {
  const galeri = (Array.isArray(b.gambarGaleri) ? b.gambarGaleri : [])
    .filter(x => /^(https?:\/\/|data:image\/)/i.test(String(x || ''))).slice(0, 4);
  const lama = String(b.gambar || '');
  if (!galeri.length && /^(https?:\/\/|data:image\/)/i.test(lama)) galeri.push(lama);
  let src = galeri[0] || '';
  const yt = idYoutube(b.video);
  if (!src && yt) src = `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`;
  if (!src) return { html: ikonBarang(b), kelas: `tanpa-foto${b.video ? ' ada-video' : ''}`, jumlah: galeri.length, video: !!b.video };
  return { html: `<img src="${aman(src)}" alt="" loading="lazy" decoding="async">`, kelas: `dengan-foto${b.video ? ' ada-video' : ''}`, jumlah: galeri.length, video: !!b.video };
}

function idYoutube(url) {
  const cocok = String(url || '').match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?v=|shorts\/|embed\/))([A-Za-z0-9_-]{11})/i);
  return cocok ? cocok[1] : '';
}

function mediaProduk(b) {
  const foto = (Array.isArray(b.gambarGaleri) ? b.gambarGaleri : [])
    .filter(x => /^(https?:\/\/|data:image\/)/i.test(String(x || ''))).slice(0, 4)
    .map((src, i) => ({ jenis: 'foto', src: String(src), label: `Foto ${i + 1}` }));
  if (!foto.length && /^(https?:\/\/|data:image\/)/i.test(String(b.gambar || ''))) foto.push({ jenis: 'foto', src: String(b.gambar), label: 'Foto 1' });
  if (/^(https:\/\/|data:video\/)/i.test(String(b.video || ''))) foto.push({ jenis: 'video', src: String(b.video), label: 'Video' });
  return foto;
}

function isiMediaDetail(media, b) {
  if (!media) return ikonBarang(b);
  if (media.jenis === 'foto') return `<img src="${aman(media.src)}" alt="${aman(b.nama)}" loading="eager" decoding="async">`;
  const yt = idYoutube(media.src);
  if (yt) return `<iframe src="https://www.youtube-nocookie.com/embed/${yt}?start=0&end=15&rel=0" title="Video ${aman(b.nama)}" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
  return `<video src="${aman(media.src)}" controls playsinline preload="metadata" aria-label="Video ${aman(b.nama)}"></video>`;
}

function ikonKategoriSvg(k) {
  const s = String(k || '').toLowerCase();
  if (s === 'semua') return '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
  if (/air|minum|gelas|teko|termos/.test(s)) return '<svg viewBox="0 0 24 24"><path d="M6 4h12l-1.5 15a2 2 0 0 1-2 1.8h-5a2 2 0 0 1-2-1.8z"/><path d="M6 9h12"/></svg>';
  if (/ember|baskom|plastik/.test(s)) return '<svg viewBox="0 0 24 24"><path d="M4 8h16l-2 11a2 2 0 0 1-2 1.7H8a2 2 0 0 1-2-1.7z"/><path d="M3 8h18"/></svg>';
  if (/bersih|sapu|pel/.test(s)) return '<svg viewBox="0 0 24 24"><path d="M12 3v10"/><path d="M6 13h12l1.5 7h-15z"/></svg>';
  if (/simpan|lemari|rak|kotak/.test(s)) return '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 12h16M12 3v18"/></svg>';
  if (/makan|piring|sendok|dapur|masak/.test(s)) return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/></svg>';
  return '<svg viewBox="0 0 24 24"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/></svg>';
}

function gambarKategori() {
  const semua = [...new Set(data.barang.map(kategoriBarang))].sort((a, b) => a.localeCompare(b, 'id'));
  $('#kategori').innerHTML = ['Semua', ...semua].map(k => `<button class="kat-bulat ${k === kategoriAktif ? 'aktif' : ''}" data-kategori="${aman(k)}"><span class="kat-lingkar">${ikonKategoriSvg(k)}</span><span>${aman(k)}</span></button>`).join('');
  const pilihMobile = $('#kategori-mobile');
  if (pilihMobile) pilihMobile.innerHTML = ['Semua', ...semua].map(k => `<option value="${aman(k)}" ${k === kategoriAktif ? 'selected' : ''}>${k === 'Semua' ? 'Semua kategori' : aman(k)}</option>`).join('');
}

let statusFilter = 'semua';
let halamanKatalog = 1;
let perHalamanKatalog = 24;

function formatRupiah(n) {
  return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
}

function infoHargaProduk(b) {
  const nominal = Number(b.harga) || 0;
  if ((b.hargaMode === 'pasti' || b.hargaMode === 'mulai') && nominal > 0) {
    return {
      adaHarga: true,
      teks: `${b.hargaMode === 'mulai' ? 'Mulai ' : ''}${formatRupiah(nominal)}`
    };
  }
  return { adaHarga: false, teks: 'Tanyakan harga' };
}

const KUNCI_CACHE_KATALOG = 'mjw_katalog_cache_v1';
const URUTAN_STATUS = { tersedia: 0, terbatas: 1, konfirmasi: 2, habis: 3 };

function indeksBarangKatalog(list) {
  return (Array.isArray(list) ? list : [])
    .map(b => ({
      ...b,
      _kat: kategoriBarang(b),
      _cariTeks: [b.nama, b.deskripsi, b.merek, b.tipe].join(' ').toLowerCase(),
      _bobotStatus: URUTAN_STATUS[b.statusKetersediaan] ?? 2
    }))
    .sort((a, b) => (b.unggulan ? 1 : 0) - (a.unggulan ? 1 : 0) || a._bobotStatus - b._bobotStatus);
}

function gambarBarang() {
  const q = $('#cari').value.trim().toLowerCase();
  const daftar = data.barang.filter(b =>
    (kategoriAktif === 'Semua' || (b._kat || kategoriBarang(b)) === kategoriAktif)
    && (statusFilter === 'semua' || b.statusKetersediaan === statusFilter)
    && (!q || (b._cariTeks || [b.nama, b.deskripsi, b.merek, b.tipe].join(' ').toLowerCase()).includes(q))
  );

  const belumAdaPajangan = data.barang.length === 0;
  $('#status').textContent = daftar.length ? `${daftar.length} barang dapat dilihat`
    : (belumAdaPajangan ? 'Etalase sedang disiapkan oleh pemilik toko.' : 'Belum ada barang yang cocok dengan pencarian Anda.');

  const pilihHal = $('#per-halaman-katalog');
  const boxPag = $('#paginasi-katalog');
  if (pilihHal) pilihHal.hidden = daftar.length <= 24;

  if (!daftar.length) {
    $('#jumlah-terlihat').textContent = '';
    if (boxPag) boxPag.hidden = true;
    const judul = belumAdaPajangan ? 'Etalase sedang disiapkan — tetap bisa titip pesan!' : 'Barang belum ditemukan di etalase';
    const keterangan = belumAdaPajangan
      ? 'Bpk Kamal melayani eceran, grosir, partai, hingga titip carikan barang (indent) dari sendok sampai lemari. Tanyakan atau titipkan pesanan Anda sekarang.'
      : `Tidak menemukan "${q}" di etalase? Tenang, Bpk Kamal bisa mencarikan barangnya saat kulakan berikutnya.`;
    const teksTanya = q
      ? `Assalamu'alaikum Pak Kamal. Saya mencari "${q}" di katalog. Apakah tersedia atau bisa titip carikan (indent)?`
      : pesanUmum();
    $('#grid').innerHTML = `<article class="katalog-kosong">
      <div class="kosong-ikon" aria-hidden="true">${ikonBarang({ nama: 'etalase toko' })}</div>
      <div><span class="eyebrow">ECERAN · GROSIR · TITIP PESAN</span><h3>${judul}</h3><p>${keterangan}</p></div>
      <a class="tombol-wa" href="${aman(tautanWa(teksTanya))}">${q ? 'Titip Carikan via WA' : 'Tanya via WhatsApp'}</a>
    </article>`;
    return;
  }

  const ukuran = Math.min(96, Math.max(12, Number(perHalamanKatalog) || 24));
  const totalHal = Math.max(1, Math.ceil(daftar.length / ukuran));
  if (halamanKatalog > totalHal) halamanKatalog = totalHal;
  if (halamanKatalog < 1) halamanKatalog = 1;
  const mulaiIdx = (halamanKatalog - 1) * ukuran;
  const tampil = daftar.slice(mulaiIdx, mulaiIdx + ukuran);

  $('#jumlah-terlihat').textContent = `${mulaiIdx + 1}–${mulaiIdx + tampil.length} dari ${daftar.length} pilihan`;
  if (boxPag) {
    boxPag.hidden = totalHal <= 1;
    boxPag.innerHTML = totalHal > 1
      ? `<button type="button" data-khal="${halamanKatalog - 1}" ${halamanKatalog <= 1 ? 'disabled' : ''}>&larr; Sebelumnya</button>
         <span class="jumlah-terlihat">Halaman ${halamanKatalog} dari ${totalHal}</span>
         <button type="button" data-khal="${halamanKatalog + 1}" ${halamanKatalog >= totalHal ? 'disabled' : ''}>Berikutnya &rarr;</button>`
      : '';
  }

  $('#grid').innerHTML = tampil.map(b => {
    const foto = fotoProduk(b);
    const sudah = dipilih.has(b.id);
    const labelStatus = b.statusKetersediaan === 'tersedia' ? 'Tersedia'
      : b.statusKetersediaan === 'terbatas' ? 'Stok terbatas'
      : b.statusKetersediaan === 'habis' ? 'Sedang habis'
      : 'Konfirmasi stok';
    return `<article class="produk">
      <div class="gambar ${foto.kelas}" data-detail="${aman(b.id)}" role="button" tabindex="0" aria-label="Lihat detail ${aman(b.nama)}">${foto.html}${b.unggulan ? '<span class="badge-unggulan">★ Unggulan</span>' : ''}</div>
      <div class="produk-isi">
        <span class="tersedia ${b.statusKetersediaan === 'habis' ? 'habis' : ''}">${labelStatus}</span>
        <h3>${aman(b.nama)}</h3>
        <p>${aman(b.deskripsi || [b.merek, b.tipe].filter(Boolean).join(' · ') || 'Pilihan barang rumah tangga.')}</p>
        <div class="produk-bawah">
          ${(() => { const h = infoHargaProduk(b); return `<span class="produk-tanya-label ${h.adaHarga ? 'ada-harga' : ''}">${sudah ? (h.adaHarga ? `${h.teks} · Di Daftar` : 'Di Daftar Tanya') : h.teks}</span>`; })()}
          <button type="button" data-pilih="${aman(b.id)}" class="btn-plus-bulat ${sudah ? 'dipilih' : ''}" aria-label="${sudah ? 'Hapus dari daftar' : 'Tambah ke daftar pertanyaan'}">${sudah ? '✓' : '+'}</button>
        </div>
      </div>
    </article>`;
  }).join('');
}

function gambarPilihan() {
  $('#jumlah').textContent = dipilih.size;
  $('#panel').classList.toggle('muncul', dipilih.size > 0);
  document.body.classList.toggle('ada-panel', dipilih.size > 0);
  const badgeAtas = $('#header-tanya');
  if (badgeAtas) {
    badgeAtas.classList.toggle('tersembunyi', dipilih.size === 0);
    $('#header-jml-tanya').textContent = dipilih.size;
  }
  const bnavJml = $('#bnav-jml');
  if (bnavJml) {
    bnavJml.hidden = dipilih.size === 0;
    bnavJml.textContent = dipilih.size;
  }
  $('#daftar').innerHTML = [...dipilih.values()].map(x => `<div class="baris">
    <div><b>${aman(x.barang.nama)}</b><br><span class="eyebrow">Harga dan ketersediaan dibicarakan</span></div>
    <div class="jumlah"><button type="button" data-kurang="${aman(x.barang.id)}">−</button><b>${x.jumlah}</b><button type="button" data-tambah="${aman(x.barang.id)}">+</button></div>
    <button type="button" class="hapus" data-hapus="${aman(x.barang.id)}" aria-label="Hapus">×</button></div>`).join('');
  const baris = [...dipilih.values()].map((x, i) => `${i + 1}. ${x.barang.nama} — ${x.jumlah} ${x.barang.satuan || 'pcs'}`).join('\n');
  $('#kirim-wa').href = tautanWa(`Assalamu'alaikum Pak Kamal. Saya melihat katalog ${data.toko.nama || 'Toko Man Jadda Wajada'} dan ingin menanyakan:\n\n${baris}\n\nApakah barang tersedia dan berapa harga terbaiknya?`);
}

function bukaDetail(id) {
  const b = data.barang.find(x => x.id === id); if (!b) return;
  let qty = dipilih.get(id)?.jumlah || 1;
  const h = infoHargaProduk(b);
  const media = mediaProduk(b);
  const deskripsi = b.deskripsi || 'Silakan tanyakan pilihan, ukuran, warna, dan harga terbaik melalui WhatsApp.';
  const deskripsiPanjang = deskripsi.length > 110;
  $('#detail-isi').innerHTML = `<div id="detail-media-utama" class="detail-gambar">${media.length ? isiMediaDetail(media[0], b) : fotoProduk(b).html}</div>
    ${media.length > 1 ? `<div class="detail-media-pilih">${media.map((m, i) => `<button type="button" data-media-detail="${i}" class="${i === 0 ? 'aktif' : ''}">${m.jenis === 'video' ? '&#9654; Video' : aman(m.label)}</button>`).join('')}</div>` : ''}
    <span class="eyebrow">${aman(kategoriBarang(b))}</span><h2>${aman(b.nama)}</h2>
    ${h.adaHarga ? `<div class="detail-harga-box"><b>${aman(h.teks)}</b><small>Harga grosir / partai besar dapat dinegosiasikan via WhatsApp.</small></div>` : ''}
    <div class="detail-meta">${b.statusKetersediaan ? `<span>${b.statusKetersediaan === 'tersedia' ? 'Tersedia, perlu konfirmasi' : b.statusKetersediaan === 'terbatas' ? 'Stok terbatas' : b.statusKetersediaan === 'habis' ? 'Sedang habis' : 'Perlu konfirmasi'}</span>` : ''}${b.merek ? `<span>${aman(b.merek)}</span>` : ''}${b.tipe ? `<span>${aman(b.tipe)}</span>` : ''}</div>
    <div class="detail-deskripsi ${deskripsiPanjang ? 'bisa-dibuka' : ''}">
      <p>${aman(deskripsi)}</p>
      ${deskripsiPanjang ? '<button type="button" class="detail-deskripsi-toggle" aria-expanded="false">Selengkapnya</button>' : ''}
    </div>
    <div class="detail-stepper">
      <span class="eyebrow" style="font-size:11px">PERKIRAAN JUMLAH</span>
      <div class="jumlah">
        <button type="button" id="detail-kurang" aria-label="Kurangi">&minus;</button>
        <b id="detail-qty">${qty}</b>
        <button type="button" id="detail-tambah" aria-label="Tambah">+</button>
      </div>
    </div>
    <div class="detail-aksi">
      <button type="button" id="detail-masuk-daftar" class="tombol-galeri" style="flex:1;background:var(--hijau);color:#fff">${dipilih.has(id) ? '✓ Perbarui di Daftar Tanya' : '+ Masuk Daftar Tanya'}</button>
      <a class="tombol-wa" style="margin:0" href="${aman(tautanWa(`Assalamu'alaikum Pak Kamal. Saya ingin menanyakan ${b.nama} (${qty} ${b.satuan || 'pcs'}). Apakah tersedia dan berapa harga terbaiknya?`))}">Tanya WA</a>
      <button type="button" class="tombol-salin" data-salin-detail="${aman(b.nama)}">Salin</button>
    </div>`;
  const videoAwal = $('#detail-media-utama video');
  if (videoAwal) videoAwal.addEventListener('timeupdate', () => { if (videoAwal.currentTime >= 15) videoAwal.pause(); });
  $('#detail-kurang')?.addEventListener('click', () => {
    if (qty > 1) { qty -= 1; $('#detail-qty').textContent = qty; }
  });
  $('#detail-tambah')?.addEventListener('click', () => {
    qty += 1; $('#detail-qty').textContent = qty;
  });
  $('#detail-isi')?.querySelector('.detail-deskripsi-toggle')?.addEventListener('click', e => {
    const kotak = e.currentTarget.closest('.detail-deskripsi');
    const terbuka = kotak.classList.toggle('terbuka');
    e.currentTarget.textContent = terbuka ? 'Lebih ringkas' : 'Selengkapnya';
    e.currentTarget.setAttribute('aria-expanded', String(terbuka));
  });
  $('#detail-isi')?.querySelector('.detail-media-pilih')?.addEventListener('click', e => {
    const tombol = e.target.closest('[data-media-detail]');
    if (!tombol) return;
    const dipilihMedia = media[Number(tombol.dataset.mediaDetail)];
    if (!dipilihMedia) return;
    $('#detail-media-utama').innerHTML = isiMediaDetail(dipilihMedia, b);
    document.querySelectorAll('#detail-isi [data-media-detail]').forEach(x => x.classList.toggle('aktif', x === tombol));
    const video = $('#detail-media-utama video');
    if (video) video.addEventListener('timeupdate', () => { if (video.currentTime >= 15) video.pause(); });
  });
  $('#detail-masuk-daftar')?.addEventListener('click', () => {
    dipilih.set(b.id, { barang: b, jumlah: qty });
    gambarPilihan();
    gambarBarang();
    $('#detail-dialog').close();
  });
  $('#detail-dialog').showModal();
}

function renderPembayaranPublik(p) {
  if (!p) return '';
  const catatanHtml = p.catatan ? `<p class="bayar-catatan">${aman(p.catatan)}</p>` : '';
  const rekHtml = (p.rekening || []).length
    ? `<div class="bayar-rek-list">${p.rekening.map(r => `<div class="kartu-rek">
        <div class="kartu-rek-info">
          <span class="badge-bank">${aman(r.bank || 'Transfer Bank')}</span>
          <b class="rek-nomor">${aman(r.nomor || '-')}</b>
          ${r.atasNama ? `<small>a.n. ${aman(r.atasNama)}</small>` : ''}
        </div>
        ${r.nomor ? `<button type="button" class="btn-salin-rek" data-salin-rek="${aman(r.nomor)}">Salin</button>` : ''}
      </div>`).join('')}</div>`
    : '';
  const qrisHtml = p.qris && p.qris.gambar
    ? `<div class="kartu-qris">
        <span class="qris-judul">${aman(p.qris.label || 'QRIS Toko')}</span>
        <div class="qris-frame"><img src="${aman(p.qris.gambar)}" alt="${aman(p.qris.label || 'QRIS Toko')}"></div>
        <div class="qris-aksi">
          <button type="button" class="btn-salin-rek" data-zoom-qris>Perbesar QR</button>
          <a class="btn-salin-rek" href="${aman(p.qris.gambar)}" download="qris-toko-manjadda.jpg" style="text-decoration:none">Unduh QR</a>
        </div>
      </div>`
    : '';
  return catatanHtml + rekHtml + qrisHtml;
}

function terapkanDataKatalog(payload) {
  data = {
    ...payload,
    toko: payload?.toko || {},
    barang: indeksBarangKatalog(payload?.barang)
  };
  document.title = `Katalog ${data.toko.nama || 'Man Jadda Wajada'}`;
  $('#nama-toko').textContent = data.toko.nama || 'Man Jadda Wajada';
  $('#nama-footer').textContent = data.toko.nama || 'Toko Man Jadda Wajada Kubu';
  const alamatToko = data.toko.alamat || 'Jln. Jend. Sudirman, Pasar Pelita Kubu';
  const jamToko = data.toko.jamBuka || 'Setiap hari, 08.00–21.00';
  $('#alamat-toko').textContent = alamatToko;
  if ($('#alamat-mobile')) $('#alamat-mobile').textContent = alamatToko;
  if ($('#alamat-footer')) $('#alamat-footer').textContent = data.toko.alamat || 'Jln. Jend Sudirman, Pasar Pelita Kubu, Rokan Hilir';
  $('#jam-toko').textContent = jamToko;
  if ($('#jam-mobile')) $('#jam-mobile').textContent = jamToko;
  if ($('#jam-footer')) $('#jam-footer').textContent = `Jam buka: ${jamToko}`;
  const banner = $('#banner-pengumuman');
  if (banner) {
    const teks = (data.toko.pengumuman || '').trim();
    banner.hidden = !teks;
    banner.textContent = teks;
  }
  const wa = tautanWa(pesanUmum());
  if ($('#wa-atas')) $('#wa-atas').href = wa;
  if ($('#wa-umum')) $('#wa-umum').href = wa;
  if ($('#wa-footer')) $('#wa-footer').href = wa;
  const nomor = nomorWa(data.toko.whatsapp);
  const qrImg = $('#qr-wa');
  const qrBox = qrImg?.closest('.qr-wa-footer');
  if (qrBox) {
    if (nomor !== '6281371897171') qrBox.hidden = true;
    else if ($('#qr-wa-link')) $('#qr-wa-link').href = `https://wa.me/${nomor}`;
  }
  const alamat = data.toko.alamat || 'Pasar Pelita Kubu, Rokan Hilir';
  $('#maps-footer').href = data.toko.peta || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(alamat)}`;
  const facebook = data.toko.facebook || 'https://facebook.com/tokopecahbelahkubu/';
  $('#fb-footer').href = facebook; $('#fb-footer').hidden = false;
  if ($('#ig-footer')) {
    const ig = (data.toko.instagram || '').trim();
    $('#ig-footer').hidden = !ig;
    if (ig) $('#ig-footer').href = ig;
  }
  if ($('#tiktok-footer')) {
    const tt = (data.toko.tiktok || '').trim();
    $('#tiktok-footer').hidden = !tt;
    if (tt) $('#tiktok-footer').href = tt;
  }
  const htmlBayar = renderPembayaranPublik(data.toko.pembayaran);
  const adaBayar = !!htmlBayar;
  if ($('#panel-pembayaran-dialog')) $('#panel-pembayaran-dialog').hidden = !adaBayar;
  if ($('#isi-pembayaran-dialog')) $('#isi-pembayaran-dialog').innerHTML = htmlBayar;
  if ($('#isi-pembayaran-modal')) $('#isi-pembayaran-modal').innerHTML = htmlBayar;
  if ($('#btn-bayar-footer')) $('#btn-bayar-footer').hidden = !adaBayar;
  const kol = data.toko.koleksi;
  if (kol && typeof kol === 'object') {
    if (Array.isArray(kol.banner)) {
      const bannerToko = kol.banner.filter(x => x && x.aktif !== false && x.gambar);
      const tambahan = bannerToko.length <= 2 ? BANNER_LAYANAN_BAWAAN.filter(x => !bannerToko.some(y => y.id === x.id)) : [];
      renderBannerShowcase([...bannerToko, ...tambahan]);
    }
    if (Array.isArray(kol.promo)) renderPromoMini(promoDenganAsetTerbaru(kol.promo));
  }
  gambarKategori(); gambarBarang();
}

async function mulai() {
  let adaCache = false;
  try {
    const cacheRaw = localStorage.getItem(KUNCI_CACHE_KATALOG);
    if (cacheRaw) {
      const cache = JSON.parse(cacheRaw);
      if (cache && Array.isArray(cache.barang)) {
        terapkanDataKatalog(cache);
        adaCache = true;
      }
    }
  } catch {}
  try {
    const jawaban = await fetch(PINTU, { headers: { Accept: 'application/json' } });
    if (!jawaban.ok) throw new Error('Katalog belum tersedia');
    const segar = await jawaban.json();
    terapkanDataKatalog(segar);
    try { localStorage.setItem(KUNCI_CACHE_KATALOG, JSON.stringify(segar)); } catch {}
  } catch (e) {
    if (!adaCache) $('#status').textContent = 'Katalog belum dapat dimuat. Silakan coba lagi atau hubungi toko melalui WhatsApp.';
  }
}

let cariTimer = null;
$('#cari').addEventListener('input', () => {
  clearTimeout(cariTimer);
  cariTimer = setTimeout(() => { halamanKatalog = 1; gambarBarang(); }, 150);
});
$('#kategori').addEventListener('click', e => { const b = e.target.closest('[data-kategori]'); if (!b) return; kategoriAktif = b.dataset.kategori; halamanKatalog = 1; gambarKategori(); gambarBarang(); });
$('#kategori-mobile')?.addEventListener('change', e => { kategoriAktif = e.target.value; halamanKatalog = 1; gambarKategori(); gambarBarang(); });
$('#filter-status')?.addEventListener('change', e => { statusFilter = e.target.value; halamanKatalog = 1; gambarBarang(); });
$('#per-halaman-katalog')?.addEventListener('change', e => { perHalamanKatalog = Number(e.target.value); halamanKatalog = 1; gambarBarang(); });
(() => {
  const terapkanModeGrid = mode => {
    const kecil = mode === 'kecil';
    $('#grid')?.classList.toggle('grid-kecil', kecil);
    document.querySelectorAll('[data-grid-mode]').forEach(b => b.classList.toggle('aktif', b.dataset.gridMode === (kecil ? 'kecil' : 'sedang')));
    try { localStorage.setItem('mjw_grid_mode', kecil ? 'kecil' : 'sedang'); } catch {}
  };
  try { terapkanModeGrid(localStorage.getItem('mjw_grid_mode') || 'sedang'); } catch {}
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-grid-mode]');
    if (b) terapkanModeGrid(b.dataset.gridMode);
  });
})();
$('#paginasi-katalog')?.addEventListener('click', e => { const b = e.target.closest('[data-khal]'); if (!b || b.disabled) return; halamanKatalog = Number(b.dataset.khal || 1); gambarBarang(); $('#etalase')?.scrollIntoView({ behavior: 'smooth' }); });
$('#header-tanya')?.addEventListener('click', () => { gambarPilihan(); $('#dialog').showModal(); });
$('#detail-isi')?.addEventListener('click', async e => {
  const b = e.target.closest('[data-salin-detail]');
  if (!b) return;
  try { await navigator.clipboard.writeText(`${b.dataset.salinDetail} - ${location.href}`); b.textContent = '✓ Tersalin'; } catch {}
});
let toastTimer = null;
function tampilToast(pesan) {
  const el = $('#katalog-toast');
  if (!el) return;
  el.textContent = pesan;
  el.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2100);
}
function autoGrowField(el) {
  if (!el) return;
  el.style.height = 'auto';
  const maxH = 200;
  el.style.height = `${Math.min(el.scrollHeight, maxH)}px`;
  el.style.overflowY = el.scrollHeight > maxH ? 'auto' : 'hidden';
}
function aturNavBawahAktif(idAktif) {
  document.querySelectorAll('#katalog-bottom-nav .bnav-item').forEach(el => {
    const target = el.dataset.bnavTarget || el.dataset.bnav || '';
    el.classList.toggle('aktif', el.id === idAktif || (idAktif && target === idAktif));
  });
}
function bukaTitip(teksAwal = '', dorongHash = true) {
  const utama = $('#katalog-utama');
  const layar = $('#layar-titip');
  if (!layar) return;
  sinkronFormPelanggan();
  if (utama) utama.hidden = true;
  layar.hidden = false;
  if (teksAwal && $('#titip-nama')) {
    $('#titip-nama').value = teksAwal;
    autoGrowField($('#titip-nama'));
  }
  document.querySelectorAll('.input-auto-grow').forEach(autoGrowField);
  aturNavBawahAktif('bnav-titip');
  if (dorongHash && location.hash !== '#titip') history.pushState({ layar: 'titip' }, '', '#titip');
  window.scrollTo({ top: 0, behavior: 'instant' });
  setTimeout(() => $('#titip-nama')?.focus(), 40);
}
function tutupTitip(dariPopstate = false) {
  const utama = $('#katalog-utama');
  const layar = $('#layar-titip');
  if (!layar || layar.hidden) return;
  layar.hidden = true;
  if (utama) utama.hidden = false;
  aturNavBawahAktif('etalase');
  if (!dariPopstate && location.hash === '#titip') {
    if (history.state?.layar === 'titip') history.back();
    else history.replaceState(null, '', '#etalase');
  }
}

$('#grid').addEventListener('click', e => {
  const b = e.target.closest('[data-pilih]');
  if (!b) return;
  const barang = data.barang.find(x => x.id === b.dataset.pilih);
  if (!barang) return;
  const baruDitambah = !dipilih.has(barang.id);
  baruDitambah ? dipilih.set(barang.id, { barang, jumlah: 1 }) : dipilih.delete(barang.id);
  gambarPilihan();
  gambarBarang();
  if (baruDitambah) tampilToast(`✓ "${barang.nama}" masuk Daftar Tanya`);
});
$('#grid').addEventListener('click', e => { const b = e.target.closest('[data-detail]'); if (b && !e.target.closest('[data-pilih]')) bukaDetail(b.dataset.detail); });
$('#grid').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-detail]')) { e.preventDefault(); bukaDetail(e.target.dataset.detail); } });
$('#buka-daftar').onclick = () => { gambarPilihan(); $('#dialog').showModal(); };
$('#bnav-daftar')?.addEventListener('click', () => { gambarPilihan(); $('#dialog').showModal(); });
$('#bnav-titip')?.addEventListener('click', () => bukaTitip());
$('#btn-buka-titip')?.addEventListener('click', () => bukaTitip());
$('#btn-kembali-titip')?.addEventListener('click', () => tutupTitip(false));
document.querySelectorAll('a[href="#titip-pesan"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); bukaTitip(); }));
document.querySelectorAll('#katalog-bottom-nav a.bnav-item').forEach(a => a.addEventListener('click', () => {
  tutupTitip(false);
  aturNavBawahAktif(a.dataset.bnavTarget || a.dataset.bnav || '');
}));
document.addEventListener('input', e => {
  if (e.target.classList?.contains('input-auto-grow')) autoGrowField(e.target);
});
document.addEventListener('click', e => {
  const chip = e.target.closest('[data-contoh-titip]');
  if (!chip || !$('#titip-nama')) return;
  $('#titip-nama').value = chip.dataset.contohTitip || '';
  autoGrowField($('#titip-nama'));
  $('#titip-nama').focus();
});
window.addEventListener('popstate', () => {
  if (location.hash === '#titip') bukaTitip('', false);
  else tutupTitip(true);
});
if (location.hash === '#titip') bukaTitip('', false);
$('#detail-tutup').onclick = () => $('#detail-dialog').close();
$('#pembayaran-tutup')?.addEventListener('click', () => $('#pembayaran-dialog')?.close());
$('#qris-tutup')?.addEventListener('click', () => $('#qris-dialog')?.close());
$('#btn-bayar-footer')?.addEventListener('click', () => $('#pembayaran-dialog')?.showModal());
$('#btn-qr-wa-atas')?.addEventListener('click', () => {
  const num = nomorWa(data?.toko?.whatsapp) || '6281371897171';
  if ($('#qris-zoom-label')) $('#qris-zoom-label').textContent = `Scan QR WhatsApp Bpk Kamal (${num})`;
  if ($('#qris-zoom-img')) $('#qris-zoom-img').src = 'wa-manjadda.svg';
  if ($('#qris-unduh')) {
    $('#qris-unduh').href = `https://wa.me/${num}`;
    $('#qris-unduh').removeAttribute('download');
    $('#qris-unduh').target = '_blank';
    $('#qris-unduh').textContent = 'Buka Chat WhatsApp Langsung';
  }
  $('#qris-dialog')?.showModal();
});
document.addEventListener('click', async e => {
  const salin = e.target.closest('[data-salin-rek]');
  if (salin) {
    try {
      await navigator.clipboard.writeText(salin.dataset.salinRek);
      const awal = salin.textContent;
      salin.textContent = '✓ Tersalin';
      setTimeout(() => { salin.textContent = awal; }, 1800);
    } catch {}
    return;
  }
  if (e.target.closest('[data-zoom-qris]')) {
    const qris = data?.toko?.pembayaran?.qris;
    if (!qris || !qris.gambar) return;
    if ($('#qris-zoom-label')) $('#qris-zoom-label').textContent = qris.label || 'QRIS Toko';
    if ($('#qris-zoom-img')) $('#qris-zoom-img').src = qris.gambar;
    if ($('#qris-unduh')) {
      $('#qris-unduh').href = qris.gambar;
      $('#qris-unduh').setAttribute('download', 'qris-toko-manjadda.jpg');
      $('#qris-unduh').removeAttribute('target');
      $('#qris-unduh').textContent = 'Unduh Gambar QRIS';
    }
    $('#qris-dialog')?.showModal();
  }
});
$('#daftar').addEventListener('click', e => { const kurang=e.target.closest('[data-kurang]'), tambah=e.target.closest('[data-tambah]'), hapus=e.target.closest('[data-hapus]'); const id=(kurang?.dataset.kurang || tambah?.dataset.tambah || hapus?.dataset.hapus); if (!id || !dipilih.has(id)) return; const x=dipilih.get(id); if (hapus || (kurang && x.jumlah <= 1)) dipilih.delete(id); else x.jumlah += tambah ? 1 : -1; gambarPilihan(); gambarBarang(); });
let tickerRaf = null;
let tickerX = 0;
let tickerJeda = false;

function jalankanAnimasiTicker(track) {
  if (tickerRaf) cancelAnimationFrame(tickerRaf);
  tickerX = 0;
  const kecepatanTicker = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 14 : 32;
  let terakhir = performance.now();
  const langkah = sekarang => {
    const dt = Math.min(0.05, (sekarang - terakhir) / 1000);
    terakhir = sekarang;
    if (!tickerJeda && !document.hidden) {
      const setengah = track.scrollWidth / 2;
      if (setengah > 0) {
        tickerX += dt * kecepatanTicker;
        if (tickerX >= setengah) tickerX -= setengah;
        track.style.transform = `translate3d(${-tickerX}px, 0, 0)`;
      }
    }
    tickerRaf = requestAnimationFrame(langkah);
  };
  tickerRaf = requestAnimationFrame(langkah);
}

async function muatBeritaTicker() {
  const track = $('#ticker-track');
  const box = $('#berita-ticker');
  if (!track || !box) return;
  box.onmouseenter = () => { tickerJeda = true; };
  box.onmouseleave = () => { tickerJeda = false; };
  box.ontouchstart = () => { tickerJeda = true; };
  box.ontouchend = () => { setTimeout(() => { tickerJeda = false; }, 1200); };

  const infoToko = [
    { judul: 'Buka setiap hari 08.00–21.00 · Jl. Jend. Sudirman, Pasar Pelita Kubu', kategori: 'Info Toko', jenis: 'toko' },
    { judul: 'Melayani eceran rumah tangga, grosir warung, partai hajatan & titip pesan', kategori: 'Layanan', jenis: 'toko' }
  ];
  const render = daftar => {
    const htmlSatu = daftar.map(it => {
      const kelasTag = it.jenis === 'toko' ? 'toko' : (/usaha|viral|bisnis/i.test(it.kategori || '') ? 'bisnis' : '');
      const tag = `<span class="ticker-tag ${kelasTag}">${aman(it.kategori || 'Info')}</span>`;
      const isi = `${tag}<span>${aman(it.judul)}</span>`;
      return it.url
        ? `<a class="ticker-item" href="${aman(it.url)}" target="_blank" rel="noopener">${isi}</a>`
        : `<span class="ticker-item">${isi}</span>`;
    }).join('<span class="ticker-sep" aria-hidden="true">•</span>');
    track.innerHTML = `${htmlSatu}<span class="ticker-sep" aria-hidden="true">•</span>${htmlSatu}`;
    jalankanAnimasiTicker(track);
  };
  render(infoToko);
  try {
    const endpoint = PINTU.replace(/\/katalog$/, '/berita?v=2');
    const r = await fetch(endpoint, { headers: { Accept: 'application/json' } });
    if (!r.ok) return;
    const j = await r.json();
    const berita = Array.isArray(j?.items) ? j.items : [];
    if (!berita.length) return;
    const gabung = [infoToko[0], ...berita.slice(0, 4), infoToko[1], ...berita.slice(4, 8)];
    render(gabung);
  } catch {}
}

mulai();
muatBeritaTicker();

const KOLEKSI_BAWAAN = {
  banner: [
    { id: 'bnr-1', judul: 'Spanduk Resmi Toko Man Jadda Wajada · Grosir & Eceran', gambar: 'aset-toko/banner-toko-1.jpg' },
    { id: 'bnr-2', judul: 'Mitra Merek Resmi: Philips, Miyako, Rinnai, Maspion, Napolly, Lion Star', gambar: 'aset-toko/banner-toko-2.jpg' },
    ...BANNER_LAYANAN_BAWAAN
  ],
  galeri: [
    { id: 'kol-1', judul: 'Lemari Plastik 4 Susun Anyaman Rotan', kategori: 'Perabot & Lemari', keterangan: 'Lemari susun 4 pintu bermotif anyaman rotan, kokoh, anti rayap, dan mudah dibersihkan.', gambar: 'aset-toko/lemari-rotan-4susun.jpg' },
    { id: 'kol-2', judul: 'Lemari Plastik Karakter Napolly (BCBC-X48)', kategori: 'Perabot & Lemari', keterangan: 'Pilihan lemari karakter berlisensi resmi Napolly (Howl, MGP, Suba, Princess), kuat & mudah dirakit.', gambar: 'aset-toko/lemari-napolly-karakter.jpg' },
    { id: 'kol-3', judul: 'Miyako Dispenser Air Galon WD-190 HC', kategori: 'Elektronik Rumah', keterangan: 'Dispenser air panas & dingin higienis dengan pengaman anak dan hemat listrik.', gambar: 'aset-toko/miyako-dispenser-wd190hc.jpg' },
    { id: 'kol-4', judul: 'Miyako Stand Mixer SM-625', kategori: 'Elektronik Dapur', keterangan: 'Stand mixer multifungsi dengan mangkuk putar food grade, praktis untuk adonan kue & roti.', gambar: 'aset-toko/miyako-mixer-sm625.jpg' },
    { id: 'kol-5', judul: 'Yong Ma Magic Com SMC2117 (2.0 L)', kategori: 'Elektronik Dapur', keterangan: 'Penanak nasi kapasitas 2 liter dengan inner pot marble eco ceramic tebal dan menu nasi goreng.', gambar: 'aset-toko/yongma-magiccom-smc2117.jpg' },
    { id: 'kol-6', judul: 'Yong Ma Digital Rice Cooker Fuzzy Logic', kategori: 'Elektronik Dapur', keterangan: 'Rice cooker digital serbaguna dengan teknologi Fuzzy Logic, timer 24 jam, dan panci anti lengket.', gambar: 'aset-toko/yongma-digital-ricecooker.jpg' },
    { id: 'kol-7', judul: 'Miyako Setrika Listrik EI-1000M', kategori: 'Elektronik Rumah', keterangan: 'Setrika ringan 450 Watt dengan pengatur suhu otomatis, cepat panas, dan hemat listrik.', gambar: 'aset-toko/miyako-setrika-ei1000m.jpg' },
    { id: 'kol-8', judul: 'Miyako Teko Listrik MK-18S (1.8 L)', kategori: 'Elektronik Dapur', keterangan: 'Ketel listrik stainless steel kapasitas 1.8 liter dengan proteksi mati otomatis.', gambar: 'aset-toko/miyako-teko-mk18s.jpg' },
    { id: 'kol-9', judul: 'Juicer Squeezer Buah & Jeruk Stainless Steel', kategori: 'Alat Dapur', keterangan: 'Alat peras jeruk & buah manual 100% stainless steel, kokoh, higienis, dan awet untuk rumah maupun usaha.', gambar: 'aset-toko/juicer-stainless.jpg' },
    { id: 'kol-10', judul: 'QSC Manual Cup Sealer Machine', kategori: 'Peralatan Usaha', keterangan: 'Mesin pres tutup gelas plastik praktis untuk usaha minuman kekinian, hasil rapat dan cepat.', gambar: 'aset-toko/qsc-cup-sealer.jpg' },
    { id: 'kol-11', judul: 'Set Sendok & Garpu 24 PCS Polkadot', kategori: 'Peralatan Makan', keterangan: 'Set alat makan stainless steel isi 24 pcs lengkap dengan wadah koper jinjing cantik.', gambar: 'aset-toko/sendok-set-24pcs.jpg' },
    { id: 'kol-12', judul: 'Botol Minum Karakter Anak', kategori: 'Perlengkapan Anak', keterangan: 'Botol minum warna cerah motif karakter favorit anak (Hello Kitty, Spider-Man, Frozen, Mickey, Keroppi).', gambar: 'aset-toko/botol-minum-karakter.jpg' },
    { id: 'kol-13', judul: 'Tali Pot Gantung Makrame Warna-Warni', kategori: 'Dekorasi Rumah', keterangan: 'Gantungan pot anyaman tali kuat beragam warna untuk mempercantik teras dan halaman rumah.', gambar: 'aset-toko/pot-gantung-makrame.jpg' }
  ]
};

let bannerTimer = null;
function renderBannerShowcase(list) {
  const sec = $('#banner-showcase');
  const track = $('#banner-track');
  const dotsBox = $('#banner-dots');
  if (!sec || !track || !dotsBox) return;
  const items = Array.isArray(list) ? list : [];
  sec.hidden = !items.length;
  if (!items.length) return;
  let idx = 0;
  const aksiBawaan = { 'bnr-3': 'titip', 'bnr-4': 'wa', 'bnr-5': 'lokasi' };
  track.innerHTML = items.map((b, i) => `<button type="button" class="banner-slide ${i === 0 ? 'aktif' : ''}" data-banner-aksi="${aman(b.aksi || aksiBawaan[b.id] || '')}" aria-label="${aman(b.judul || 'Banner Toko')}"><img src="${aman(b.gambar)}" alt="${aman(b.judul || 'Banner Toko')}" ${i > 0 ? 'loading="lazy"' : ''}></button>`).join('');
  dotsBox.innerHTML = items.map((_, i) => `<button type="button" class="${i === 0 ? 'aktif' : ''}" data-bdot="${i}" aria-label="Banner ${i + 1}"></button>`).join('');
  const slides = [...track.querySelectorAll('.banner-slide')];
  const dots = [...dotsBox.querySelectorAll('button')];
  const tampil = n => {
    slides[idx]?.classList.remove('aktif');
    dots[idx]?.classList.remove('aktif');
    idx = (n + slides.length) % slides.length;
    slides[idx]?.classList.add('aktif');
    dots[idx]?.classList.add('aktif');
  };
  $('#banner-prev').onclick = () => tampil(idx - 1);
  $('#banner-next').onclick = () => tampil(idx + 1);
  dotsBox.onclick = e => { const b = e.target.closest('[data-bdot]'); if (b) tampil(Number(b.dataset.bdot)); };
  track.onclick = e => {
    const slide = e.target.closest('[data-banner-aksi]');
    const aksi = slide?.dataset.bannerAksi;
    if (aksi === 'titip') bukaTitip();
    else if (aksi === 'wa') window.open(tautanWa('Assalamu\'alaikum Pak Kamal. Saya ingin menanyakan kebutuhan grosir atau partai.'), '_blank', 'noopener');
    else if (aksi === 'lokasi') document.querySelector('#lokasi-toko')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  if (bannerTimer) clearInterval(bannerTimer);
  if (items.length > 1) bannerTimer = setInterval(() => { if (!document.hidden) tampil(idx + 1); }, 12000);
}

let promoMiniTimer = null;
function renderPromoMini(list = PROMO_MINI_BAWAAN) {
  const track = $('#promo-mini-track');
  const dialog = $('#promo-mini-dialog');
  if (!track || !dialog) return;
  const aktif = (Array.isArray(list) ? list : []).filter(x => x?.aktif !== false && x?.judul);
  const kosong = !aktif.length;
  const items = kosong ? [{ judul: 'Ruang promosi tersedia', ringkas: 'Promosikan usaha lokal Anda di sini.', deskripsi: 'Hubungi Toko Man Jadda Wajada untuk menanyakan ruang promosi katalog.', _kosong: true }] : aktif;
  const jumlahPerHalaman = 2;
  const jumlahHalaman = Math.ceil(items.length / jumlahPerHalaman);
  let halaman = 0;
  let jeda = false;
  const urlAman = nilai => { try { const u = new URL(String(nilai || ''), location.href); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
  track.innerHTML = items.map((x, i) => `<button type="button" class="promo-mini-item ${i < jumlahPerHalaman ? 'aktif' : ''} ${x._kosong ? 'kosong' : ''}" data-promo-mini="${i}">${x.gambar ? `<img src="${aman(x.gambar)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<span class="promo-mini-copy"><b>${aman(x.judul)}</b><small>${aman(x.ringkas || '')}</small></span><i aria-hidden="true">Buka &rarr;</i></button>`).join('');
  const slides = [...track.querySelectorAll('.promo-mini-item')];
  const tampil = n => {
    slides.forEach(x => x.classList.remove('aktif'));
    halaman = (n + jumlahHalaman) % jumlahHalaman;
    const awal = halaman * jumlahPerHalaman;
    slides.slice(awal, awal + jumlahPerHalaman).forEach(x => x.classList.add('aktif'));
  };
  const buka = n => {
    const x = items[n]; if (!x) return;
    const tujuan = urlAman(x.url);
    if (tujuan) { window.open(tujuan, '_blank', 'noopener,noreferrer'); return; }
    $('#promo-mini-judul').textContent = x.judul;
    $('#promo-mini-deskripsi').textContent = x.deskripsi || x.ringkas;
    $('#promo-mini-aksi').href = tautanWa(`Assalamu'alaikum Pak Kamal. Saya ingin bertanya tentang ruang promosi usaha lokal di katalog.`);
    dialog.showModal();
  };
  track.onclick = e => { const b = e.target.closest('[data-promo-mini]'); if (b) buka(Number(b.dataset.promoMini)); };
  $('#promo-mini-tutup').onclick = () => dialog.close();
  const box = $('#promo-mini');
  ['mouseenter', 'focusin', 'touchstart'].forEach(ev => box.addEventListener(ev, () => { jeda = true; }, { passive: true }));
  ['mouseleave', 'focusout', 'touchend'].forEach(ev => box.addEventListener(ev, () => { jeda = false; }, { passive: true }));
  if (promoMiniTimer) clearInterval(promoMiniTimer);
  if (jumlahHalaman > 1) promoMiniTimer = setInterval(() => { if (!jeda && !document.hidden) tampil(halaman + 1); }, 5000);
}

let galeriTimer = null;
function renderGaleriKoleksi(list) {
  const sec = $('#inspirasi');
  const track = $('#galeri-track');
  const counter = $('#galeri-counter');
  if (!sec || !track) return;
  const items = Array.isArray(list) ? list : [];
  sec.hidden = !items.length;
  if (!items.length) return;
  let idx = 0;
  let jeda = false;
  track.innerHTML = items.map((g, i) => {
    const teksWa = `Assalamu'alaikum Pak Kamal, saya lihat "${g.judul}" di Koleksi Toko. Apakah tersedia dan berapa harganya?`;
    const kataCari = (g.judul || '').split(' ')[0] || '';
    return `<article class="galeri-slide ${i === 0 ? 'aktif' : ''}" data-kol-detail="${i}">
      <img src="${aman(g.gambar)}" alt="${aman(g.judul)}" loading="lazy">
      <div class="galeri-info">
        <span class="galeri-lencana">${aman(g.kategori || 'Koleksi Toko')}</span>
        <h4>${aman(g.judul)}</h4>
        <p>${aman(g.keterangan || 'Koleksi pilihan Toko Man Jadda Wajada Kubu.')}</p>
        <div class="galeri-aksi-baris">
          <a class="tombol-wa" href="${aman(tautanWa(teksWa))}" target="_blank" rel="noopener">Tanyakan via WA</a>
          ${kataCari ? `<button type="button" class="tombol-galeri" data-cari-galeri="${aman(kataCari)}">Cari di Etalase</button>` : ''}
        </div>
      </div>
    </article>`;
  }).join('');
  const slides = [...track.querySelectorAll('.galeri-slide')];
  const perLayar = () => (window.innerWidth <= 850 ? 2 : 3);
  const perbaruiCounter = () => {
    if (!counter) return;
    const n = perLayar();
    const awal = idx + 1;
    const akhir = Math.min(slides.length, idx + n);
    counter.textContent = akhir > awal ? `${awal}–${akhir} / ${slides.length}` : `${awal} / ${slides.length}`;
  };
  perbaruiCounter();
  const geserKe = n => {
    const step = perLayar();
    const maksAwal = Math.max(0, slides.length - step);
    if (n < 0) idx = maksAwal;
    else if (n > maksAwal) idx = 0;
    else idx = n;
    const target = slides[idx];
    if (target) track.scrollTo({ left: target.offsetLeft - track.offsetLeft, behavior: 'smooth' });
    perbaruiCounter();
  };
  $('#galeri-prev').onclick = () => geserKe(idx - perLayar());
  $('#galeri-next').onclick = () => geserKe(idx + perLayar());
  track.onscroll = () => {
    const gap = window.innerWidth <= 850 ? 8 : 12;
    const lebar = (slides[0]?.offsetWidth || 160) + gap;
    const baru = Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / lebar)));
    if (baru !== idx) { idx = baru; perbaruiCounter(); }
  };
  sec.onmouseenter = () => { jeda = true; };
  sec.onmouseleave = () => { jeda = false; };
  sec.onclick = e => {
    const btn = e.target.closest('[data-cari-galeri]');
    if (btn) {
      $('#cari').value = btn.dataset.cariGaleri;
      halamanKatalog = 1;
      gambarBarang();
      $('#etalase')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (e.target.closest('a, button')) return;
    const card = e.target.closest('[data-kol-detail]');
    if (!card) return;
    const g = items[Number(card.dataset.kolDetail)];
    if (!g) return;
    const teksWa = `Assalamu'alaikum Pak Kamal, saya lihat "${g.judul}" di Koleksi Toko. Apakah tersedia dan berapa harganya?`;
    $('#detail-isi').innerHTML = `<div class="detail-gambar"><img src="${aman(g.gambar)}" alt="${aman(g.judul)}"></div>
      <span class="eyebrow">${aman(g.kategori || 'KOLEKSI TOKO')}</span><h2>${aman(g.judul)}</h2>
      <p>${aman(g.keterangan || '')}</p>
      <div class="detail-aksi"><a class="tombol-wa" style="margin:0;flex:1" href="${aman(tautanWa(teksWa))}" target="_blank" rel="noopener">Tanyakan via WhatsApp</a></div>`;
    $('#detail-dialog')?.showModal();
  };
  if (galeriTimer) clearInterval(galeriTimer);
  if (items.length > 1) galeriTimer = setInterval(() => { if (!jeda && !document.hidden) tampilSlide(idx + 1); }, 10000);
}

renderBannerShowcase(KOLEKSI_BAWAAN.banner);
renderPromoMini();

(() => {
  const fab = $('#cs-fab');
  const popup = $('#cs-popup');
  const tutup = $('#cs-tutup');
  const form = $('#cs-form');
  const input = $('#cs-input');
  if (!fab || !popup) return;
  const toggle = (buka) => {
    popup.hidden = !buka;
    if (buka) setTimeout(() => input?.focus(), 60);
  };
  fab.addEventListener('click', () => toggle(popup.hidden));
  tutup?.addEventListener('click', () => toggle(false));
  popup.addEventListener('click', e => {
    const q = e.target.closest('[data-cs-teks]');
    if (!q) return;
    window.open(tautanWa(q.dataset.csTeks), '_blank', 'noopener');
    toggle(false);
  });
  form?.addEventListener('submit', e => {
    e.preventDefault();
    const isi = (input?.value || '').trim();
    const teks = isi
      ? `Assalamu'alaikum Pak Kamal. ${isi}`
      : pesanUmum();
    window.open(tautanWa(teks), '_blank', 'noopener');
    if (input) input.value = '';
    toggle(false);
  });
})();

(() => {
  const slides = [...document.querySelectorAll('.hero-slide')];
  const dotsBox = $('#hero-dots');
  const wrap = $('.hero-carousel');
  if (!slides.length || !dotsBox) return;
  let idx = 0;
  let jeda = false;
  let touchX = 0;
  dotsBox.innerHTML = slides.map((_, i) => `<button type="button" class="${i === 0 ? 'aktif' : ''}" data-hdot="${i}" aria-label="Slide hero ${i + 1}"></button>`).join('');
  const dots = [...dotsBox.querySelectorAll('button')];
  const tampil = n => {
    slides[idx].classList.remove('aktif');
    dots[idx]?.classList.remove('aktif');
    idx = (n + slides.length) % slides.length;
    slides[idx].classList.add('aktif');
    dots[idx]?.classList.add('aktif');
  };
  $('#hero-prev')?.addEventListener('click', () => tampil(idx - 1));
  $('#hero-next')?.addEventListener('click', () => tampil(idx + 1));
  dotsBox.addEventListener('click', e => { const b = e.target.closest('[data-hdot]'); if (b) tampil(Number(b.dataset.hdot)); });
  wrap?.addEventListener('mouseenter', () => { jeda = true; });
  wrap?.addEventListener('mouseleave', () => { jeda = false; });
  wrap?.addEventListener('touchstart', e => { touchX = e.changedTouches[0]?.clientX || 0; jeda = true; }, { passive: true });
  wrap?.addEventListener('touchend', e => {
    const dx = (e.changedTouches[0]?.clientX || 0) - touchX;
    if (Math.abs(dx) > 40) tampil(dx < 0 ? idx + 1 : idx - 1);
    jeda = false;
  }, { passive: true });
  setInterval(() => { if (!jeda && !document.hidden) tampil(idx + 1); }, 11000);
})();

(() => {
  const nav = $('.hero-nav');
  if (!nav || $('#hero-selengkapnya')) return;
  const btn = document.createElement('button');
  btn.id = 'hero-selengkapnya';
  btn.type = 'button';
  btn.className = 'tombol-selengkapnya';
  btn.textContent = 'Selengkapnya';
  btn.hidden = true;
  btn.addEventListener('click', () => {
    const aktif = $('.hero-slide.aktif') || $('.hero-slide');
    const judul = aktif?.querySelector('h2')?.textContent || 'Informasi Toko';
    const teks = aktif?.querySelector('.hero-kiri p')?.textContent || '';
    $('#detail-isi').innerHTML = `<span class="eyebrow">INFORMASI TOKO</span><h2>${aman(judul)}</h2><p style="margin-top:10px">${aman(teks)}</p>`;
    $('#detail-dialog').showModal();
  });
  const cta = nav.querySelector('.tombol-hero');
  if (cta) cta.insertAdjacentElement('afterend', btn);
  else nav.prepend(btn);
  const cekPotong = () => {
    const p = $('.hero-slide.aktif .hero-kiri p') || $('.hero-slide .hero-kiri p');
    btn.hidden = !p || p.scrollHeight <= p.clientHeight + 6;
  };
  const slidesBox = $('.hero-slides');
  if (slidesBox) new MutationObserver(cekPotong).observe(slidesBox, { attributes: true, attributeFilter: ['class'], subtree: true });
  setTimeout(cekPotong, 80);
  window.addEventListener('resize', cekPotong);
})();

const KUNCI_PELANGGAN = 'mjw_pelanggan_v1';
function normalisasiWaPengunjung(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return /^628\d{7,13}$/.test(d) ? d : '';
}
function muatPelangganLokal() {
  try { return JSON.parse(localStorage.getItem(KUNCI_PELANGGAN) || 'null'); } catch { return null; }
}
function simpanPelangganLokal(nama, whatsapp) {
  try { localStorage.setItem(KUNCI_PELANGGAN, JSON.stringify({ nama, whatsapp })); } catch {}
}
function sinkronFormPelanggan() {
  const p = muatPelangganLokal();
  if (!p || !p.whatsapp) return;
  if ($('#titip-pelanggan-nama') && !$('#titip-pelanggan-nama').value) $('#titip-pelanggan-nama').value = p.nama || '';
  if ($('#titip-pelanggan-wa') && !$('#titip-pelanggan-wa').value) $('#titip-pelanggan-wa').value = p.whatsapp;
  if ($('#tanya-pelanggan-nama') && !$('#tanya-pelanggan-nama').value) $('#tanya-pelanggan-nama').value = p.nama || '';
  if ($('#tanya-pelanggan-wa') && !$('#tanya-pelanggan-wa').value) $('#tanya-pelanggan-wa').value = p.whatsapp;
  const sapaan = `Halo kembali, ${p.nama || 'Pelanggan'} (${p.whatsapp}) — data Anda otomatis diingat.`;
  if ($('#sapaan-member-titip')) { $('#sapaan-member-titip').textContent = sapaan; $('#sapaan-member-titip').hidden = false; }
  if ($('#sapaan-member-tanya')) { $('#sapaan-member-tanya').textContent = sapaan; $('#sapaan-member-tanya').hidden = false; }
}
async function catatInteraksiWa({ nama, whatsapp, jenis, ringkasan }) {
  const wa = normalisasiWaPengunjung(whatsapp);
  if (!wa) return { ok: false, galat: 'Format nomor WhatsApp belum valid. Contoh: 0812 3456 7890, +62812..., atau 812...' };
  const namaBersih = String(nama || '').trim() || 'Pelanggan';
  const endpoint = PINTU.replace(/\/katalog$/, '/katalog/interaksi');
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nama: namaBersih, whatsapp: wa, jenis, ringkasan })
    });
    const hasil = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, galat: hasil.galat || 'Permintaan tidak dapat diproses.' };
    simpanPelangganLokal(hasil.nama || namaBersih, hasil.whatsapp || wa);
    sinkronFormPelanggan();
    return { ok: true, nama: hasil.nama || namaBersih, whatsapp: hasil.whatsapp || wa, kembali: !!hasil.kembali };
  } catch {
    simpanPelangganLokal(namaBersih, wa);
    sinkronFormPelanggan();
    return { ok: true, nama: namaBersih, whatsapp: wa, offline: true };
  }
}

sinkronFormPelanggan();

$('#kirim-wa')?.addEventListener('click', async e => {
  e.preventDefault();
  const errBox = $('#tanya-status-member');
  if (errBox) errBox.hidden = true;
  const nama = ($('#tanya-pelanggan-nama')?.value || '').trim();
  const waInput = ($('#tanya-pelanggan-wa')?.value || '').trim();
  const ringkasan = [...dipilih.values()].map(x => `${x.barang.nama} (${x.jumlah})`).join(', ').slice(0, 120);
  const res = await catatInteraksiWa({ nama, whatsapp: waInput, jenis: 'tanya', ringkasan });
  if (!res.ok) {
    if (errBox) { errBox.textContent = res.galat; errBox.hidden = false; }
    $('#tanya-pelanggan-wa')?.focus();
    return;
  }
  const baris = [...dipilih.values()].map((x, i) => `${i + 1}. ${x.barang.nama} — ${x.jumlah} ${x.barang.satuan || 'pcs'}`).join('\n');
  const pesanWa = `Assalamu'alaikum Pak Kamal. Saya ${res.nama} (WA: ${res.whatsapp}) melihat katalog ${data.toko.nama || 'Toko Man Jadda Wajada'} dan ingin menanyakan:\n\n${baris}\n\nApakah barang tersedia dan berapa harga terbaiknya?`;
  window.open(tautanWa(pesanWa), '_blank', 'noopener');
});

$('#form-titip')?.addEventListener('submit', async e => {
  e.preventDefault();
  const namaBarang = ($('#titip-nama')?.value || '').trim();
  const jenis = $('#titip-jenis')?.value || 'Eceran / Rumah Tangga';
  const catatan = ($('#titip-catatan')?.value || '').trim();
  const namaPelanggan = ($('#titip-pelanggan-nama')?.value || '').trim();
  const waPelanggan = ($('#titip-pelanggan-wa')?.value || '').trim();
  if (!namaBarang) return;
  const res = await catatInteraksiWa({
    nama: namaPelanggan,
    whatsapp: waPelanggan,
    jenis: 'titip',
    ringkasan: `${namaBarang} (${jenis})`.slice(0, 120)
  });
  if (!res.ok) {
    if ($('#sapaan-member-titip')) {
      $('#sapaan-member-titip').textContent = res.galat;
      $('#sapaan-member-titip').hidden = false;
    }
    $('#titip-pelanggan-wa')?.focus();
    return;
  }
  const teks = `Assalamu'alaikum Pak Kamal. Saya ${res.nama} (WA: ${res.whatsapp}) ingin titip pesan / carikan barang:\n\n` +
    `• Barang: ${namaBarang}\n` +
    `• Kebutuhan: ${jenis}\n` +
    (catatan ? `• Jumlah/Catatan: ${catatan}\n` : '') +
    `\nMohon infonya jika tersedia atau bisa dicarikan di kulakan berikutnya. Terima kasih.`;
  window.open(tautanWa(teks), '_blank', 'noopener');
});
