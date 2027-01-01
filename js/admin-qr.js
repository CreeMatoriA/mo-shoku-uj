/* ===== MOSHOKU THERAPY — QR-KÓD ELLENŐRZÉS (Kamera + Kézi kódbeírás) v2.3.3 ===== */
let qrScannerInstance = null;
let qrScannerRunning = false;
const qrRedeemInFlight = new Set();

function randomQrOpSeg(len) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
}

function extractQrTarget(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return null;

    // 1. Ha URL-t vagy query-paramétert olvastunk be (pl. ?voucher=MS-XXXX-XXXX, ?pass=pass_..., vagy pass=pass_...)
    try {
        if (trimmed.indexOf('http') === 0 || trimmed.indexOf('?') !== -1 || /^(pass|voucher)=/i.test(trimmed)) {
            const normalized = trimmed.indexOf('http') === 0
                ? trimmed
                : ('https://moshokutherapy.hu/' + (trimmed.indexOf('?') !== -1 ? trimmed.replace(/^\//, '') : ('?' + trimmed)));
            const urlObj = new URL(normalized);
            const vParam = urlObj.searchParams.get('voucher');
            const pParam = urlObj.searchParams.get('pass');
            if (vParam) return { type: 'voucher', code: vParam.trim().toUpperCase() };
            if (pParam) return { type: 'pass', id: pParam.trim() };
        }
    } catch (e) {}

    // 2. Ha közvetlen bérlet azonosító (pass_...)
    if (/^pass_/i.test(trimmed)) {
        return { type: 'pass', id: trimmed };
    }

    // 3. Egyébként ajándékutalvány kódként kezeljük (pl. MS-XXXX-XXXX)
    return { type: 'voucher', code: trimmed.toUpperCase() };
}

function stopQrScanner() {
    const wrap = document.getElementById('qr-reader-wrap');
    const startBtn = document.getElementById('qr-start-btn');
    const stopBtn = document.getElementById('qr-stop-btn');

    if (qrScannerInstance && qrScannerRunning) {
        qrScannerRunning = false;
        qrScannerInstance.stop().then(function () {
            try { qrScannerInstance.clear(); } catch (e) {}
        }).catch(function () {
            try { qrScannerInstance.clear(); } catch (e) {}
        });
    }
    if (wrap) wrap.classList.add('hidden');
    if (stopBtn) stopBtn.classList.add('hidden');
    if (startBtn) startBtn.classList.remove('hidden');
}

function startQrScanner() {
    const wrap = document.getElementById('qr-reader-wrap');
    const startBtn = document.getElementById('qr-start-btn');
    const stopBtn = document.getElementById('qr-stop-btn');
    const resultEl = document.getElementById('qr-scan-result');

    if (typeof window.Html5Qrcode !== 'function') {
        if (resultEl) {
            resultEl.className = 'voucher-check-result is-missing';
            resultEl.innerHTML = '<strong>⚠ A kamera modul még nem töltődött be.</strong> Frissítsd az oldalt, vagy használd a kézi kódbeírást!';
        }
        return;
    }

    if (wrap) wrap.classList.remove('hidden');
    if (startBtn) startBtn.classList.add('hidden');
    if (stopBtn) stopBtn.classList.remove('hidden');

    try {
        if (!qrScannerInstance) {
            qrScannerInstance = new window.Html5Qrcode('qr-reader');
        }
        qrScannerRunning = true;
        qrScannerInstance.start(
            { facingMode: 'environment' },
            { fps: 10, qrbox: { width: 240, height: 240 } },
            function (decodedText) {
                stopQrScanner();
                showQrCheckResult(decodedText);
            },
            function () {
                // Folyamatos keresés közbeni olvasási próbálkozás — nem hiba
            }
        ).catch(function (err) {
            qrScannerRunning = false;
            stopQrScanner();
            if (resultEl) {
                resultEl.className = 'voucher-check-result is-missing';
                resultEl.innerHTML = '<strong>⚠ Nem sikerült megnyitni a kamerát.</strong> Engedélyezd a kamera hozzáférést a böngészőben, vagy írd be kézzel a kódot!<br><span style="font-size:0.82rem;opacity:0.8;">(' + escapeHtml(err && err.message ? err.message : String(err)) + ')</span>';
            }
        });
    } catch (err) {
        qrScannerRunning = false;
        stopQrScanner();
    }
}

function showQrActionMessage(resultEl, cssClass, htmlContent) {
    if (!resultEl) return;
    resultEl.classList.remove('hidden', 'is-valid', 'is-used', 'is-missing');
    resultEl.classList.add(cssClass);
    resultEl.innerHTML = htmlContent;
}

function showQrCheckResult(rawInput, successBanner) {
    const inputEl = document.getElementById('qr-manual-input');
    const resultEl = document.getElementById('qr-scan-result');
    if (!resultEl) return;

    const target = extractQrTarget(rawInput);
    if (!target) return;

    if (inputEl) {
        inputEl.value = target.type === 'pass' ? target.id : target.code;
    }

    const bannerHtml = successBanner
        ? '<div style="margin-bottom:10px;padding:8px 12px;border-radius:8px;background:rgba(45,157,98,0.28);border:1px solid #34d399;color:#e6fff0;font-weight:800;">✓ ' + escapeHtml(successBanner) + '</div>'
        : '';

    resultEl.classList.remove('hidden', 'is-valid', 'is-used', 'is-missing');

    // === BÉRLET ELLENŐRZÉS ===
    if (target.type === 'pass') {
        const foundPass = (state.passes || []).find(function (p) { return p && p.id === target.id; });
        if (!foundPass) {
            resultEl.classList.add('is-missing');
            resultEl.innerHTML = '<strong>⚠ Nem található ilyen bérlet:</strong> <span style="font-family:monospace;">' + escapeHtml(target.id) + '</span>';
            return;
        }
        const rem = Math.max(0, Number(foundPass.remaining) || 0);
        const tot = Math.max(1, Number(foundPass.total) || 5);
        if (rem <= 0) {
            resultEl.classList.add(successBanner ? 'is-valid' : 'is-used');
            resultEl.innerHTML =
                bannerHtml +
                '<div style="font-weight:800;font-size:1.05rem;margin-bottom:4px;">' + (successBanner ? '✓ Az utolsó alkalom is levonva — ' : '✕ ELHASZNÁLT BÉRLET — ') + '0 / ' + tot + ' alkalom maradt.</div>' +
                '<div style="font-size:0.9rem;">Tulajdonos: <strong>' + escapeHtml(foundPass.name || 'Névtelen bérlet') + '</strong> • Kezelés: ' + escapeHtml(foundPass.treatment || '60 perces masszázs') + '</div>';
            return;
        }
        resultEl.classList.add('is-valid');
        resultEl.innerHTML =
            bannerHtml +
            '<div style="font-weight:800;font-size:1.05rem;margin-bottom:4px;">✓ ÉRVÉNYES BÉRLET — ' + rem + ' / ' + tot + ' alkalom maradt!</div>' +
            '<div style="font-size:0.9rem;margin-bottom:12px;">Tulajdonos: <strong>' + escapeHtml(foundPass.name || 'Névtelen bérlet') + '</strong> • Kezelés: <strong>' + escapeHtml(foundPass.treatment || '60 perces masszázs') + '</strong></div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
                '<button type="button" id="qr-p-ask-deduct" class="btn btn-primary btn-sm">−1 alkalom levonása</button>' +
                '<button type="button" id="qr-p-open-card" class="btn btn-sm">Bérletkártya megtekintése</button>' +
            '</div>' +
            '<div id="qr-p-confirm" class="inline-confirm hidden" role="alertdialog">' +
                '<span>Biztosan levonsz 1 alkalmat ebből a bérletből? (Marad: <strong>' + (rem - 1) + ' / ' + tot + '</strong>)</span>' +
                '<div class="inline-confirm-btns">' +
                    '<button type="button" id="qr-p-yes" class="btn btn-sm btn-danger">Igen, levonom</button>' +
                    '<button type="button" id="qr-p-no" class="btn btn-sm">Mégse</button>' +
                '</div>' +
            '</div>';

        const askPassBtn = document.getElementById('qr-p-ask-deduct');
        const noPassBtn = document.getElementById('qr-p-no');
        const openPassBtn = document.getElementById('qr-p-open-card');
        const yesPassBtn = document.getElementById('qr-p-yes');

        if (askPassBtn) askPassBtn.addEventListener('click', function () {
            const box = document.getElementById('qr-p-confirm');
            if (box) box.classList.remove('hidden');
        });
        if (noPassBtn) noPassBtn.addEventListener('click', function () {
            const box = document.getElementById('qr-p-confirm');
            if (box) box.classList.add('hidden');
        });
        if (openPassBtn) openPassBtn.addEventListener('click', function () {
            if (typeof openPassCardModal === 'function') openPassCardModal(foundPass);
        });
        if (yesPassBtn) yesPassBtn.addEventListener('click', async function () {
            const lockKey = 'pass:' + foundPass.id;
            if (qrRedeemInFlight.has(lockKey)) return;
            qrRedeemInFlight.add(lockKey);
            yesPassBtn.disabled = true;
            yesPassBtn.textContent = 'Levonás...';

            const nowTs = Date.now();
            const opId = 'qr_pass_' + foundPass.id + '_' + nowTs + '_' + randomQrOpSeg(4);

            try {
                if (typeof window.__moshokuRedeemTransaction === 'function') {
                    const txRes = await window.__moshokuRedeemTransaction({
                        kind: 'pass',
                        identifier: foundPass.id,
                        fallbackState: state,
                        operationId: opId
                    });
                    if (!txRes || !txRes.ok) {
                        if (typeof window.__moshokuCloudPull === 'function') await window.__moshokuCloudPull();
                        if (txRes && txRes.reason === 'EMPTY_PASS') {
                            showQrActionMessage(resultEl, 'is-used', '<strong>✕ Ez a bérlet már elfogyott</strong> (másik eszközön már levonták).');
                        } else if (txRes && txRes.reason === 'TOO_FAST') {
                            showQrActionMessage(resultEl, 'is-missing', '<strong>⚠ Dupla levonás megakadályozva.</strong> Várj pár másodpercet!');
                        } else {
                            showQrActionMessage(resultEl, 'is-missing', '<strong>⚠ Felhős levonási hiba.</strong> Nem történt dupla terhelés — próbáld újra!');
                        }
                        return;
                    }
                    if (txRes.state && typeof window.__moshokuOnCloudState === 'function') {
                        window.__moshokuOnCloudState(txRes.state);
                    }
                    const updatedPass = (state.passes || []).find(function (p) { return p && p.id === foundPass.id; }) || foundPass;
                    if (updatedPass.email && typeof sendAutoEmail === 'function') {
                        sendAutoEmail(
                            updatedPass.email,
                            'Mo Shoku Therapy — Bérlet egyenleg frissítve (' + updatedPass.remaining + '/' + updatedPass.total + ')',
                            'Kedves ' + updatedPass.name + '!\n\nLevontunk 1 alkalmat a(z) ' + updatedPass.treatment + ' bérletedből.\n\n• Hátralévő alkalmak száma: ' + updatedPass.remaining + ' / ' + updatedPass.total + '.\n\nKöszönjük, hogy minket választottál!\nMo Shoku Therapy',
                            { pass_image: typeof getPassCardEmailImage === 'function' ? getPassCardEmailImage(updatedPass) : '' }
                        );
                    }
                    showQrCheckResult('?pass=' + updatedPass.id, 'Sikeres levonás! Hátralévő alkalmak: ' + updatedPass.remaining + ' / ' + updatedPass.total + '.');
                    return;
                }

                if ((Number(foundPass.remaining) || 0) > 0) {
                    foundPass.remaining = Number(foundPass.remaining) - 1;
                    foundPass.lastDeductAt = nowTs;
                    if (foundPass.email && typeof sendAutoEmail === 'function') {
                        sendAutoEmail(
                            foundPass.email,
                            'Mo Shoku Therapy — Bérlet egyenleg frissítve (' + foundPass.remaining + '/' + foundPass.total + ')',
                            'Kedves ' + foundPass.name + '!\n\nLevontunk 1 alkalmat a(z) ' + foundPass.treatment + ' bérletedből.\n\n• Hátralévő alkalmak száma: ' + foundPass.remaining + ' / ' + updatedPass.total + '.\n\nKöszönjük, hogy minket választottál!\nMo Shoku Therapy',
                            { pass_image: typeof getPassCardEmailImage === 'function' ? getPassCardEmailImage(foundPass) : '' }
                        );
                    }
                    saveState();
                    renderAll();
                    showQrCheckResult('?pass=' + foundPass.id, 'Sikeres levonás! Hátralévő alkalmak: ' + foundPass.remaining + ' / ' + foundPass.total + '.');
                }
            } finally {
                qrRedeemInFlight.delete(lockKey);
            }
        });
        return;
    }

    // === AJÁNDÉKUTALVÁNY ELLENŐRZÉS ===
    const foundVoucher = (state.vouchers || []).find(function (v) {
        return v && String(v.code || '').toUpperCase() === target.code;
    });
    if (!foundVoucher) {
        resultEl.classList.add('is-missing');
        resultEl.innerHTML = '<strong>⚠ Nem található ilyen utalványkód:</strong> <span style="font-family:monospace;">' + escapeHtml(target.code) + '</span> — ellenőrizd, hogy jól olvastad-e be.';
        return;
    }
    if (foundVoucher.used) {
        resultEl.classList.add(successBanner ? 'is-valid' : 'is-used');
        resultEl.innerHTML =
            bannerHtml +
            '<div style="font-weight:800;font-size:1.05rem;margin-bottom:4px;">' + (successBanner ? '✓ UTALVÁNY BEVÁLTVA' : '✕ ÉRVÉNYTELEN UTALVÁNY — Már felhasználták!') + '</div>' +
            '<div style="font-size:0.9rem;">Kód: <strong style="font-family:monospace;">' + escapeHtml(foundVoucher.code) + '</strong> • Beváltva: <strong>' + escapeHtml(foundVoucher.usedAt || 'korábban') + '</strong> • Tulajdonos: ' + escapeHtml(foundVoucher.name || 'Névtelen utalvány') + '</div>';
        return;
    }

    resultEl.classList.add('is-valid');
    resultEl.innerHTML =
        bannerHtml +
        '<div style="font-weight:800;font-size:1.05rem;margin-bottom:4px;">✓ ÉRVÉNYES AJÁNDÉKUTALVÁNY — Még nem használták fel!</div>' +
        '<div style="font-size:0.9rem;margin-bottom:12px;">Kód: <strong style="font-family:monospace;">' + escapeHtml(foundVoucher.code) + '</strong> • Tulajdonos: <strong>' + escapeHtml(foundVoucher.name || 'Névtelen utalvány') + '</strong> • Érték: <strong>' + escapeHtml(foundVoucher.value) + '</strong></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button type="button" id="qr-v-ask-redeem" class="btn btn-primary btn-sm">✓ Felhasználás (beváltás)</button>' +
            '<button type="button" id="qr-v-open-card" class="btn btn-sm">Utalvány megtekintése</button>' +
        '</div>' +
        '<div id="qr-v-confirm" class="inline-confirm hidden" role="alertdialog">' +
            '<span>Biztosan felhasználod a(z) <strong style="font-family:monospace;">' + escapeHtml(foundVoucher.code) + '</strong> utalványt? Ez után végleg érvénytelen lesz!</span>' +
            '<div class="inline-confirm-btns">' +
                '<button type="button" id="qr-v-yes" class="btn btn-sm btn-danger">Igen, felhasználom</button>' +
                '<button type="button" id="qr-v-no" class="btn btn-sm">Mégse</button>' +
            '</div>' +
        '</div>';

    const askVBtn = document.getElementById('qr-v-ask-redeem');
    const noVBtn = document.getElementById('qr-v-no');
    const openVBtn = document.getElementById('qr-v-open-card');
    const yesVBtn = document.getElementById('qr-v-yes');

    if (askVBtn) askVBtn.addEventListener('click', function () {
        const box = document.getElementById('qr-v-confirm');
        if (box) box.classList.remove('hidden');
    });
    if (noVBtn) noVBtn.addEventListener('click', function () {
        const box = document.getElementById('qr-v-confirm');
        if (box) box.classList.add('hidden');
    });
    if (openVBtn) openVBtn.addEventListener('click', function () {
        if (typeof openVoucherCardModal === 'function') openVoucherCardModal(foundVoucher);
    });
    if (yesVBtn) yesVBtn.addEventListener('click', async function () {
        const lockKey = 'voucher:' + String(foundVoucher.code || '').toUpperCase();
        if (qrRedeemInFlight.has(lockKey)) return;
        qrRedeemInFlight.add(lockKey);
        yesVBtn.disabled = true;
        yesVBtn.textContent = 'Beváltás...';

        const nowTs = Date.now();
        const opId = 'qr_vch_' + String(foundVoucher.code || '').toUpperCase() + '_' + nowTs + '_' + randomQrOpSeg(4);

        try {
            if (typeof window.__moshokuRedeemTransaction === 'function') {
                const txRes = await window.__moshokuRedeemTransaction({
                    kind: 'voucher',
                    identifier: foundVoucher.code,
                    fallbackState: state,
                    operationId: opId
                });
                if (!txRes || !txRes.ok) {
                    if (typeof window.__moshokuCloudPull === 'function') await window.__moshokuCloudPull();
                    if (txRes && txRes.reason === 'ALREADY_USED') {
                        showQrActionMessage(resultEl, 'is-used', '<strong>✕ Ez az utalvány már fel lett használva</strong> (másik eszközön már beváltották).');
                    } else {
                        showQrActionMessage(resultEl, 'is-missing', '<strong>⚠ Felhős beváltási hiba.</strong> Nem történt dupla terhelés — próbáld újra!');
                    }
                    return;
                }
                if (txRes.state && typeof window.__moshokuOnCloudState === 'function') {
                    window.__moshokuOnCloudState(txRes.state);
                }
                showQrCheckResult(foundVoucher.code, 'Sikeres beváltás! A(z) ' + foundVoucher.code + ' utalvány felhasználva.');
                return;
            }

            foundVoucher.used = true;
            foundVoucher.usedAt = getTodayStr();
            saveState();
            renderAll();
            showQrCheckResult(foundVoucher.code, 'Sikeres beváltás! A(z) ' + foundVoucher.code + ' utalvány felhasználva.');
        } finally {
            qrRedeemInFlight.delete(lockKey);
        }
    });
}

window.showQrCheckResult = showQrCheckResult;
window.stopQrScanner = stopQrScanner;

document.addEventListener('DOMContentLoaded', function () {
    const startBtn = document.getElementById('qr-start-btn');
    const stopBtn = document.getElementById('qr-stop-btn');
    const manualBtn = document.getElementById('qr-manual-btn');
    const manualInput = document.getElementById('qr-manual-input');

    if (startBtn) startBtn.addEventListener('click', startQrScanner);
    if (stopBtn) stopBtn.addEventListener('click', stopQrScanner);
    if (manualBtn) {
        manualBtn.addEventListener('click', function () {
            showQrCheckResult(manualInput ? manualInput.value : '');
        });
    }
    if (manualInput) {
        manualInput.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                showQrCheckResult(manualInput.value);
            }
        });
    }
});