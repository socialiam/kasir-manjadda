'use strict';

const PINTU = 'https://kasir-manjadda-api-staging.kasir-manjadda.workers.dev/katalog';
const $ = s => document.querySelector(s);
const aman = nilai => String(nilai ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
let data = { toko: {}, barang: [] };
let kategoriAktif = 'Semua';
const dipilih = new Map();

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
  const src = String(b.gambar || '');
  if (!/^https?:\/\//i.test(src) && !/^data:image\//i.test(src)) return { html: ikonBarang(b), kelas: 'tanpa-foto' };
  return { html: `<img src="${aman(src)}" alt="" loading="lazy" decoding="async">`, kelas: 'dengan-foto' };
}

function gambarKategori() {
  const semua = [...new Set(data.barang.map(kategoriBarang))].sort((a, b) => a.localeCompare(b, 'id'));
  $('#kategori').innerHTML = ['Semua', ...semua].map(k => `<button class="${k === kategoriAktif ? 'aktif' : ''}" data-kategori="${aman(k)}">${aman(k)}</button>`).join('');
}

let statusFilter = 'semua';
let halamanKatalog = 1;
let perHalamanKatalog = 24;

function gambarBarang() {
  const q = $('#cari').value.trim().toLowerCase();
  const urutanStatus = { tersedia: 0, terbatas: 1, konfirmasi: 2, habis: 3 };
  const daftar = data.barang.filter(b =>
    (kategoriAktif === 'Semua' || kategoriBarang(b) === kategoriAktif)
    && (statusFilter === 'semua' || b.statusKetersediaan === statusFilter)
    && [b.nama, b.deskripsi, b.merek, b.tipe].join(' ').toLowerCase().includes(q)
  ).sort((a, b) => (urutanStatus[a.statusKetersediaan] ?? 2) - (urutanStatus[b.statusKetersediaan] ?? 2));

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

  const ukuran = perHalamanKatalog > 0 ? perHalamanKatalog : daftar.length;
  const totalHal = Math.max(1, Math.ceil(daftar.length / ukuran));
  if (halamanKatalog > totalHal) halamanKatalog = totalHal;
  if (halamanKatalog < 1) halamanKatalog = 1;
  const mulaiIdx = (halamanKatalog - 1) * ukuran;
  const tampil = perHalamanKatalog > 0 ? daftar.slice(mulaiIdx, mulaiIdx + ukuran) : daftar;

  $('#jumlah-terlihat').textContent = `${mulaiIdx + 1}–${mulaiIdx + tampil.length} dari ${daftar.length} pilihan`;
  if (boxPag) {
    boxPag.hidden = totalHal <= 1;
    boxPag.innerHTML = totalHal > 1
      ? `<button type="button" data-khal="${halamanKatalog - 1}" ${halamanKatalog <= 1 ? 'disabled' : ''}>&larr; Sebelumnya</button>
         <span class="jumlah-terlihat">Halaman ${halamanKatalog} dari ${totalHal}</span>
         <button type="button" data-khal="${halamanKatalog + 1}" ${halamanKatalog >= totalHal ? 'disabled' : ''}>Berikutnya &rarr;</button>`
      : '';
  }

  $('#grid').innerHTML = tampil.map(b => { const foto = fotoProduk(b); return `<article class="produk">
      <div class="gambar ${foto.kelas}" data-detail="${aman(b.id)}" role="button" tabindex="0" aria-label="Lihat detail ${aman(b.nama)}">${foto.html}</div><div class="produk-isi">
      <span class="tersedia ${b.statusKetersediaan === 'habis' ? 'habis' : ''}">${b.statusKetersediaan === 'tersedia' ? 'Tersedia · konfirmasi lewat WhatsApp' : b.statusKetersediaan === 'terbatas' ? 'Stok terbatas · konfirmasi' : b.statusKetersediaan === 'habis' ? 'Sedang habis' : b.statusKetersediaan === 'konfirmasi' ? 'Perlu konfirmasi' : 'Hubungi toko untuk ketersediaan'}</span>
      <h3>${aman(b.nama)}</h3><p>${aman(b.deskripsi || [b.merek, b.tipe].filter(Boolean).join(' · ') || 'Pilihan barang rumah tangga.')}</p>
      <button data-detail="${aman(b.id)}" class="tombol-detail">Lihat detail</button>
      <button data-pilih="${aman(b.id)}" class="${dipilih.has(b.id) ? 'dipilih' : ''}">${dipilih.has(b.id) ? '✓ Dipilih untuk ditanyakan' : '+ Tanya barang ini'}</button>
      </div></article>`; }).join('');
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
  $('#daftar').innerHTML = [...dipilih.values()].map(x => `<div class="baris">
    <div><b>${aman(x.barang.nama)}</b><br><span class="eyebrow">Harga dan ketersediaan dibicarakan</span></div>
    <div class="jumlah"><button type="button" data-kurang="${aman(x.barang.id)}">−</button><b>${x.jumlah}</b><button type="button" data-tambah="${aman(x.barang.id)}">+</button></div>
    <button type="button" class="hapus" data-hapus="${aman(x.barang.id)}" aria-label="Hapus">×</button></div>`).join('');
  const baris = [...dipilih.values()].map((x, i) => `${i + 1}. ${x.barang.nama} — ${x.jumlah} ${x.barang.satuan || 'pcs'}`).join('\n');
  $('#kirim-wa').href = tautanWa(`Assalamu'alaikum Pak Kamal. Saya melihat katalog ${data.toko.nama || 'Toko Man Jadda Wajada'} dan ingin menanyakan:\n\n${baris}\n\nApakah barang tersedia dan berapa harga terbaiknya?`);
}

function bukaDetail(id) {
  const b = data.barang.find(x => x.id === id); if (!b) return;
  $('#detail-isi').innerHTML = `<div class="detail-gambar">${fotoProduk(b).html}</div>
    <span class="eyebrow">${aman(kategoriBarang(b))}</span><h2>${aman(b.nama)}</h2>
    <div class="detail-meta">${b.statusKetersediaan ? `<span>${b.statusKetersediaan === 'tersedia' ? 'Tersedia, perlu konfirmasi' : b.statusKetersediaan === 'terbatas' ? 'Stok terbatas' : b.statusKetersediaan === 'habis' ? 'Sedang habis' : 'Perlu konfirmasi'}</span>` : ''}${b.merek ? `<span>${aman(b.merek)}</span>` : ''}${b.tipe ? `<span>${aman(b.tipe)}</span>` : ''}</div>
    <p>${aman(b.deskripsi || 'Silakan tanyakan pilihan, ukuran, warna, dan harga terbaik melalui WhatsApp.')}</p>
    <div class="detail-aksi">
      <a class="tombol-wa besar" style="flex:1" href="${aman(tautanWa(`Assalamu'alaikum Pak Kamal. Saya ingin menanyakan ${b.nama}. Apakah masih tersedia dan berapa harga terbaiknya?`))}">Tanyakan lewat WhatsApp</a>
      <button type="button" class="tombol-salin" data-salin-detail="${aman(b.nama)}">Salin Info</button>
    </div>`;
  $('#detail-dialog').showModal();
}

async function mulai() {
  try {
    const jawaban = await fetch(PINTU, { headers: { Accept: 'application/json' } });
    if (!jawaban.ok) throw new Error('Katalog belum tersedia');
    data = await jawaban.json();
    document.title = `Katalog ${data.toko.nama || 'Man Jadda Wajada'}`;
    $('#nama-toko').textContent = data.toko.nama || 'Man Jadda Wajada';
    $('#nama-footer').textContent = data.toko.nama || 'Toko Man Jadda Wajada Kubu';
    $('#alamat-toko').textContent = data.toko.alamat || 'Kubu, Rokan Hilir';
    if ($('#alamat-footer')) $('#alamat-footer').textContent = data.toko.alamat || 'Jln. Jend Sudirman, Pasar Pelita Kubu, Rokan Hilir';
    $('#jam-toko').textContent = data.toko.jamBuka ? `Jam buka: ${data.toko.jamBuka}` : '';
    if ($('#jam-footer')) $('#jam-footer').textContent = data.toko.jamBuka ? `Jam buka: ${data.toko.jamBuka}` : '';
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
    gambarKategori(); gambarBarang();
  } catch (e) {
    $('#status').textContent = 'Katalog belum dapat dimuat. Silakan coba lagi atau hubungi toko melalui WhatsApp.';
  }
}

$('#cari').addEventListener('input', () => { halamanKatalog = 1; gambarBarang(); });
$('#kategori').addEventListener('click', e => { const b = e.target.closest('[data-kategori]'); if (!b) return; kategoriAktif = b.dataset.kategori; halamanKatalog = 1; gambarKategori(); gambarBarang(); });
$('#filter-status')?.addEventListener('change', e => { statusFilter = e.target.value; halamanKatalog = 1; gambarBarang(); });
$('#per-halaman-katalog')?.addEventListener('change', e => { perHalamanKatalog = Number(e.target.value); halamanKatalog = 1; gambarBarang(); });
$('#paginasi-katalog')?.addEventListener('click', e => { const b = e.target.closest('[data-khal]'); if (!b || b.disabled) return; halamanKatalog = Number(b.dataset.khal || 1); gambarBarang(); $('#etalase')?.scrollIntoView({ behavior: 'smooth' }); });
$('#header-tanya')?.addEventListener('click', () => { gambarPilihan(); $('#dialog').showModal(); });
$('#detail-isi')?.addEventListener('click', async e => {
  const b = e.target.closest('[data-salin-detail]');
  if (!b) return;
  try { await navigator.clipboard.writeText(`${b.dataset.salinDetail} - ${location.href}`); b.textContent = '✓ Tersalin'; } catch {}
});
$('#grid').addEventListener('click', e => { const b = e.target.closest('[data-pilih]'); if (!b) return; const barang = data.barang.find(x => x.id === b.dataset.pilih); if (!barang) return; dipilih.has(barang.id) ? dipilih.delete(barang.id) : dipilih.set(barang.id, { barang, jumlah: 1 }); gambarPilihan(); gambarBarang(); });
$('#grid').addEventListener('click', e => { const b = e.target.closest('[data-detail]'); if (b && !e.target.closest('[data-pilih]')) bukaDetail(b.dataset.detail); });
$('#grid').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-detail]')) { e.preventDefault(); bukaDetail(e.target.dataset.detail); } });
$('#buka-daftar').onclick = () => { gambarPilihan(); $('#dialog').showModal(); };
$('#detail-tutup').onclick = () => $('#detail-dialog').close();
$('#daftar').addEventListener('click', e => { const kurang=e.target.closest('[data-kurang]'), tambah=e.target.closest('[data-tambah]'), hapus=e.target.closest('[data-hapus]'); const id=(kurang?.dataset.kurang || tambah?.dataset.tambah || hapus?.dataset.hapus); if (!id || !dipilih.has(id)) return; const x=dipilih.get(id); if (hapus || (kurang && x.jumlah <= 1)) dipilih.delete(id); else x.jumlah += tambah ? 1 : -1; gambarPilihan(); gambarBarang(); });
mulai();

(() => {
  const slides = [...document.querySelectorAll('.galeri-slide')];
  const dotsBox = $('#galeri-dots');
  if (!slides.length || !dotsBox) return;
  let idx = 0;
  let jeda = false;
  dotsBox.innerHTML = slides.map((_, i) => `<button type="button" class="${i === 0 ? 'aktif' : ''}" data-gdot="${i}" aria-label="Slide ${i + 1}"></button>`).join('');
  const dots = [...dotsBox.querySelectorAll('button')];
  const tampilSlide = n => {
    slides[idx].classList.remove('aktif');
    dots[idx]?.classList.remove('aktif');
    idx = (n + slides.length) % slides.length;
    slides[idx].classList.add('aktif');
    dots[idx]?.classList.add('aktif');
  };
  $('#galeri-prev')?.addEventListener('click', () => tampilSlide(idx - 1));
  $('#galeri-next')?.addEventListener('click', () => tampilSlide(idx + 1));
  dotsBox.addEventListener('click', e => { const b = e.target.closest('[data-gdot]'); if (b) tampilSlide(Number(b.dataset.gdot)); });
  const wrap = $('.galeri-inspirasi');
  wrap?.addEventListener('mouseenter', () => { jeda = true; });
  wrap?.addEventListener('mouseleave', () => { jeda = false; });
  wrap?.addEventListener('click', e => {
    const btn = e.target.closest('[data-cari-galeri]');
    if (!btn) return;
    $('#cari').value = btn.dataset.cariGaleri;
    halamanKatalog = 1;
    gambarBarang();
    $('#etalase')?.scrollIntoView({ behavior: 'smooth' });
  });
  setInterval(() => { if (!jeda) tampilSlide(idx + 1); }, 5500);
})();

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
  setInterval(() => { if (!jeda) tampil(idx + 1); }, 7000);
})();

(() => {
  const pasangSelengkapnya = (wadahPemilih, teksPemilih, judulPemilih) => {
    document.querySelectorAll(wadahPemilih).forEach(slide => {
      const p = slide.querySelector(teksPemilih);
      if (!p || slide.querySelector('.tombol-selengkapnya')) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tombol-selengkapnya';
      btn.textContent = 'Selengkapnya';
      btn.addEventListener('click', () => {
        const judul = slide.querySelector(judulPemilih)?.textContent || 'Informasi Toko';
        $('#detail-isi').innerHTML = `<span class="eyebrow">INFORMASI TOKO</span><h2>${aman(judul)}</h2><p style="margin-top:10px">${aman(p.textContent)}</p>`;
        $('#detail-dialog').showModal();
      });
      p.insertAdjacentElement('afterend', btn);
    });
  };
  const segarkanTombol = () => {
    document.querySelectorAll('.hero-slide, .galeri-slide').forEach(slide => {
      const p = slide.querySelector('p');
      const btn = slide.querySelector('.tombol-selengkapnya');
      if (!p || !btn) return;
      const terpotong = p.scrollHeight > p.clientHeight + 2;
      btn.hidden = !terpotong;
    });
  };
  pasangSelengkapnya('.hero-slide', '.hero-kiri p', 'h2');
  pasangSelengkapnya('.galeri-slide', '.galeri-info p', 'h4');
  const obs = new MutationObserver(segarkanTombol);
  ['.hero-slides', '#galeri-track'].forEach(s => { const el = $(s); if (el) obs.observe(el, { attributes: true, attributeFilter: ['class'], subtree: true }); });
  setTimeout(segarkanTombol, 80);
  window.addEventListener('resize', segarkanTombol);
})();

$('#form-titip')?.addEventListener('submit', e => {
  e.preventDefault();
  const nama = ($('#titip-nama')?.value || '').trim();
  const jenis = $('#titip-jenis')?.value || 'Eceran / Rumah Tangga';
  const catatan = ($('#titip-catatan')?.value || '').trim();
  if (!nama) return;
  const teks = `Assalamu'alaikum Pak Kamal. Saya ingin titip pesan / carikan barang:\n\n` +
    `• Barang: ${nama}\n` +
    `• Kebutuhan: ${jenis}\n` +
    (catatan ? `• Jumlah/Catatan: ${catatan}\n` : '') +
    `\nMohon infonya jika tersedia atau bisa dicarikan di kulakan berikutnya. Terima kasih.`;
  window.open(tautanWa(teks), '_blank', 'noopener');
});
