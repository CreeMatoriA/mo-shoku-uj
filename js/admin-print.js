/* ===== MOSHOKU THERAPY — NYOMDA & NÉVJEGYKÁRTYA (300 DPI PNG + JSZip) ===== */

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
    const role = (document.getElementById('bc-role') && document.getElementById('bc-role').value) || 'Masszőr • Shiatsu kezelő';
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

function renderBacksideBase64(widthPx, heightPx, subtitle) {
    const backCanvas = document.createElement('canvas');
    backCanvas.width = widthPx;
    backCanvas.height = heightPx;
    const ctx = backCanvas.getContext('2d');
    const bgGrad = ctx.createRadialGradient(widthPx * 0.5, heightPx * 0.5, widthPx * 0.05, widthPx * 0.5, heightPx * 0.5, widthPx * 0.72);
    bgGrad.addColorStop(0, '#231b12');
    bgGrad.addColorStop(0.55, '#120e09');
    bgGrad.addColorStop(1, '#080604');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, widthPx, heightPx);

    ctx.save();
    ctx.strokeStyle = 'rgba(200,169,126,0.06)';
    ctx.lineWidth = Math.max(1, widthPx * 0.0015);
    const step = Math.round(widthPx / 18);
    for (let x = 0; x < widthPx; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, heightPx); ctx.stroke(); }
    for (let y = 0; y < heightPx; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(widthPx, y); ctx.stroke(); }
    ctx.restore();

    const padOuter = Math.round(widthPx * 0.02);
    const padInner = Math.round(widthPx * 0.036);
    ctx.strokeStyle = '#c8a97e';
    ctx.lineWidth = Math.max(3, widthPx * 0.0045);
    ctx.strokeRect(padOuter, padOuter, widthPx - padOuter * 2, heightPx - padOuter * 2);
    ctx.strokeStyle = 'rgba(227,200,159,0.45)';
    ctx.lineWidth = Math.max(1.5, widthPx * 0.0018);
    ctx.strokeRect(padInner, padInner, widthPx - padInner * 2, heightPx - padInner * 2);

    const logoR = Math.round(Math.min(widthPx, heightPx) * 0.19);
    const logoCx = widthPx * 0.5;
    const logoCy = heightPx * 0.41;
    ctx.save();
    ctx.beginPath();
    ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0a07';
    ctx.fill();
    ctx.strokeStyle = '#c8a97e';
    ctx.lineWidth = Math.max(2, widthPx * 0.003);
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
    ctx.font = 'bold ' + Math.round(widthPx * 0.042) + 'px Georgia, serif';
    ctx.fillText('MO SHOKU THERAPY', logoCx, logoCy + logoR + heightPx * 0.11);
    ctx.fillStyle = '#c8a97e';
    ctx.font = 'italic ' + Math.round(widthPx * 0.022) + 'px Georgia, serif';
    ctx.fillText('Csend, egyensúly és valódi figyelem', logoCx, logoCy + logoR + heightPx * 0.19);
    if (subtitle) {
        ctx.fillStyle = '#e3c89f';
        ctx.font = 'bold ' + Math.round(widthPx * 0.017) + 'px system-ui, sans-serif';
        ctx.fillText(subtitle, logoCx, heightPx - padInner - heightPx * 0.065);
    }
    return backCanvas.toDataURL('image/png').split(',')[1];
}

document.addEventListener('DOMContentLoaded', function () {
    ['bc-name', 'bc-role', 'bc-phone', 'bc-email', 'bc-address'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', drawBizCardCanvas);
    });

    const bcDownloadBtn = document.getElementById('bizcard-download-btn');
    if (bcDownloadBtn) {
        bcDownloadBtn.addEventListener('click', function () {
            const bizCardCanvas = document.getElementById('bizcard-canvas');
            if (!bizCardCanvas) return;
            drawBizCardCanvas();
            const a = document.createElement('a');
            a.href = bizCardCanvas.toDataURL('image/png');
            a.download = 'moshoku-nevjegykartya-85x55mm-300dpi.png';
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
            document.getElementById('bc-mailto-link').href = 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent('Mo Shoku Therapy — Névjegykártya minta') + '&body=' + encodeURIComponent(msg);
            const fb = document.getElementById('bc-feedback');
            fb.textContent = 'Minta elküldve a(z) ' + to + ' címre!';
            fb.classList.remove('hidden');
        });
    }

    const printGenerateAllBtn = document.getElementById('print-generate-all-btn');
    if (printGenerateAllBtn) {
        printGenerateAllBtn.addEventListener('click', async function () {
            const qtyPass = Math.max(0, Math.min(200, Number(document.getElementById('print-qty-pass').value) || 0));
            const qtyVoucher = Math.max(0, Math.min(200, Number(document.getElementById('print-qty-voucher').value) || 0));
            const qtyBiz = Math.max(0, Math.min(200, Number(document.getElementById('print-qty-bizcard').value) || 0));
            const vVal = '60 perces masszázs';
            const fb = document.getElementById('print-feedback');

            if (!qtyPass && !qtyVoucher && !qtyBiz) {
                fb.className = 'alert alert-error';
                fb.textContent = 'Adj meg legalább 1 darabot valamelyikből!';
                fb.classList.remove('hidden');
                return;
            }

            if (typeof window.JSZip !== 'function') {
                fb.className = 'alert alert-error';
                fb.textContent = 'A ZIP csomagoló még nem töltődött be — frissítsd az oldalt és próbáld újra!';
                fb.classList.remove('hidden');
                return;
            }

            printGenerateAllBtn.disabled = true;
            fb.className = 'alert alert-success';
            fb.textContent = 'Nyomdai ZIP csomag generálása folyamatban (300 DPI PNG)... kérlek várj pár másodpercet.';
            fb.classList.remove('hidden');

            try {
                const zip = new window.JSZip();
                let changedState = false;
                let totalFiles = 0;

                if (qtyPass > 0) {
                    const passCardCanvas = document.getElementById('pass-card-canvas');
                    const passFolder = zip.folder('berletek');
                    for (let i = 0; i < qtyPass; i++) {
                        const np = {
                            id: 'pass_' + Date.now() + '_p' + i,
                            name: 'Átruházható bérlet #' + (i + 1),
                            email: '',
                            treatment: '60 perces masszázs',
                            total: 5,
                            remaining: 5,
                            createdAt: Date.now()
                        };
                        state.passes.push(np);
                        drawPassCardCanvas(np);
                        const base64Data = passCardCanvas.toDataURL('image/png').split(',')[1];
                        passFolder.file('moshoku-berlet-' + String(i + 1).padStart(3, '0') + '-' + np.id + '.png', base64Data, { base64: true });
                        totalFiles++;
                        changedState = true;
                    }
                }

                if (qtyVoucher > 0) {
                    const voucherCardCanvas = document.getElementById('voucher-card-canvas');
                    const voucherFolder = zip.folder('utalvanyok');
                    for (let j = 0; j < qtyVoucher; j++) {
                        const nv = {
                            id: 'vch_' + Date.now() + '_v' + j,
                            code: generateUniqueVoucherCode(),
                            name: 'Átruházható utalvány',
                            email: '',
                            value: vVal,
                            used: false,
                            usedAt: '',
                            createdAt: Date.now()
                        };
                        state.vouchers.unshift(nv);
                        drawVoucherCardCanvas(nv);
                        const base64Data = voucherCardCanvas.toDataURL('image/png').split(',')[1];
                        voucherFolder.file('moshoku-utalvany-' + String(j + 1).padStart(3, '0') + '-' + nv.code + '.png', base64Data, { base64: true });
                        totalFiles++;
                        changedState = true;
                    }
                }

                if (qtyBiz > 0) {
                    const bizCardCanvas = document.getElementById('bizcard-canvas');
                    const bizFolder = zip.folder('nevjegykartyak');
                    drawBizCardCanvas();
                    const bizBase64 = bizCardCanvas.toDataURL('image/png').split(',')[1];
                    for (let k = 0; k < qtyBiz; k++) {
                        bizFolder.file('moshoku-nevjegykartya-' + String(k + 1).padStart(3, '0') + '-85x55mm-300dpi.png', bizBase64, { base64: true });
                        totalFiles++;
                    }
                }

                const backFolder = zip.folder('hatoldalak');
                if (qtyPass > 0 || qtyVoucher > 0) {
                    backFolder.file('moshoku-hatoldal-180x100mm-300dpi.png', renderBacksideBase64(2126, 1181, 'WWW.MOSHOKUTHERAPY.HU  •  +36 70 433 5545'), { base64: true });
                    totalFiles++;
                }
                if (qtyBiz > 0) {
                    backFolder.file('moshoku-hatoldal-nevjegy-85x55mm-300dpi.png', renderBacksideBase64(1004, 650, 'WWW.MOSHOKUTHERAPY.HU'), { base64: true });
                    totalFiles++;
                }

                if (changedState) {
                    saveState();
                    renderPassesTab();
                    renderVouchersTab();
                }

                const zipBlob = await zip.generateAsync({ type: 'blob' });
                const zipUrl = URL.createObjectURL(zipBlob);
                const a = document.createElement('a');
                a.href = zipUrl;
                a.download = 'moshoku-nyomdai-csomag-' + getTodayStr() + '.zip';
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(function () { URL.revokeObjectURL(zipUrl); }, 5000);

                fb.className = 'alert alert-success';
                fb.textContent = 'Kész! Letöltődött a moshoku-nyomdai-csomag-' + getTodayStr() + '.zip (' + totalFiles + ' db 300 DPI PNG, külön mappákba rendezve).';
            } catch (err) {
                console.warn('ZIP generálási hiba:', err);
                fb.className = 'alert alert-error';
                fb.textContent = 'Hiba történt a ZIP csomag készítésekor. Próbáld meg kisebb darabszámmal!';
            } finally {
                printGenerateAllBtn.disabled = false;
            }
        });
    }
});