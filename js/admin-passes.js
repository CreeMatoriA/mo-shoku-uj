/* ===== MOSHOKU THERAPY — BÉRLETEK, AJÁNDÉKUTALVÁNYOK & QR-KÓD ELLENŐRZÉS ===== */
let activePassObj = null;
let activeVoucherObj = null;

function randomVoucherSeg(len) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
}

function generateUniqueVoucherCode() {
    let code = '';
    do { code = 'MS-' + randomVoucherSeg(4) + '-' + randomVoucherSeg(4); }
    while ((state.vouchers || []).some(function (v) { return v.code === code; }));
    return code;
}

function drawVoucherQRPattern(ctx, ox, oy, size, dataText) {
    const fullUrl = String(dataText || '').indexOf('http') === 0
        ? dataText
        : ('https://moshokutherapy.hu/admin.html?voucher=' + encodeURIComponent(dataText || ''));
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
    const qr = window.qrcode(0, 'L');
    qr.addData(fullUrl);
    qr.make();
    const count = qr.getModuleCount();
    const pad = 2;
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

function drawPassCardCanvas(p) {
    const passCardCanvas = document.getElementById('pass-card-canvas');
    if (!passCardCanvas || !p) return;
    const ctx = passCardCanvas.getContext('2d');
    const W = 900, H = 500;
    const sx = passCardCanvas.width / W, sy = passCardCanvas.height / H;
    ctx.save();
    ctx.setTransform(sx, 0, 0, sy, 0, 0);

    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.35, 40, W * 0.5, H * 0.5, W * 0.72);
    bgGrad.addColorStop(0, '#231b12'); bgGrad.addColorStop(0.55, '#120e09'); bgGrad.addColorStop(1, '#090705');
    ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, W, H);

    ctx.save(); ctx.strokeStyle = 'rgba(200,169,126,0.06)'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.restore();

    ctx.strokeStyle = '#c8a97e'; ctx.lineWidth = 4; ctx.strokeRect(16, 16, W - 32, H - 32);
    ctx.strokeStyle = 'rgba(227,200,159,0.45)'; ctx.lineWidth = 1.5; ctx.strokeRect(28, 28, W - 56, H - 56);

    const logoCx = W * 0.5, logoCy = 86, logoR = 38;
    ctx.save(); ctx.beginPath(); ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0a07'; ctx.fill(); ctx.strokeStyle = '#c8a97e'; ctx.lineWidth = 2; ctx.stroke(); ctx.clip();
    if (brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) {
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
    ctx.fillStyle = '#e3c89f'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.fillText('BUDAPEST  •  ZUGLÓ', W * 0.5, 146);
    ctx.fillStyle = '#c8a97e'; ctx.font = 'italic 15px Georgia, serif'; ctx.fillText('Csend, egyensúly és valódi figyelem', W * 0.5, 168);

    const total = Math.max(1, Number(p.total) || 5);
    const remaining = Math.max(0, Number(p.remaining) || 0);
    const usedCount = Math.max(0, total - remaining);

    ctx.fillStyle = '#f4f1ea'; ctx.font = 'bold 34px "Times New Roman", Times, serif'; ctx.fillText(total + ' ALKALMAS BÉRLET', W * 0.5, 208);
    ctx.strokeStyle = 'rgba(200,169,126,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(70, 224); ctx.lineTo(W - 70, 224); ctx.stroke();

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
        ctx.fillStyle = '#1b140c'; ctx.font = 'bold ' + Math.round(r * 0.72) + 'px Georgia, serif';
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

    const maxPerRow = Math.min(total, 5);
    const rows = Math.ceil(total / maxPerRow);
    const coinR = rows > 1 ? 28 : 34;
    const gapX = rows > 1 ? 92 : 118;
    const startY = rows > 1 ? 248 : 264;

    for (let i = 0; i < total; i++) {
        const row = Math.floor(i / maxPerRow), col = i % maxPerRow;
        const countInRow = row === rows - 1 ? total - row * maxPerRow : maxPerRow;
        const cx = W * 0.5 - ((countInRow - 1) * gapX) * 0.5 + col * gapX;
        const cy = startY + row * 92;
        if (i >= usedCount) {
            drawGoldCoinBody(cx, cy, coinR, String(i + 1));
        } else {
            const angle = getSlashAngle(i, p.id), sep = 4.5;
            const nx = -Math.sin(angle) * sep, ny = Math.cos(angle) * sep;
            ctx.save(); ctx.translate(cx - nx, cy - ny); ctx.rotate(angle); ctx.beginPath(); ctx.rect(-coinR - 8, -coinR - 8, (coinR + 8) * 2, coinR + 8); ctx.clip(); ctx.rotate(-angle); drawGoldCoinBody(0, 0, coinR, String(i + 1)); ctx.restore();
            ctx.save(); ctx.translate(cx + nx, cy + ny); ctx.rotate(angle); ctx.beginPath(); ctx.rect(-coinR - 8, 0, (coinR + 8) * 2, coinR + 8); ctx.clip(); ctx.rotate(-angle); drawGoldCoinBody(0, 0, coinR, String(i + 1)); ctx.restore();
            ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle); ctx.strokeStyle = 'rgba(255, 65, 65, 0.85)'; ctx.lineWidth = 5.5; ctx.shadowColor = '#ff3838'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(-coinR - 14, 0); ctx.lineTo(coinR + 14, 0); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.shadowBlur = 0; ctx.beginPath(); ctx.moveTo(-coinR - 10, 0); ctx.lineTo(coinR + 10, 0); ctx.stroke(); ctx.restore();
            [[-22, -16], [18, -20], [26, 10], [-14, 18], [4, -26]].forEach(function (sp) { ctx.beginPath(); ctx.arc(cx + sp[0], cy + sp[1], 2.5, 0, Math.PI * 2); ctx.fillStyle = '#ffe89c'; ctx.fill(); });
            drawSamuraiIcon(cx + coinR * 0.72, cy + coinR * 0.56);
        }
    }

    const baseD = p.createdAt ? new Date(p.createdAt) : new Date();
    const expD = new Date(baseD.getFullYear(), baseD.getMonth() + 6, baseD.getDate());
    const expStr = expD.getFullYear() + '. ' + String(expD.getMonth() + 1).padStart(2, '0') + '. ' + String(expD.getDate()).padStart(2, '0') + '.';

    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#c8a97e'; ctx.font = '18px system-ui, sans-serif'; ctx.fillText('Tulajdonos', 68, 408); ctx.fillText('Érvényes', 68, 440);
    ctx.fillStyle = '#f4f1ea'; ctx.font = 'bold 20px Georgia, serif'; ctx.fillText(p.name || 'Vendég', 195, 408);
    ctx.font = '19px system-ui, sans-serif'; ctx.fillText(expStr + ' (vásárlástól +6 hónap)', 195, 440);

    const pQrSize = 148, pQrX = W - 44 - pQrSize, pQrY = 44;
    ctx.fillStyle = '#f8f5ee'; ctx.fillRect(pQrX - 6, pQrY - 6, pQrSize + 12, pQrSize + 12);
    ctx.strokeStyle = '#c8a97e'; ctx.lineWidth = 2.5; ctx.strokeRect(pQrX - 6, pQrY - 6, pQrSize + 12, pQrSize + 12);
    drawVoucherQRPattern(ctx, pQrX, pQrY, pQrSize, 'https://moshokutherapy.hu/admin.html?pass=' + encodeURIComponent(p.id || ''));

    ctx.textAlign = 'center'; ctx.fillStyle = '#c8a97e'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.fillText('ELLENŐRZÉS', pQrX + pQrSize / 2, pQrY + pQrSize + 18);
    ctx.restore();
}

function getPassCardEmailImage(p) {
    const passCardCanvas = document.getElementById('pass-card-canvas');
    if (!passCardCanvas || !p) return '';
    try {
        drawPassCardCanvas(p);
        const off = document.createElement('canvas'); off.width = 450; off.height = 250;
        off.getContext('2d').drawImage(passCardCanvas, 0, 0, off.width, off.height);
        return off.toDataURL('image/jpeg', 0.45);
    } catch (err) { return ''; }
}

function openPassCardModal(p) {
    const passCardModal = document.getElementById('pass-card-modal');
    activePassObj = p;
    drawPassCardCanvas(p);
    document.getElementById('pass-email-to').value = p.email || '';
    document.getElementById('pass-email-subject').value = 'Moshoku Therapy — Bérlet';
    document.getElementById('pass-email-body').value = 'Kedves ' + p.name + '! Egyenleg: ' + p.remaining + '/' + p.total;
    const oldAction = document.getElementById('pass-modal-deduct-wrap');
    if (oldAction) oldAction.remove();
    if (p.remaining > 0) {
        const wrap = document.createElement('div');
        wrap.id = 'pass-modal-deduct-wrap';
        wrap.style.cssText = 'margin-bottom:14px;';
        wrap.innerHTML = '<button type="button" id="pass-modal-ask-deduct" class="btn btn-primary btn-sm">−1 alkalom levonása (QR beváltás)</button>' +
            '<div id="pass-modal-confirm" class="inline-confirm hidden" role="alertdialog">' +
            '<span>Biztosan levonsz 1 alkalmat <strong>' + escapeHtml(p.name) + '</strong> bérletéből? (Marad: ' + (p.remaining - 1) + '/' + p.total + ')</span>' +
            '<div class="inline-confirm-btns"><button type="button" id="pass-modal-confirm-yes" class="btn btn-sm btn-danger">Igen, levonom</button><button type="button" id="pass-modal-confirm-no" class="btn btn-sm">Mégse</button></div></div>';
        const modalActions = passCardModal.querySelector('.modal-actions');
        if (modalActions) modalActions.parentNode.insertBefore(wrap, modalActions);
        document.getElementById('pass-modal-ask-deduct').addEventListener('click', function () { document.getElementById('pass-modal-confirm').classList.remove('hidden'); });
        document.getElementById('pass-modal-confirm-no').addEventListener('click', function () { document.getElementById('pass-modal-confirm').classList.add('hidden'); });
        document.getElementById('pass-modal-confirm-yes').addEventListener('click', function () {
            if (p.remaining > 0) {
                p.remaining--;
                sendAutoEmail(
                    p.email,
                    'Mo Shoku Therapy — Bérlet egyenleg frissítve (' + p.remaining + '/' + p.total + ')',
                    'Kedves ' + p.name + '!\n\nLevontunk 1 alkalmat a(z) ' + p.treatment + ' bérletedből.\n\n• Hátralévő alkalmak száma: ' + p.remaining + ' / ' + p.total + '.\n\nKöszönjük, hogy minket választottál!\nMo Shoku Therapy',
                    { pass_image: getPassCardEmailImage(p) }
                );
                saveState(); renderAll(); openPassCardModal(p);
            }
        });
    }
    passCardModal.classList.remove('hidden');
}

function renderPassesTab() {
    const tbody = document.getElementById('passes-tbody'), empty = document.getElementById('passes-empty');
    const usedTbody = document.getElementById('passes-used-tbody'), usedEmpty = document.getElementById('passes-used-empty');
    const usedCountEl = document.getElementById('passes-used-count');
    if (!tbody || !empty) return;
    tbody.innerHTML = ''; if (usedTbody) usedTbody.innerHTML = '';
    const activeList = [], usedList = [];
    (state.passes || []).forEach(function (p, idx) {
        if ((Number(p.remaining) || 0) <= 0) usedList.push({ p: p, idx: idx });
        else activeList.push({ p: p, idx: idx });
    });
    if (usedCountEl) usedCountEl.textContent = String(usedList.length);

    function appendPassRow(target, item) {
        const p = item.p, idx = item.idx;
        const tr = document.createElement('tr');
        tr.innerHTML = '<td>' + escapeHtml(p.name) + '</td><td>' + escapeHtml(p.email) + '</td><td>' + escapeHtml(p.treatment) + '</td><td>' + p.remaining + ' / ' + p.total + '</td>';
        const td = document.createElement('td'); td.className = 'table-actions';
        if ((Number(p.remaining) || 0) > 0) {
            const m = document.createElement('button'); m.className = 'btn btn-sm btn-primary'; m.textContent = '−1 alkalom';
            m.addEventListener('click', function () {
                if (p.remaining > 0) {
                    p.remaining--;
                    sendAutoEmail(p.email, 'Mo Shoku Therapy — Bérlet egyenleg frissítve (' + p.remaining + '/' + p.total + ')', 'Kedves ' + p.name + '!\n\nLevontunk 1 alkalmat a(z) ' + p.treatment + ' bérletedből.\n\n• Hátralévő alkalmak száma: ' + p.remaining + ' / ' + p.total + '.\n\nKöszönjük, hogy minket választottál!\nMo Shoku Therapy', { pass_image: getPassCardEmailImage(p) });
                    saveState(); renderAll();
                }
            });
            td.appendChild(m);
        }
        const c = document.createElement('button'); c.className = 'btn btn-sm'; c.textContent = 'Kártya'; c.addEventListener('click', function () { openPassCardModal(p); });
        const del = document.createElement('button'); del.className = 'btn btn-sm btn-danger'; del.textContent = 'Törlés'; del.addEventListener('click', function () { state.passes.splice(idx, 1); saveState(); renderAll(); });
        td.appendChild(c); td.appendChild(del); tr.appendChild(td); target.appendChild(tr);
    }

    if (!activeList.length) empty.classList.remove('hidden'); else { empty.classList.add('hidden'); activeList.forEach(function (i) { appendPassRow(tbody, i); }); }
    if (usedTbody && usedEmpty) { if (!usedList.length) usedEmpty.classList.remove('hidden'); else { usedEmpty.classList.add('hidden'); usedList.forEach(function (i) { appendPassRow(usedTbody, i); }); } }
}

function drawVoucherCardCanvas(v) {
    const voucherCardCanvas = document.getElementById('voucher-card-canvas');
    if (!voucherCardCanvas || !v) return;
    const ctx = voucherCardCanvas.getContext('2d');
    const W = 900, H = 500;
    const sx = voucherCardCanvas.width / W, sy = voucherCardCanvas.height / H;
    ctx.save(); ctx.setTransform(sx, 0, 0, sy, 0, 0);

    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.35, 40, W * 0.5, H * 0.5, W * 0.72);
    bgGrad.addColorStop(0, '#261d13'); bgGrad.addColorStop(0.55, '#120e09'); bgGrad.addColorStop(1, '#080604');
    ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, W, H);

    ctx.save(); ctx.strokeStyle = 'rgba(200,169,126,0.06)'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.restore();

    ctx.strokeStyle = '#c8a97e'; ctx.lineWidth = 4; ctx.strokeRect(16, 16, W - 32, H - 32);
    ctx.strokeStyle = 'rgba(227,200,159,0.45)'; ctx.lineWidth = 1.5; ctx.strokeRect(28, 28, W - 56, H - 56);

    const logoCx = 100, logoCy = 92, logoR = 32;
    ctx.save(); ctx.beginPath(); ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0a07'; ctx.fill(); ctx.strokeStyle = '#c8a97e'; ctx.lineWidth = 2; ctx.stroke(); ctx.clip();
    if (brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) ctx.drawImage(brandLogoImg, logoCx - logoR, logoCy - logoR, logoR * 2, logoR * 2);
    ctx.restore();

    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#e3c89f'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.fillText('MO SHOKU THERAPY  •  BUDAPEST', 148, 86);
    ctx.fillStyle = '#c8a97e'; ctx.font = 'italic 15px Georgia, serif'; ctx.fillText('Csend, egyensúly és valódi figyelem', 148, 108);
    ctx.fillStyle = '#b5bac4'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillText('EXKLUZÍV', 68, 182);
    ctx.fillStyle = '#f4f1ea'; ctx.font = 'bold 42px Georgia, serif'; ctx.fillText('AJÁNDÉKUTALVÁNY', 68, 226);
    ctx.strokeStyle = 'rgba(200,169,126,0.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(68, 248); ctx.lineTo(590, 248); ctx.stroke();
    ctx.fillStyle = '#c8a97e'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillText('TULAJDONOS', 68, 290);
    ctx.fillStyle = '#f4f1ea'; ctx.font = 'bold 28px Georgia, serif'; ctx.fillText(v.name || 'Átruházható utalvány', 68, 324);
    ctx.fillStyle = '#c8a97e'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillText('BEVÁLTHATÓ', 68, 368);
    ctx.fillStyle = '#f4f1ea'; ctx.font = 'bold 20px system-ui, sans-serif'; ctx.fillText(v.value || '60 perces masszázs', 68, 396);

    const baseD = v.createdAt ? new Date(v.createdAt) : new Date();
    const expD = new Date(baseD.getFullYear(), baseD.getMonth() + 6, baseD.getDate());
    const expStr = expD.getFullYear() + '. ' + String(expD.getMonth() + 1).padStart(2, '0') + '. ' + String(expD.getDate()).padStart(2, '0') + '.';
    ctx.fillStyle = '#b5bac4'; ctx.font = '14px system-ui, sans-serif'; ctx.fillText('Érvényes: ' + expStr + ' (+6 hónap)  •  1143 Bp., Hungária krt. 35.', 68, 444);

    const qrBox = 186, qrX = W - 68 - qrBox, qrY = 140;
    ctx.fillStyle = '#f8f5ee'; ctx.fillRect(qrX - 10, qrY - 10, qrBox + 20, qrBox + 20);
    ctx.strokeStyle = '#c8a97e'; ctx.lineWidth = 3; ctx.strokeRect(qrX - 10, qrY - 10, qrBox + 20, qrBox + 20);
    drawVoucherQRPattern(ctx, qrX, qrY, qrBox, v.code);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#c8a97e'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.fillText('EGYEDI KÓD', qrX + qrBox / 2, qrY + qrBox + 34);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px monospace'; ctx.fillText(v.code, qrX + qrBox / 2, qrY + qrBox + 60);
    ctx.fillStyle = '#b5bac4'; ctx.font = '11px system-ui, sans-serif'; ctx.fillText('moshokutherapy.hu/admin.html?voucher=' + v.code, qrX + qrBox / 2, qrY + qrBox + 82);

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
        drawVoucherCardCanvas(v);
        const off = document.createElement('canvas'); off.width = 450; off.height = 250;
        off.getContext('2d').drawImage(voucherCardCanvas, 0, 0, off.width, off.height);
        return off.toDataURL('image/jpeg', 0.45);
    } catch (err) { return ''; }
}

function openVoucherCardModal(v) {
    activeVoucherObj = v;
    drawVoucherCardCanvas(v);
    const emailBody = 'Kedves ' + (v.name || 'Vendég') + '!\n\nElkészült az egyedi Mo Shoku Therapy ajándékutalványod!\n\n• Egyedi kód: ' + v.code + '\n• Beváltás: ' + v.value + '\n• Időpontfoglalás és ellenőrzés: https://moshokutherapy.hu/admin.html?voucher=' + v.code + '\n\nVárunk szeretettel,\nMo Shoku Therapy';
    document.getElementById('voucher-email-to').value = v.email || '';
    document.getElementById('voucher-email-subject').value = 'Mo Shoku Therapy — Ajándékutalvány (' + v.code + ')';
    document.getElementById('voucher-email-body').value = emailBody;
    document.getElementById('voucher-email-mailto').href = 'mailto:' + encodeURIComponent(v.email || '') + '?subject=' + encodeURIComponent('Mo Shoku Therapy — Ajándékutalvány (' + v.code + ')') + '&body=' + encodeURIComponent(emailBody);
    document.getElementById('voucher-card-modal').classList.remove('hidden');
}

function showVoucherCheckResult(rawCode) {
    const voucherCheckInput = document.getElementById('voucher-check-input');
    const voucherCheckResult = document.getElementById('voucher-check-result');
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code || !voucherCheckResult) return;
    if (voucherCheckInput) voucherCheckInput.value = code;
    const found = (state.vouchers || []).find(function (v) { return v.code === code; });
    voucherCheckResult.classList.remove('hidden', 'is-valid', 'is-used', 'is-missing');
    if (!found) {
        voucherCheckResult.classList.add('is-missing');
        voucherCheckResult.innerHTML = '<strong>⚠ Nem található ilyen kód:</strong> <span style="font-family:monospace;">' + escapeHtml(code) + '</span> — ellenőrizd, hogy jól írtad-e be.';
        return;
    }
    if (found.used) {
        voucherCheckResult.classList.add('is-used');
        voucherCheckResult.innerHTML = '<div style="font-weight:800;font-size:1.05rem;margin-bottom:4px;">✕ ÉRVÉNYTELEN — Már felhasználták!</div><div style="font-size:0.9rem;">Kód: <strong style="font-family:monospace;">' + escapeHtml(found.code) + '</strong> • Beváltva: <strong>' + escapeHtml(found.usedAt || 'korábban') + '</strong> • Tulajdonos: ' + escapeHtml(found.name || 'Átruházható') + '</div>';
        return;
    }
    voucherCheckResult.classList.add('is-valid');
    voucherCheckResult.innerHTML = '<div style="font-weight:800;font-size:1.05rem;margin-bottom:4px;">✓ ÉRVÉNYES — Még nem használták fel!</div><div style="font-size:0.9rem;margin-bottom:12px;">Kód: <strong style="font-family:monospace;">' + escapeHtml(found.code) + '</strong> • Tulajdonos: <strong>' + escapeHtml(found.name || 'Átruházható') + '</strong> • Érték: <strong>' + escapeHtml(found.value) + '</strong></div><div id="vc-action-row"><button type="button" id="vc-ask-redeem-btn" class="btn btn-primary btn-sm">✓ Felhasználás</button></div><div id="vc-confirm-row" class="inline-confirm hidden" role="alertdialog"><span>Biztosan felhasználod a(z) <strong style="font-family:monospace;">' + escapeHtml(found.code) + '</strong> utalványt? Ez után végleg érvénytelen lesz!</span><div class="inline-confirm-btns"><button type="button" id="vc-confirm-yes" class="btn btn-sm btn-danger">Igen, felhasználom</button><button type="button" id="vc-confirm-no" class="btn btn-sm">Mégse</button></div></div>';
    document.getElementById('vc-ask-redeem-btn').addEventListener('click', function () { document.getElementById('vc-confirm-row').classList.remove('hidden'); });
    document.getElementById('vc-confirm-no').addEventListener('click', function () { document.getElementById('vc-confirm-row').classList.add('hidden'); });
    document.getElementById('vc-confirm-yes').addEventListener('click', function () { found.used = true; found.usedAt = getTodayStr(); saveState(); renderVouchersTab(); showVoucherCheckResult(found.code); });
}

function renderVouchersTab() {
    const tbody = document.getElementById('vouchers-tbody'), empty = document.getElementById('vouchers-empty');
    const usedTbody = document.getElementById('vouchers-used-tbody'), usedEmpty = document.getElementById('vouchers-used-empty');
    const usedCountEl = document.getElementById('vouchers-used-count');
    if (!tbody || !empty) return;
    tbody.innerHTML = ''; if (usedTbody) usedTbody.innerHTML = '';
    const validList = [], usedList = [];
    (state.vouchers || []).forEach(function (v, idx) { if (v.used) usedList.push({ v: v, idx: idx }); else validList.push({ v: v, idx: idx }); });
    if (usedCountEl) usedCountEl.textContent = String(usedList.length);

    function appendRow(target, item) {
        const v = item.v, idx = item.idx;
        const tr = document.createElement('tr');
        const badge = v.used ? '<span class="voucher-badge voucher-badge-used">✕ Felhasználva (' + escapeHtml(v.usedAt || '') + ')</span>' : '<span class="voucher-badge voucher-badge-valid">✓ Érvényes</span>';
        tr.innerHTML = '<td><strong style="font-family:monospace;letter-spacing:0.06em;">' + escapeHtml(v.code) + '</strong></td><td>' + escapeHtml(v.name || 'Átruházható') + (v.email ? '<br><span style="font-size:0.8rem;color:var(--text-muted);">' + escapeHtml(v.email) + '</span>' : '') + '</td><td>' + escapeHtml(v.value) + '</td><td>' + badge + '</td>';
        const td = document.createElement('td'); td.className = 'table-actions';
        const cardBtn = document.createElement('button'); cardBtn.className = 'btn btn-sm'; cardBtn.textContent = 'Kártya & QR'; cardBtn.addEventListener('click', function () { openVoucherCardModal(v); });
        td.appendChild(cardBtn);
        if (!v.used) {
            const checkBtn = document.createElement('button'); checkBtn.className = 'btn btn-sm btn-primary'; checkBtn.textContent = 'Beváltás';
            checkBtn.addEventListener('click', function () { showVoucherCheckResult(v.code); document.getElementById('voucher-check-result').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
            td.appendChild(checkBtn);
        }
        const delBtn = document.createElement('button'); delBtn.className = 'btn btn-sm btn-danger'; delBtn.textContent = 'Törlés'; delBtn.addEventListener('click', function () { state.vouchers.splice(idx, 1); saveState(); renderVouchersTab(); });
        td.appendChild(delBtn); tr.appendChild(td); target.appendChild(tr);
    }

    if (!validList.length) empty.classList.remove('hidden'); else { empty.classList.add('hidden'); validList.forEach(function (i) { appendRow(tbody, i); }); }
    if (usedTbody && usedEmpty) { if (!usedList.length) usedEmpty.classList.remove('hidden'); else { usedEmpty.classList.add('hidden'); usedList.forEach(function (i) { appendRow(usedTbody, i); }); } }
}

document.addEventListener('DOMContentLoaded', function () {
    const passForm = document.getElementById('pass-form');
    if (passForm) {
        passForm.addEventListener('submit', function (e) {
            e.preventDefault();
            const total = Number(document.getElementById('pass-total').value) || 5;
            const pName = document.getElementById('pass-name').value.trim(), pEmail = document.getElementById('pass-email').value.trim().toLowerCase(), pTreatment = document.getElementById('pass-treatment').value.trim();
            const newPass = { id: 'pass_' + Date.now(), name: pName, email: pEmail, treatment: pTreatment, total: total, remaining: total, createdAt: Date.now() };
            state.passes.push(newPass);
            sendAutoEmail(pEmail, 'Mo Shoku Therapy — Bérleted aktiválva (' + total + ' alkalom)', 'Kedves ' + pName + '!\n\nBérletedet sikeresen aktiváltuk a Mo Shoku Therapy stúdióban.\n\n• Kezelés: ' + pTreatment + '\n• Hátralévő alkalmak: ' + total + ' / ' + total + ' alkalom\n\nVárunk szeretettel,\nMo Shoku Therapy', { pass_image: getPassCardEmailImage(newPass) });
            saveState(); passForm.reset(); renderAll();
        });
    }
    document.getElementById('pass-download-png-btn').addEventListener('click', function () { const c = document.getElementById('pass-card-canvas'); if (!c || !activePassObj) return; const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'moshoku-berlet-180x100mm-300dpi.png'; a.click(); });
    document.getElementById('voucher-download-png-btn').addEventListener('click', function () { const c = document.getElementById('voucher-card-canvas'); if (!c || !activeVoucherObj) return; const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'moshoku-utalvany-' + activeVoucherObj.code + '-180x100mm-300dpi.png'; a.click(); });
    document.getElementById('voucher-email-copy').addEventListener('click', function () { if (navigator.clipboard) navigator.clipboard.writeText(document.getElementById('voucher-email-body').value); const c = document.getElementById('voucher-email-copied'); c.classList.remove('hidden'); setTimeout(function () { c.classList.add('hidden'); }, 2200); });
    document.getElementById('voucher-check-btn').addEventListener('click', function () { showVoucherCheckResult(document.getElementById('voucher-check-input').value); });

    const voucherForm = document.getElementById('voucher-form');
    if (voucherForm) {
        voucherForm.addEventListener('submit', function (e) {
            e.preventDefault();
            const vName = document.getElementById('voucher-name').value.trim(), vEmail = document.getElementById('voucher-email').value.trim().toLowerCase(), vValue = document.getElementById('voucher-value').value, count = Number(document.getElementById('voucher-count').value) || 1;
            let firstCreated = null;
            for (let i = 0; i < count; i++) {
                const nv = { id: 'vch_' + Date.now() + '_' + i, code: generateUniqueVoucherCode(), name: vName || 'Átruházható utalvány', email: vEmail, value: vValue, used: false, usedAt: '', createdAt: Date.now() };
                state.vouchers.unshift(nv); if (!firstCreated) firstCreated = nv;
                if (vEmail && count === 1) sendAutoEmail(vEmail, 'Mo Shoku Therapy — Ajándékutalvány (' + nv.code + ')', 'Kedves ' + nv.name + '!\n\nElkészült az egyedi Mo Shoku Therapy ajándékutalványod!\n\n• Egyedi kód: ' + nv.code + '\n• Beváltás: ' + nv.value + '\n• Időpontfoglalás és ellenőrzés: https://moshokutherapy.hu/admin.html?voucher=' + nv.code + '\n\nVárunk szeretettel,\nMo Shoku Therapy', { pass_image: getVoucherEmailImage(nv) });
            }
            saveState(); voucherForm.reset(); renderVouchersTab();
            const fb = document.getElementById('voucher-feedback');
            fb.textContent = count === 1 ? ('Elkészült a(z) ' + firstCreated.code + ' ajándékutalvány' + (vEmail ? ' és elküldtük e-mailben!' : '!')) : (count + ' db egyedi QR-kódos ajándékutalvány sikeresen legenerálva!');
            fb.classList.remove('hidden');
        });
    }
});