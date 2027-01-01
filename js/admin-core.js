/* ===== MOSHOKU THERAPY — ADMIN CORE (Belépés, Fülek, Naptár, Foglalások, Statisztika, Beállítások) v2.4.0 ===== */
const ALL_HOURS = Array.from({ length: 24 }, function (_, i) { return String(i).padStart(2, '0') + ':00'; });
const START_OPTIONS = ALL_HOURS.slice(10, 23);
const END_OPTIONS = ALL_HOURS.slice(11, 24);
const STORAGE_KEY = 'moshoku_admin_state_v1';
const SYNC_KEY = 'moshoku_sync_v1';
const AUTH_KEY = 'moshoku_admin_auth_v1'; // régi jelző, csak törlésre
const DEFAULT_CANCEL_TEMPLATE = 'Kedves {NEV}!\n\nA(z) {DATUM} {IDO} időpontra foglalt {KEZELES} kezelésedet le kellett mondanunk.\n\nÜdvözlettel,\nMo Shoku Therapy';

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

function parseLocalDate(dateStr) {
    const p = String(dateStr || '').split('-').map(Number);
    if (p.length !== 3 || isNaN(p[0]) || isNaN(p[1]) || isNaN(p[2])) return new Date();
    return new Date(p[0], p[1] - 1, p[2]);
}

function diffDaysLocal(targetDateStr, baseDateStr) {
    const t = parseLocalDate(targetDateStr);
    const b = parseLocalDate(baseDateStr);
    t.setHours(0, 0, 0, 0);
    b.setHours(0, 0, 0, 0);
    return Math.round((t.getTime() - b.getTime()) / 86400000);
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

function isDateBookable(dateStr, todayStr) {
    const baseToday = todayStr || getTodayStr();
    const maxDays = Math.max(1, Number((state.settings && state.settings.maxDaysAhead) || 7) || 7);
    const diff = diffDaysLocal(dateStr, baseToday);
    if (state.openDates && state.openDates[dateStr]) return true;
    if (state.closedDates && state.closedDates[dateStr]) return false;
    return diff >= 0 && diff < maxDays;
}

function isAutoBlockBooking(b) {
    if (!b) return false;
    return String(b.notes || '').indexOf('Automatikusan blokkolva') === 0 ||
        String(b.name || '').indexOf('90p + pihi') !== -1;
}

function getBookingsForDate(dateStr, includeAutoBlocks) {
    const result = [];
    Object.keys(state.bookings || {}).forEach(function (key) {
        const b = state.bookings[key];
        if (!b || b.date !== dateStr) return;
        if (!includeAutoBlocks && isAutoBlockBooking(b)) return;
        result.push({ key: key, booking: b });
    });
    return result;
}

function refreshSlotsForDate(dateStr) {
    if (!dateStr) return;
    state.slotsByDate = state.slotsByDate || {};
    const daySlots = state.slotsByDate[dateStr] || {};
    // Csak a kézi lezárást tároljuk; a gördülő ablakot a megjelenítés számolja
    const closedByHand = Boolean(state.closedDates && state.closedDates[dateStr]) &&
        !(state.openDates && state.openDates[dateStr]);
    const w = getWindowForDate(dateStr);

    ALL_HOURS.forEach(function (h) {
        if (state.bookings && state.bookings[dateStr + '_' + h]) {
            daySlots[h] = 'green';
        } else if (closedByHand) {
            daySlots[h] = 'red';
        } else {
            daySlots[h] = isInsideWindow(h, w.start, w.end) ? 'yellow' : 'red';
        }
    });
    state.slotsByDate[dateStr] = daySlots;
    return daySlots;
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
        redemptionLog: {},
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
        p.redemptionLog = p.redemptionLog && typeof p.redemptionLog === 'object' ? p.redemptionLog : {};
        return p;
    } catch (e) {
        return createDefaultState();
    }
}

let state = loadState();
let currentDate = getTodayStr();
let activeDetailKey = null;
let pendingDayToggleAction = null;

const brandLogoImg = new Image();
brandLogoImg.src = 'logo.jpeg';
brandLogoImg.addEventListener('load', function () {
    const passModal = document.getElementById('pass-card-modal');
    const voucherModal = document.getElementById('voucher-card-modal');
    if (typeof activePassObj !== 'undefined' && activePassObj && passModal && !passModal.classList.contains('hidden') && typeof drawPassCardCanvas === 'function') drawPassCardCanvas(activePassObj);
    if (typeof activeVoucherObj !== 'undefined' && activeVoucherObj && voucherModal && !voucherModal.classList.contains('hidden') && typeof drawVoucherCardCanvas === 'function') drawVoucherCardCanvas(activeVoucherObj);
    if (typeof drawBizCardCanvas === 'function') drawBizCardCanvas();
    if (typeof drawBacksidePreviewCanvas === 'function') drawBacksidePreviewCanvas();
    if (typeof drawPassSamplePreviewCanvas === 'function') drawPassSamplePreviewCanvas();
    if (typeof drawVoucherSamplePreviewCanvas === 'function') drawVoucherSamplePreviewCanvas();
});

function escapeHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function setStatusFeedback(el, ok, message) {
    if (!el) return;
    el.className = ok ? 'alert alert-success' : 'alert alert-error';
    const icon = ok ? '✓' : '✕';
    el.innerHTML = '<span class="alert-icon" aria-hidden="true">' + icon + '</span><span>' + escapeHtml(message) + '</span>';
    el.classList.remove('hidden');
}

function hideDayToggleConfirm() {
    pendingDayToggleAction = null;
    const box = document.getElementById('day-toggle-confirm-box');
    const yesBtn = document.getElementById('day-toggle-confirm-yes');
    const keepBtn = document.getElementById('day-toggle-keep-btn');
    const cancelBtn = document.getElementById('day-toggle-cancel-bookings-btn');
    if (box) box.classList.add('hidden');
    if (yesBtn) yesBtn.classList.remove('hidden');
    if (keepBtn) keepBtn.classList.add('hidden');
    if (cancelBtn) cancelBtn.classList.add('hidden');
}

function applyDayClose(dateStr, cancelExistingBookings) {
    const tpl = (state.settings && state.settings.cancelTemplate) || DEFAULT_CANCEL_TEMPLATE;
    if (cancelExistingBookings) {
        const allDayItems = getBookingsForDate(dateStr, true);
        allDayItems.forEach(function (item) {
            const b = item.booking;
            if (!isAutoBlockBooking(b) && b && b.email) {
                const msg = tpl
                    .replace(/\{NEV\}/g, b.name || 'Vendég')
                    .replace(/\{DATUM\}/g, b.date || dateStr)
                    .replace(/\{IDO\}/g, b.time || '')
                    .replace(/\{KEZELES\}/g, b.treatment || 'masszázs');
                sendAutoEmail(
                    b.email,
                    'Mo Shoku Therapy — Időpont lemondása (' + (b.date || dateStr) + ' ' + (b.time || '') + ')',
                    msg
                );
            }
            delete state.bookings[item.key];
        });
    }
    state.closedDates[dateStr] = true;
    delete state.openDates[dateStr];
    refreshSlotsForDate(dateStr);
    hideDayToggleConfirm();
    saveState();
    renderAll();
}

function applyDayOpen(dateStr) {
    delete state.closedDates[dateStr];
    state.openDates[dateStr] = true;
    refreshSlotsForDate(dateStr);
    hideDayToggleConfirm();
    saveState();
    renderAll();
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
        const todayStr = getTodayStr();
        const dateKeys = new Set(Object.keys(state.slotsByDate || {}));
        Object.keys(state.openDates || {}).forEach(function (dk) { dateKeys.add(dk); });
        Object.keys(state.customWindows || {}).forEach(function (dk) { dateKeys.add(dk); });
        for (let i = 0; i < 14; i++) {
            dateKeys.add(shiftDate(todayStr, i));
        }
        dateKeys.forEach(function (dk) {
            const daySlots = refreshSlotsForDate(dk);
            slots[dk] = {};
            ALL_HOURS.forEach(function (h) {
                const v = daySlots[h];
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
            maxDaysAhead: Math.max(1, Number(state.settings.maxDaysAhead) || 7),
            closedDates: state.closedDates || {},
            openDates: state.openDates || {},
            customWindows: state.customWindows || {},
            slots: slots
        };
        localStorage.setItem(SYNC_KEY, JSON.stringify(syncPayload));
        if (typeof window.__moshokuCloudSave === 'function') {
            window.__moshokuCloudSave(state, syncPayload);
        }
        return true;
    } catch (e) {
        console.warn('Mentési hiba:', e);
        return false;
    }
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
        if (typeof drawPassSamplePreviewCanvas === 'function') drawPassSamplePreviewCanvas();
        if (typeof drawVoucherSamplePreviewCanvas === 'function') drawVoucherSamplePreviewCanvas();
    }
}

let urlQrHandledOnce = false;
function handleUrlQrParams() {
    if (urlQrHandledOnce) return;
    try {
        const params = new URLSearchParams(window.location.search || '');
        const voucherCode = params.get('voucher');
        const passId = params.get('pass');
        if (voucherCode) {
            urlQrHandledOnce = true;
            switchAdminTab('panel-qr');
            if (typeof window.showQrCheckResult === 'function') window.showQrCheckResult(voucherCode);
        } else if (passId) {
            urlQrHandledOnce = true;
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
    if (typeof drawPassSamplePreviewCanvas === 'function') drawPassSamplePreviewCanvas();
    if (typeof drawVoucherSamplePreviewCanvas === 'function') drawVoucherSamplePreviewCanvas();
    renderStatsTab();
    loadSettingsForm();
}

function ensureDaySlots(dateStr) {
    if (!state.slotsByDate[dateStr]) {
        return refreshSlotsForDate(dateStr);
    }
    return state.slotsByDate[dateStr];
}

function applyDailyWindow(wkS, wkE, weS, weE, fb) {
    if (!wkS || !wkE || !weS || !weE) {
        setStatusFeedback(fb, false, 'Hiányzó nyitvatartási időérték — nem lett mentve.');
        return;
    }
    if (wkS >= wkE) {
        setStatusFeedback(fb, false, 'A hétköznapi nyitásnak korábbinak kell lennie a zárásnál!');
        return;
    }
    if (weS >= weE) {
        setStatusFeedback(fb, false, 'A hétvégi nyitásnak korábbinak kell lennie a zárásnál!');
        return;
    }
    state.settings.openTime = wkS;
    state.settings.closeTime = wkE;
    state.settings.weekendOpen = weS;
    state.settings.weekendClose = weE;
    Object.keys(state.slotsByDate).forEach(function (dk) {
        refreshSlotsForDate(dk);
    });
    const ok = saveState();
    renderAll();
    if (ok) {
        setStatusFeedback(fb, true, 'Alapértelmezett nyitvatartás elmentve (' + wkS + '–' + wkE + ' / hétvége: ' + weS + '–' + weE + ').');
    } else {
        setStatusFeedback(fb, false, 'Nem sikerült elmenteni az alapértelmezett nyitvatartást!');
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
    const maxDays = Math.max(1, Number((state.settings && state.settings.maxDaysAhead) || 7) || 7);
    const badgeEl = document.querySelector('.cal-badge');
    if (badgeEl) {
        badgeEl.textContent = 'Gördülő ' + maxDays + ' napos ablak';
    }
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
        const dStr = shiftDate(todayStr, i);
        const hasCustom = Boolean(state.customWindows && state.customWindows[dStr]);
        const bookable = isDateBookable(dStr, todayStr);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cal-day ' + (!bookable ? 'is-closed' : (hasCustom ? 'is-custom-open' : 'is-open')) + (dStr === currentDate ? ' is-selected' : '');
        const lp = dStr.split('-');
        const iconSvg = !bookable
            ? '<svg class="cal-day-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="rgba(201,59,59,0.28)" stroke="#f87171" stroke-width="2.2"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="#fee2e2" stroke-width="2.4" stroke-linecap="round"/></svg>'
            : '<svg class="cal-day-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="rgba(45,157,98,0.3)" stroke="#34d399" stroke-width="2.2"/><path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#ecfdf5" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        btn.innerHTML = iconSvg + '<span>' + lp[1] + '.' + lp[2] + '.</span><span class="cal-day-sub">' + (!bookable ? 'Zárva' : (hasCustom ? 'Egyedi nyitva' : 'Nyitva')) + '</span>';
        btn.addEventListener('click', function () {
            currentDate = dStr;
            hideDayToggleConfirm();
            renderAll();
        });
        quickCalGrid.appendChild(btn);
    }
    const win = getWindowForDate(currentDate);
    const titleEl = document.getElementById('day-editor-title');
    if (titleEl) titleEl.textContent = 'Kiválasztott nap: ' + currentDate;
    const isSelectedBookable = isDateBookable(currentDate, todayStr);
    const statusBtn = document.getElementById('day-editor-status');
    if (statusBtn) {
        if (!isSelectedBookable) {
            statusBtn.className = 'legend-item legend-red';
            statusBtn.textContent = '✕ Zárva';
        } else if (win.isCustom) {
            statusBtn.className = 'legend-item legend-green';
            statusBtn.textContent = '★ Egyedi nyitva';
        } else {
            statusBtn.className = 'legend-item legend-green';
            statusBtn.textContent = '✓ Nyitva';
        }
    }
    populateSelect(document.getElementById('day-custom-start'), START_OPTIONS, win.start);
    populateSelect(document.getElementById('day-custom-end'), END_OPTIONS, win.end);
    const resetBtn = document.getElementById('day-custom-reset-btn');
    if (resetBtn) resetBtn.classList.toggle('hidden', !win.isCustom);
}

const BK_WEEKDAYS = ['Vasárnap', 'Hétfő', 'Kedd', 'Szerda', 'Csütörtök', 'Péntek', 'Szombat'];

/* A 90 perces kezeles masodik oraja kulon foglaláskent van eltarolva.
   A kartyan nem onallo vendegkent, hanem a folytatasakent jelenjen meg. */
function bkSlotLabelFor(entry) {
    const b = entry.booking;
    if (isAutoBlockBooking(b)) return { cls: 'is-cont', who: 'a 90 perces kezelés folytatása', what: '' };
    return { cls: 'is-booked', who: b.name || '(névtelen)', what: b.treatment || '' };
}

function buildBookingDayCard(dateStr, todayStr) {
    const win = getWindowForDate(dateStr);
    const startH = parseInt(String(win.start).slice(0, 2), 10);
    const endH = parseInt(String(win.end).slice(0, 2), 10);
    const entries = getBookingsForDate(dateStr, true);
    const byTime = {};
    entries.forEach(function (e) { if (e.booking && e.booking.time) byTime[e.booking.time] = e; });

    /* 90 perces kezeles = 90 perc + 30 perc pihi, vagyis ket teljes ora.
       Nem ket kulon sorkent jelenik meg, hanem egyetlen 15:00 - 17:00 blokkent,
       a masodik orat pedig kihagyjuk a listabol. */
    const spanTwoHours = {};   // a 90 perces foglalás kezdo oraja
    const swallowed = {};      // az altala elnyelt kovetkezo ora
    Object.keys(byTime).forEach(function (t) {
        const b = byTime[t].booking;
        if (!b || isAutoBlockBooking(b)) return;
        if (!/90\s*perc/i.test(String(b.treatment || ''))) return;
        const h = parseInt(String(t).slice(0, 2), 10);
        if (!isFinite(h)) return;
        spanTwoHours[t] = String(h + 2).padStart(2, '0') + ':00';
        swallowed[String(h + 1).padStart(2, '0') + ':00'] = true;
    });

    const closed = Boolean(state.closedDates && state.closedDates[dateStr]) &&
                   !(state.openDates && state.openDates[dateStr]);
    const d = parseLocalDate(dateStr);
    const card = document.createElement('article');
    card.className = 'bk-card';
    if (dateStr === todayStr) card.classList.add('is-today');
    card.classList.add(closed ? 'is-closed' : 'is-open');

    let takenCount = 0, totalSlots = 0;
    let rowsHtml = '';

    if (closed) {
        rowsHtml = '<p class="bk-note">Ez a nap le van zárva.</p>';
    } else if (!isFinite(startH) || !isFinite(endH) || endH <= startH) {
        rowsHtml = '<p class="bk-note">Nincs érvényes nyitvatartás erre a napra.</p>';
    } else {
        /* A nyitvatartas ES a tenylegesen lefoglalt orak unioja.
           Ha a nyitvatartast utolag szukitettek, a regi foglalás kulonben
           nyomtalanul eltunne a kartyarol. */
        const hours = [];
        for (let h = startH; h < endH; h++) hours.push(h);
        Object.keys(byTime).forEach(function (t) {
            const bh = parseInt(String(t).slice(0, 2), 10);
            if (isFinite(bh) && hours.indexOf(bh) === -1) hours.push(bh);
        });
        hours.sort(function (a, b) { return a - b; });

        hours.forEach(function (h) {
            const t = String(h).padStart(2, '0') + ':00';
            const outside = (h < startH || h >= endH);

            // a 90 perces foglalás masodik oraja nem kap sajat sort
            if (swallowed[t]) {
                if (!outside) { totalSlots++; takenCount++; }
                return;
            }

            if (!outside) totalSlots++;
            const e = byTime[t];

            if (e) {
                if (!outside) takenCount++;
                const lab = bkSlotLabelFor(e);
                const until = spanTwoHours[t];
                rowsHtml += '<button type="button" class="bk-slot ' + lab.cls +
                    (until ? ' is-long' : '') + (outside ? ' is-outside' : '') +
                    '" data-key="' + escapeHtml(e.key) + '">' +
                    '<span class="bk-time">' + t + (until ? '<em>&ndash;' + until + '</em>' : '') + '</span>' +
                    '<span class="bk-who">' + escapeHtml(lab.who) +
                    (lab.what ? '<small>' + escapeHtml(lab.what) + '</small>' : '') +
                    (until ? '<small>90 perc + 30 perc pihenő — két órát foglal</small>' : '') +
                    (outside ? '<small>nyitvatartáson kívül</small>' : '') +
                    '</span></button>';
            } else {
                rowsHtml += '<div class="bk-slot is-free"><span class="bk-time">' + t + '</span>' +
                    '<span class="bk-who">szabad</span></div>';
            }
        });
    }

    const bookable = isDateBookable(dateStr, todayStr);
    const future = !closed && !bookable && diffDaysLocal(dateStr, todayStr) > 0;
    if (future) card.classList.add('is-notyet');
    const hoursLabel = closed ? 'zárva' : (win.start + ' – ' + win.end + (win.isCustom ? ' (egyedi)' : ''));
    card.innerHTML =
        '<header class="bk-head">' +
            '<div><h3 class="bk-date">' + escapeHtml(dateStr) + '</h3>' +
            '<p class="bk-day">' + BK_WEEKDAYS[d.getDay()] + (dateStr === todayStr ? ' · ma' : '') + '</p></div>' +
            '<span class="bk-hours">' + escapeHtml(hoursLabel) + '</span>' +
        '</header>' +
        '<div class="bk-slots">' + rowsHtml + '</div>' +
        (totalSlots ? '<footer class="bk-foot">' + takenCount + ' / ' + totalSlots + ' óra foglalt' +
            (future ? ' · még nem foglalható' : '') + '</footer>' : '');

    card.querySelectorAll('.bk-slot[data-key]').forEach(function (btn) {
        btn.addEventListener('click', function () { openDetailModal(btn.getAttribute('data-key')); });
    });
    return card;
}

function renderBookingsTab() {
    const wrap = document.getElementById('bookings-cal');
    const empty = document.getElementById('bookings-empty');
    const pastWrap = document.getElementById('bookings-past-wrap');
    const pastBox = document.getElementById('bookings-past');
    const pastCount = document.getElementById('bookings-past-count');
    if (!wrap || !empty) return;

    wrap.innerHTML = '';
    if (pastBox) pastBox.innerHTML = '';

    const todayStr = getTodayStr();
    // Mindig 8 napkartya latszik (teli 4x2 racs), fuggetlenul attol,
    // hogy a foglalhato ablak eppen hany napos.
    const BK_CARD_DAYS = 8;
    const windowDates = [];
    for (let i = 0; i < BK_CARD_DAYS; i++) windowDates.push(shiftDate(todayStr, i));

    // Minden mas nap, amin van foglalás (jellemzoen a mult) - kulon, lenyithatoan
    const otherDates = [];
    const seen = {};
    Object.keys(state.bookings || {}).forEach(function (k) {
        const b = state.bookings[k];
        if (!b || !b.date) return;
        if (windowDates.indexOf(b.date) !== -1) return;
        if (seen[b.date]) return;
        seen[b.date] = true;
        otherDates.push(b.date);
    });
    otherDates.sort().reverse();

    const anyBooking = Object.keys(state.bookings || {}).length > 0;
    if (!anyBooking && !windowDates.length) {
        empty.classList.remove('hidden');
        if (pastWrap) pastWrap.classList.add('hidden');
        return;
    }
    empty.classList.add('hidden');

    windowDates.forEach(function (ds) { wrap.appendChild(buildBookingDayCard(ds, todayStr)); });

    if (pastWrap && pastBox) {
        if (otherDates.length) {
            otherDates.forEach(function (ds) { pastBox.appendChild(buildBookingDayCard(ds, todayStr)); });
            if (pastCount) pastCount.textContent = String(otherDates.length);
            pastWrap.classList.remove('hidden');
        } else {
            pastWrap.classList.add('hidden');
        }
    }
}

function openDetailModal(k) {
    const b = state.bookings[k];
    if (!b) return;
    activeDetailKey = k;
    const bodyEl = document.getElementById('detail-body');
    const confirmBox = document.getElementById('detail-confirm-box');
    const modal = document.getElementById('detail-modal');
    if (confirmBox) confirmBox.classList.add('hidden');
    if (bodyEl) {
        const rows = [
            { label: 'Időpont', val: (b.date || '') + ' ' + (b.time || '') },
            { label: 'Vendég', val: b.name || '-' },
            { label: 'Kezelés', val: b.treatment || '-' },
            { label: 'Telefon', val: b.phone || '-' },
            { label: 'E-mail', val: b.email || '-' }
        ];
        if (b.notes) {
            rows.push({ label: 'Megjegyzés', val: b.notes });
        }
        bodyEl.innerHTML = rows.map(function (r) {
            return '<div class="detail-row"><div class="detail-label">' + escapeHtml(r.label) + '</div><div class="detail-val">' + escapeHtml(r.val) + '</div></div>';
        }).join('');
    }
    if (modal) modal.classList.remove('hidden');
}

function renderStatsTab() {
    const todayStr = getTodayStr();
    const allBookings = Object.values(state.bookings || {}).filter(function (b) {
        return b && !isAutoBlockBooking(b);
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
    const emailEl = document.getElementById('set-email');
    const phoneEl = document.getElementById('set-phone');
    const durEl = document.getElementById('set-duration');
    const cancelHoursEl = document.getElementById('set-cancel-hours');
    const cancelTplEl = document.getElementById('set-cancel-template');
    if (emailEl) emailEl.value = state.settings.email || '';
    if (phoneEl) phoneEl.value = state.settings.phone || '';
    if (durEl) durEl.value = state.settings.duration || '60';
    if (cancelHoursEl) cancelHoursEl.value = state.settings.cancelHours || '3';
    if (cancelTplEl) cancelTplEl.value = state.settings.cancelTemplate || DEFAULT_CANCEL_TEMPLATE;
}

window.__moshokuOnCloudState = function (remoteState) {
    if (!remoteState || typeof remoteState !== 'object') return;
    remoteState.closedDates = remoteState.closedDates || {};
    remoteState.openDates = remoteState.openDates || {};
    remoteState.customWindows = remoteState.customWindows || {};
    remoteState.passes = Array.isArray(remoteState.passes) ? remoteState.passes : [];
    remoteState.vouchers = Array.isArray(remoteState.vouchers) ? remoteState.vouchers : [];
    remoteState.redemptionLog = remoteState.redemptionLog && typeof remoteState.redemptionLog === 'object' ? remoteState.redemptionLog : {};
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
    const loginError = document.getElementById('login-error');
    const loginBtn = document.getElementById('google-login-btn');
    const logoutBtn = document.getElementById('logout-btn');
    const manualSyncBtn = document.getElementById('manual-sync-btn');

    function showLoginError(message) {
        if (!loginError) return;
        loginError.textContent = message;
        loginError.classList.remove('hidden');
    }

    function showAdmin(visible) {
        if (loginScreen) loginScreen.classList.toggle('hidden', visible);
        if (adminApp) adminApp.classList.toggle('hidden', !visible);
    }

    function clearLocalData() {
        try {
            [STORAGE_KEY, SYNC_KEY, AUTH_KEY].forEach(function (k) { localStorage.removeItem(k); });
            sessionStorage.removeItem(AUTH_KEY);
        } catch (e) {}
        state = createDefaultState();
        activeDetailKey = null;
        if (typeof window.__moshokuResetPassSearch === 'function') window.__moshokuResetPassSearch();
        document.querySelectorAll('.modal-backdrop').forEach(function (m) { m.classList.add('hidden'); });
    }

    /* Az admin felület csak akkor nyílik meg, ha a felhő ténylegesen kiadja az adatokat */
    async function handleAuth(user) {
        if (!user) {
            showAdmin(false);
            clearLocalData();
            return;
        }
        try {
            await window.__moshokuCloudPull();
        } catch (err) {
            console.warn('Belépés utáni betöltési hiba:', err);
            showLoginError(err && err.code === 'permission-denied'
                ? 'Ennek a Google-fióknak nincs admin jogosultsága.'
                : 'Nem sikerült betölteni az adatokat. Ellenőrizd a kapcsolatot, és próbáld újra.');
            await window.__moshokuLogout();
            return;
        }
        if (loginError) loginError.classList.add('hidden');
        showAdmin(true);
        renderAll();
        handleUrlQrParams();
    }

    window.addEventListener('moshoku-auth', function (e) { handleAuth(e.detail.user); });
    if (window.__moshokuUser !== undefined) handleAuth(window.__moshokuUser);

    if (loginBtn) {
        loginBtn.addEventListener('click', function () {
            if (loginError) loginError.classList.add('hidden');
            if (typeof window.__moshokuLogin !== 'function') {
                showLoginError('A bejelentkezés nem töltődött be. Frissítsd az oldalt!');
                return;
            }
            window.__moshokuLogin().catch(function (err) {
                const code = (err && err.code) || '';
                console.warn('Bejelentkezési hiba:', err);
                if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
                if (code === 'auth/popup-blocked') showLoginError('A böngésző letiltotta a felugró ablakot. Engedélyezd, és próbáld újra!');
                else if (code === 'auth/unauthorized-domain') showLoginError('Ez a domain nincs engedélyezve a Firebase-ben (Authorized domains).');
                else showLoginError('Sikertelen bejelentkezés (' + (code || 'ismeretlen hiba') + ').');
            });
        });
    }

    if (logoutBtn) logoutBtn.addEventListener('click', function () {
        showAdmin(false);
        clearLocalData();
        if (typeof window.__moshokuLogout === 'function') window.__moshokuLogout();
    });

    if (manualSyncBtn) {
        manualSyncBtn.addEventListener('click', async function () {
            manualSyncBtn.disabled = true;
            manualSyncBtn.textContent = 'Frissítés...';
            try {
                if (typeof window.__moshokuCloudPull === 'function') {
                    await window.__moshokuCloudPull();
                } else {
                    state = loadState();
                    renderAll();
                }
                manualSyncBtn.textContent = '✓ Frissítve';
            } catch (err) {
                console.warn('Kézi szinkron hiba:', err);
                manualSyncBtn.textContent = '✕ Hiba';
            }
            setTimeout(function () {
                manualSyncBtn.disabled = false;
                manualSyncBtn.textContent = 'Szinkron frissítése';
            }, 1400);
        });
    }

    document.querySelectorAll('.tab-btn').forEach(function (btn) {
        btn.addEventListener('click', function () { switchAdminTab(btn.getAttribute('aria-controls')); });
    });
    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            const targetId = btn.getAttribute('data-close-modal');
            const m = document.getElementById(targetId);
            if (m) m.classList.add('hidden');
            if (targetId === 'detail-modal') {
                const confirmBox = document.getElementById('detail-confirm-box');
                if (confirmBox) confirmBox.classList.add('hidden');
            }
        });
    });
    document.querySelectorAll('[data-contrast-toggle]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            const on = document.body.classList.toggle('high-contrast');
            document.querySelectorAll('[data-contrast-toggle]').forEach(function (b) { b.setAttribute('aria-pressed', String(on)); });
        });
    });

    const applyWindowBtn = document.getElementById('apply-window-btn');
    if (applyWindowBtn) {
        applyWindowBtn.addEventListener('click', function () {
            applyDailyWindow(
                document.getElementById('win-weekday-start').value,
                document.getElementById('win-weekday-end').value,
                document.getElementById('win-weekend-start').value,
                document.getElementById('win-weekend-end').value,
                document.getElementById('window-feedback')
            );
        });
    }
    const prevDayBtn = document.getElementById('prev-day-btn');
    if (prevDayBtn) prevDayBtn.addEventListener('click', function () { currentDate = shiftDate(currentDate, -1); hideDayToggleConfirm(); renderAll(); });
    const nextDayBtn = document.getElementById('next-day-btn');
    if (nextDayBtn) nextDayBtn.addEventListener('click', function () { currentDate = shiftDate(currentDate, 1); hideDayToggleConfirm(); renderAll(); });
    const dateInput = document.getElementById('zone-date-input');
    if (dateInput) dateInput.addEventListener('change', function () { if (dateInput.value) { currentDate = dateInput.value; hideDayToggleConfirm(); renderAll(); } });

    const dayStatusBtn = document.getElementById('day-editor-status');
    const toggleBox = document.getElementById('day-toggle-confirm-box');
    const toggleText = document.getElementById('day-toggle-confirm-text');
    const toggleYesBtn = document.getElementById('day-toggle-confirm-yes');
    const toggleKeepBtn = document.getElementById('day-toggle-keep-btn');
    const toggleCancelBtn = document.getElementById('day-toggle-cancel-bookings-btn');
    const toggleNoBtn = document.getElementById('day-toggle-confirm-no');

    if (dayStatusBtn && toggleBox) {
        dayStatusBtn.addEventListener('click', function () {
            const targetDate = currentDate;
            const todayStr = getTodayStr();
            const bookable = isDateBookable(targetDate, todayStr);
            pendingDayToggleAction = { date: targetDate, mode: bookable ? 'close' : 'open' };

            if (!bookable) {
                if (toggleText) toggleText.textContent = 'Biztosan meg akarod nyitni a(z) ' + targetDate + ' napot?';
                if (toggleYesBtn) { toggleYesBtn.textContent = 'Igen, megnyitom'; toggleYesBtn.classList.remove('hidden'); }
                if (toggleKeepBtn) toggleKeepBtn.classList.add('hidden');
                if (toggleCancelBtn) toggleCancelBtn.classList.add('hidden');
                toggleBox.classList.remove('hidden');
                return;
            }

            const dayBookings = getBookingsForDate(targetDate, false);
            if (dayBookings.length > 0) {
                if (toggleText) {
                    toggleText.textContent = 'Figyelem: a(z) ' + targetDate + ' napon ' + dayBookings.length + ' meglévő foglalás van. Hogyan zárod le a napot?';
                }
                if (toggleYesBtn) toggleYesBtn.classList.add('hidden');
                if (toggleKeepBtn) toggleKeepBtn.classList.remove('hidden');
                if (toggleCancelBtn) toggleCancelBtn.classList.remove('hidden');
                toggleBox.classList.remove('hidden');
            } else {
                if (toggleText) toggleText.textContent = 'Biztosan le akarod zárni a(z) ' + targetDate + ' napot?';
                if (toggleYesBtn) { toggleYesBtn.textContent = 'Igen, lezárom'; toggleYesBtn.classList.remove('hidden'); }
                if (toggleKeepBtn) toggleKeepBtn.classList.add('hidden');
                if (toggleCancelBtn) toggleCancelBtn.classList.add('hidden');
                toggleBox.classList.remove('hidden');
            }
        });
    }

    if (toggleYesBtn) {
        toggleYesBtn.addEventListener('click', function () {
            if (!pendingDayToggleAction) return;
            if (pendingDayToggleAction.mode === 'open') {
                applyDayOpen(pendingDayToggleAction.date);
            } else {
                applyDayClose(pendingDayToggleAction.date, false);
            }
        });
    }
    if (toggleKeepBtn) {
        toggleKeepBtn.addEventListener('click', function () {
            if (!pendingDayToggleAction) return;
            applyDayClose(pendingDayToggleAction.date, false);
        });
    }
    if (toggleCancelBtn) {
        toggleCancelBtn.addEventListener('click', function () {
            if (!pendingDayToggleAction) return;
            applyDayClose(pendingDayToggleAction.date, true);
        });
    }
    if (toggleNoBtn) {
        toggleNoBtn.addEventListener('click', function () {
            hideDayToggleConfirm();
        });
    }

    const dayCustomSaveBtn = document.getElementById('day-custom-save-btn');
    if (dayCustomSaveBtn) {
        dayCustomSaveBtn.addEventListener('click', function () {
            const startVal = document.getElementById('day-custom-start').value;
            const endVal = document.getElementById('day-custom-end').value;
            const fb = document.getElementById('day-custom-feedback');
            if (!startVal || !endVal || startVal >= endVal) {
                setStatusFeedback(fb, false, 'A nyitási időpontnak korábbinak kell lennie a zárásnál!');
                return;
            }
            if (fb) fb.classList.add('hidden');
            state.customWindows[currentDate] = { start: startVal, end: endVal };
            state.openDates[currentDate] = true;
            delete state.closedDates[currentDate];
            refreshSlotsForDate(currentDate);
            saveState();
            renderAll();
        });
    }
    const dayCustomResetBtn = document.getElementById('day-custom-reset-btn');
    if (dayCustomResetBtn) {
        dayCustomResetBtn.addEventListener('click', function () {
            delete state.customWindows[currentDate];
            const fb = document.getElementById('day-custom-feedback');
            if (fb) fb.classList.add('hidden');
            refreshSlotsForDate(currentDate);
            saveState();
            renderAll();
        });
    }

    const manualModal = document.getElementById('manual-modal');
    const quickManualBtn = document.getElementById('quick-manual-btn');
    if (quickManualBtn && manualModal) {
        quickManualBtn.addEventListener('click', function () {
            document.getElementById('man-date').value = currentDate;
            populateSelect(document.getElementById('man-time'), START_OPTIONS, '10:00');
            manualModal.classList.remove('hidden');
        });
    }
    const manualForm = document.getElementById('manual-form');
    if (manualForm && manualModal) {
        manualForm.addEventListener('submit', function (e) {
            e.preventDefault();
            const d = document.getElementById('man-date').value;
            const t = document.getElementById('man-time').value;
            const slotKey = d + '_' + t;
            const existing = state.bookings && state.bookings[slotKey];
            if (existing) {
                alert('Ez az időpont (' + d + ' ' + t + ') már foglalt! Vendég: ' + (existing.name || 'Ismeretlen') + '. Válassz másik időpontot.');
                return;
            }
            ensureDaySlots(d)[t] = 'green';
            state.bookings[slotKey] = {
                date: d,
                time: t,
                name: document.getElementById('man-name').value.trim(),
                treatment: document.getElementById('man-treatment').value.trim(),
                phone: document.getElementById('man-phone').value.trim(),
                email: document.getElementById('man-email').value.trim(),
                notes: document.getElementById('man-notes').value.trim()
            };
            saveState(); manualModal.classList.add('hidden'); e.target.reset(); renderAll();
        });
    }

    const detailModal = document.getElementById('detail-modal');
    const detailDeleteBtn = document.getElementById('detail-delete-btn');
    const detailConfirmBox = document.getElementById('detail-confirm-box');
    const detailConfirmNo = document.getElementById('detail-confirm-no');
    const detailConfirmYes = document.getElementById('detail-confirm-yes');

    if (detailDeleteBtn && detailConfirmBox) {
        detailDeleteBtn.addEventListener('click', function () { detailConfirmBox.classList.remove('hidden'); });
    }
    if (detailConfirmNo && detailConfirmBox) {
        detailConfirmNo.addEventListener('click', function () { detailConfirmBox.classList.add('hidden'); });
    }
    if (detailConfirmYes && detailModal) {
        detailConfirmYes.addEventListener('click', function () {
            if (!activeDetailKey) return;
            const booking = state.bookings[activeDetailKey];
            const emailCheck = document.getElementById('detail-send-email-check');
            const sendCancelEmail = emailCheck ? emailCheck.checked : false;
            if (booking && sendCancelEmail && booking.email) {
                const tpl = (state.settings && state.settings.cancelTemplate) || DEFAULT_CANCEL_TEMPLATE;
                const msg = tpl.replace(/\{NEV\}/g, booking.name || 'Vendég').replace(/\{DATUM\}/g, booking.date || '').replace(/\{IDO\}/g, booking.time || '').replace(/\{KEZELES\}/g, booking.treatment || 'masszázs');
                sendAutoEmail(booking.email, 'Mo Shoku Therapy — Időpont lemondása (' + booking.date + ' ' + booking.time + ')', msg);
            }
            delete state.bookings[activeDetailKey];
            if (booking && booking.date && booking.time) {
                const timeHour = parseInt(String(booking.time).split(':')[0], 10);
                if (!isNaN(timeHour) && timeHour < 23) {
                    const nextKey = booking.date + '_' + String(timeHour + 1).padStart(2, '0') + ':00';
                    const nextBooking = state.bookings[nextKey];
                    const sameGuest = nextBooking && (
                        (booking.email && nextBooking.email && String(booking.email).toLowerCase() === String(nextBooking.email).toLowerCase()) ||
                        (booking.phone && nextBooking.phone && String(booking.phone).trim() === String(nextBooking.phone).trim())
                    );
                    const isAutoBlock = nextBooking && (
                        String(nextBooking.notes || '').indexOf('Automatikusan blokkolva') === 0 ||
                        (sameGuest && String(nextBooking.name || '').indexOf('90p + pihi') !== -1)
                    );
                    if (isAutoBlock) {
                        delete state.bookings[nextKey];
                    }
                }
                refreshSlotsForDate(booking.date);
            }
            activeDetailKey = null;
            if (detailConfirmBox) detailConfirmBox.classList.add('hidden');
            detailModal.classList.add('hidden');
            saveState();
            renderAll();
        });
    }

    const settingsForm = document.getElementById('settings-form');
    if (settingsForm) {
        settingsForm.addEventListener('submit', function (e) {
            e.preventDefault();
            state.settings.email = document.getElementById('set-email').value.trim();
            state.settings.phone = document.getElementById('set-phone').value.trim();
            state.settings.duration = document.getElementById('set-duration').value;
            state.settings.cancelHours = document.getElementById('set-cancel-hours').value;
            state.settings.cancelTemplate = document.getElementById('set-cancel-template').value.trim();
            const ok = saveState();
            const fb = document.getElementById('settings-saved-msg');
            setStatusFeedback(fb, ok, ok ? 'Beállítások elmentve!' : 'Nem sikerült elmenteni a beállításokat!');
        });
    }
});
