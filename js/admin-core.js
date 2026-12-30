/* ===== MOSHOKU THERAPY — ADMIN CORE (Belépés, Fülek, Naptár, Foglalások, Statisztika, Beállítások) ===== */
const ALL_HOURS = Array.from({ length: 24 }, function (_, i) { return String(i).padStart(2, '0') + ':00'; });
const START_OPTIONS = ALL_HOURS.slice(10, 23);
const END_OPTIONS = ALL_HOURS.slice(11, 24);
const STORAGE_KEY = 'moshoku_admin_state_v1';
const SYNC_KEY = 'moshoku_sync_v1';
const AUTH_KEY = 'moshoku_admin_auth_v1';
const DEFAULT_CANCEL_TEMPLATE = 'Kedves {NEV}!\n\nA(z) {DATUM} {IDO} időpontra foglalt {KEZELES} kezelésedet le kellett mondanunk.\n\nÜdvözlettel,\nMoshoku Therapy';

const EMAILJS_SERVICE_ID = 'service_b585yuj';
const EMAILJS_TEMPLATE_ID = 'template_pvaa41g';
const EMAILJS_PUBLIC_KEY = 'LMlH4DqKr7Nm06YsG';

if (window.emailjs && typeof window.emailjs.init === 'function') {
    window.emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });
}

function sendAutoEmail(toEmail, subject, message, extraParams) {
    if (!window.emailjs || !toEmail) return;
    const payload = Object.assign({
        to_email: toEmail,
        subject: subject,
        message: message
    }, extraParams || {});
    window.emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, payload).catch(function (err) {
        console.warn('EmailJS küldési hiba:', err);
    });
}

function getTodayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function shiftDate(dateStr, deltaDays) {
    const p = dateStr.split('-').map(Number);
    const d = new Date(p[0], p[1] - 1, p[2] + deltaDays);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function isInsideWindow(hour, s, e) { return hour >= s && hour < e; }

function populateSelect(el, opts, sel) {
    if (!el) return;
    el.innerHTML = '';
    opts.forEach(function (v) {
        const o = document.createElement('option');
        o.value = v;
        o.textContent = v;
        if (v === sel) o.selected = true;
        el.appendChild(o);
    });
}

function isWeekendDate(dateStr) {
    const p = String(dateStr).split('-').map(Number);
    const day = new Date(p[0], p[1] - 1, p[2]).getDay();
    return day === 0 || day === 6;
}

function getWindowForDate(dateStr) {
    if (state.customWindows && state.customWindows[dateStr]) return { start: state.customWindows[dateStr].start, end: state.customWindows[dateStr].end, isCustom: true };
    if (isWeekendDate(dateStr)) return { start: state.settings.weekendOpen || '10:00', end: state.settings.weekendClose || '16:00', isCustom: false };
    return { start: state.settings.openTime || '10:00', end: state.settings.closeTime || '19:00', isCustom: false };
}

function createDefaultState() {
    const today = getTodayStr();
    const daySlots = {};
    const win = isWeekendDate(today) ? { start: '10:00', end: '16:00' } : { start: '10:00', end: '19:00' };
    ALL_HOURS.forEach(function (h) { daySlots[h] = isInsideWindow(h, win.start, win.end) ? 'yellow' : 'red'; });
    const slotsByDate = {};
    slotsByDate[today] = daySlots;
    return {
        slotsByDate: slotsByDate,
        bookings: {},
        passes: [],
        vouchers: [],
        closedDates: {},
        openDates: {},
        customWindows: {},
        settings: {
            email: 'info@moshokutherapy.hu',
            phone: '+36 70 433 5545',
            openTime: '10:00',
            closeTime: '19:00',
            weekendOpen: '10:00',
            weekendClose: '16:00',
            maxDaysAhead: '7',
            duration: '60',
            cancelHours: '3',
            cancelTemplate: DEFAULT_CANCEL_TEMPLATE
        }
    };
}

function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return createDefaultState();
        const p = JSON.parse(raw);
        if (!p || !p.slotsByDate || !p.bookings || !p.settings) return createDefaultState();
        p.closedDates = p.closedDates || {};
        p.openDates = p.openDates || {};
        p.customWindows = p.customWindows || {};
        p.passes = Array.isArray(p.passes) ? p.passes : [];
        p.vouchers = Array.isArray(p.vouchers) ? p.vouchers : [];
        return p;
    } catch (e) {
        return createDefaultState();
    }
}

let state = loadState();
let currentDate = getTodayStr();
let activeDetailKey = null;

const brandLogoImg = new Image();
brandLogoImg.src = 'logo.jpeg';
brandLogoImg.addEventListener('load', function () {
    if (typeof activePassObj !== 'undefined' && activePassObj && typeof drawPassCardCanvas === 'function') drawPassCardCanvas(activePassObj);
    if (typeof activeVoucherObj !== 'undefined' && activeVoucherObj && typeof drawVoucherCardCanvas === 'function') drawVoucherCardCanvas(activeVoucherObj);
    if (typeof drawBizCardCanvas === 'function') drawBizCardCanvas();
    if (typeof drawBacksidePreviewCanvas === 'function') drawBacksidePreviewCanvas();
});

function escapeHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function findPassForBooking(b) {
    if (!b || !b.email) return null;
    const em = String(b.email).trim().toLowerCase();
    return (state.passes || []).find(function (p) { return p.email && p.email.toLowerCase() === em && p.remaining > 0; }) || null;
}

function saveState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        const slots = {};
        Object.keys(state.slotsByDate || {}).forEach(function (dk) {
            slots[dk] = {};
            ALL_HOURS.forEach(function (h) {
                const v = state.slotsByDate[dk][h];
                if (v === 'green') slots[dk][h] = 'booked';
                else if (v === 'red') slots[dk][h] = 'closed';
                else slots[dk][h] = 'open';
            });
        });
        const syncPayload = {
            window: {
                startHour: state.settings.openTime || '10:00',
                endHour: state.settings.closeTime || '19:00',
                weekendStartHour: state.settings.weekendOpen || '10:00',
                weekendEndHour: state.settings.weekendClose || '16:00'
            },
            maxDaysAhead: Number(state.settings.maxDaysAhead) || 7,
            closedDates: state.closedDates || {},
            openDates: state.openDates || {},
            customWindows: state.customWindows || {},
            slots: slots
        };
        localStorage.setItem(SYNC_KEY, JSON.stringify(syncPayload));
        if (typeof window.__moshokuCloudSave === 'function') {
            window.__moshokuCloudSave(state, syncPayload);
        }
    } catch (e) {}
}

function switchAdminTab(targetId) {
    if (targetId !== 'panel-qr' && typeof window.stopQrScanner === 'function') {
        window.stopQrScanner();
    }
    document.querySelectorAll('.tab-btn').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('aria-controls') === targetId)); });
    document.querySelectorAll('[role="tabpanel"]').forEach(function (panel) { panel.classList.toggle('hidden', panel.id !== targetId); });
    if (targetId === 'panel-bizcard') {
        if (typeof drawBizCardCanvas === 'function') drawBizCardCanvas();
        if (typeof drawBacksidePreviewCanvas === 'function') drawBacksidePreviewCanvas();
    }
}

function handleUrlQrParams() {
    try {
        const params = new URLSearchParams(window.location.search || '');
        const voucherCode = params.get('voucher');
        const passId = params.get('pass');
        if (voucherCode) {
            switchAdminTab('panel-qr');
            if (typeof window.showQrCheckResult === 'function') window.showQrCheckResult(voucherCode);
        } else if (passId) {
            switchAdminTab('panel-qr');
            if (typeof window.showQrCheckResult === 'function') window.showQrCheckResult('pass=' + passId);
        }
    } catch (e) {}
}

function renderAll() {
    syncWindowControls();
    const dateInput = document.getElementById('zone-date-input');
    if (dateInput) dateInput.value = currentDate;
    ensureDaySlots(currentDate);
    renderQuickCalendar();
    renderBookingsTab();
    if (typeof renderPassesTab === 'function') renderPassesTab();
    if (typeof renderVouchersTab === 'function') renderVouchersTab();
    if (typeof drawBizCardCanvas === 'function') drawBizCardCanvas();
    if (typeof drawBacksidePreviewCanvas === 'function') drawBacksidePreviewCanvas();
    renderStatsTab();
    loadSettingsForm();
}

function ensureDaySlots(dateStr) {
    if (!state.slotsByDate[dateStr]) {
        const d = {};
        const w = getWindowForDate(dateStr);
        ALL_HOURS.forEach(function (h) { d[h] = isInsideWindow(h, w.start, w.end) ? 'yellow' : 'red'; });
        state.slotsByDate[dateStr] = d;
    }
    return state.slotsByDate[dateStr];
}

function applyDailyWindow(wkS, wkE, weS, weE, fb) {
    if (wkS >= wkE || weS >= weE) return;
    state.settings.openTime = wkS;
    state.settings.closeTime = wkE;
    state.settings.weekendOpen = weS;
    state.settings.weekendClose = weE;
    Object.keys(state.slotsByDate).forEach(function (dk) {
        const w = getWindowForDate(dk);
        ALL_HOURS.forEach(function (h) {
            state.slotsByDate[dk][h] = state.bookings[dk + '_' + h] ? 'green' : (isInsideWindow(h, w.start, w.end) ? 'yellow' : 'red');
        });
    });
    saveState();
    renderAll();
    if (fb) {
        fb.className = 'alert alert-success';
        fb.textContent = 'Mentve!';
        fb.classList.remove('hidden');
    }
}

function syncWindowControls() {
    populateSelect(document.getElementById('win-weekday-start'), START_OPTIONS, state.settings.openTime || '10:00');
    populateSelect(document.getElementById('win-weekday-end'), END_OPTIONS, state.settings.closeTime || '19:00');
    populateSelect(document.getElementById('win-weekend-start'), START_OPTIONS, state.settings.weekendOpen || '10:00');
    populateSelect(document.getElementById('win-weekend-end'), END_OPTIONS, state.settings.weekendClose || '16:00');
}

function renderQuickCalendar() {
    const quickCalGrid = document.getElementById('quick-calendar-grid');
    if (!quickCalGrid) return;
    quickCalGrid.innerHTML = '';
    const todayStr = getTodayStr();
    const weekdayNames = ['V', 'H', 'K', 'Sze', 'Cs', 'P', 'Szo'];
    const todayParts = todayStr.split('-').map(Number);
    const startDow = new Date(todayParts[0], todayParts[1] - 1, todayParts[2]).getDay();
    for (let w = 0; w < 7; w++) {
        const h = document.createElement('div');
        h.className = 'cal-weekday';
        h.textContent = weekdayNames[(startDow + w) % 7];
        quickCalGrid.appendChild(h);
    }
    for (let i = 0; i < 14; i++) {
        const dStr = shiftDate(todayStr, i), isClosed = Boolean(state.closedDates[dStr]), isForceOpen = Boolean(state.openDates[dStr]), hasCustom = Boolean(state.customWindows[dStr]), isBookable = isForceOpen || (!isClosed && i < 7);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cal-day ' + (!isBookable ? 'is-closed' : (hasCustom ? 'is-custom-open' : 'is-open')) + (dStr === currentDate ? ' is-selected' : '');
        const lp = dStr.split('-');
        const iconSvg = !isBookable
            ? '<svg class="cal-day-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="rgba(201,59,59,0.28)" stroke="#f87171" stroke-width="2.2"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="#fee2e2" stroke-width="2.4" stroke-linecap="round"/></svg>'
            : (hasCustom
                ? '<svg class="cal-day-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="rgba(217,165,32,0.3)" stroke="#fbbf24" stroke-width="2.2"/><path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#fef3c7" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
                : '<svg class="cal-day-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="rgba(45,157,98,0.3)" stroke="#34d399" stroke-width="2.2"/><path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#ecfdf5" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>');
        btn.innerHTML = iconSvg + '<span>' + lp[1] + '.' + lp[2] + '.</span><span class="cal-day-sub">' + (!isBookable ? 'Zárva' : (hasCustom ? 'Egyedi' : 'Nyitva')) + '</span>';
        btn.addEventListener('click', function () { currentDate = dStr; renderAll(); });
        quickCalGrid.appendChild(btn);
    }
    const win = getWindowForDate(currentDate);
    document.getElementById('day-editor-title').textContent = 'Kiválasztott nap: ' + currentDate;
    const diffSelected = Math.round((new Date(currentDate) - new Date(todayStr)) / 86400000);
    const isSelectedBookable = Boolean(state.openDates[currentDate]) || (!state.closedDates[currentDate] && diffSelected < 7);
    const statusBtn = document.getElementById('day-editor-status');
    if (statusBtn) {
        if (!isSelectedBookable) {
            statusBtn.className = 'legend-item legend-red';
            statusBtn.textContent = '✕ Zárva';
        } else if (win.isCustom) {
            statusBtn.className = 'legend-item legend-yellow';
            statusBtn.textContent = '✓ Egyedi nyitva';
        } else {
            statusBtn.className = 'legend-item legend-green';
            statusBtn.textContent = '✓ Nyitva';
        }
    }
    populateSelect(document.getElementById('day-custom-start'), START_OPTIONS, win.start);
    populateSelect(document.getElementById('day-custom-end'), END_OPTIONS, win.end);
    document.getElementById('day-custom-reset-btn').classList.toggle('hidden', !win.isCustom);
}

function renderBookingsTab() {
    const tbody = document.getElementById('bookings-tbody'), empty = document.getElementById('bookings-empty');
    if (!tbody || !empty) return;
    tbody.innerHTML = '';
    const keys = Object.keys(state.bookings || {}).sort();
    if (!keys.length) { empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');
    keys.forEach(function (k) {
        const b = state.bookings[k];
        const tr = document.createElement('tr');
        tr.innerHTML = '<td><strong>' + escapeHtml(b.date) + '</strong><br>' + escapeHtml(b.time) + '</td><td>' + escapeHtml(b.name) + '</td><td>' + escapeHtml(b.treatment) + '</td><td>' + escapeHtml(b.phone || '-') + '</td>';
        const td = document.createElement('td');
        const btn = document.createElement('button');
        btn.className = 'btn btn-sm';
        btn.textContent = 'Részletek';
        btn.addEventListener('click', function () { openDetailModal(k); });
        td.appendChild(btn);
        tr.appendChild(td);
        tbody.appendChild(tr);
    });
}

function openDetailModal(k) {
    const b = state.bookings[k];
    if (!b) return;
    activeDetailKey = k;
    document.getElementById('detail-body').innerHTML = '<div class="detail-row"><div class="detail-label">Időpont</div><div class="detail-val">' + escapeHtml(b.date + ' ' + b.time) + '</div></div><div class="detail-row"><div class="detail-label">Vendég</div><div class="detail-val">' + escapeHtml(b.name) + '</div></div>';
    document.getElementById('detail-modal').classList.remove('hidden');
}

function renderStatsTab() {
    const todayStr = getTodayStr();
    const allBookings = Object.values(state.bookings || {}).filter(function (b) {
        return b && !(b.notes && String(b.notes).indexOf('Automatikusan blokkolva') === 0);
    });
    const todayBookings = allBookings.filter(function (b) { return b.date === todayStr; });
    const upcomingBookings = allBookings.filter(function (b) { return b.date && b.date >= todayStr; });

    function extractPrice(treatmentStr) {
        const m = String(treatmentStr || '').match(/(\d[\d\s]*)\s*Ft/i);
        if (m) {
            const num = parseInt(m[1].replace(/\s+/g, ''), 10);
            if (!isNaN(num) && num > 0) return num;
        }
        return 11500;
    }
    const estRevenue = allBookings.reduce(function (sum, b) { return sum + extractPrice(b.treatment); }, 0);

    const passes = state.passes || [];
    const activePasses = passes.filter(function (p) { return (Number(p.remaining) || 0) > 0; });
    const usedPasses = passes.filter(function (p) { return (Number(p.remaining) || 0) <= 0; });
    const totalRemainingSessions = passes.reduce(function (s, p) { return s + Math.max(0, Number(p.remaining) || 0); }, 0);
    const totalUsedSessions = passes.reduce(function (s, p) {
        const tot = Math.max(0, Number(p.total) || 0);
        const rem = Math.max(0, Number(p.remaining) || 0);
        return s + Math.max(0, tot - rem);
    }, 0);

    const vouchers = state.vouchers || [];
    const validVouchers = vouchers.filter(function (v) { return !v.used; });
    const usedVouchers = vouchers.filter(function (v) { return Boolean(v.used); });

    function setStatText(id, val) {
        const el = document.getElementById(id);
        if (el) el.textContent = String(val);
    }

    setStatText('stat-total-bookings', allBookings.length);
    setStatText('stat-today-bookings', todayBookings.length);
    setStatText('stat-upcoming-bookings', upcomingBookings.length);
    setStatText('stat-est-revenue', estRevenue.toLocaleString('hu-HU') + ' Ft');

    setStatText('stat-pass-total', passes.length);
    setStatText('stat-pass-active', activePasses.length);
    setStatText('stat-pass-used', usedPasses.length);
    setStatText('stat-pass-remaining', totalRemainingSessions);
    setStatText('stat-pass-sessions-used', totalUsedSessions);

    setStatText('stat-voucher-total', vouchers.length);
    setStatText('stat-voucher-valid', validVouchers.length);
    setStatText('stat-voucher-used', usedVouchers.length);

    const trListEl = document.getElementById('stat-treatments-list');
    if (trListEl) {
        if (!allBookings.length) {
            trListEl.innerHTML = '<div class="empty-state" style="padding:12px;">Még nincs rögzített foglalás.</div>';
        } else {
            const counts = {};
            allBookings.forEach(function (b) {
                const key = (b.treatment || 'Egyéb kezelés').trim();
                counts[key] = (counts[key] || 0) + 1;
            });
            const sorted = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
            trListEl.innerHTML = sorted.map(function (name) {
                return '<div class="detail-row"><div class="detail-label">' + escapeHtml(name) + '</div><div class="detail-val">' + counts[name] + ' db</div></div>';
            }).join('');
        }
    }
}

function loadSettingsForm() {
    document.getElementById('set-email').value = state.settings.email || '';
    document.getElementById('set-phone').value = state.settings.phone || '';
    document.getElementById('set-duration').value = state.settings.duration || '60';
    document.getElementById('set-cancel-hours').value = state.settings.cancelHours || '3';
    document.getElementById('set-cancel-template').value = state.settings.cancelTemplate || DEFAULT_CANCEL_TEMPLATE;
}

window.__moshokuOnCloudState = function (remoteState) {
    if (!remoteState || typeof remoteState !== 'object') return;
    remoteState.closedDates = remoteState.closedDates || {};
    remoteState.openDates = remoteState.openDates || {};
    remoteState.customWindows = remoteState.customWindows || {};
    remoteState.passes = Array.isArray(remoteState.passes) ? remoteState.passes : [];
    remoteState.vouchers = Array.isArray(remoteState.vouchers) ? remoteState.vouchers : [];
    remoteState.bookings = remoteState.bookings || {};
    remoteState.slotsByDate = remoteState.slotsByDate || {};
    remoteState.settings = remoteState.settings || state.settings;
    state = remoteState;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
    const adminApp = document.getElementById('admin-app');
    if (adminApp && !adminApp.classList.contains('hidden')) {
        renderAll();
        handleUrlQrParams();
    }
};

document.addEventListener('DOMContentLoaded', function () {
    const loginScreen = document.getElementById('login-screen');
    const adminApp = document.getElementById('admin-app');
    const loginForm = document.getElementById('login-form');
    const loginError = document.getElementById('login-error');
    const logoutBtn = document.getElementById('logout-btn');

    function setAuthenticated(isAuth, remember) {
        if (loginScreen) loginScreen.classList.toggle('hidden', isAuth);
        if (adminApp) adminApp.classList.toggle('hidden', !isAuth);
        if (isAuth) {
            try {
                sessionStorage.setItem(AUTH_KEY, '1');
                if (remember) localStorage.setItem(AUTH_KEY, '1');
            } catch (e) {}
            renderAll();
            handleUrlQrParams();
        } else {
            try {
                sessionStorage.removeItem(AUTH_KEY);
                localStorage.removeItem(AUTH_KEY);
            } catch (e) {}
        }
    }

    if (loginForm) {
        loginForm.addEventListener('submit', function (e) {
            e.preventDefault();
            const email = (document.getElementById('login-email').value || '').trim().toLowerCase();
            const pass = document.getElementById('login-password').value || '';
            const remember = Boolean(document.getElementById('login-remember').checked);
            if (email === 'admin@moshokutherapy.hu' && pass === 'moshoku2026') {
                if (loginError) loginError.classList.add('hidden');
                setAuthenticated(true, remember);
            } else {
                if (loginError) loginError.classList.remove('hidden');
            }
        });
    }

    if (logoutBtn) logoutBtn.addEventListener('click', function () { setAuthenticated(false, false); });

    document.querySelectorAll('.tab-btn').forEach(function (btn) {
        btn.addEventListener('click', function () { switchAdminTab(btn.getAttribute('aria-controls')); });
    });
    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            const m = document.getElementById(btn.getAttribute('data-close-modal'));
            if (m) m.classList.add('hidden');
        });
    });
    document.querySelectorAll('[data-contrast-toggle]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            const on = document.body.classList.toggle('high-contrast');
            document.querySelectorAll('[data-contrast-toggle]').forEach(function (b) { b.setAttribute('aria-pressed', String(on)); });
        });
    });

    const dateInput = document.getElementById('zone-date-input');
    document.getElementById('apply-window-btn').addEventListener('click', function () {
        applyDailyWindow(document.getElementById('win-weekday-start').value, document.getElementById('win-weekday-end').value, document.getElementById('win-weekend-start').value, document.getElementById('win-weekend-end').value, document.getElementById('window-feedback'));
    });
    document.getElementById('prev-day-btn').addEventListener('click', function () { currentDate = shiftDate(currentDate, -1); renderAll(); });
    document.getElementById('next-day-btn').addEventListener('click', function () { currentDate = shiftDate(currentDate, 1); renderAll(); });
    if (dateInput) dateInput.addEventListener('change', function () { if (dateInput.value) { currentDate = dateInput.value; renderAll(); } });
    document.getElementById('day-editor-status').addEventListener('click', function () {
        const todayStr = getTodayStr(), diff = Math.round((new Date(currentDate) - new Date(todayStr)) / 86400000);
        const bookable = Boolean(state.openDates[currentDate]) || (!state.closedDates[currentDate] && diff < 7);
        if (!bookable) { delete state.closedDates[currentDate]; state.openDates[currentDate] = true; } else { state.closedDates[currentDate] = true; delete state.openDates[currentDate]; }
        saveState(); renderAll();
    });
    document.getElementById('day-custom-save-btn').addEventListener('click', function () { state.customWindows[currentDate] = { start: document.getElementById('day-custom-start').value, end: document.getElementById('day-custom-end').value }; state.openDates[currentDate] = true; delete state.closedDates[currentDate]; saveState(); renderAll(); });
    document.getElementById('day-custom-reset-btn').addEventListener('click', function () { delete state.customWindows[currentDate]; saveState(); renderAll(); });

    const manualModal = document.getElementById('manual-modal');
    document.getElementById('quick-manual-btn').addEventListener('click', function () { document.getElementById('man-date').value = currentDate; populateSelect(document.getElementById('man-time'), START_OPTIONS, '10:00'); manualModal.classList.remove('hidden'); });
    document.getElementById('manual-form').addEventListener('submit', function (e) {
        e.preventDefault();
        const d = document.getElementById('man-date').value, t = document.getElementById('man-time').value;
        ensureDaySlots(d)[t] = 'green';
        state.bookings[d + '_' + t] = { date: d, time: t, name: document.getElementById('man-name').value.trim(), treatment: document.getElementById('man-treatment').value.trim(), phone: document.getElementById('man-phone').value.trim(), email: document.getElementById('man-email').value.trim(), notes: document.getElementById('man-notes').value.trim() };
        saveState(); manualModal.classList.add('hidden'); e.target.reset(); renderAll();
    });

    const detailModal = document.getElementById('detail-modal');
    document.getElementById('detail-delete-btn').addEventListener('click', function () { document.getElementById('detail-confirm-box').classList.remove('hidden'); });
    document.getElementById('detail-confirm-no').addEventListener('click', function () { document.getElementById('detail-confirm-box').classList.add('hidden'); });
    document.getElementById('detail-confirm-yes').addEventListener('click', function () {
        if (!activeDetailKey) return;
        const booking = state.bookings[activeDetailKey];
        const sendCancelEmail = document.getElementById('detail-send-email-check').checked;
        if (booking && sendCancelEmail && booking.email) {
            const tpl = (state.settings && state.settings.cancelTemplate) || DEFAULT_CANCEL_TEMPLATE;
            const msg = tpl.replace(/\{NEV\}/g, booking.name || 'Vendég').replace(/\{DATUM\}/g, booking.date || '').replace(/\{IDO\}/g, booking.time || '').replace(/\{KEZELES\}/g, booking.treatment || 'masszázs');
            sendAutoEmail(booking.email, 'Moshoku Therapy — Időpont lemondása (' + booking.date + ' ' + booking.time + ')', msg);
        }
        if (booking && booking.date && booking.time && state.slotsByDate && state.slotsByDate[booking.date]) {
            const w = getWindowForDate(booking.date);
            state.slotsByDate[booking.date][booking.time] = isInsideWindow(booking.time, w.start, w.end) ? 'yellow' : 'red';
        }
        delete state.bookings[activeDetailKey];
        activeDetailKey = null;
        document.getElementById('detail-confirm-box').classList.add('hidden');
        detailModal.classList.add('hidden');
        saveState();
        renderAll();
    });

    document.getElementById('settings-form').addEventListener('submit', function (e) {
        e.preventDefault();
        state.settings.email = document.getElementById('set-email').value.trim();
        state.settings.phone = document.getElementById('set-phone').value.trim();
        state.settings.duration = document.getElementById('set-duration').value;
        state.settings.cancelHours = document.getElementById('set-cancel-hours').value;
        state.settings.cancelTemplate = document.getElementById('set-cancel-template').value.trim();
        saveState();
        const fb = document.getElementById('settings-saved-msg');
        fb.textContent = 'Beállítások elmentve!';
        fb.classList.remove('hidden');
    });

    try {
        if (sessionStorage.getItem(AUTH_KEY) === '1' || localStorage.getItem(AUTH_KEY) === '1') {
            setAuthenticated(true, localStorage.getItem(AUTH_KEY) === '1');
        }
    } catch (e) {}
});