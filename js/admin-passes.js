/* ===== MOSHOKU THERAPY — BÉRLETEK & AJÁNDÉKUTALVÁNYOK (A6 Képeslap, 300 DPI) v2.3.3 ===== */
let activePassObj = null;
let activeVoucherObj = null;
let passSearchQuery = '';
const passDeductInFlight = new Set();
let passFeedbackTimer = null;

function showPassToast(message, isError) {
    const passesSection = document.getElementById('panel-passes');
    if (!passesSection) return;
    let toast = document.getElementById('pass-action-feedback');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'pass-action-feedback';
        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');
        const tableWrap = passesSection.querySelector('.table-wrap');
        if (tableWrap && tableWrap.parentNode) {
            tableWrap.parentNode.insertBefore(toast, tableWrap);
        } else {
            passesSection.appendChild(toast);
        }
    }
    if (typeof setStatusFeedback === 'function') {
        setStatusFeedback(toast, !isError, message);
    } else {
        toast.className = isError ? 'alert alert-error' : 'alert alert-success';
        toast.textContent = (isError ? '✕ ' : '✓ ') + message;
        toast.classList.remove('hidden');
    }
    if (passFeedbackTimer) clearTimeout(passFeedbackTimer);
    passFeedbackTimer = setTimeout(function () {
        toast.classList.add('hidden');
    }, 3600);
}

window.__moshokuResetPassSearch = function () {
    passSearchQuery = '';
    const input = document.getElementById('pass-search-input');
    if (input) input.value = '';
};

function randomVoucherSeg(len) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
}

function generateUniquePassId() {
    const existing = new Set((state.passes || []).map(function (p) { return p && p.id; }));
    let id = '';
    do {
        id = 'pass_' + Date.now() + '_' + randomVoucherSeg(5).toLowerCase();
    } while (existing.has(id));
    return id;
}

function generateUniqueVoucherCode() {
    const existing = new Set((state.vouchers || []).map(function (v) { return v && String(v.code || '').toUpperCase(); }));
    let code = '';
    do {
        code = 'MS-' + randomVoucherSeg(4) + '-' + randomVoucherSeg(4);
    } while (existing.has(code));
    return code;
}

function drawVoucherQRPattern(ctx, ox, oy, size, dataText) {
    const fullUrl = String(dataText || '').indexOf('http') === 0
        ? dataText
        : ('https://moshokutherapy.hu/?voucher=' + encodeURIComponent(dataText || ''));
    ctx.fillStyle = '#f8f5ee';
    ctx.fillRect(ox, oy, size, size);
    if (typeof window.qrcode !== 'function') {
        ctx.fillStyle = '#14110d';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('QR hiba', ox + size / 2, oy + size / 2);
        return;
    }
    const qr = window.qrcode(0, 'M');
    qr.addData(fullUrl);
    qr.make();
    const count = qr.getModuleCount();
    const pad = 3;
    const cell = size / (count + pad * 2);
    ctx.fillStyle = '#14110d';
    for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
            if (qr.isDark(r, c)) {
                ctx.fillRect(ox + (c + pad) * cell, oy + (r + pad) * cell, cell + 0.35, cell + 0.35);
            }
        }
    }
}

/* ===== BÉRLET — ÁLLÓ KÉPESLAP (105 × 148 mm, 300 DPI = 1240 × 1748 px) ===== */
function drawPassCardCanvas(p) {
    const passCardCanvas = document.getElementById('pass-card-canvas');
    if (!passCardCanvas || !p) return;
    const ctx = passCardCanvas.getContext('2d');
    const W = 620, H = 874;
    const sx = passCardCanvas.width / W, sy = passCardCanvas.height / H;
    ctx.save();
    ctx.setTransform(sx, 0, 0, sy, 0, 0);

    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.32, 40, W * 0.5, H * 0.5, H * 0.68);
    bgGrad.addColorStop(0, '#231b12'); bgGrad.addColorStop(0.55, '#120e09'); bgGrad.addColorStop(1, '#090705');
    ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, W, H);

    ctx.save(); ctx.strokeStyle = 'rgba(200,169,126,0.06)'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 44) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 44) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.restore();

    ctx.strokeStyle = '#c8a97e'; ctx.lineWidth = 4; ctx.strokeRect(18, 18, W - 36, H - 36);
    ctx.strokeStyle = 'rgba(227,200,159,0.45)'; ctx.lineWidth = 1.5; ctx.strokeRect(30, 30, W - 60, H - 60);

    const logoCx = W * 0.5, logoCy = 104, logoR = 46;
    ctx.save(); ctx.beginPath(); ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0a07'; ctx.fill(); ctx.strokeStyle = '#c8a97e'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.clip();
    if (typeof brandLogoImg !== 'undefined' && brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) {
        ctx.drawImage(brandLogoImg, logoCx - logoR, logoCy - logoR, logoR * 2, logoR * 2);
    } else {
        ctx.strokeStyle = '#e3c89f'; ctx.lineWidth = 2.2; ctx.beginPath();
        for (let a = 0; a < Math.PI * 10; a += 0.12) {
            const r = (a / (Math.PI * 10)) * (logoR - 5);
            const px = logoCx + Math.cos(a) * r, py = logoCy + Math.sin(a) * r;
            if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
    }
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#e3c89f'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillText('MO SHOKU THERAPY  •  BUDAPEST', W * 0.5, 178);
    ctx.fillStyle = '#c8a97e'; ctx.font = 'italic 16px Georgia, serif'; ctx.fillText('Csend, egyensúly és valódi figyelem', W * 0.5, 202);

    const total = Math.max(1, Number(p.total) || 5);
    const remaining = Math.max(0, Number(p.remaining) || 0);
    const usedCount = Math.max(0, total - remaining);

    ctx.fillStyle = '#f4f1ea'; ctx.font = 'bold 34px "Times New Roman", Times, serif'; ctx.fillText(total + ' ALKALMAS BÉRLET', W * 0.5, 254);
    ctx.fillStyle = '#e3c89f'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillText(p.treatment || 'Érvényes egy 60 perces masszázsra', W * 0.5, 280);
    ctx.strokeStyle = 'rgba(200,169,126,0.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(64, 298); ctx.lineTo(W - 64, 298); ctx.stroke();

    function getSlashAngle(index, passId) {
        const str = String(passId || 'pass') + '_' + index;
        let hash = 0;
        for (let k = 0; k < str.length; k++) { hash = ((hash << 5) - hash) + str.charCodeAt(k); hash |= 0; }
        const presets = [-0.52, -0.35, 0.42, -0.78, 0.62, -0.22, 0.30];
        return presets[Math.abs(hash) % presets.length];
    }

    function drawGoldCoinBody(x, y, r, label) {
        const grad = ctx.createRadialGradient(x - r * 0.25, y - r * 0.28, r * 0.1, x, y, r);
        grad.addColorStop(0, '#fff2d1'); grad.addColorStop(0.55, '#d4b079'); grad.addColorStop(1, '#8c6a38');
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = grad; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#e8cf9e'; ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, Math.PI * 2); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(70,48,20,0.55)'; ctx.stroke();
        ctx.fillStyle = '#1b140c'; ctx.font = 'bold ' + Math.round(r * 0.72) + 'px "Times New Roman", Times, serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x, y + 1);
    }

    function drawSamuraiIcon(sx2, sy2) {
        ctx.save(); ctx.translate(sx2, sy2);
        ctx.strokeStyle = '#e3c89f'; ctx.fillStyle = '#14110d'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(-15, 22); ctx.lineTo(15, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -10, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-16, -13); ctx.lineTo(0, -23); ctx.lineTo(16, -13); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.strokeStyle = '#fff5e0'; ctx.lineWidth = 2.2; ctx.moveTo(6, 4); ctx.lineTo(25, -15); ctx.stroke();
        ctx.restore();
    }

    const maxPerRow = total <= 3 ? total : (total <= 6 ? 3 : 4);
    const rows = Math.ceil(total / maxPerRow);
    const coinR = rows > 2 ? 32 : 42;
    const gapX = rows > 2 ? 116 : 148;
    const gapY = rows > 2 ? 96 : 118;
    const blockHeight = (rows - 1) * gapY;
    const startY = 420 - blockHeight * 0.5;

    for (let i = 0; i < total; i++) {
        const row = Math.floor(i / maxPerRow), col = i % maxPerRow;
        const countInRow = row === rows - 1 ? total - row * maxPerRow : maxPerRow;
        const cx = W * 0.5 - ((countInRow - 1) * gapX) * 0.5 + col * gapX;
        const cy = startY + row * gapY;
        if (i >= usedCount) {
            drawGoldCoinBody(cx, cy, coinR, String(i + 1));
        } else {
            const angle = getSlashAngle(i, p.id), sep = 5;
            const nx = -Math.sin(angle) * sep, ny = Math.cos(angle) * sep;
            ctx.save(); ctx.translate(cx - nx, cy - ny); ctx.rotate(angle); ctx.beginPath(); ctx.rect(-coinR - 8, -coinR - 8, (coinR + 8) * 2, coinR + 8); ctx.clip(); ctx.rotate(-angle); drawGoldCoinBody(0, 0, coinR, String(i + 1)); ctx.restore();
            ctx.save(); ctx.translate(cx + nx, cy + ny); ctx.rotate(angle); ctx.beginPath(); ctx.rect(-coinR - 8, 0, (coinR + 8) * 2, coinR + 8); ctx.clip(); ctx.rotate(-angle); drawGoldCoinBody(0, 0, coinR, String(i + 1)); ctx.restore();
            ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle); ctx.strokeStyle = 'rgba(255, 65, 65, 0.85)'; ctx.lineWidth = 5.5; ctx.shadowColor = '#ff3838'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(-coinR - 14, 0); ctx.lineTo(coinR + 14, 0); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.shadowBlur = 0; ctx.beginPath(); ctx.moveTo(-coinR - 10, 0); ctx.lineTo(coinR + 10, 0); ctx.stroke(); ctx.restore();
            [[-22, -16], [18, -20], [26, 10], [-14, 18], [4, -26]].forEach(function (sp) { ctx.beginPath(); ctx.arc(cx + sp[0], cy + sp[1], 2.5, 0, Math.PI * 2); ctx.fillStyle = '#ffe89c'; ctx.fill(); });
            drawSamuraiIcon(cx + coinR * 0.72, cy + coinR * 0.56);
        }
    }

    ctx.strokeStyle = 'rgba(200,169,126,0.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(64, 566); ctx.lineTo(W - 64, 566); ctx.stroke();

    const baseD = p.createdAt ? new Date(p.createdAt) : new Date();
    const expD = new Date(baseD.getFullYear(), baseD.getMonth() + 6, baseD.getDate());
    const expStr = expD.getFullYear() + '. ' + String(expD.getMonth() + 1).padStart(2, '0') + '. ' + String(expD.getDate()).padStart(2, '0') + '.';

    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#c8a97e'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillText('TULAJDONOS / MEGJEGYZÉS', 58, 614);
    const trimmedOwner = String(p.name || '').trim();
    if (trimmedOwner) {
        ctx.fillStyle = '#f4f1ea'; ctx.font = 'bold 20px Georgia, serif';
        ctx.fillText(trimmedOwner.length > 26 ? trimmedOwner.slice(0, 26) + '…' : trimmedOwner, 58, 644);
    } else {
        ctx.fillStyle = 'rgba(227,200,159,0.72)'; ctx.font = '16px system-ui, sans-serif';
        ctx.fillText('................................................', 58, 644);
    }

    ctx.fillStyle = '#c8a97e'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillText('ÉRVÉNYESSÉG', 58, 692);
    ctx.fillStyle = '#f4f1ea'; ctx.font = '17px system-ui, sans-serif'; ctx.fillText(expStr + ' (+6 hónap)', 58, 718);

    ctx.fillStyle = '#b5bac4'; ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('1143 Budapest, Hungária krt. 35.', 58, 768);
    ctx.fillStyle = '#e3c89f'; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('www.moshokutherapy.hu  •  +36 70 433 5545', 58, 796);

    const pQrSize = 182, pQrX = W - 48 - pQrSize, pQrY = 586;
    ctx.fillStyle = '#f8f5ee'; ctx.fillRect(pQrX - 10, pQrY - 10, pQrSize + 20, pQrSize + 20);
    ctx.strokeStyle = '#c8a97e'; ctx.lineWidth = 2.5; ctx.strokeRect(pQrX - 10, pQrY - 10, pQrSize + 20, pQrSize + 20);
    drawVoucherQRPattern(ctx, pQrX, pQrY, pQrSize, 'https://moshokutherapy.hu/?pass=' + encodeURIComponent(p.id || ''));

    ctx.textAlign = 'center'; ctx.fillStyle = '#c8a97e'; ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('ONLINE FOGLALÁS & ELLENŐRZÉS', pQrX + pQrSize / 2, pQrY + pQrSize + 24);
    ctx.restore();
}

function getPassCardEmailImage(p) {
    const passCardCanvas = document.getElementById('pass-card-canvas');
    if (!passCardCanvas || !p) return '';
    try {
        const prevActive = activePassObj;
        drawPassCardCanvas(p);
        const off = document.createElement('canvas'); off.width = 310; off.height = 437;
        off.getContext('2d').drawImage(passCardCanvas, 0, 0, off.width, off.height);
        if (prevActive) drawPassCardCanvas(prevActive);
        return off.toDataURL('image/jpeg', 0.45);
    } catch (err) { return ''; }
}

function openPassCardModal(p) {
    activePassObj = p;
    drawPassCardCanvas(p);
    const modal = document.getElementById('pass-card-modal');
    if (modal) modal.classList.remove('hidden');
}

function sortPassesWithSearch(list) {
    const q = String(passSearchQuery || '').trim().toLowerCase();
    return list.slice().sort(function (a, b) {
        if (q) {
            const aName = String(a.name || '').toLowerCase();
            const bName = String(b.name || '').toLowerCase();
            const aMatch = aName.indexOf(q) !== -1;
            const bMatch = bName.indexOf(q) !== -1;
            if (aMatch !== bMatch) return aMatch ? -1 : 1;
            const aStarts = aName.indexOf(q) === 0 ? 1 : 0;
            const bStarts = bName.indexOf(q) === 0 ? 1 : 0;
            if (aStarts !== bStarts) return bStarts - aStarts;
        }
        return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
    });
}

async function handleManualPassDeduct(p, tot, deductBtn) {
    if (!p || !p.id) return;
    if (passDeductInFlight.has(p.id)) {
        showPassToast('A levonás már folyamatban van — várj egy pillanatot.', true);
        return;
    }
    const nowTs = Date.now();
    if (p.lastDeductAt && (nowTs - Number(p.lastDeductAt)) < 1500) {
        showPassToast('Dupla levonás megakadályozva (1,5 mp-en belül már történt levonás).', true);
        return;
    }
    if ((Number(p.remaining) || 0) <= 0) {
        showPassToast('Ez a bérlet már elfogyott (0 / ' + tot + ' alkalom).', true);
        return;
    }

    passDeductInFlight.add(p.id);
    if (deductBtn) deductBtn.disabled = true;

    const opId = 'deduct_' + p.id + '_' + nowTs + '_' + randomVoucherSeg(4);

    try {
        if (typeof window.__moshokuRedeemTransaction === 'function') {
            const txRes = await window.__moshokuRedeemTransaction({
                kind: 'pass',
                identifier: p.id,
                fallbackState: state,
                operationId: opId
            });
            if (!txRes || !txRes.ok) {
                if (txRes && txRes.reason === 'EMPTY_PASS') {
                    showPassToast('Ez a bérlet már elfogyott (másik eszközön levonva).', true);
                } else if (txRes && txRes.reason === 'TOO_FAST') {
                    showPassToast('Dupla levonás megakadályozva a felhőben.', true);
                } else {
                    showPassToast('Felhős levonási hiba — nem történt dupla terhelés.', true);
                }
                if (typeof window.__moshokuCloudPull === 'function') await window.__moshokuCloudPull();
                return;
            }
            if (txRes.state && typeof window.__moshokuOnCloudState === 'function') {
                window.__moshokuOnCloudState(txRes.state);
            }
            const updatedPass = (state.passes || []).find(function (item) { return item && item.id === p.id; }) || p;
            if (updatedPass.email && typeof sendAutoEmail === 'function') {
                sendAutoEmail(
                    updatedPass.email,
                    'Mo Shoku Therapy — Bérlet egyenleg frissítve (' + updatedPass.remaining + '/' + updatedPass.total + ')',
                    'Kedves ' + updatedPass.name + '!\n\nLevontunk 1 alkalmat a(z) ' + updatedPass.treatment + ' bérletedből.\n\n• Hátralévő alkalmak száma: ' + updatedPass.remaining + ' / ' + updatedPass.total + '.\n\nKöszönjük, hogy minket választottál!\nMo Shoku Therapy',
                    { pass_image: getPassCardEmailImage(updatedPass) }
                );
            }
            showPassToast('1 alkalom levonva (' + updatedPass.remaining + ' / ' + updatedPass.total + ').', false);
            return;
        }

        p.remaining = Number(p.remaining) - 1;
        p.lastDeductAt = nowTs;
        state.redemptionLog = state.redemptionLog || {};
        state.redemptionLog[opId] = { kind: 'pass', identifier: p.id, at: nowTs };
        if (p.email && typeof sendAutoEmail === 'function') {
            sendAutoEmail(
                p.email,
                'Mo Shoku Therapy — Bérlet egyenleg frissítve (' + p.remaining + '/' + p.total + ')',
                'Kedves ' + p.name + '!\n\nLevontunk 1 alkalmat a(z) ' + p.treatment + ' bérletedből.\n\n• Hátralévő alkalmak száma: ' + p.remaining + ' / ' + p.total + '.\n\nKöszönjük, hogy minket választottál!\nMo Shoku Therapy',
                { pass_image: getPassCardEmailImage(p) }
            );
        }
        saveState();
        renderAll();
        showPassToast('1 alkalom levonva (' + p.remaining + ' / ' + p.total + ').', false);
    } finally {
        passDeductInFlight.delete(p.id);
        if (deductBtn) deductBtn.disabled = false;
    }
}

function renderPassesTab() {
    const tbody = document.getElementById('passes-tbody');
    const empty = document.getElementById('passes-empty');
    const usedTbody = document.getElementById('passes-used-tbody');
    const usedEmpty = document.getElementById('passes-used-empty');
    const usedCountEl = document.getElementById('passes-used-count');
    if (!tbody || !empty) return;
    tbody.innerHTML = '';
    if (usedTbody) usedTbody.innerHTML = '';

    const activeList = [];
    const usedList = [];
    (state.passes || []).forEach(function (p) {
        if ((Number(p.remaining) || 0) > 0) activeList.push(p);
        else usedList.push(p);
    });

    const sortedActive = sortPassesWithSearch(activeList);
    const sortedUsed = sortPassesWithSearch(usedList);

    if (usedCountEl) usedCountEl.textContent = String(usedList.length);

    function appendPassRow(target, p, isUsed) {
        const rem = Math.max(0, Number(p.remaining) || 0);
        const tot = Math.max(1, Number(p.total) || 5);
        const tr = document.createElement('tr');
        const balanceHtml = isUsed
            ? '<span class="voucher-badge voucher-badge-used">✕ 0 / ' + tot + ' (Felhasználva)</span>'
            : '<strong>' + rem + ' / ' + tot + '</strong> alkalom';

        tr.innerHTML =
            '<td><strong>' + escapeHtml(p.name || 'Névtelen bérlet') + '</strong>' +
            (p.email ? '<br><span style="font-size:0.8rem;color:var(--text-muted);">' + escapeHtml(p.email) + '</span>' : '') +
            '<br><span style="font-size:0.75rem;color:var(--text-muted);font-family:monospace;">' + escapeHtml(p.id || '') + '</span></td>' +
            '<td>' + escapeHtml(p.treatment || '60 perces masszázs') + '</td>' +
            '<td>' + balanceHtml + '</td>';
        const td = document.createElement('td');
        td.className = 'table-actions';

        const cardBtn = document.createElement('button');
        cardBtn.className = 'btn btn-sm';
        cardBtn.textContent = 'Kártya & QR';
        cardBtn.addEventListener('click', function () { openPassCardModal(p); });
        td.appendChild(cardBtn);

        const deductBtn = document.createElement('button');
        deductBtn.className = 'btn btn-sm btn-primary';
        deductBtn.textContent = '−1 alkalom';
        deductBtn.addEventListener('click', function () {
            handleManualPassDeduct(p, tot, deductBtn);
        });
        td.appendChild(deductBtn);

        const delBtn = document.createElement('button');
        delBtn.className = 'btn btn-sm btn-danger';
        delBtn.textContent = 'Törlés';
        delBtn.addEventListener('click', function () {
            const label = p.name || p.id || 'ezt a bérletet';
            if (typeof window.confirm === 'function' && !window.confirm('Biztosan törlöd a bérletet: ' + label + '?')) {
                return;
            }
            const currentIdx = (state.passes || []).indexOf(p);
            if (currentIdx !== -1) {
                state.passes.splice(currentIdx, 1);
                saveState();
                renderAll();
            }
        });
        td.appendChild(delBtn);

        tr.appendChild(td);
        target.appendChild(tr);
    }

    if (!sortedActive.length) {
        empty.classList.remove('hidden');
    } else {
        empty.classList.add('hidden');
        sortedActive.forEach(function (p) { appendPassRow(tbody, p, false); });
    }

    if (usedTbody && usedEmpty) {
        if (!sortedUsed.length) {
            usedEmpty.classList.remove('hidden');
        } else {
            usedEmpty.classList.add('hidden');
            sortedUsed.forEach(function (p) { appendPassRow(usedTbody, p, true); });
        }
    }
}

/* ===== AJÁNDÉKUTALVÁNY — FEKVŐ KÉPESLAP (148 × 105 mm, 300 DPI = 1748 × 1240 px) ===== */
function drawVoucherCardCanvas(v) {
    const voucherCardCanvas = document.getElementById('voucher-card-canvas');
    if (!voucherCardCanvas || !v) return;
    const ctx = voucherCardCanvas.getContext('2d');
    const W = 874, H = 620;
    const sx = voucherCardCanvas.width / W, sy = voucherCardCanvas.height / H;
    ctx.save(); ctx.setTransform(sx, 0, 0, sy, 0, 0);

    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.35, 40, W * 0.5, H * 0.5, W * 0.72);
    bgGrad.addColorStop(0, '#261d13'); bgGrad.addColorStop(0.55, '#120e09'); bgGrad.addColorStop(1, '#080604');
    ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, W, H);

    ctx.save(); ctx.strokeStyle = 'rgba(200,169,126,0.06)'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.restore();

    ctx.strokeStyle = '#c8a97e'; ctx.lineWidth = 4; ctx.strokeRect(18, 18, W - 36, H - 36);
    ctx.strokeStyle = 'rgba(227,200,159,0.45)'; ctx.lineWidth = 1.5; ctx.strokeRect(30, 30, W - 60, H - 60);

    const logoCx = 104, logoCy = 104, logoR = 36;
    ctx.save(); ctx.beginPath(); ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0a07'; ctx.fill(); ctx.strokeStyle = '#c8a97e'; ctx.lineWidth = 2.2; ctx.stroke(); ctx.clip();
    if (typeof brandLogoImg !== 'undefined' && brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) ctx.drawImage(brandLogoImg, logoCx - logoR, logoCy - logoR, logoR * 2, logoR * 2);
    ctx.restore();

    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#e3c89f'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillText('MO SHOKU THERAPY  •  BUDAPEST', 158, 98);
    ctx.fillStyle = '#c8a97e'; ctx.font = 'italic 16px Georgia, serif'; ctx.fillText('Csend, egyensúly és valódi figyelem', 158, 122);

    ctx.fillStyle = '#b5bac4'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.fillText('EXKLUZÍV', 66, 206);
    ctx.fillStyle = '#f4f1ea'; ctx.font = 'bold 44px Georgia, serif'; ctx.fillText('AJÁNDÉKUTALVÁNY', 66, 254);
    ctx.strokeStyle = 'rgba(200,169,126,0.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(66, 278); ctx.lineTo(560, 278); ctx.stroke();

    const trimmedRecipient = String(v.name || '').trim();
    ctx.fillStyle = '#c8a97e'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillText('FELHASZNÁLHATÓ', 66, 326);
    if (trimmedRecipient) {
        ctx.fillStyle = '#f4f1ea'; ctx.font = 'bold 26px Georgia, serif';
        ctx.fillText(trimmedRecipient.length > 28 ? trimmedRecipient.slice(0, 28) + '…' : trimmedRecipient, 66, 362);
    } else {
        ctx.fillStyle = 'rgba(227,200,159,0.72)'; ctx.font = '18px system-ui, sans-serif';
        ctx.fillText('................................................', 66, 362);
    }

    ctx.fillStyle = '#c8a97e'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillText('KEZELÉS / ÉRTÉK', 66, 418);
    ctx.fillStyle = '#f4f1ea'; ctx.font = 'bold 22px system-ui, sans-serif'; ctx.fillText(v.value || '60 perces masszázs', 66, 450);

    const baseD = v.createdAt ? new Date(v.createdAt) : new Date();
    const expD = new Date(baseD.getFullYear(), baseD.getMonth() + 6, baseD.getDate());
    const expStr = expD.getFullYear() + '. ' + String(expD.getMonth() + 1).padStart(2, '0') + '. ' + String(expD.getDate()).padStart(2, '0') + '.';
    ctx.fillStyle = '#b5bac4'; ctx.font = '15px system-ui, sans-serif'; ctx.fillText('Érvényes: ' + expStr + ' (+6 hónap)', 66, 514);
    ctx.fillStyle = '#e3c89f'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillText('1143 Budapest, Hungária krt. 35.  •  +36 70 433 5545', 66, 544);

    const qrBox = 200, qrX = W - 66 - qrBox, qrY = 170;
    ctx.fillStyle = '#f8f5ee'; ctx.fillRect(qrX - 10, qrY - 10, qrBox + 20, qrBox + 20);
    ctx.strokeStyle = '#c8a97e'; ctx.lineWidth = 3; ctx.strokeRect(qrX - 10, qrY - 10, qrBox + 20, qrBox + 20);
    drawVoucherQRPattern(ctx, qrX, qrY, qrBox, 'https://moshokutherapy.hu/?voucher=' + encodeURIComponent(v.code || ''));

    ctx.textAlign = 'center';
    ctx.fillStyle = '#c8a97e'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillText('EGYEDI KÓD', qrX + qrBox / 2, qrY + qrBox + 38);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px monospace'; ctx.fillText(v.code, qrX + qrBox / 2, qrY + qrBox + 66);
    ctx.fillStyle = '#b5bac4'; ctx.font = '12px system-ui, sans-serif'; ctx.fillText('moshokutherapy.hu', qrX + qrBox / 2, qrY + qrBox + 92);

    if (v.used) {
        ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.22);
        ctx.fillStyle = 'rgba(201,59,59,0.88)'; ctx.fillRect(-190, -34, 380, 68);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.strokeRect(-190, -34, 380, 68);
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('FELHASZNÁLVA', 0, 0);
        ctx.restore();
    }
    ctx.restore();
}

function getVoucherEmailImage(v) {
    const voucherCardCanvas = document.getElementById('voucher-card-canvas');
    if (!voucherCardCanvas || !v) return '';
    try {
        const prevActive = activeVoucherObj;
        drawVoucherCardCanvas(v);
        const off = document.createElement('canvas'); off.width = 437; off.height = 310;
        off.getContext('2d').drawImage(voucherCardCanvas, 0, 0, off.width, off.height);
        if (prevActive) drawVoucherCardCanvas(prevActive);
        return off.toDataURL('image/jpeg', 0.45);
    } catch (err) { return ''; }
}

function openVoucherCardModal(v) {
    activeVoucherObj = v;
    drawVoucherCardCanvas(v);
    const recipientLabel = (v.name && String(v.name).trim()) || 'Vendég';
    const emailBody = 'Kedves ' + recipientLabel + '!\n\nElkészült az egyedi Mo Shoku Therapy ajándékutalványod!\n\n• Egyedi kód: ' + v.code + '\n• Beváltás: ' + v.value + '\n• Online időpontfoglalás: https://moshokutherapy.hu/?voucher=' + v.code + '\n\nVárunk szeretettel,\nMo Shoku Therapy';
    const toEl = document.getElementById('voucher-email-to');
    const subjEl = document.getElementById('voucher-email-subject');
    const bodyEl = document.getElementById('voucher-email-body');
    const mailtoEl = document.getElementById('voucher-email-mailto');
    const modalEl = document.getElementById('voucher-card-modal');
    if (toEl) toEl.value = v.email || '';
    if (subjEl) subjEl.value = 'Mo Shoku Therapy — Ajándékutalvány (' + v.code + ')';
    if (bodyEl) bodyEl.value = emailBody;
    if (mailtoEl) mailtoEl.href = 'mailto:' + encodeURIComponent(v.email || '') + '?subject=' + encodeURIComponent('Mo Shoku Therapy — Ajándékutalvány (' + v.code + ')') + '&body=' + encodeURIComponent(emailBody);
    if (modalEl) modalEl.classList.remove('hidden');
}

function renderVouchersTab() {
    const tbody = document.getElementById('vouchers-tbody'), empty = document.getElementById('vouchers-empty');
    const usedTbody = document.getElementById('vouchers-used-tbody'), usedEmpty = document.getElementById('vouchers-used-empty');
    const usedCountEl = document.getElementById('vouchers-used-count');
    if (!tbody || !empty) return;
    tbody.innerHTML = ''; if (usedTbody) usedTbody.innerHTML = '';
    const validList = [], usedList = [];
    (state.vouchers || []).forEach(function (v) { if (v.used) usedList.push(v); else validList.push(v); });
    if (usedCountEl) usedCountEl.textContent = String(usedList.length);

    function appendRow(target, v) {
        const tr = document.createElement('tr');
        const badge = v.used ? '<span class="voucher-badge voucher-badge-used">✕ Felhasználva (' + escapeHtml(v.usedAt || '') + ')</span>' : '<span class="voucher-badge voucher-badge-valid">✓ Érvényes</span>';
        tr.innerHTML = '<td><strong style="font-family:monospace;letter-spacing:0.06em;">' + escapeHtml(v.code) + '</strong></td><td>' + escapeHtml(v.name || 'Névtelen utalvány') + (v.email ? '<br><span style="font-size:0.8rem;color:var(--text-muted);">' + escapeHtml(v.email) + '</span>' : '') + '</td><td>' + escapeHtml(v.value) + '</td><td>' + badge + '</td>';
        const td = document.createElement('td'); td.className = 'table-actions';
        const cardBtn = document.createElement('button'); cardBtn.className = 'btn btn-sm'; cardBtn.textContent = 'Kártya & QR'; cardBtn.addEventListener('click', function () { openVoucherCardModal(v); });
        td.appendChild(cardBtn);
        if (!v.used) {
            const checkBtn = document.createElement('button'); checkBtn.className = 'btn btn-sm btn-primary'; checkBtn.textContent = 'Beváltás';
            checkBtn.addEventListener('click', function () {
                if (typeof switchAdminTab === 'function') switchAdminTab('panel-qr');
                if (typeof window.showQrCheckResult === 'function') window.showQrCheckResult(v.code);
            });
            td.appendChild(checkBtn);
        }
        const delBtn = document.createElement('button'); delBtn.className = 'btn btn-sm btn-danger'; delBtn.textContent = 'Törlés';
        delBtn.addEventListener('click', function () {
            const label = v.code || 'ezt az utalványt';
            if (typeof window.confirm === 'function' && !window.confirm('Biztosan törlöd a(z) ' + label + ' utalványt?')) {
                return;
            }
            const currentIdx = (state.vouchers || []).indexOf(v);
            if (currentIdx !== -1) {
                state.vouchers.splice(currentIdx, 1);
                saveState();
                renderAll();
            }
        });
        td.appendChild(delBtn); tr.appendChild(td); target.appendChild(tr);
    }

    if (!validList.length) empty.classList.remove('hidden'); else { empty.classList.add('hidden'); validList.forEach(function (v) { appendRow(tbody, v); }); }
    if (usedTbody && usedEmpty) { if (!usedList.length) usedEmpty.classList.remove('hidden'); else { usedEmpty.classList.add('hidden'); usedList.forEach(function (v) { appendRow(usedTbody, v); }); } }
}

document.addEventListener('DOMContentLoaded', function () {
    const searchInput = document.getElementById('pass-search-input');
    if (searchInput) {
        searchInput.addEventListener('input', function () {
            passSearchQuery = searchInput.value || '';
            renderPassesTab();
        });
    }

    const passForm = document.getElementById('pass-form');
    if (passForm) {
        passForm.addEventListener('submit', function (e) {
            e.preventDefault();
            const total = 5;
            const pName = (document.getElementById('pass-name').value || '').trim();
            const pEmail = (document.getElementById('pass-email').value || '').trim().toLowerCase();
            const pTreatment = (document.getElementById('pass-treatment').value || '').trim() || '60 perces masszázs';
            const newPass = {
                id: generateUniquePassId(),
                name: pName,
                email: pEmail,
                treatment: pTreatment,
                total: total,
                remaining: total,
                createdAt: Date.now()
            };
            state.passes = Array.isArray(state.passes) ? state.passes : [];
            state.passes.unshift(newPass);
            if (pEmail && typeof sendAutoEmail === 'function') {
                sendAutoEmail(pEmail, 'Mo Shoku Therapy — Bérleted aktiválva (' + total + ' alkalom)', 'Kedves ' + (pName || 'Vendég') + '!\n\nBérletedet sikeresen aktiváltuk a Mo Shoku Therapy stúdióban.\n\n• Kezelés: ' + pTreatment + '\n• Hátralévő alkalmak: ' + total + ' / ' + total + ' alkalom\n\nVárunk szeretettel,\nMo Shoku Therapy', { pass_image: getPassCardEmailImage(newPass) });
            }
            const ok = saveState();
            passForm.reset();
            renderAll();
            showPassToast(
                ok
                    ? ('Bérlet létrehozva: ' + (pName || 'Névtelen bérlet') + ' (' + newPass.id + ').')
                    : 'Bérlet mentve helyben, de a szinkronizálásnál hiba történt.',
                !ok
            );
        });
    }

    const passDlBtn = document.getElementById('pass-download-png-btn');
    if (passDlBtn) {
        passDlBtn.addEventListener('click', function () {
            const c = document.getElementById('pass-card-canvas');
            if (!c || !activePassObj) return;
            const a = document.createElement('a');
            a.href = c.toDataURL('image/png');
            a.download = 'moshoku-berlet-105x148mm-300dpi.png';
            a.click();
        });
    }

    const voucherDlBtn = document.getElementById('voucher-download-png-btn');
    if (voucherDlBtn) {
        voucherDlBtn.addEventListener('click', function () {
            const c = document.getElementById('voucher-card-canvas');
            if (!c || !activeVoucherObj) return;
            const a = document.createElement('a');
            a.href = c.toDataURL('image/png');
            a.download = 'moshoku-utalvany-' + activeVoucherObj.code + '-148x105mm-300dpi.png';
            a.click();
        });
    }

    const voucherCopyBtn = document.getElementById('voucher-email-copy');
    if (voucherCopyBtn) {
        voucherCopyBtn.addEventListener('click', function () {
            const bodyEl = document.getElementById('voucher-email-body');
            if (navigator.clipboard && bodyEl) navigator.clipboard.writeText(bodyEl.value);
            const c = document.getElementById('voucher-email-copied');
            if (c) {
                c.classList.remove('hidden');
                setTimeout(function () { c.classList.add('hidden'); }, 2200);
            }
        });
    }

    const voucherForm = document.getElementById('voucher-form');
    if (voucherForm) {
        voucherForm.addEventListener('submit', function (e) {
            e.preventDefault();
            const vName = (document.getElementById('voucher-name').value || '').trim();
            const vEmail = (document.getElementById('voucher-email').value || '').trim().toLowerCase();
            const vValue = document.getElementById('voucher-value').value;
            const count = Math.max(1, Math.min(50, Number(document.getElementById('voucher-count').value) || 1));
            state.vouchers = Array.isArray(state.vouchers) ? state.vouchers : [];
            let firstCreated = null;
            for (let i = 0; i < count; i++) {
                const nv = {
                    id: 'vch_' + Date.now() + '_' + i + '_' + randomVoucherSeg(4).toLowerCase(),
                    code: generateUniqueVoucherCode(),
                    name: vName,
                    email: vEmail,
                    value: vValue,
                    used: false,
                    usedAt: '',
                    createdAt: Date.now() + i
                };
                state.vouchers.unshift(nv);
                if (!firstCreated) firstCreated = nv;
                if (vEmail && count === 1 && typeof sendAutoEmail === 'function') {
                    sendAutoEmail(vEmail, 'Mo Shoku Therapy — Ajándékutalvány (' + nv.code + ')', 'Kedves ' + (vName || 'Vendég') + '!\n\nElkészült az egyedi Mo Shoku Therapy ajándékutalványod!\n\n• Egyedi kód: ' + nv.code + '\n• Beváltás: ' + nv.value + '\n• Online időpontfoglalás: https://moshokutherapy.hu/?voucher=' + nv.code + '\n\nVárunk szeretettel,\nMo Shoku Therapy', { pass_image: getVoucherEmailImage(nv) });
                }
            }
            const ok = saveState();
            voucherForm.reset();
            renderAll();
            const fb = document.getElementById('voucher-feedback');
            if (fb && firstCreated) {
                const msg = count === 1
                    ? ('Elkészült a(z) ' + firstCreated.code + ' ajándékutalvány' + (vEmail ? ' és elküldtük e-mailben!' : '!'))
                    : (count + ' db egyedi QR-kódos ajándékutalvány sikeresen legenerálva!');
                if (typeof setStatusFeedback === 'function') {
                    setStatusFeedback(fb, ok, msg);
                } else {
                    fb.textContent = msg;
                    fb.classList.remove('hidden');
                }
            }
        });
    }
});