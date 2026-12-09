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
    $('view-login').classList.toggle('hidden', !isLogin);
    $('view-register').classList.toggle('hidden', isLogin);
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

function handleAuthSubmit(event, type) {
    event.preventDefault();
    if (type === 'login') {
        const email = $('login-email').value.trim();
        const password = $('login-password').value.trim();
        if (!email || !password) {
            return showModal('Data Belum Lengkap', 'Silakan masukkan Email Kampus (atau NPM) dan Kata Sandi Anda terlebih dahulu.', 'error');
        }
        // Nama sementara diambil dari bagian depan email/NPM
        const nama = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
        enterApp(nama, $('remember-me').checked);
    } else {
        const name = $('reg-name').value.trim();
        const email = $('reg-email').value.trim();
        const password = $('reg-password').value.trim();
        if (!name || !email || !password) {
            return showModal('Data Belum Lengkap', 'Harap isi Nama Lengkap, Email Kampus, dan Kata Sandi untuk membuat akun.', 'error');
        }
        if (password.length < 8) {
            return showModal('Kata Sandi Terlalu Pendek', 'Gunakan minimal 8 karakter kata sandi demi keamanan akun kampus Anda.', 'error');
        }
        enterApp(name, true);
    }
}

function handleSocialLogin(provider) {
    showModal(`Menghubungkan ke ${provider}`, `Sedang mengarahkan ke portal autentikasi resmi ${provider} untuk sinkronisasi otomatis jadwal kuliah Anda...`, 'info');
    if (provider === 'SSO UI') {
        window.location.href = "/api/login";
    }
}

function showModal(title, message, status = 'success') {
    const ic = $('modal-icon-container');
    $('modal-title').textContent = title;
    $('modal-message').textContent = message;
    const base = 'w-12 h-12 rounded-xl flex items-center justify-center mb-4 ';
    if (status === 'error') {
        ic.className = base + 'bg-rose-100 text-rose-600';
        ic.innerHTML = `<svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
    } else if (status === 'info') {
        ic.className = base + 'bg-amber-100 text-amber-600';
        ic.innerHTML = `<svg class="w-6 h-6 animate-spin" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>`;
    } else {
        ic.className = base + 'bg-emerald-100 text-emerald-600';
        ic.innerHTML = `<svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    }
    $('feedback-modal').classList.remove('hidden');
    $('feedback-modal').classList.add('flex');
}

function closeModal() {
    $('feedback-modal').classList.add('hidden');
    $('feedback-modal').classList.remove('flex');
}

/* ===== Pindah layar: login <-> dashboard ===== */
function enterApp(name, remember) {
    try { (remember ? localStorage : sessionStorage).setItem('tk_name', name); } catch (e) { }
    initApp(name);
    $('auth-screen').classList.add('hidden');
    $('app-screen').classList.remove('hidden');
    window.scrollTo(0, 0);
}

function leaveApp() {
    $('app-screen').classList.add('hidden');
    $('auth-screen').classList.remove('hidden');
    $('login-password').value = '';
    switchTab('login');
}

function savedName() {
    try { return sessionStorage.getItem('tk_name') || localStorage.getItem('tk_name'); } catch (e) { return null; }
}

/* ================= DASHBOARD ================= */
const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
const SLOTS = ['08:00 - 10:00', '10:00 - 12:00', '13:00 - 15:00', '15:00 - 17:00'];
const START = ['08:00', '10:00', '13:00', '15:00'];
const PLACES = ['Perpustakaan Pusat Lt.2', 'Student Center', 'Perpustakaan Pusat Lt.2', 'Kantin Teknik'];

// Direktori mahasiswa. Nanti diganti data teman dari SSO UI (id, nama, NPM, prodi).
const ME = { id: 'me', name: 'Nama Lengkap (Kamu)', short: 'Nama (Kamu)', ini: 'NL', c: '#8B5CF6' };

const COLORS = ['#EF4444', '#F5B400', '#3B82F6', '#10B981', '#EC4899', '#F97316', '#06B6D4', '#84CC16', '#A855F7', '#64748B'];

const DIR = [
    ['aa', 'Alina A.', '2406111101', 'Ilmu Komputer'], ['bb', 'Bastian B.', '2406111102', 'Ilmu Komputer'],
    ['cc', 'Calus C.', '2406111103', 'Sistem Informasi'], ['dd', 'Dimas D.', '2406111104', 'Ilmu Komputer'],
    ['ee', 'Elisa E.', '2406111105', 'Sistem Informasi'], ['ff', 'Farhan F.', '2406111106', 'Ilmu Komputer'],
    ['gg', 'Gita G.', '2406111107', 'Sistem Informasi'], ['hh', 'Hana H.', '2406111108', 'Ilmu Komputer'],
    ['ii', 'Ilham I.', '2406111109', 'Sistem Informasi'], ['jj', 'Jovan J.', '2406111110', 'Ilmu Komputer']
].map((p, i) => ({ id: p[0], name: p[1], short: p[1], npm: p[2], prodi: p[3], ini: p[1].split(' ').map(x => x[0]).join('').slice(0, 2), c: COLORS[i] }));

const byId = Object.fromEntries([ME, ...DIR].map(m => [m.id, m]));

// Data awal: sched[id][hari] = [label per slot, '' = kosong]
const sched = {
    me: [['DDP1', 'MD1', '', ''], ['', 'DDP1', '', ''], ['MD1', '', '', 'Lab DDP1'], ['', '', 'DDP1', ''], ['', 'MD1', '', '']],
    aa: [['DDP1', '', '', 'Lab DDP1'], ['', '', 'DDP1', ''], ['', 'MD1', '', ''], ['DDP1', '', '', ''], ['', '', '', '']],
    bb: [['', 'MD1', '', ''], ['MD1', '', '', ''], ['', '', '', 'DDP1'], ['', 'DDP1', '', ''], ['MD1', '', '', '']],
    cc: [['', '', '', 'MD2'], ['', 'DDP1', '', ''], ['', '', 'MD2', ''], ['', '', '', ''], ['', 'DDP1', '', '']]
};

// Jadwal contoh untuk teman yang belum punya data (acak tetap per id)
(function () {
    const courses = ['DDP1', 'MD1', 'MD2', 'PBO', 'Kalkulus', 'Aljabar', 'Lab DDP1'];
    DIR.forEach(p => {
        if (sched[p.id]) return;
        let seed = [...p.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
        const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
        sched[p.id] = DAYS.map(() => SLOTS.map(() => rnd() < 0.38 ? courses[Math.floor(rnd() * courses.length)] : ''));
    });
})();

const st = { view: 'dashboard', day: 0, people: ['aa', 'bb', 'cc'], sel: new Set(['aa', 'bb', 'cc']), locked: [] };

const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const busy = (id, d, s) => sched[id][d][s];

const members = () => [ME, ...st.people.filter(id => st.sel.has(id)).map(id => byId[id])];

const allFree = (d, s) => members().every(m => !busy(m.id, d, s));

const freeCount = (d, s) => members().filter(m => !busy(m.id, d, s)).length;

const maxDay = () => st.view === 'dashboard' ? 3 : 5;

function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 2800) }

function logout() { try { sessionStorage.removeItem('tk_name'); localStorage.removeItem('tk_name') } catch (e) { } leaveApp() }

function render() {
    // nav
    document.querySelectorAll('.nav-btn').forEach(b => {
        const on = b.dataset.nav === st.view;
        b.className = 'nav-btn flex items-center gap-3 px-4 py-3 rounded-xl text-sm md:text-base font-bold whitespace-nowrap transition-colors ' + (on ? 'bg-violet-100 text-violet-600' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100');
    });
    $('stats').classList.toggle('hidden', st.view !== 'dashboard');
    $('finder').classList.toggle('hidden', st.view === 'mine');
    $('mine').classList.toggle('hidden', st.view !== 'mine');
    if (st.day >= maxDay()) st.day = 0;
    if (st.view === 'mine') return renderMine();
    renderStats(); renderTabs(); renderChips(); renderGrid(); renderRec(); renderLocked();
}

function renderStats() {
    const mine = sched.me[0].filter(Boolean);
    const n = new Set(mine).size;
    $('st1').textContent = n + ' Mata Kuliah';
    const last = sched.me[0].map((l, i) => l ? i : -1).reduce((a, b) => Math.max(a, b), -1);
    $('st1b').textContent = last < 0 ? 'Kosong sepanjang hari' : last >= 3 ? 'Tidak ada jam kosong' : 'Kosong mulai pukul ' + START[last + 1];
    let c = 0; for (let d = 0; d < DAYS.length; d++)for (let s = 0; s < 4; s++)if (allFree(d, s)) c++;
    $('st2').textContent = c + ' Slot Cocok';
}

function renderTabs() {
    $('tabs').innerHTML = DAYS.slice(0, maxDay()).map((d, i) => `<button role="tab" aria-selected="${i === st.day}" onclick="st.day=${i};render()" class="px-5 py-1.5 rounded-full text-xs font-bold transition-colors ${i === st.day ? 'bg-white shadow text-slate-900' : 'text-slate-400 hover:text-slate-700'}">${d}</button>`).join('');
}

function renderChips() {
    const chip = m => {
        const on = st.sel.has(m.id), me = m.id === 'me';
        return `<div class="flex items-center rounded-full border bg-white ${on ? 'border-violet-300' : 'border-slate-300'}">
      <button ${me ? 'disabled' : ''} onclick="toggleMember('${m.id}')" aria-pressed="${on}" class="flex items-center gap-2 pl-1.5 ${me ? 'pr-3' : 'pr-2'} py-1 rounded-full text-xs font-bold ${on ? '' : 'text-slate-400'} ${me ? 'cursor-default' : 'hover:text-violet-700'}">
        <span class="w-5 h-5 rounded-full flex items-center justify-center text-white ${on ? 'bg-violet-500' : 'bg-slate-300'}"><svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4"><path d="m5 12 5 5 9-10"/></svg></span>
        <i class="w-2 h-2 rounded-full" style="background:${m.c}"></i>${m.short}</button>
      ${me ? '' : `<button onclick="removePerson('${m.id}')" aria-label="Hapus ${m.short} dari perbandingan" class="pr-2.5 pl-0.5 text-slate-400 hover:text-red-500 text-base leading-none">&times;</button>`}</div>`
    };
    $('chips').innerHTML = [ME, ...st.people.map(id => byId[id])].map(chip).join('') +
        `<button onclick="openPicker()" class="flex items-center gap-1.5 px-3 py-1 rounded-full border border-dashed border-violet-400 text-violet-700 text-xs font-bold hover:bg-violet-50"><span class="text-base leading-none">+</span> Tambah teman</button>`;
}

function toggleMember(id) { st.sel.has(id) ? st.sel.delete(id) : st.sel.add(id); render() }

function removePerson(id) { st.people = st.people.filter(x => x !== id); st.sel.delete(id); render(); if (!$('people-modal').classList.contains('hidden')) renderPicker() }

function addPerson(id) { if (!st.people.includes(id)) { st.people.push(id); st.sel.add(id); toast(byId[id].name + ' ditambahkan ke perbandingan') } render(); renderPicker() }

function openPicker() { const m = $('people-modal'); m.classList.remove('hidden'); m.classList.add('flex'); $('p-search').value = ''; renderPicker(); $('p-search').focus() }

function closePicker() { const m = $('people-modal'); m.classList.add('hidden'); m.classList.remove('flex') }

function renderPicker() {
    const q = $('p-search').value.trim().toLowerCase();
    const list = DIR.filter(p => !q || (p.name + ' ' + p.npm + ' ' + p.prodi).toLowerCase().includes(q));
    $('p-list').innerHTML = list.length ? list.map(p => {
        const added = st.people.includes(p.id);
        return `<li class="flex items-center gap-3 py-2.5">
      <span class="w-10 h-10 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0" style="background:${p.c}">${p.ini}</span>
      <div class="min-w-0 flex-1"><p class="text-sm font-bold truncate">${p.name}</p><p class="text-xs text-slate-500 truncate">${p.npm} &middot; ${p.prodi}</p></div>
      ${added ? `<button onclick="removePerson('${p.id}')" class="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-700 text-xs font-bold hover:bg-red-100 hover:text-red-600">Ditambahkan</button>`
                : `<button onclick="addPerson('${p.id}')" class="px-3 py-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-bold">Tambah</button>`}</li>`
    }).join('')
        : '<li class="py-8 text-center text-sm text-slate-500">Tidak ada mahasiswa dengan nama atau NPM itu. Coba kata kunci lain.</li>';
}

const pill = (txt, cls) => `<span class="block text-center text-xs sm:text-sm font-bold rounded-full px-2 py-1.5 border truncate ${cls}">${txt}</span>`;

function renderGrid() {
    let h = `<div class="font-bold text-slate-400 pl-2">Anggota</div>` + SLOTS.map(s => `<div class="text-center font-bold text-slate-500 text-sm">${s}</div>`).join('');
    members().forEach(m => {
        h += `<div class="flex items-center gap-3 pl-2"><span class="w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0" style="background:${m.c}">${m.ini}</span><span class="text-sm font-bold">${m.name}</span></div>`;
        for (let s = 0; s < 4; s++) {
            const b = busy(m.id, st.day, s);
            h += `<div>${b ? pill(esc(b), 'bg-red-100 border-red-200 text-red-500') : pill('✓ Kosong', 'bg-emerald-100 border-emerald-200 text-emerald-600')}</div>`
        }
    });
    h += `<div class="font-bold pl-2 pt-1">Hasil Irisan:</div>`;
    for (let s = 0; s < 4; s++)h += `<div class="pt-1">${allFree(st.day, s) ? pill('★ Cocok Temu', 'bg-green-600 border-green-600 text-white') : pill('Bentrok', 'bg-slate-100 border-slate-300 text-slate-400')}</div>`;
    $('grid').innerHTML = h;
}

function bestSlot() {
    const full = [0, 1, 2, 3].find(s => allFree(st.day, s));
    if (full !== undefined) return { s: full, full: true };
    let b = 0; for (let s = 1; s < 4; s++)if (freeCount(st.day, s) > freeCount(st.day, b)) b = s;
    return { s: b, full: false };
}

function renderRec() {
    if (members().length < 2) {
        $('rec').className = 'mx-5 sm:mx-6 mb-5 sm:mb-6 rounded-xl border border-violet-300 bg-violet-50 p-4 flex flex-wrap items-center justify-between gap-3';
        $('rec').innerHTML = '<div><p class="font-extrabold text-violet-700">Pilih teman untuk dibandingkan</p><p class="text-sm text-slate-600">Tambahkan atau centang minimal satu teman supaya irisan jam kosong bisa dihitung.</p></div><button onclick="openPicker()" class="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-bold">Tambah teman</button>';
        return;
    }
    const { s, full } = bestSlot(), n = freeCount(st.day, s), tot = members().length, d = DAYS[st.day];
    const el = $('rec');
    if (full) {
        el.className = 'mx-5 sm:mx-6 mb-5 sm:mb-6 rounded-xl border border-green-600 bg-green-50 p-3 flex flex-col sm:flex-row sm:items-center gap-4';
        el.innerHTML = `<div class="w-16 h-16 rounded-xl bg-green-600 text-white flex items-center justify-center shrink-0"><svg class="w-9 h-9" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c.6 5 2.9 7.4 8 8-5.100.6-7.400 3-8 8-.6-5-2.900-7.400-8-8 5.100-.6 7.400-3 8-8z"/></svg></div>
    <div class="flex-1 min-w-0"><p class="text-sm font-extrabold text-green-700">REKOMENDASI WAKTU TERBAIK (${d.toUpperCase()})</p>
    <p class="font-bold">Pukul ${SLOTS[s].replace(' - ', ' - ')} WIB (${n} anggota kosong bersamaan)</p>
    <p class="text-sm font-semibold text-slate-400">Lokasi saran: ${PLACES[s]}</p></div>
    <button onclick="lockSlot(${s})" class="flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white font-bold text-sm transition-colors"><svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg>Kunci Jadwal Temu</button>`;
    } else {
        el.className = 'mx-5 sm:mx-6 mb-5 sm:mb-6 rounded-xl border border-amber-400 bg-amber-50 p-4';
        el.innerHTML = `<p class="text-sm font-extrabold text-amber-700">BELUM ADA SLOT KOSONG BERSAMA (${d.toUpperCase()})</p>
    <p class="font-bold mt-1">Terdekat: ${SLOTS[s]} WIB, ${n} dari ${tot} anggota kosong</p>
    <p class="text-sm text-slate-600">Coba pindah ke hari lain atau kurangi anggota yang dibandingkan.</p>`;
    }
}

function lockSlot(s) {
    const names = members().map(m => m.short.replace(' (Kamu)', '')).join(', ');
    st.locked.push({ d: DAYS[st.day], t: SLOTS[s], p: PLACES[s], names });
    toast(`Jadwal temu ${DAYS[st.day]}, ${SLOTS[s]} WIB terkunci`);
    renderLocked();
}

function renderLocked() {
    $('lockedBox').classList.toggle('hidden', !st.locked.length);
    $('lockedList').innerHTML = st.locked.map(l => `<li class="flex flex-wrap gap-x-3 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2"><b>${l.d}, ${l.t} WIB</b><span class="text-slate-600">${l.p}</span><span class="text-slate-400">${esc(l.names)}</span></li>`).join('');
}

function renderMine() {
    let h = '<div></div>' + DAYS.map(d => `<div class="text-center font-bold text-slate-500 text-sm">${d}</div>`).join('');
    for (let s = 0; s < 4; s++) {
        h += `<div class="text-sm font-bold text-slate-500 flex items-center">${SLOTS[s]}</div>`;
        for (let d = 0; d < 5; d++) {
            const b = busy('me', d, s);
            h += b ? `<div class="flex items-center justify-between gap-1 rounded-xl bg-red-100 border border-red-200 text-red-500 text-sm font-bold px-3 py-3"><span class="truncate">${esc(b)}</span><button onclick="delBusy(${d},${s})" aria-label="Hapus ${esc(b)}" class="text-red-400 hover:text-red-700 text-lg leading-none">&times;</button></div>`
                : `<div class="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 text-sm font-bold px-3 py-3 text-center">✓ Kosong</div>`
        }
    }
    $('mineGrid').innerHTML = h;
}

function delBusy(d, s) { sched.me[d][s] = ''; render(); toast('Kesibukan dihapus') }

function openBusy() {
    $('b-day').innerHTML = DAYS.map((d, i) => `<option value="${i}">${d}</option>`).join('');
    $('b-slot').innerHTML = SLOTS.map((s, i) => `<option value="${i}">${s}</option>`).join('');
    $('b-day').value = st.day; $('b-label').value = '';
    const m = $('busy-modal'); m.classList.remove('hidden'); m.classList.add('flex'); $('b-label').focus();
}

function closeBusy() { const m = $('busy-modal'); m.classList.add('hidden'); m.classList.remove('flex') }

function saveBusy(e) {
    e.preventDefault();
    const d = +$('b-day').value, s = +$('b-slot').value, l = $('b-label').value.trim();
    if (!l) return;
    sched.me[d][s] = l; closeBusy(); render(); toast(`${l} ditambahkan ke ${DAYS[d]}, ${SLOTS[s]}`);
}

document.addEventListener('keydown', e => { if (e.key === 'Escape') closeBusy() });

document.addEventListener('keydown', e => { if (e.key === 'Escape') closePicker() });

$('people-modal').addEventListener('click', e => { if (e.target.id === 'people-modal') closePicker() });

$('busy-modal').addEventListener('click', e => { if (e.target.id === 'busy-modal') closeBusy() });

document.querySelectorAll('.nav-btn').forEach(b => b.onclick = () => { st.view = b.dataset.nav; render() });

function initApp(name) {
    const parts = name.trim().split(/\s+/);
    $('greet').textContent = 'Halo, ' + parts[0] + '!';
    $('side-name').textContent = name;
    $('side-ini').textContent = parts.slice(0, 2).map(p => p[0]).join('').toUpperCase();
    $('today').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' \u2022 Semester Ganjil';
    ME.name = name + ' (Kamu)';
    ME.short = parts[0] + ' (Kamu)';
    ME.ini = parts.slice(0, 2).map(p => p[0]).join('').toUpperCase();
    st.view = 'dashboard'; st.day = 0; render();
}

// Sesi tersimpan: langsung masuk dashboard
const _saved = savedName();
if (_saved) enterApp(_saved, false);