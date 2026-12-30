/* ===== MOSHOKU THERAPY — QR-KÓD ELLENŐRZÉS (Kamera + Kézi kódbeírás) ===== */
let qrScannerInstance = null;
let qrScannerRunning = false;

function extractQrTarget(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return null;

    // 1. Ha URL-t olvastunk be (pl. https://moshokutherapy.hu/?voucher=MS-XXXX-XXXX vagy ?pass=pass_...)
    try {
        if (trimmed.indexOf('http') === 0 || trimmed.indexOf('?') !== -1) {
            const urlObj = new URL(trimmed.indexOf('http') === 0 ? trimmed : ('https://moshokutherapy.hu/' + trimmed.replace(/^\//, '')));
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

function showQrCheckResult(rawInput) {
    const inputEl = document.getElementById('qr-manual-input');
    const resultEl = document.getElementById('qr-scan-result');
    if (!resultEl) return;

    const target = extractQrTarget(rawInput);
    if (!target) return;

    if (inputEl) {
        inputEl.value = target.type === 'pass' ? target.id : target.code;
    }

    resultEl.classList.remove('hidden', 'is-valid', 'is-used', 'is-missing');

    // === BÉRLET ELLENŐRZÉS ===
    if (target.type === 'pass') {
        const foundPass = (state.passes || []).find(function (p) { return p.id === target.id; });
        if (!foundPass) {
            resultEl.classList.add('is-missing');
            resultEl.innerHTML = '<strong>⚠ Nem található ilyen bérlet:</strong> <span style="font-family:monospace;">' + escapeHtml(target.id) + '</span>';
            return;
        }
        const rem = Math.max(0, Number(foundPass.remaining) || 0);
        const tot = Math.max(1, Number(foundPass.total) || 5);
        if (rem <= 0) {
            resultEl.classList.add('is-used');
            resultEl.innerHTML =
                '<div style="font-weight:800;font-size:1.05rem;margin-bottom:4px;">✕ ELHASZNÁLT BÉRLET — 0 / ' + tot + ' alkalom maradt!</div>' +
                '<div style="font-size:0.9rem;">Tulajdonos: <strong>' + escapeHtml(foundPass.name || 'Érvényes egy 60 perces masszázsra') + '</strong> • Kezelés: ' + escapeHtml(foundPass.treatment || '60 perces masszázs') + '</div>';
            return;
        }
        resultEl.classList.add('is-valid');
        resultEl.innerHTML =
            '<div style="font-weight:800;font-size:1.05rem;margin-bottom:4px;">✓ ÉRVÉNYES BÉRLET — ' + rem + ' / ' + tot + ' alkalom maradt!</div>' +
            '<div style="font-size:0.9rem;margin-bottom:12px;">Tulajdonos: <strong>' + escapeHtml(foundPass.name || 'Érvényes egy 60 perces masszázsra') + '</strong> • Kezelés: <strong>' + escapeHtml(foundPass.treatment || '60 perces masszázs') + '</strong></div>' +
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

        document.getElementById('qr-p-ask-deduct').addEventListener('click', function () {
            document.getElementById('qr-p-confirm').classList.remove('hidden');
        });
        document.getElementById('qr-p-no').addEventListener('click', function () {
            document.getElementById('qr-p-confirm').classList.add('hidden');
        });
        document.getElementById('qr-p-open-card').addEventListener('click', function () {
            if (typeof openPassCardModal === 'function') openPassCardModal(foundPass);
        });
        document.getElementById('qr-p-yes').addEventListener('click', function () {
            if (foundPass.remaining > 0) {
                foundPass.remaining--;
                if (foundPass.email && typeof sendAutoEmail === 'function') {
                    sendAutoEmail(
                        foundPass.email,
                        'Mo Shoku Therapy — Bérlet egyenleg frissítve (' + foundPass.remaining + '/' + foundPass.total + ')',
                        'Kedves ' + foundPass.name + '!\n\nLevontunk 1 alkalmat a(z) ' + foundPass.treatment + ' bérletedből.\n\n• Hátralévő alkalmak száma: ' + foundPass.remaining + ' / ' + foundPass.total + '.\n\nKöszönjük, hogy minket választottál!\nMo Shoku Therapy',
                        { pass_image: typeof getPassCardEmailImage === 'function' ? getPassCardEmailImage(foundPass) : '' }
                    );
                }
                saveState();
                renderAll();
                showQrCheckResult('pass=' + foundPass.id);
            }
        });
        return;
    }

    // === AJÁNDÉKUTALVÁNY ELLENŐRZÉS ===
    const foundVoucher = (state.vouchers || []).find(function (v) { return v.code === target.code; });
    if (!foundVoucher) {
        resultEl.classList.add('is-missing');
        resultEl.innerHTML = '<strong>⚠ Nem található ilyen utalványkód:</strong> <span style="font-family:monospace;">' + escapeHtml(target.code) + '</span> — ellenőrizd, hogy jól olvastad-e be.';
        return;
    }
    if (foundVoucher.used) {
        resultEl.classList.add('is-used');
        resultEl.innerHTML =
            '<div style="font-weight:800;font-size:1.05rem;margin-bottom:4px;">✕ ÉRVÉNYTELEN UTALVÁNY — Már felhasználták!</div>' +
            '<div style="font-size:0.9rem;">Kód: <strong style="font-family:monospace;">' + escapeHtml(foundVoucher.code) + '</strong> • Beváltva: <strong>' + escapeHtml(foundVoucher.usedAt || 'korábban') + '</strong> • Tulajdonos: ' + escapeHtml(foundVoucher.name || 'Érvényes egy 60 perces masszázsra') + '</div>';
        return;
    }

    resultEl.classList.add('is-valid');
    resultEl.innerHTML =
        '<div style="font-weight:800;font-size:1.05rem;margin-bottom:4px;">✓ ÉRVÉNYES AJÁNDÉKUTALVÁNY — Még nem használták fel!</div>' +
        '<div style="font-size:0.9rem;margin-bottom:12px;">Kód: <strong style="font-family:monospace;">' + escapeHtml(foundVoucher.code) + '</strong> • Tulajdonos: <strong>' + escapeHtml(foundVoucher.name || 'Érvényes egy 60 perces masszázsra') + '</strong> • Érték: <strong>' + escapeHtml(foundVoucher.value) + '</strong></div>' +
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

    document.getElementById('qr-v-ask-redeem').addEventListener('click', function () {
        document.getElementById('qr-v-confirm').classList.remove('hidden');
    });
    document.getElementById('qr-v-no').addEventListener('click', function () {
        document.getElementById('qr-v-confirm').classList.add('hidden');
    });
    document.getElementById('qr-v-open-card').addEventListener('click', function () {
        if (typeof openVoucherCardModal === 'function') openVoucherCardModal(foundVoucher);
    });
    document.getElementById('qr-v-yes').addEventListener('click', function () {
        foundVoucher.used = true;
        foundVoucher.usedAt = getTodayStr();
        saveState();
        renderAll();
        showQrCheckResult(foundVoucher.code);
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