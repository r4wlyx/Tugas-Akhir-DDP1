const $ = id => document.getElementById(id);
/* ================= AUTH ================= */
function switchTab(tabName) {
  const on = 'py-2.5 px-4 rounded-xl text-sm font-bold text-slate-900 bg-white shadow-sm transition-all duration-200 focus:outline-none';
  const off = 'py-2.5 px-4 rounded-xl text-sm font-semibold text-slate-500 hover:text-slate-800 transition-all duration-200 focus:outline-none';
  const isLogin = tabName === 'login';
  $('tab-login').className = isLogin ? on : off;
  $('tab-login').setAttribute('aria-selected', isLogin);
  $('tab-register').className = isLogin ? off : on;
  $('tab-register').setAttribute('aria-selected', !isLogin);
  $('auth-tabs').classList.toggle('hidden', tabName === 'reset');
  $('view-login').classList.toggle('hidden', !isLogin);
  $('view-register').classList.toggle('hidden', tabName !== 'register');
  $('view-reset').classList.toggle('hidden', tabName !== 'reset');
  $('opsi-google').classList.toggle('hidden', tabName === 'reset');
  tampilkanPesan('auth-feedback');
}

function togglePasswordVisibility(inputId, iconId) {
  const input = $(inputId), icon = $(iconId);
  if (input.type === 'password') {
    input.type = 'text';
    icon.innerHTML = `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line>`;
  } else {
    input.type = 'password';
    icon.innerHTML = `<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>`;
  }
}

const COLORS = ['#8B5CF6', '#EF4444', '#0F766E', '#2563EB', '#C026D3'];
const st = { view: 'dashboard', day: 0, people: new Set(), sel: new Set(), data: null };
let permintaan = 0;
let waktuNotifikasi;

const esc = text => text.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));
const inisial = nama => nama.split(/\s+/).slice(0, 2).map(kata => kata[0]).join('').toUpperCase();
const jam = menit => [Math.floor(menit / 60), menit % 60].map(n => String(n).padStart(2, '0')).join(':');
const rentang = (mulai, selesai) => jam(mulai) + ' - ' + jam(selesai);
const hariIni = () => (new Date().getDay() + 6) % 7;
const saya = () => st.data.anggota.find(orang => orang.id === st.data.id);

async function api(rute, data) {
  if (window.location.protocol === 'file:') {
    throw new Error('Jalankan python3 main.py untuk membuka TemuKampus.');
  }
  const opsi = data === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  };
  const response = await fetch('/api/' + rute, opsi).catch(() => {
    throw new Error('TemuKampus tidak bisa dihubungi. Pastikan main.py masih berjalan.');
  });
  const hasil = await response.json();
  if (!response.ok) {
    const error = new Error(hasil.pesan);
    error.status = response.status;
    throw error;
  }
  return hasil;
}

async function handleAuthSubmit(event, type) {
  event.preventDefault();
  const form = event.currentTarget;
  const daftar = type === 'register';
  if (!form.checkValidity()) {
    tampilkanPesan('auth-feedback', daftar
      ? 'Isi nama, email yang valid, dan kata sandi minimal 8 karakter.'
      : 'Isi email yang valid dan kata sandi.');
    form.querySelector(':invalid').focus();
    return;
  }

  const prefix = daftar ? 'reg' : 'login';
  const data = {
    email: $(prefix + '-email').value.trim(),
    password: $(prefix + '-password').value,
    ingat: !daftar && $('remember-me').checked,
  };
  if (daftar) data.nama = $('reg-name').value.trim();

  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  tampilkanPesan('auth-feedback');
  try {
    const hasil = await api(daftar ? 'daftar' : 'masuk', data);
    form.reset();
    if (hasil.perlu_konfirmasi) {
      switchTab('login');
      $('login-email').value = data.email;
      tampilkanPesan('auth-feedback', 'Cek email kampusmu dan buka tautan konfirmasi untuk masuk.', true);
      return;
    }
    await muatDashboard();
  } catch (error) {
    tampilkanPesan('auth-feedback', error.message);
  } finally {
    button.disabled = false;
  }
}

async function masukGoogle() {
  const button = $('masuk-google');
  const ingat = !$('view-login').classList.contains('hidden') && $('remember-me').checked;
  button.disabled = true;
  tampilkanPesan('auth-feedback');
  try {
    const hasil = await api('google', { ingat });
    window.location.assign(hasil.url);
  } catch (error) {
    tampilkanPesan('auth-feedback', error.message);
  } finally {
    button.disabled = false;
  }
}

function tampilkanPesan(id, pesan = '', berhasil = false) {
  const tempat = $(id);
  tempat.classList.toggle('hidden', !pesan);
  tempat.classList.toggle('text-rose-700', !berhasil);
  tempat.classList.toggle('text-emerald-700', berhasil);
  tempat.textContent = pesan;
}

function tutupNotifikasi() {
  clearTimeout(waktuNotifikasi);
  $('notifikasi').classList.remove('terlihat');
  $('notifikasi-pesan').textContent = '';
}

function beriNotifikasi(pesan) {
  clearTimeout(waktuNotifikasi);
  tampilkanPesan('app-feedback');
  $('notifikasi-pesan').textContent = pesan;
  $('notifikasi').classList.add('terlihat');
  waktuNotifikasi = setTimeout(tutupNotifikasi, 4500);
}

async function kirimReset() {
  const email = $('login-email');
  if (!email.checkValidity()) {
    tampilkanPesan('auth-feedback', 'Isi email akunmu dulu untuk meminta tautan reset.');
    email.focus();
    return;
  }
  const button = $('reset-request');
  button.disabled = true;
  tampilkanPesan('auth-feedback');
  try {
    await api('reset-sandi', { email: email.value.trim() });
    tampilkanPesan('auth-feedback', 'Kalau email terdaftar, tautan untuk membuat kata sandi baru akan dikirim.', true);
  } catch (error) {
    tampilkanPesan('auth-feedback', error.message);
  } finally {
    button.disabled = false;
  }
}

function batalReset() {
  tautanAkun.delete('access_token');
  tautanAkun.delete('refresh_token');
  $('new-password').value = '';
  switchTab('login');
}

async function simpanSandi(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.checkValidity()) {
    tampilkanPesan('auth-feedback', 'Kata sandi baru minimal 8 karakter.');
    $('new-password').focus();
    return;
  }
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  tampilkanPesan('auth-feedback');
  try {
    await api('kata-sandi-baru', {
      access_token: tautanAkun.get('access_token'),
      refresh_token: tautanAkun.get('refresh_token'),
      password: $('new-password').value,
    });
    batalReset();
    tampilkanPesan('auth-feedback', 'Kata sandi berhasil diperbarui. Masuk dengan kata sandi baru.', true);
  } catch (error) {
    tampilkanPesan('auth-feedback', error.message);
  } finally {
    button.disabled = false;
  }
}

function tampilkanLayar(layar) {
  for (const id of ['startup-screen', 'auth-screen', 'app-screen']) {
    $(id).classList.toggle('hidden', id !== layar);
  }
}

function leaveApp() {
  permintaan++;
  st.data = null;
  st.people.clear();
  st.sel.clear();
  st.view = 'dashboard';
  tugas = keadaanTugas();
  $('task-dialog').close();
  $('task-form').reset();
  for (const id of ['dash-task-list', 'task-groups', 'task-course', 'task-alert', 'next-task-title']) {
    $(id).replaceChildren();
  }
  closeBusy();
  closePicker();
  tampilkanPesan('app-feedback');
  tutupNotifikasi();
  tampilkanLayar('auth-screen');
  $('login-password').value = '';
  switchTab('login');
}

async function logout() {
  try {
    await api('keluar', {});
    leaveApp();
  } catch (error) {
    tampilkanError(error);
  }
}

function tampilkanError(error) {
  if (error.status === 401) leaveApp();
  tampilkanPesan(st.data ? 'app-feedback' : 'auth-feedback', error.message);
}

async function muatDashboard() {
  const nomor = ++permintaan;
  const data = await api('dashboard');
  if (nomor !== permintaan) return false;

  const pertama = !st.data;
  st.data = data;
  st.people = new Set(data.teman.map(item => item.teman));
  st.sel = new Set(data.teman.filter(item => item.dipilih).map(item => item.teman));
  if (pertama) {
    const nama = saya().nama;
    st.day = hariIni() < data.hari.length ? hariIni() : 0;
    $('greet').textContent = 'Halo, ' + nama.split(/\s+/)[0] + '!';
    $('side-name').textContent = nama;
    $('side-ini').textContent = inisial(nama);
    $('side-email').textContent = data.email;
    $('today').textContent = new Date().toLocaleDateString('id-ID', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    });
    try {
      tugas.pengingat = localStorage.getItem('tk_pengingat_tugas:' + data.id) !== 'off';
    } catch (error) {
      // Preferensi tetap bisa diubah untuk sesi ini.
    }
    $('task-reminders').checked = tugas.pengingat;
  }
  render();
  if (pertama) {
    tampilkanLayar('app-screen');
    aturTombolJam();
    window.scrollTo(0, 0);
    muatTugas();
  }
  return true;
}

function render() {
  document.querySelectorAll('.nav-btn').forEach(button => {
    const aktif = button.dataset.nav === st.view;
    button.className = 'nav-btn flex items-center gap-3 px-4 py-3 rounded-xl text-sm md:text-base font-bold whitespace-nowrap transition-colors ' +
      (aktif ? 'bg-violet-100 text-violet-600' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100');
    if (aktif) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  const dashboardAktif = st.view === 'dashboard';
  $('stats').classList.toggle('hidden', !dashboardAktif);
  $('finder-wrap').classList.toggle('hidden', !dashboardAktif && st.view !== 'finder');
  $('finder-wrap').classList.toggle('xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]', dashboardAktif);
  $('dash-reminder').classList.toggle('hidden', !dashboardAktif);
  $('tasks-view').classList.toggle('hidden', st.view !== 'tasks');
  $('mine').classList.toggle('hidden', st.view !== 'mine');
  renderTugas();
  if (st.view === 'tasks') return;
  if (st.view === 'mine') {
    renderMine();
    return;
  }
  renderStats();
  renderTabs();
  renderChips();
  renderGrid();
  renderHasilJadwal();
  renderLocked();
  if (!$('people-panel').classList.contains('hidden')) renderPicker();
}

function renderStats() {
  const orang = saya();
  const kegiatan = orang.kegiatan.filter(item => item.hari === st.data.hari[hariIni()]);
  const jumlah = new Set(kegiatan.map(item => item.nama)).size;
  const akhir = Math.max(0, ...kegiatan.map(item => item.selesai));
  const tutup = st.data.slot[st.data.slot.length - 1][1];
  $('st1').textContent = jumlah + ' Kegiatan';
  $('st1b').textContent = !orang.sudah_isi ? 'Jadwal belum disimpan' :
    akhir === 0 ? 'Kosong sepanjang hari' : akhir < tutup ? 'Kosong mulai pukul ' + jam(akhir) : '';
  $('st2').textContent = st.data.pesan ? '—' : st.data.cocok.length + ' Slot Cocok';
}

function renderTabs() {
  $('tabs').innerHTML = st.data.hari.map((hari, i) =>
    `<button type="button" role="tab" aria-selected="${i === st.day}" tabindex="${i === st.day ? 0 : -1}" onclick="pilihHari(${i})" class="shrink-0 px-4 sm:px-5 py-1.5 rounded-full text-xs font-bold ${i === st.day ? 'bg-white shadow text-slate-900' : 'text-slate-600 hover:text-violet-700 hover:bg-violet-50'}">${hari}</button>`
  ).join('');
}

function pilihHari(i) {
  if (st.day !== i) tutupNotifikasi();
  st.day = i;
  renderTabs();
  renderGrid();
  renderHasilJadwal();
  $('tabs').children[i].focus({ preventScroll: true });
}

function renderChips() {
  const chip = (orang, i) => {
    const sendiri = orang.id === st.data.id;
    const dipilih = sendiri || st.sel.has(orang.id);
    const nama = esc(orang.nama) + (sendiri ? ' (Kamu)' : '');
    return `<div class="flex items-center rounded-full border bg-white ${dipilih ? 'border-violet-300' : 'border-slate-300'}">
      <button type="button" ${sendiri ? 'disabled' : ''} onclick="toggleMember(${i}, this)" aria-pressed="${dipilih}" class="flex items-center gap-2 px-2 py-1 rounded-full text-xs font-bold enabled:hover:bg-violet-50 ${dipilih ? '' : 'text-slate-600'}">
        <span class="w-5 h-5 rounded-full flex items-center justify-center text-white ${dipilih ? 'bg-violet-500' : 'bg-slate-300'}">✓</span>${nama}</button>
      ${sendiri ? '' : `<button type="button" onclick="removePerson(${i}, this)" aria-label="Hapus ${nama} dari perbandingan" class="px-2.5 rounded-full text-slate-500 hover:bg-red-50 hover:text-red-700 text-base">&times;</button>`}
    </div>`;
  };
  $('chips').innerHTML = st.data.anggota.map((orang, i) =>
    orang.id === st.data.id || st.people.has(orang.id) ? chip(orang, i) : ''
  ).join('') + '<button id="people-trigger" onclick="openPicker()" aria-controls="people-panel" aria-expanded="' +
    !$('people-panel').classList.contains('hidden') + '" class="px-3 py-1 rounded-full border border-dashed border-violet-400 text-violet-700 text-xs font-bold hover:bg-violet-50">+ Tambah teman</button>';
}

async function ubahTeman(aksi, teman, button, dipilih) {
  button.disabled = true;
  tutupNotifikasi();
  try {
    await api('teman', { aksi, teman, dipilih });
    if (!await muatDashboard()) return;
    if (!st.data.pesan) {
      const hari = st.data.hari[st.day];
      const jumlah = st.data.cocok.filter(slot => slot.hari === hari).length;
      beriNotifikasi(jumlah ? `${jumlah} slot kosong bersama pada ${hari}.` : `Belum ada slot kosong bersama pada ${hari}.`);
    } else if (aksi === 'tambah') {
      beriNotifikasi('Teman ditambahkan ke perbandingan.');
    } else if (aksi === 'hapus') {
      beriNotifikasi('Teman dihapus dari perbandingan.');
    }
  } catch (error) {
    tampilkanError(error);
  } finally {
    button.disabled = false;
  }
}

function toggleMember(i, button) {
  const teman = st.data.anggota[i].id;
  ubahTeman('pilih', teman, button, !st.sel.has(teman));
}

function removePerson(i, button) {
  ubahTeman('hapus', st.data.anggota[i].id, button);
}

function addPerson(i, button) {
  ubahTeman('tambah', st.data.anggota[i].id, button);
}

function openPicker() {
  const panel = $('people-panel');
  if (!panel.classList.contains('hidden')) {
    closePicker();
    return;
  }
  panel.classList.remove('hidden');
  $('people-trigger').setAttribute('aria-expanded', 'true');
  $('p-search').value = '';
  $('p-search').focus();
  renderPicker();
  muatDashboard().catch(tampilkanError);
}

function closePicker() {
  const panel = $('people-panel');
  if (panel.classList.contains('hidden')) return;
  panel.classList.add('hidden');
  $('people-trigger').setAttribute('aria-expanded', 'false');
  $('people-trigger').focus();
}

function renderPicker() {
  const cari = $('p-search').value.trim().toLowerCase();
  const daftar = st.data.anggota.map((orang, i) => {
    if (orang.id === st.data.id || !orang.nama.toLowerCase().includes(cari)) return '';
    const ditambah = st.people.has(orang.id);
    return `<li class="flex items-center gap-3 py-2.5">
      <span class="w-10 h-10 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0" style="background:${COLORS[i % COLORS.length]}">${esc(inisial(orang.nama))}</span>
      <p class="min-w-0 flex-1 text-sm font-bold truncate">${esc(orang.nama)}</p>
      ${ditambah ? `<button onclick="removePerson(${i}, this)" aria-label="Hapus ${esc(orang.nama)} dari perbandingan" class="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-700 text-xs font-bold hover:bg-red-100 hover:text-red-600">Ditambahkan</button>`
        : `<button onclick="addPerson(${i}, this)" class="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold">Tambah</button>`}
    </li>`;
  }).join('');
  $('p-list').innerHTML = daftar || '<li class="py-8 text-center text-sm text-slate-500">Tidak ada mahasiswa dengan nama itu.</li>';
}

function pill(teks, warna) {
  return `<span title="${esc(teks)}" class="block text-center text-xs font-bold rounded-full px-2 py-1.5 border truncate ${warna}">${esc(teks)}</span>`;
}

function renderGrid() {
  const { hari, slot, anggota, cocok, alternatif, pesan, id } = st.data;
  const hariAktif = hari[st.day];
  const cocokHariIni = new Set(cocok.filter(item => item.hari === hariAktif).map(item => item.mulai));
  const bentrokHariIni = new Map(alternatif.filter(item => item.hari === hariAktif)
    .map(item => [item.mulai, item.bentrok.length]));
  const header = slot.map(([mulai, selesai]) =>
    `<th scope="col" class="text-slate-600">${rentang(mulai, selesai)}</th>`
  ).join('');
  let isi = '';

  for (const orang of anggota) {
    if (orang.id !== id && !st.sel.has(orang.id)) continue;
    const nama = orang.nama + (orang.id === id ? ' (Kamu)' : '');
    isi += `<tr><th scope="row" class="jadwal-nama font-bold"><span>${esc(nama)}</span></th>`;
    for (const [mulai, selesai] of slot) {
      const bentrok = orang.kegiatan.filter(item =>
        item.hari === hariAktif && mulai < item.selesai && selesai > item.mulai
      );
      let status;
      if (!orang.sudah_isi) status = pill('Belum diisi', 'bg-slate-100 border-slate-300 text-slate-600');
      else if (bentrok.length) status = pill(bentrok.map(item => item.nama || 'Sibuk').join(', '), 'bg-red-100 border-red-200 text-red-700');
      else status = pill('✓ Kosong', 'bg-emerald-100 border-emerald-200 text-emerald-700');
      isi += `<td>${status}</td>`;
    }
    isi += '</tr>';
  }

  let irisan = '';
  if (!pesan) {
    const hasil = slot.map(([mulai]) => {
      let status;
      if (cocokHariIni.has(mulai)) {
        status = pill('★ Cocok', 'bg-green-700 border-green-700 text-white');
      } else if (bentrokHariIni.has(mulai)) {
        status = pill(`${bentrokHariIni.get(mulai)} Bentrok`, 'bg-amber-50 border-amber-300 text-amber-800');
      } else {
        status = pill('Bentrok', 'bg-slate-100 border-slate-300 text-slate-600');
      }
      return `<td>${status}</td>`;
    }).join('');
    irisan = `<tfoot class="bg-slate-50"><tr><th scope="row" class="jadwal-nama"><span>Hasil Irisan</span></th>${hasil}</tr></tfoot>`;
  }
  $('grid').innerHTML = `<thead class="bg-slate-50"><tr><th scope="col" class="jadwal-nama"><span>Anggota</span></th>${header}</tr></thead><tbody>${isi}</tbody>${irisan}`;
  aturTombolJam();
}

function aturTombolJam() {
  const area = $('time-scroll');
  $('jam-sebelumnya').disabled = area.scrollLeft <= 1;
  $('jam-berikutnya').disabled = area.scrollLeft + area.clientWidth >= area.scrollWidth - 1;
}

function geserJam(arah) {
  const area = $('time-scroll');
  const header = $('grid').querySelectorAll('thead th');
  const lebarSlot = header[1].offsetWidth;
  const jumlahSlot = Math.max(1, Math.floor((area.clientWidth - header[0].offsetWidth) / lebarSlot));
  const posisi = Math.round(area.scrollLeft / lebarSlot) + arah * jumlahSlot;
  area.scrollTo({ left: posisi * lebarSlot });
}

function renderDaftarSlot(judul, daftar, warna, terkunci) {
  const isi = daftar.map(slot => {
    const waktu = rentang(slot.mulai, slot.selesai) + ' WIB';
    let detail;
    if (slot.bentrok.length) {
      detail = `<p class="w-full break-words text-sm text-slate-700">Bentrok: ${esc(slot.bentrok.join(', '))}</p>`;
    } else if (terkunci.has(slot.mulai)) {
      detail = '<span class="rounded-lg bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-800">Terkunci</span>';
    } else {
      detail = `<button type="button" onclick="lockSlot(${slot.mulai}, this)" aria-label="Kunci jadwal temu ${waktu}" class="rounded-lg bg-green-700 px-3 py-1.5 text-sm font-bold text-white hover:bg-green-800">Kunci</button>`;
    }
    return `<li class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5">
      <span class="whitespace-nowrap text-sm font-bold text-slate-900">${waktu}</span>${detail}</li>`;
  }).join('');

  return `<section class="rounded-xl border p-4 ${warna}">
    <h4 class="text-sm font-extrabold">${judul} <span class="font-semibold">(${daftar.length})</span></h4>
    ${isi ? `<ul class="mt-2 divide-y divide-slate-200">${isi}</ul>`
      : '<p class="mt-2 text-sm text-slate-600">Tidak ada slot.</p>'}
  </section>`;
}

function renderHasilJadwal() {
  const { hari, cocok, alternatif, pesan, id, jadwal_temu } = st.data;
  const hariAktif = hari[st.day];
  const bagian = $('hasil-jadwal');
  if (pesan) {
    bagian.innerHTML = `<p class="rounded-xl border border-violet-300 bg-violet-50 p-4 font-extrabold text-violet-700">${esc(pesan)}</p>`;
    return;
  }
  const pilihan = new Set([id, ...st.sel]);
  const terkunci = new Set(jadwal_temu.filter(item => item.hari === hariAktif
    && item.id_anggota.length === pilihan.size
    && item.id_anggota.every(idAnggota => pilihan.has(idAnggota))).map(item => item.mulai));
  const semuaBisa = cocok.filter(item => item.hari === hariAktif);
  const cadangan = alternatif.filter(item => item.hari === hariAktif);
  bagian.innerHTML = `<h3 class="mb-3 text-lg font-extrabold">Pilihan jadwal temu · ${hariAktif}</h3>
    <div class="grid items-start gap-3 xl:grid-cols-3">
      ${renderDaftarSlot('Semua kosong', semuaBisa, 'border-emerald-200 bg-emerald-50 text-emerald-800', terkunci)}
      ${renderDaftarSlot('1 orang bentrok', cadangan.filter(item => item.bentrok.length === 1), 'border-amber-200 bg-amber-50 text-amber-900', terkunci)}
      ${renderDaftarSlot('2 orang bentrok', cadangan.filter(item => item.bentrok.length === 2), 'border-orange-200 bg-orange-50 text-orange-900', terkunci)}
    </div>`;
}

async function lockSlot(mulai, button) {
  button.disabled = true;
  try {
    const hari = st.data.hari[st.day];
    await api('temu', { hari, mulai });
    await muatDashboard();
    beriNotifikasi(`Jadwal temu ${hari}, ${jam(mulai)} WIB terkunci.`);
  } catch (error) {
    tampilkanError(error);
  } finally {
    button.disabled = false;
  }
}

function renderLocked() {
  const { anggota, jadwal_temu } = st.data;
  const nama = new Map(anggota.map(orang => [orang.id, orang.nama]));
  $('lockedBox').classList.toggle('hidden', !jadwal_temu.length);
  $('lockedList').innerHTML = jadwal_temu.map(item =>
    `<li class="flex flex-wrap gap-x-3 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2"><b>${item.hari}, ${rentang(item.mulai, item.selesai)} WIB</b><span class="text-slate-600">${esc(item.id_anggota.map(id => nama.get(id) || '').filter(Boolean).join(', '))}</span></li>`
  ).join('');
}

function renderMine() {
  const orang = saya();
  $('save-empty').classList.toggle('hidden', orang.sudah_isi);
  $('mineGrid').innerHTML = st.data.hari.map(hari => {
    const kegiatan = orang.kegiatan.map((item, i) => ({ ...item, i }))
      .filter(item => item.hari === hari).sort((a, b) => a.mulai - b.mulai);
    const isi = kegiatan.map(item => `<div class="flex items-center justify-between gap-1 rounded-xl bg-red-100 text-red-700 text-sm font-bold p-3">
      <div><span class="block text-xs">${rentang(item.mulai, item.selesai)}</span>${esc(item.nama || 'Sibuk')}</div>
      <button onclick="delBusy(${item.i})" aria-label="Hapus ${esc(item.nama || 'kegiatan')}" class="text-red-500 hover:text-red-800 text-lg">&times;</button></div>`).join('');
    const kosong = orang.sudah_isi ? '✓ Kosong' : 'Belum diisi';
    return `<div class="space-y-2"><div class="text-center font-bold text-slate-500 text-sm">${hari}</div>${isi || pill(kosong, 'bg-slate-50 border-slate-200 text-slate-600')}</div>`;
  }).join('');
}

async function ubahKegiatan(aksi, kegiatan) {
  await api('kegiatan', { aksi, kegiatan });
  await muatDashboard();
}

async function delBusy(i) {
  try {
    await api('kegiatan', { aksi: 'hapus', id_kegiatan: saya().kegiatan[i].id });
    await muatDashboard();
    beriNotifikasi('Kesibukan dihapus.');
  } catch (error) {
    tampilkanError(error);
  }
}

async function simpanJadwalKosong() {
  try {
    await ubahKegiatan('simpan');
    beriNotifikasi('Jadwal kosong disimpan.');
  } catch (error) {
    tampilkanError(error);
  }
}

function openBusy() {
  if (!$('busy-panel').classList.contains('hidden')) {
    closeBusy();
    return;
  }
  const { hari, slot } = st.data;
  const buka = jam(slot[0][0]);
  const tutup = jam(slot[slot.length - 1][1]);
  $('b-day').innerHTML = hari.map(nama => `<option>${nama}</option>`).join('');
  $('b-day').value = hari[st.day];
  for (const id of ['b-start', 'b-end']) {
    $(id).min = buka;
    $(id).max = tutup;
  }
  $('b-start').value = buka;
  $('b-end').value = jam(slot[0][1]);
  $('b-label').value = '';
  tampilkanPesan('app-feedback');
  tampilkanPesan('busy-feedback');
  $('busy-panel').classList.remove('hidden');
  $('busy-trigger').setAttribute('aria-expanded', 'true');
  $('b-label').focus();
}

function closeBusy() {
  const panel = $('busy-panel');
  if (panel.classList.contains('hidden')) return;
  panel.classList.add('hidden');
  $('busy-trigger').setAttribute('aria-expanded', 'false');
  $('busy-trigger').focus();
}

async function saveBusy(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.checkValidity()) {
    tampilkanPesan('busy-feedback', 'Isi hari, nama kegiatan, dan jam antara 08.00 dan 17.00.');
    form.querySelector(':invalid').focus();
    return;
  }
  const menit = waktu => {
    const [jam, menit] = waktu.split(':').map(Number);
    return jam * 60 + menit;
  };
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  tampilkanPesan('busy-feedback');
  try {
    await ubahKegiatan('tambah', {
      hari: $('b-day').value,
      mulai: menit($('b-start').value),
      selesai: menit($('b-end').value),
      nama: $('b-label').value.trim(),
    });
    closeBusy();
    beriNotifikasi('Kesibukan disimpan.');
  } catch (error) {
    if (error.status === 401) tampilkanError(error);
    else tampilkanPesan('busy-feedback', error.message);
  } finally {
    button.disabled = false;
  }
}

/* ================= REMINDER TUGAS ================= */
const HARI_MS = 24 * 60 * 60 * 1000;
const OFFSET_WIB = 7 * 60 * 60 * 1000;
const FORMAT_DEADLINE = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta',
});
const STATUS_TUGAS = {
  mendesak: { nama: 'Mendesak', warna: 'bg-rose-100 text-rose-800' },
  minggu: { nama: 'Minggu Ini', warna: 'bg-amber-100 text-amber-900' },
  mendatang: { nama: 'Mendatang', warna: 'bg-violet-100 text-violet-800' },
  selesai: { nama: 'Selesai', warna: 'bg-emerald-100 text-emerald-800' },
};

function keadaanTugas() {
  return {
    daftar: null, galat: '', filter: 'semua', kuliah: '', pengingat: true,
    permintaan: 0, disimpan: new Set(), draf: null
  };
}

let tugas = keadaanTugas();

async function muatTugas() {
  const keadaan = tugas;
  const nomor = ++keadaan.permintaan;
  try {
    const hasil = await api('tugas');
    if (keadaan !== tugas || nomor !== keadaan.permintaan) return;
    keadaan.daftar = hasil.tugas;
    keadaan.galat = '';
  } catch (error) {
    if (keadaan !== tugas || nomor !== keadaan.permintaan) return;
    if (error.status === 401) {
      tampilkanError(error);
      return;
    }
    keadaan.galat = error.message;
  }
  renderTugas();
}

function statusTugas(daftar, sekarang) {
  const hariWib = new Date(sekarang + OFFSET_WIB).getUTCDay();
  const tengahMalamWib = Math.floor((sekarang + OFFSET_WIB) / HARI_MS) * HARI_MS - OFFSET_WIB;
  const awalMinggu = tengahMalamWib - (hariWib + 6) % 7 * HARI_MS;
  return daftar.map(item => {
    const deadline = Date.parse(item.deadline);
    const mingguIni = deadline >= awalMinggu && deadline < awalMinggu + 7 * HARI_MS;
    let status = 'mendatang';
    if (item.selesai) status = 'selesai';
    else if (deadline - sekarang <= HARI_MS) status = 'mendesak';
    else if (mingguIni) status = 'minggu';
    return { ...item, status, mingguIni, terlambat: deadline < sekarang };
  });
}

function teksDeadline(item) {
  return FORMAT_DEADLINE.format(new Date(item.deadline)) + ' WIB';
}

function barisTugas(item, ringkas = false) {
  const info = STATUS_TUGAS[item.status];
  const label = item.terlambat && !item.selesai ? 'Lewat deadline' : info.nama;
  const selesai = item.selesai ? 'Batalkan selesai' : 'Tandai selesai';
  const id = esc(item.id);
  const judul = esc(item.judul);
  const disimpan = tugas.disimpan.has(item.id) ? 'disabled' : '';
  return `<li class="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
    <button type="button" data-tugas="${id}" data-aksi="status" ${disimpan}
      aria-label="${selesai} ${judul}" class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 text-sm font-bold
      ${item.selesai ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-400 bg-white hover:border-violet-700'}">
      ${item.selesai ? '<span aria-hidden="true">✓</span>' : ''}
    </button>
    <div class="min-w-0 flex-1">
      <p class="break-words text-sm font-bold ${item.selesai ? 'text-slate-600 line-through' : ''}">${judul}</p>
      <p class="break-words text-xs text-slate-600">${esc(item.mata_kuliah)}</p>
      <div class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span class="rounded-full px-2 py-0.5 font-bold ${info.warna}">${label}</span>
        <time class="text-slate-600" datetime="${esc(item.deadline)}">${teksDeadline(item)}</time>
      </div>
    </div>
    ${ringkas ? '' : `<button type="button" data-tugas="${id}" data-aksi="hapus" ${disimpan}
      aria-label="Hapus ${judul}" class="h-8 w-8 shrink-0 rounded-lg text-xl text-slate-600 hover:bg-rose-100 hover:text-rose-800">&times;</button>`}
  </li>`;
}

function renderTugas() {
  if (!st.data) return;
  const daftar = statusTugas(tugas.daftar ?? [], Date.now());
  const aktif = daftar.filter(item => !item.selesai);
  const mendesak = aktif.filter(item => item.status === 'mendesak');
  const minggu = aktif.filter(item => item.mingguIni);
  const selesai = daftar.length - aktif.length;
  const pesanMuat = tugas.galat || (tugas.daftar === null ? 'Memuat tugas…' : '');

  const pesan = tugas.pengingat && mendesak.length
    ? `${mendesak.length} tugas perlu segera dikerjakan. Cek deadline di Reminder Tugas.` : '';
  const peringatan = $('task-alert');
  if (peringatan.textContent !== pesan) peringatan.textContent = pesan;
  peringatan.classList.toggle('hidden', !pesan);

  const terfokus = document.activeElement;
  if (st.view === 'dashboard') {
    const berikut = aktif.find(item => !item.terlambat) ?? aktif[0];
    $('next-task-deadline').textContent = berikut ? teksDeadline(berikut) : '—';
    $('next-task-title').textContent = berikut?.judul ?? (pesanMuat ? '' : 'Tidak ada deadline aktif');
    $('dash-tasks-message').textContent = pesanMuat || (aktif.length ? '' : 'Belum ada tugas aktif.');
    $('dash-task-list').innerHTML = aktif.slice(0, 4).map(item => barisTugas(item, true)).join('');
  }

  if (st.view === 'tasks') {
    $('task-stat-urgent').textContent = tugas.daftar === null ? '—' : mendesak.length;
    $('task-stat-week').textContent = tugas.daftar === null ? '—' : minggu.length;
    $('task-stat-done').textContent = tugas.daftar === null ? '—' : selesai;
    const kuliah = [...new Set(daftar.map(item => item.mata_kuliah))].sort((a, b) => a.localeCompare(b, 'id'));
    if (!kuliah.includes(tugas.kuliah)) tugas.kuliah = '';
    $('task-course').replaceChildren(new Option('Semua mata kuliah', ''),
      ...kuliah.map(nama => new Option(nama, nama)));
    $('task-course').value = tugas.kuliah;
    $('task-filters').querySelectorAll('button').forEach(button => {
      button.setAttribute('aria-pressed', button.dataset.filter === tugas.filter);
    });

    const terlihat = daftar.filter(item => {
      if (tugas.kuliah && item.mata_kuliah !== tugas.kuliah) return false;
      if (tugas.filter === 'semua') return true;
      if (tugas.filter === 'minggu') return !item.selesai && item.mingguIni;
      return item.status === tugas.filter;
    });
    $('task-groups').innerHTML = Object.entries(STATUS_TUGAS).map(([status, info]) => {
      const isi = terlihat.filter(item => item.status === status);
      if (!isi.length) return '';
      return `<section class="space-y-2"><h3 class="text-sm font-extrabold">${info.nama}</h3>
        <ul class="space-y-2">${isi.map(item => barisTugas(item)).join('')}</ul></section>`;
    }).join('');
    $('tasks-message').textContent = pesanMuat || (terlihat.length ? '' :
      daftar.length ? 'Tidak ada tugas pada filter ini.' : 'Belum ada tugas. Klik Tugas Baru untuk menambahkan.');
    $('tasks-retry').classList.toggle('hidden', !tugas.galat);
  }
  if (terfokus?.dataset.tugas && !terfokus.isConnected) {
    const daftarAktif = $(st.view === 'tasks' ? 'task-groups' : 'dash-task-list');
    const kontrol = daftarAktif.querySelector(`[data-tugas="${CSS.escape(terfokus.dataset.tugas)}"][data-aksi="${terfokus.dataset.aksi}"]`);
    kontrol?.focus({ preventScroll: true });
  }
}

function bukaFormTugas() {
  $('task-form').reset();
  tampilkanPesan('task-form-feedback');
  $('task-dialog').showModal();
}

async function simpanTugas(event) {
  event.preventDefault();
  const keadaan = tugas;
  const form = event.currentTarget;
  const submit = form.querySelector('[type="submit"]');
  const batal = form.querySelector('[type="button"]');
  const data = Object.fromEntries(new FormData(form));
  const isi = JSON.stringify(data);
  if (keadaan.draf?.isi !== isi) keadaan.draf = { isi, id: crypto.randomUUID() };
  submit.disabled = batal.disabled = true;
  tampilkanPesan('task-form-feedback');
  try {
    await api('tugas', { aksi: 'tambah', id: keadaan.draf.id, ...data });
    if (keadaan !== tugas) return;
    keadaan.draf = null;
    keadaan.filter = 'semua';
    keadaan.kuliah = '';
    $('task-dialog').close();
    beriNotifikasi('Tugas disimpan.');
    await muatTugas();
  } catch (error) {
    if (keadaan !== tugas) return;
    if (error.status === 401) tampilkanError(error);
    else tampilkanPesan('task-form-feedback', error.message);
  } finally {
    submit.disabled = batal.disabled = false;
  }
}

async function klikAksiTugas(event) {
  const button = event.target.closest('[data-tugas]');
  if (!button) return;
  const keadaan = tugas;
  const item = keadaan.daftar.find(item => item.id === button.dataset.tugas);
  if (!item || keadaan.disimpan.has(item.id)) return;
  const aksi = button.dataset.aksi;
  if (aksi === 'hapus' && !window.confirm(`Hapus tugas "${item.judul}"?`)) return;
  const selesai = !item.selesai;
  keadaan.disimpan.add(item.id);
  button.disabled = true;
  try {
    await api('tugas', { aksi, id: item.id, selesai });
    if (keadaan !== tugas) return;
    beriNotifikasi(aksi === 'hapus' ? 'Tugas dihapus.' :
      selesai ? 'Tugas ditandai selesai.' : 'Tugas dikembalikan ke daftar aktif.');
    await muatTugas();
  } catch (error) {
    if (keadaan === tugas) tampilkanError(error);
  } finally {
    keadaan.disimpan.delete(item.id);
    if (keadaan === tugas) renderTugas();
  }
}

$('task-dialog').addEventListener('cancel', event => {
  if ($('task-form').querySelector('[type="submit"]').disabled) event.preventDefault();
});
$('dash-task-list').addEventListener('click', klikAksiTugas);
$('task-groups').addEventListener('click', klikAksiTugas);
$('task-filters').addEventListener('click', event => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  tugas.filter = button.dataset.filter;
  renderTugas();
});
$('task-course').addEventListener('change', event => {
  tugas.kuliah = event.target.value;
  renderTugas();
});
$('task-reminders').addEventListener('change', event => {
  tugas.pengingat = event.target.checked;
  try {
    localStorage.setItem('tk_pengingat_tugas:' + st.data.id, tugas.pengingat ? 'on' : 'off');
  } catch (error) {
    // Preferensi tetap bisa diubah untuk sesi ini.
  }
  renderTugas();
});
window.setInterval(renderTugas, 60_000);

$('people-panel').addEventListener('keydown', event => {
  if (event.key === 'Escape') closePicker();
});
$('busy-panel').addEventListener('keydown', event => {
  if (event.key === 'Escape') closeBusy();
});
$('time-scroll').addEventListener('scroll', aturTombolJam);
window.addEventListener('resize', aturTombolJam);
$('tabs').addEventListener('keydown', event => {
  const banyakHari = st.data.hari.length;
  const tujuan = {
    ArrowRight: (st.day + 1) % banyakHari,
    ArrowLeft: (st.day + banyakHari - 1) % banyakHari,
    Home: 0,
    End: banyakHari - 1,
  };
  if (tujuan[event.key] === undefined) return;
  event.preventDefault();
  pilihHari(tujuan[event.key]);
});
document.querySelectorAll('[data-nav]').forEach(button => {
  button.onclick = () => {
    st.view = button.dataset.nav;
    render();
    if (st.view === 'dashboard' || st.view === 'tasks') muatTugas();
    if (st.view !== 'tasks') muatDashboard().catch(tampilkanError);
  };
});
window.addEventListener('focus', () => {
  if (!st.data) return;
  muatDashboard().catch(tampilkanError);
  muatTugas();
});
async function mulaiAplikasi() {
  if (kodeLama) {
    tampilkanLayar('auth-screen');
    tampilkanPesan('auth-feedback', 'Tautan ini berasal dari versi lama. Coba masuk, atau gunakan Lupa kata sandi.');
    return;
  }
  if (tautanAkun.has('error_code')) {
    tampilkanLayar('auth-screen');
    tampilkanPesan('auth-feedback', 'Tautan email sudah dipakai atau kedaluwarsa. Coba masuk, atau minta tautan reset baru.');
    return;
  }
  const access_token = tautanAkun.get('access_token');
  const refresh_token = tautanAkun.get('refresh_token');
  if (access_token && refresh_token) {
    if (tautanAkun.get('type') === 'recovery') {
      tampilkanLayar('auth-screen');
      switchTab('reset');
      $('new-password').focus();
      return;
    }
    if (tautanAkun.get('type') === 'signup') {
      try {
        await api('konfirmasi', { access_token, refresh_token });
      } finally {
        tautanAkun.delete('access_token');
        tautanAkun.delete('refresh_token');
      }
    }
  }
  await muatDashboard();
}
mulaiAplikasi().catch(error => {
  tampilkanLayar('auth-screen');
  const pesanGoogle = new Map([
    ['batal', 'Login Google dibatalkan. Kamu bisa coba lagi.'],
    ['gagal', 'Login Google gagal. Coba lagi atau masuk dengan email.'],
    ['kedaluwarsa', 'Sesi login Google sudah kedaluwarsa. Klik Lanjutkan dengan Google lagi.'],
  ]);
  const pesan = error.status === 401 ? pesanGoogle.get(statusGoogle) : error.message;
  tampilkanPesan('auth-feedback', pesan);
});
