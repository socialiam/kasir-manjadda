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

function gambarBarang() {
  const q = $('#cari').value.trim().toLowerCase();
  const daftar = data.barang.filter(b => (kategoriAktif === 'Semua' || kategoriBarang(b) === kategoriAktif)
    && [b.nama, b.deskripsi, b.merek, b.tipe].join(' ').toLowerCase().includes(q));
  const belumAdaPajangan = data.barang.length === 0;
  $('#status').textContent = daftar.length ? `${daftar.length} barang dapat dilihat`
    : (belumAdaPajangan ? 'Etalase sedang disiapkan oleh pemilik toko.' : 'Belum ada barang yang cocok dengan pencarian Anda.');
  $('#jumlah-terlihat').textContent = daftar.length ? `${daftar.length} pilihan` : '';
  if (!daftar.length) {
    const judul = belumAdaPajangan ? 'Barang pilihan akan segera hadir' : 'Barang belum ditemukan';
    const keterangan = belumAdaPajangan
      ? 'Pemilik toko sedang memilih barang yang akan dipajang. Anda tetap dapat menanyakan kebutuhan sekarang melalui WhatsApp.'
      : 'Coba kata pencarian lain, atau tanyakan langsung kepada Bpk Kamal melalui WhatsApp.';
    $('#grid').innerHTML = `<article class="katalog-kosong">
      <div class="kosong-ikon" aria-hidden="true">${ikonBarang({ nama: 'etalase toko' })}</div>
      <div><span class="eyebrow">KATALOG PUBLIK</span><h3>${judul}</h3><p>${keterangan}</p></div>
      <a class="tombol-wa" href="${aman(tautanWa(pesanUmum()))}">Tanyakan barang lewat WhatsApp</a>
    </article>`;
    return;
  }
  $('#grid').innerHTML = daftar.map(b => { const foto = fotoProduk(b); return `<article class="produk">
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
    <a class="tombol-wa besar" href="${aman(tautanWa(`Assalamu'alaikum Pak Kamal. Saya ingin menanyakan ${b.nama}. Apakah masih tersedia dan berapa harga terbaiknya?`))}">Tanyakan lewat WhatsApp</a>`;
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
    $('#jam-toko').textContent = data.toko.jamBuka ? `Jam buka: ${data.toko.jamBuka}` : '';
    const wa = tautanWa(pesanUmum());
    $('#wa-atas').href = $('#wa-umum').href = $('#wa-footer').href = wa;
    const nomor = nomorWa(data.toko.whatsapp);
    // QR dibundel lokal agar nomor WhatsApp tidak dikirim ke layanan pihak ketiga.
    // Jika nomor toko diganti, QR disembunyikan sampai dibuat ulang dari Pengaturan.
    const qrBox = $('#qr-wa').closest('.qr-wa');
    if (nomor !== '6281371897171') qrBox.hidden = true;
    else { $('#qr-wa-link').href = `https://wa.me/${nomor}`; $('#qr-wa-teks').href = `https://wa.me/${nomor}`; }
    const alamat = data.toko.alamat || 'Pasar Pelita Kubu, Rokan Hilir';
    $('#maps-footer').href = data.toko.peta || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(alamat)}`;
    const facebook = data.toko.facebook || 'https://facebook.com/tokopecahbelahkubu/';
    $('#fb-footer').href = facebook; $('#fb-footer').hidden = false;
    gambarKategori(); gambarBarang();
  } catch (e) {
    $('#status').textContent = 'Katalog belum dapat dimuat. Silakan coba lagi atau hubungi toko melalui WhatsApp.';
  }
}

$('#cari').addEventListener('input', gambarBarang);
$('#kategori').addEventListener('click', e => { const b = e.target.closest('[data-kategori]'); if (!b) return; kategoriAktif = b.dataset.kategori; gambarKategori(); gambarBarang(); });
$('#grid').addEventListener('click', e => { const b = e.target.closest('[data-pilih]'); if (!b) return; const barang = data.barang.find(x => x.id === b.dataset.pilih); if (!barang) return; dipilih.has(barang.id) ? dipilih.delete(barang.id) : dipilih.set(barang.id, { barang, jumlah: 1 }); gambarPilihan(); gambarBarang(); });
$('#grid').addEventListener('click', e => { const b = e.target.closest('[data-detail]'); if (b && !e.target.closest('[data-pilih]')) bukaDetail(b.dataset.detail); });
$('#grid').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-detail]')) { e.preventDefault(); bukaDetail(e.target.dataset.detail); } });
$('#buka-daftar').onclick = () => { gambarPilihan(); $('#dialog').showModal(); };
$('#detail-tutup').onclick = () => $('#detail-dialog').close();
$('#daftar').addEventListener('click', e => { const kurang=e.target.closest('[data-kurang]'), tambah=e.target.closest('[data-tambah]'), hapus=e.target.closest('[data-hapus]'); const id=(kurang?.dataset.kurang || tambah?.dataset.tambah || hapus?.dataset.hapus); if (!id || !dipilih.has(id)) return; const x=dipilih.get(id); if (hapus || (kurang && x.jumlah <= 1)) dipilih.delete(id); else x.jumlah += tambah ? 1 : -1; gambarPilihan(); gambarBarang(); });
mulai();

let manfaatIndex = 0;
setInterval(() => {
  const slides = [...document.querySelectorAll('.manfaat-slide')];
  const dots = [...document.querySelectorAll('.manfaat-lacak span')];
  if (slides.length < 2) return;
  slides[manfaatIndex].classList.remove('aktif'); dots[manfaatIndex]?.classList.remove('aktif');
  manfaatIndex = (manfaatIndex + 1) % slides.length;
  slides[manfaatIndex].classList.add('aktif'); dots[manfaatIndex]?.classList.add('aktif');
}, 5000);
