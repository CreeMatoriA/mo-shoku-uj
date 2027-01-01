/* ===== MOSHOKU THERAPY — NYOMDA & NÉVJEGYKÁRTYA (300 DPI PNG + JSZip) v2.3.3 ===== */

function drawBizCardCanvas() {
    const bizCardCanvas = document.getElementById('bizcard-canvas');
    if (!bizCardCanvas) return;
    const ctx = bizCardCanvas.getContext('2d');
    const W = 1004, H = 650;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.35, 60, W * 0.5, H * 0.5, W * 0.72);
    bgGrad.addColorStop(0, '#261d13');
    bgGrad.addColorStop(0.55, '#120e09');
    bgGrad.addColorStop(1, '#080604');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.strokeStyle = 'rgba(200,169,126,0.06)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x < W; x += 56) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 56) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.restore();

    ctx.strokeStyle = '#c8a97e';
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, W - 48, H - 48);
    ctx.strokeStyle = 'rgba(227,200,159,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(40, 40, W - 80, H - 80);

    const logoCx = 128, logoCy = 128, logoR = 48;
    ctx.save();
    ctx.beginPath();
    ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0a07';
    ctx.fill();
    ctx.strokeStyle = '#c8a97e';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.clip();
    if (brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) {
        ctx.drawImage(brandLogoImg, logoCx - logoR, logoCy - logoR, logoR * 2, logoR * 2);
    } else {
        ctx.fillStyle = '#f4f1ea';
        ctx.beginPath();
        ctx.arc(logoCx, logoCy, logoR - 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f1115';
        ctx.beginPath();
        ctx.arc(logoCx, logoCy, logoR - 5, Math.PI * 0.5, Math.PI * 1.5);
        ctx.fill();
    }
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#e3c89f';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('MO SHOKU THERAPY', 198, 122);
    ctx.fillStyle = '#c8a97e';
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText('Csend, egyensúly és valódi figyelem', 198, 152);

    const name = (document.getElementById('bc-name') && document.getElementById('bc-name').value) || 'Gábor Attila Csaba';
    const role = (document.getElementById('bc-role') && document.getElementById('bc-role').value) || 'Masszőr • Shiatsu kezelő • Talpreflexológus';
    const phone = (document.getElementById('bc-phone') && document.getElementById('bc-phone').value) || '+36 70 433 5545';
    const email = (document.getElementById('bc-email') && document.getElementById('bc-email').value) || 'info@moshokutherapy.hu';
    const addr = (document.getElementById('bc-address') && document.getElementById('bc-address').value) || '1143 Budapest, Hungária körút 35.';

    ctx.fillStyle = '#f4f1ea';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.fillText(name, 80, 268);
    ctx.fillStyle = '#c8a97e';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(role, 80, 308);

    ctx.strokeStyle = 'rgba(200,169,126,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(80, 342);
    ctx.lineTo(620, 342);
    ctx.stroke();

    ctx.fillStyle = '#f4f1ea';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText('Tel:  ' + phone, 80, 404);
    ctx.fillText('E-mail:  ' + email, 80, 454);
    ctx.fillText('Cím:  ' + addr, 80, 504);
    ctx.fillStyle = '#e3c89f';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('www.moshokutherapy.hu', 80, 560);

    const qrBox = 220, qrX = W - 80 - qrBox, qrY = 230;
    ctx.fillStyle = '#f8f5ee';
    ctx.fillRect(qrX - 12, qrY - 12, qrBox + 24, qrBox + 24);
    ctx.strokeStyle = '#c8a97e';
    ctx.lineWidth = 4;
    ctx.strokeRect(qrX - 12, qrY - 12, qrBox + 24, qrBox + 24);
    if (typeof drawVoucherQRPattern === 'function') {
        drawVoucherQRPattern(ctx, qrX, qrY, qrBox, 'https://moshokutherapy.hu');
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#c8a97e';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('ONLINE IDŐPONTFOGLALÁS', qrX + qrBox / 2, qrY + qrBox + 48);
    ctx.fillStyle = '#b5bac4';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('moshokutherapy.hu', qrX + qrBox / 2, qrY + qrBox + 74);

    ctx.restore();
}

function drawPassSamplePreviewCanvas() {
    const canvas = document.getElementById('print-pass-preview-canvas');
    if (!canvas || typeof drawPassCardCanvas !== 'function') return;
    const modalCanvas = document.getElementById('pass-card-canvas');
    const modal = document.getElementById('pass-card-modal');
    const isModalOpen = modal && !modal.classList.contains('hidden');
    if (!modalCanvas) return;
    const prevActive = typeof activePassObj !== 'undefined' ? activePassObj : null;
    const samplePass = {
        id: 'pass_minta_001',
        name: '',
        email: '',
        treatment: 'Érvényes egy 60 perces masszázsra',
        total: 5,
        remaining: 5,
        createdAt: Date.now()
    };
    drawPassCardCanvas(samplePass);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(modalCanvas, 0, 0, canvas.width, canvas.height);
    if (isModalOpen && prevActive) drawPassCardCanvas(prevActive);
}

function drawVoucherSamplePreviewCanvas() {
    const canvas = document.getElementById('print-voucher-preview-canvas');
    if (!canvas || typeof drawVoucherCardCanvas !== 'function') return;
    const modalCanvas = document.getElementById('voucher-card-canvas');
    const modal = document.getElementById('voucher-card-modal');
    const isModalOpen = modal && !modal.classList.contains('hidden');
    if (!modalCanvas) return;
    const prevActive = typeof activeVoucherObj !== 'undefined' ? activeVoucherObj : null;
    const sampleVoucher = {
        id: 'vch_minta_001',
        code: 'MS-MINTA-60P',
        name: '',
        email: '',
        value: '60 perces masszázs',
        used: false,
        usedAt: '',
        createdAt: Date.now()
    };
    drawVoucherCardCanvas(sampleVoucher);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(modalCanvas, 0, 0, canvas.width, canvas.height);
    if (isModalOpen && prevActive) drawVoucherCardCanvas(prevActive);
}

function getFrontsideSpec(type) {
    if (type === 'pass') {
        return {
            w: 1240,
            h: 1748,
            file: 'moshoku-berlet-elolap-105x148mm-300dpi.png',
            label: 'Bérlet előlap minta (105×148 mm)'
        };
    }
    if (type === 'voucher') {
        return {
            w: 1748,
            h: 1240,
            file: 'moshoku-utalvany-elolap-148x105mm-300dpi.png',
            label: 'Utalvány előlap minta (148×105 mm)'
        };
    }
    return {
        w: 1004,
        h: 650,
        file: 'moshoku-nevjegykartya-85x55mm-300dpi.png',
        label: 'Névjegykártya előlap (85×55 mm)'
    };
}

function drawFrontsidePreviewCanvas() {
    const canvas = document.getElementById('frontside-preview-canvas');
    const typeSel = document.getElementById('frontside-preview-type');
    if (!canvas) return;
    const type = typeSel ? typeSel.value : 'bizcard';
    const spec = getFrontsideSpec(type);

    canvas.width = spec.w;
    canvas.height = spec.h;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (type === 'pass') {
        drawPassSamplePreviewCanvas();
        const src = document.getElementById('print-pass-preview-canvas');
        if (src) ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
        return;
    }
    if (type === 'voucher') {
        drawVoucherSamplePreviewCanvas();
        const src = document.getElementById('print-voucher-preview-canvas');
        if (src) ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
        return;
    }

    drawBizCardCanvas();
    const bizSrc = document.getElementById('bizcard-canvas');
    if (bizSrc) ctx.drawImage(bizSrc, 0, 0, canvas.width, canvas.height);
}

function drawBacksideOnCanvas(canvas, widthPx, heightPx, subtitle) {
    if (!canvas) return;
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');
    const minSide = Math.min(widthPx, heightPx);

    const bgGrad = ctx.createRadialGradient(widthPx * 0.5, heightPx * 0.5, minSide * 0.08, widthPx * 0.5, heightPx * 0.5, Math.max(widthPx, heightPx) * 0.72);
    bgGrad.addColorStop(0, '#231b12');
    bgGrad.addColorStop(0.55, '#120e09');
    bgGrad.addColorStop(1, '#080604');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, widthPx, heightPx);

    ctx.save();
    ctx.strokeStyle = 'rgba(200,169,126,0.06)';
    ctx.lineWidth = Math.max(1, minSide * 0.002);
    const step = Math.round(minSide / 12);
    for (let x = 0; x < widthPx; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, heightPx); ctx.stroke(); }
    for (let y = 0; y < heightPx; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(widthPx, y); ctx.stroke(); }
    ctx.restore();

    const padOuter = Math.round(minSide * 0.032);
    const padInner = Math.round(minSide * 0.056);
    ctx.strokeStyle = '#c8a97e';
    ctx.lineWidth = Math.max(3, minSide * 0.007);
    ctx.strokeRect(padOuter, padOuter, widthPx - padOuter * 2, heightPx - padOuter * 2);
    ctx.strokeStyle = 'rgba(227,200,159,0.45)';
    ctx.lineWidth = Math.max(1.5, minSide * 0.0028);
    ctx.strokeRect(padInner, padInner, widthPx - padInner * 2, heightPx - padInner * 2);

    const logoR = Math.round(minSide * 0.2);
    const logoCx = widthPx * 0.5;
    const logoCy = heightPx * 0.4;
    ctx.save();
    ctx.beginPath();
    ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0a07';
    ctx.fill();
    ctx.strokeStyle = '#c8a97e';
    ctx.lineWidth = Math.max(2, minSide * 0.005);
    ctx.stroke();
    ctx.clip();
    if (brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) {
        ctx.drawImage(brandLogoImg, logoCx - logoR, logoCy - logoR, logoR * 2, logoR * 2);
    } else {
        ctx.fillStyle = '#f4f1ea';
        ctx.beginPath();
        ctx.arc(logoCx, logoCy, logoR * 0.88, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f1115';
        ctx.beginPath();
        ctx.arc(logoCx, logoCy, logoR * 0.88, Math.PI * 0.5, Math.PI * 1.5);
        ctx.fill();
    }
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f4f1ea';
    ctx.font = 'bold ' + Math.round(minSide * 0.068) + 'px Georgia, serif';
    ctx.fillText('MO SHOKU THERAPY', logoCx, logoCy + logoR + minSide * 0.14);
    ctx.fillStyle = '#c8a97e';
    ctx.font = 'italic ' + Math.round(minSide * 0.036) + 'px Georgia, serif';
    ctx.fillText('Csend, egyensúly és valódi figyelem', logoCx, logoCy + logoR + minSide * 0.23);
    if (subtitle) {
        ctx.fillStyle = '#e3c89f';
        ctx.font = 'bold ' + Math.round(minSide * 0.028) + 'px system-ui, sans-serif';
        ctx.fillText(subtitle, logoCx, heightPx - padInner - minSide * 0.075);
    }
}

function renderBacksideBase64(widthPx, heightPx, subtitle) {
    const backCanvas = document.createElement('canvas');
    drawBacksideOnCanvas(backCanvas, widthPx, heightPx, subtitle);
    return backCanvas.toDataURL('image/png').split(',')[1];
}

function getBacksideSpec(type) {
    if (type === 'pass') return { w: 1240, h: 1748, sub: 'WWW.MOSHOKUTHERAPY.HU  •  +36 70 433 5545', file: 'moshoku-hatoldal-berlet-105x148mm-300dpi.png' };
    if (type === 'voucher') return { w: 1748, h: 1240, sub: 'WWW.MOSHOKUTHERAPY.HU  •  +36 70 433 5545', file: 'moshoku-hatoldal-utalvany-148x105mm-300dpi.png' };
    return { w: 1004, h: 650, sub: 'WWW.MOSHOKUTHERAPY.HU', file: 'moshoku-hatoldal-nevjegy-85x55mm-300dpi.png' };
}

function drawBacksidePreviewCanvas() {
    const canvas = document.getElementById('backside-preview-canvas');
    const typeSel = document.getElementById('backside-preview-type');
    if (!canvas) return;
    const spec = getBacksideSpec(typeSel ? typeSel.value : 'bizcard');
    drawBacksideOnCanvas(canvas, spec.w, spec.h, spec.sub);
}

function getSelectedPrintQty(prefix) {
    const sel = document.getElementById(prefix + '-select');
    const cust = document.getElementById(prefix + '-custom');
    if (!sel) return 0;
    if (sel.value === 'custom') {
        return Math.max(0, Math.min(200, Number(cust ? cust.value : 0) || 0));
    }
    return Math.max(0, Math.min(200, Number(sel.value) || 0));
}

function isBizCardIncluded() {
    const cb = document.getElementById('print-include-bizcard');
    return Boolean(cb && cb.checked);
}

function updatePrintPackageSummary() {
    const summaryEl = document.getElementById('print-package-summary');
    if (!summaryEl) return;
    const qPass = getSelectedPrintQty('print-qty-pass');
    const qVoucher = getSelectedPrintQty('print-qty-voucher');
    const qBiz = isBizCardIncluded() ? 1 : 0;
    if (!qPass && !qVoucher && !qBiz) {
        summaryEl.textContent = 'Jelenleg 0 db van kijelölve — válassz darabszámot a ZIP generáláshoz.';
        return;
    }
    const parts = [];
    if (qPass > 0) parts.push(qPass + ' db bérlet (+ hátlap)');
    if (qVoucher > 0) parts.push(qVoucher + ' db utalvány (+ hátlap)');
    if (qBiz > 0) parts.push('névjegy elő- és hátlap');
    summaryEl.textContent = 'Csomag tartalma: ' + parts.join(', ') + ' (300 DPI PNG ZIP).';
}

function emitPrintFeedback(el, ok, msg) {
    if (!el) return;
    if (typeof setStatusFeedback === 'function') {
        setStatusFeedback(el, ok, msg);
    } else {
        el.className = ok ? 'alert alert-success' : 'alert alert-error';
        el.textContent = (ok ? '✓ ' : '✕ ') + msg;
        el.classList.remove('hidden');
    }
}

document.addEventListener('DOMContentLoaded', function () {
    ['bc-name', 'bc-role', 'bc-phone', 'bc-email', 'bc-address'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', function () {
                drawBizCardCanvas();
                drawFrontsidePreviewCanvas();
            });
        }
    });

    const bizCb = document.getElementById('print-include-bizcard');
    if (bizCb) bizCb.addEventListener('change', updatePrintPackageSummary);

    ['print-qty-pass', 'print-qty-voucher'].forEach(function (prefix) {
        const sel = document.getElementById(prefix + '-select');
        const cust = document.getElementById(prefix + '-custom');
        if (sel) {
            sel.addEventListener('change', function () {
                if (cust) {
                    cust.classList.toggle('hidden', sel.value !== 'custom');
                    if (sel.value === 'custom') cust.focus();
                }
                updatePrintPackageSummary();
            });
        }
        if (cust) {
            cust.addEventListener('input', updatePrintPackageSummary);
        }
    });
    updatePrintPackageSummary();

    const frontTypeSel = document.getElementById('frontside-preview-type');
    if (frontTypeSel) {
        frontTypeSel.addEventListener('change', drawFrontsidePreviewCanvas);
    }

    const frontDownloadBtn = document.getElementById('frontside-download-btn');
    if (frontDownloadBtn) {
        frontDownloadBtn.addEventListener('click', function () {
            const type = frontTypeSel ? frontTypeSel.value : 'bizcard';
            const spec = getFrontsideSpec(type);
            drawFrontsidePreviewCanvas();
            const sourceCanvas = type === 'pass'
                ? document.getElementById('print-pass-preview-canvas')
                : (type === 'voucher'
                    ? document.getElementById('print-voucher-preview-canvas')
                    : document.getElementById('bizcard-canvas'));
            if (!sourceCanvas) return;
            const a = document.createElement('a');
            a.href = sourceCanvas.toDataURL('image/png');
            a.download = spec.file;
            a.click();
        });
    }

    const frontRefreshBtn = document.getElementById('frontside-refresh-btn');
    if (frontRefreshBtn) {
        frontRefreshBtn.addEventListener('click', function () {
            const type = frontTypeSel ? frontTypeSel.value : 'bizcard';
            const spec = getFrontsideSpec(type);
            drawFrontsidePreviewCanvas();
            emitPrintFeedback(document.getElementById('print-feedback'), true, spec.label + ' frissítve.');
        });
    }

    const backTypeSel = document.getElementById('backside-preview-type');
    if (backTypeSel) {
        backTypeSel.addEventListener('change', drawBacksidePreviewCanvas);
    }

    const backDownloadBtn = document.getElementById('backside-download-btn');
    if (backDownloadBtn) {
        backDownloadBtn.addEventListener('click', function () {
            const canvas = document.getElementById('backside-preview-canvas');
            if (!canvas) return;
            drawBacksidePreviewCanvas();
            const spec = getBacksideSpec(backTypeSel ? backTypeSel.value : 'bizcard');
            const a = document.createElement('a');
            a.href = canvas.toDataURL('image/png');
            a.download = spec.file;
            a.click();
        });
    }

    const bcSendForm = document.getElementById('bizcard-send-form');
    if (bcSendForm) {
        bcSendForm.addEventListener('submit', function (e) {
            e.preventDefault();
            const bizCardCanvas = document.getElementById('bizcard-canvas');
            if (!bizCardCanvas) return;
            drawBizCardCanvas();
            const to = document.getElementById('bc-send-to').value.trim();
            const off = document.createElement('canvas');
            off.width = 450;
            off.height = 291;
            off.getContext('2d').drawImage(bizCardCanvas, 0, 0, off.width, off.height);
            const imgData = off.toDataURL('image/jpeg', 0.45);
            const msg = 'Mo Shoku Therapy — Névjegykártya nyomdai minta\n\n' +
                '• Méret: 85 × 55 mm (300 DPI — 1004 × 650 px)\n' +
                '• Név: ' + document.getElementById('bc-name').value + '\n' +
                '• Titulus: ' + document.getElementById('bc-role').value + '\n' +
                '• Telefon: ' + document.getElementById('bc-phone').value + '\n' +
                '• E-mail: ' + document.getElementById('bc-email').value + '\n' +
                '• Cím: ' + document.getElementById('bc-address').value + '\n' +
                '• Weboldal (QR): https://moshokutherapy.hu';
            sendAutoEmail(to, 'Mo Shoku Therapy — Névjegykártya minta (85×55 mm, 300 DPI)', msg, { pass_image: imgData });
            const mailtoEl = document.getElementById('bc-mailto-link');
            if (mailtoEl) {
                mailtoEl.href = 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent('Mo Shoku Therapy — Névjegykártya minta') + '&body=' + encodeURIComponent(msg);
            }
            emitPrintFeedback(document.getElementById('bc-feedback'), true, 'Minta elküldve a(z) ' + to + ' címre!');
        });
    }

    const printGenerateAllBtn = document.getElementById('print-generate-all-btn');
    if (printGenerateAllBtn) {
        printGenerateAllBtn.addEventListener('click', async function () {
            const qtyPass = getSelectedPrintQty('print-qty-pass');
            const qtyVoucher = getSelectedPrintQty('print-qty-voucher');
            const includeBiz = isBizCardIncluded();
            const vVal = '60 perces masszázs';
            const fb = document.getElementById('print-feedback');

            if (!qtyPass && !qtyVoucher && !includeBiz) {
                emitPrintFeedback(fb, false, 'Válassz legalább 1 darabot valamelyikből!');
                return;
            }

            if (typeof window.JSZip !== 'function') {
                emitPrintFeedback(fb, false, 'A ZIP csomagoló (JSZip) nem töltődött be — frissítsd az oldalt és próbáld újra!');
                return;
            }

            // A berlet es az utalvany QR-kodot tartalmaz, ahhoz kell a qrcode konyvtar.
            if ((qtyPass || qtyVoucher) && typeof window.qrcode !== 'function') {
                emitPrintFeedback(fb, false, 'A QR-kód könyvtár nem töltődött be — frissítsd az oldalt és próbáld újra!');
                return;
            }

            printGenerateAllBtn.disabled = true;
            emitPrintFeedback(fb, true, 'Nyomdai ZIP csomag generálása folyamatban (300 DPI PNG)... kérlek várj pár másodpercet.');

            try {
                const zip = new window.JSZip();
                let changedState = false;
                let totalFiles = 0;
                const batchStamp = Date.now();
                state.passes = Array.isArray(state.passes) ? state.passes : [];
                state.vouchers = Array.isArray(state.vouchers) ? state.vouchers : [];

                if (qtyPass > 0) {
                    const passCardCanvas = document.getElementById('pass-card-canvas');
                    const passFolder = zip.folder('berletek-allo-105x148mm');
                    for (let i = 0; i < qtyPass; i++) {
                        const passId = typeof generateUniquePassId === 'function'
                            ? generateUniquePassId()
                            : ('pass_' + batchStamp + '_p' + String(i + 1).padStart(3, '0') + '_' + Math.random().toString(36).slice(2, 6));
                        const np = {
                            id: passId,
                            name: '',
                            email: '',
                            treatment: '60 perces masszázs',
                            total: 5,
                            remaining: 5,
                            createdAt: batchStamp + i
                        };
                        state.passes.push(np);
                        if (typeof drawPassCardCanvas === 'function') drawPassCardCanvas(np);
                        if (passCardCanvas) {
                            const base64Data = passCardCanvas.toDataURL('image/png').split(',')[1];
                            passFolder.file('moshoku-berlet-' + String(i + 1).padStart(3, '0') + '-' + np.id + '.png', base64Data, { base64: true });
                            totalFiles++;
                        }
                        changedState = true;
                    }
                }

                if (qtyVoucher > 0) {
                    const voucherCardCanvas = document.getElementById('voucher-card-canvas');
                    const voucherFolder = zip.folder('utalvanyok-fekvo-148x105mm');
                    for (let j = 0; j < qtyVoucher; j++) {
                        const code = typeof generateUniqueVoucherCode === 'function'
                            ? generateUniqueVoucherCode()
                            : ('MS-' + batchStamp.toString(36).slice(-4).toUpperCase() + '-' + String(j + 1).padStart(4, '0'));
                        const nv = {
                            id: 'vch_' + batchStamp + '_v' + String(j + 1).padStart(3, '0') + '_' + Math.random().toString(36).slice(2, 6),
                            code: code,
                            name: '',
                            email: '',
                            value: vVal,
                            used: false,
                            usedAt: '',
                            createdAt: batchStamp + j
                        };
                        state.vouchers.unshift(nv);
                        if (typeof drawVoucherCardCanvas === 'function') drawVoucherCardCanvas(nv);
                        if (voucherCardCanvas) {
                            const base64Data = voucherCardCanvas.toDataURL('image/png').split(',')[1];
                            voucherFolder.file('moshoku-utalvany-' + String(j + 1).padStart(3, '0') + '-' + nv.code + '.png', base64Data, { base64: true });
                            totalFiles++;
                        }
                        changedState = true;
                    }
                }

                // A nevjegyen nincs egyedi azonosito, ezert EGYETLEN fajl megy a csomagba.
                // A peldanyszamot a nyomdanal kell megadni.
                if (includeBiz) {
                    const bizCardCanvas = document.getElementById('bizcard-canvas');
                    drawBizCardCanvas();
                    if (bizCardCanvas) {
                        const bizFolder = zip.folder('nevjegykartyak-85x55mm');
                        const bizBase64 = bizCardCanvas.toDataURL('image/png').split(',')[1];
                        bizFolder.file('moshoku-nevjegykartya-85x55mm-300dpi.png', bizBase64, { base64: true });
                        totalFiles++;
                    }
                }

                const backFolder = zip.folder('hatoldalak');
                if (qtyPass > 0) {
                    backFolder.file('moshoku-hatoldal-berlet-105x148mm-300dpi.png', renderBacksideBase64(1240, 1748, 'WWW.MOSHOKUTHERAPY.HU  •  +36 70 433 5545'), { base64: true });
                    totalFiles++;
                }
                if (qtyVoucher > 0) {
                    backFolder.file('moshoku-hatoldal-utalvany-148x105mm-300dpi.png', renderBacksideBase64(1748, 1240, 'WWW.MOSHOKUTHERAPY.HU  •  +36 70 433 5545'), { base64: true });
                    totalFiles++;
                }
                if (includeBiz) {
                    backFolder.file('moshoku-hatoldal-nevjegy-85x55mm-300dpi.png', renderBacksideBase64(1004, 650, 'WWW.MOSHOKUTHERAPY.HU'), { base64: true });
                    totalFiles++;
                }

                if (changedState) {
                    saveState();
                    renderAll();
                }
                drawFrontsidePreviewCanvas();
                drawBacksidePreviewCanvas();

                const zipBlob = await zip.generateAsync({ type: 'blob' });
                const zipUrl = URL.createObjectURL(zipBlob);
                const a = document.createElement('a');
                a.href = zipUrl;
                a.download = 'moshoku-nyomdai-csomag-' + getTodayStr() + '.zip';
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(function () { URL.revokeObjectURL(zipUrl); }, 5000);

                emitPrintFeedback(fb, true, 'Kész! Letöltődött a moshoku-nyomdai-csomag-' + getTodayStr() + '.zip (' + totalFiles + ' db 300 DPI PNG, külön mappákba rendezve).');
            } catch (err) {
                console.warn('ZIP generálási hiba:', err);
                const reason = (err && (err.message || err.name)) ? String(err.message || err.name) : 'ismeretlen hiba';
                emitPrintFeedback(fb, false, 'Hiba a ZIP csomag készítésekor: ' + reason + ' — ha nagy darabszámmal próbálkoztál, csökkentsd.');
            } finally {
                printGenerateAllBtn.disabled = false;
            }
        });
    }

    drawFrontsidePreviewCanvas();
    drawBacksidePreviewCanvas();
});