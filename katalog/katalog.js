'use strict';

const PINTU = 'https://kasir-manjadda-api-staging.kasir-manjadda.workers.dev/katalog';
const $ = s => document.querySelector(s);
const aman = nilai => String(nilai ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const rupiah = nilai => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(nilai) || 0);
let data = { toko: {}, barang: [] };
let kategoriAktif = 'Semua';
const dipilih = new Map();

function nomorWa(nilai) {
  let n = String(nilai || '').replace(/\D/g, '');
  if (n.startsWith('0')) n = '62' + n.slice(1);
  return n;
}

function labelHarga(b) {
  if (b.hargaMode === 'tanya' || !(b.harga > 0)) return 'Tanyakan harga';
  return (b.hargaMode === 'mulai' ? 'Mulai ' : '') + rupiah(b.harga);
}

function tautanWa(teks) {
  const nomor = nomorWa(data.toko.whatsapp);
  return nomor ? `https://wa.me/${nomor}?text=${encodeURIComponent(teks)}` : '#';
}

function pesanUmum() {
  return `Assalamu'alaikum Pak Kamal. Saya melihat katalog ${data.toko.nama || 'Toko Man Jadda Wajada'}. Saya ingin bertanya tentang barang yang tersedia.`;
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
  $('#grid').innerHTML = daftar.map(b => `<article class="produk">
      <div class="gambar">${ikonBarang(b)}</div><div class="produk-isi">
      <span class="tersedia ${b.tersedia ? '' : 'habis'}">${b.tersedia ? 'Tersedia · pastikan lewat WhatsApp' : 'Tanyakan ketersediaan'}</span>
      <h3>${aman(b.nama)}</h3><p>${aman(b.deskripsi || [b.merek, b.tipe].filter(Boolean).join(' · ') || 'Tanyakan pilihan yang tersedia.')}</p>
      <div class="harga">${aman(labelHarga(b))}</div>
      <button data-pilih="${aman(b.id)}" class="${dipilih.has(b.id) ? 'dipilih' : ''}">${dipilih.has(b.id) ? '✓ Masuk daftar pertanyaan' : '+ Tanyakan barang ini'}</button>
      </div></article>`).join('');
}

function gambarPilihan() {
  $('#jumlah').textContent = dipilih.size;
  $('#panel').classList.toggle('muncul', dipilih.size > 0);
  $('#daftar').innerHTML = [...dipilih.values()].map(x => `<div class="baris">
    <div><b>${aman(x.barang.nama)}</b><br><span class="eyebrow">${aman(labelHarga(x.barang))}</span></div>
    <div class="jumlah"><button type="button" data-kurang="${aman(x.barang.id)}">−</button><b>${x.jumlah}</b><button type="button" data-tambah="${aman(x.barang.id)}">+</button></div>
    <button type="button" class="hapus" data-hapus="${aman(x.barang.id)}" aria-label="Hapus">×</button></div>`).join('');
  const baris = [...dipilih.values()].map((x, i) => `${i + 1}. ${x.barang.nama} — ${x.jumlah} ${x.barang.satuan || 'pcs'}`).join('\n');
  $('#kirim-wa').href = tautanWa(`Assalamu'alaikum Pak Kamal. Saya melihat katalog ${data.toko.nama || 'Toko Man Jadda Wajada'} dan ingin menanyakan:\n\n${baris}\n\nApakah barang tersedia dan berapa harga terbaiknya?`);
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
    $('#wa-atas').href = $('#wa-umum').href = tautanWa(pesanUmum());
    gambarKategori(); gambarBarang();
  } catch (e) {
    $('#status').textContent = 'Katalog belum dapat dimuat. Silakan coba lagi atau hubungi toko melalui WhatsApp.';
  }
}

$('#cari').addEventListener('input', gambarBarang);
$('#kategori').addEventListener('click', e => { const b = e.target.closest('[data-kategori]'); if (!b) return; kategoriAktif = b.dataset.kategori; gambarKategori(); gambarBarang(); });
$('#grid').addEventListener('click', e => { const b = e.target.closest('[data-pilih]'); if (!b) return; const barang = data.barang.find(x => x.id === b.dataset.pilih); if (!barang) return; dipilih.has(barang.id) ? dipilih.delete(barang.id) : dipilih.set(barang.id, { barang, jumlah: 1 }); gambarPilihan(); gambarBarang(); });
$('#buka-daftar').onclick = () => { gambarPilihan(); $('#dialog').showModal(); };
$('#daftar').addEventListener('click', e => { const kurang=e.target.closest('[data-kurang]'), tambah=e.target.closest('[data-tambah]'), hapus=e.target.closest('[data-hapus]'); const id=(kurang?.dataset.kurang || tambah?.dataset.tambah || hapus?.dataset.hapus); if (!id || !dipilih.has(id)) return; const x=dipilih.get(id); if (hapus || (kurang && x.jumlah <= 1)) dipilih.delete(id); else x.jumlah += tambah ? 1 : -1; gambarPilihan(); gambarBarang(); });
mulai();
