/* ===== MOSHOKU THERAPY — ADMIN FIREBASE SZINKRON v2.3.3 ===== */
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getFirestore, doc, getDoc, runTransaction, onSnapshot } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyD623vDePsRHrAHmNoAzrTmJU7Mw68cG5g",
    authDomain: "moshoku-therapy.firebaseapp.com",
    projectId: "moshoku-therapy",
    storageBucket: "moshoku-therapy.firebasestorage.app",
    messagingSenderId: "152850925363",
    appId: "1:152850925363:web:997a18317689c46f0a6046",
    measurementId: "G-LT5DP7S0CR"
};

const ALL_HOURS = Array.from({ length: 24 }, function (_, i) {
    return String(i).padStart(2, "0") + ":00";
});

const ADMIN_STORAGE_KEY = "moshoku_admin_state_v1";
const SYNC_STORAGE_KEY = "moshoku_sync_v1";
const clientId = "admin_" + Math.random().toString(36).slice(2, 10);
let lastAppliedUpdatedAt = 0;
let lastLocalWrite = { updatedAt: 0, clientId: "" };

function buildSyncPayloadFromState(adminState) {
    const settings = (adminState && adminState.settings) || {};
    const slotsByDate = (adminState && adminState.slotsByDate) || {};
    const closedDates = (adminState && adminState.closedDates) || {};
    const openDates = (adminState && adminState.openDates) || {};
    const customWindows = (adminState && adminState.customWindows) || {};
    const slots = {};

    const dateKeys = new Set(Object.keys(slotsByDate));
    Object.keys(openDates).forEach(function (dk) { dateKeys.add(dk); });
    Object.keys(customWindows).forEach(function (dk) { dateKeys.add(dk); });

    dateKeys.forEach(function (dk) {
        slots[dk] = {};
        const dayMap = slotsByDate[dk] || {};
        ALL_HOURS.forEach(function (h) {
            const v = dayMap[h];
            if (v === "green") slots[dk][h] = "booked";
            else if (v === "red") slots[dk][h] = "closed";
            else slots[dk][h] = "open";
        });
    });

    return {
        window: {
            startHour: settings.openTime || "10:00",
            endHour: settings.closeTime || "19:00",
            weekendStartHour: settings.weekendOpen || "10:00",
            weekendEndHour: settings.weekendClose || "16:00"
        },
        maxDaysAhead: Math.max(1, Number(settings.maxDaysAhead) || 7),
        closedDates: closedDates,
        openDates: openDates,
        customWindows: customWindows,
        slots: slots
    };
}

function safeParseState(rawJson) {
    if (!rawJson || typeof rawJson !== "string") return null;
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
}

try {
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);
    const stateRef = doc(db, "moshoku", "admin_state");
    const syncRef = doc(db, "moshoku", "sync_state");

    window.__moshokuCloudSave = async function (adminState, syncPayload) {
        if (!adminState || typeof adminState !== "object") return false;
        const now = Date.now();
        const updatedAt = Math.max(now, lastAppliedUpdatedAt + 1);
        const derivedSync = syncPayload && typeof syncPayload === "object"
            ? syncPayload
            : buildSyncPayloadFromState(adminState);

        lastLocalWrite = { updatedAt: updatedAt, clientId: clientId };

        try {
            await runTransaction(db, async function (tx) {
                const stateSnap = await tx.get(stateRef);
                let currentRemoteUpdatedAt = 0;

                if (stateSnap.exists()) {
                    const data = stateSnap.data() || {};
                    currentRemoteUpdatedAt = Number(data.updatedAt) || 0;
                }

                const effectiveUpdatedAt = Math.max(updatedAt, currentRemoteUpdatedAt + 1);
                lastLocalWrite.updatedAt = effectiveUpdatedAt;

                tx.set(stateRef, {
                    json: JSON.stringify(adminState),
                    updatedAt: effectiveUpdatedAt,
                    updatedBy: clientId
                }, { merge: true });

                tx.set(syncRef, {
                    json: JSON.stringify(derivedSync),
                    updatedAt: effectiveUpdatedAt,
                    updatedBy: clientId
                }, { merge: true });
            });

            lastAppliedUpdatedAt = Math.max(lastAppliedUpdatedAt, lastLocalWrite.updatedAt);
            return true;
        } catch (err) {
            console.warn("Firebase tranzakciós mentési hiba:", err);
            return false;
        }
    };

    window.__moshokuCloudPull = async function () {
        const [stateSnap, syncSnap] = await Promise.all([getDoc(stateRef), getDoc(syncRef)]);

        if (syncSnap.exists()) {
            const sData = syncSnap.data() || {};
            if (sData.json) {
                try { localStorage.setItem(SYNC_STORAGE_KEY, sData.json); } catch (e) {}
            }
        }

        if (stateSnap.exists()) {
            const data = stateSnap.data() || {};
            if (data.json) {
                const remoteState = safeParseState(data.json);
                const remoteUpdatedAt = Number(data.updatedAt) || 0;
                if (remoteState) {
                    lastAppliedUpdatedAt = Math.max(lastAppliedUpdatedAt, remoteUpdatedAt || Date.now());
                    try { localStorage.setItem(ADMIN_STORAGE_KEY, data.json); } catch (e) {}
                    if (typeof window.__moshokuOnCloudState === "function") {
                        window.__moshokuOnCloudState(remoteState);
                    }
                    return remoteState;
                }
            }
        }
        return null;
    };

    /* Tranzakciós védelem QR/bérlet/utalvány dupla levonása ellen */
    window.__moshokuRedeemTransaction = async function (opts) {
        const kind = opts && opts.kind; // "pass" | "voucher"
        const identifier = String((opts && opts.identifier) || "").trim();
        const fallbackState = opts && opts.fallbackState;
        const operationId = String((opts && opts.operationId) || (clientId + "_" + Date.now()));
        if (!kind || !identifier) return { ok: false, reason: "INVALID_ARGS" };

        try {
            const result = await runTransaction(db, async function (tx) {
                const stateSnap = await tx.get(stateRef);
                let currentRemoteUpdatedAt = 0;
                let remoteState = null;

                if (stateSnap.exists()) {
                    const data = stateSnap.data() || {};
                    currentRemoteUpdatedAt = Number(data.updatedAt) || 0;
                    remoteState = safeParseState(data.json);
                }

                const targetState = remoteState || (fallbackState && JSON.parse(JSON.stringify(fallbackState)));
                if (!targetState) return { ok: false, reason: "NO_STATE" };

                targetState.passes = Array.isArray(targetState.passes) ? targetState.passes : [];
                targetState.vouchers = Array.isArray(targetState.vouchers) ? targetState.vouchers : [];
                targetState.redemptionLog = targetState.redemptionLog && typeof targetState.redemptionLog === "object"
                    ? targetState.redemptionLog
                    : {};

                if (targetState.redemptionLog[operationId]) {
                    return { ok: true, deduplicated: true, state: targetState };
                }

                let changedEntity = null;

                if (kind === "pass") {
                    const passObj = targetState.passes.find(function (p) { return p && p.id === identifier; });
                    if (!passObj) return { ok: false, reason: "NOT_FOUND" };
                    const rem = Number(passObj.remaining) || 0;
                    if (rem <= 0) return { ok: false, reason: "EMPTY_PASS", entity: passObj };
                    const nowTs = Date.now();
                    if (passObj.lastDeductAt && (nowTs - Number(passObj.lastDeductAt)) < 1500) {
                        return { ok: false, reason: "TOO_FAST", entity: passObj };
                    }
                    passObj.remaining = rem - 1;
                    passObj.lastDeductAt = nowTs;
                    passObj.lastRedeemOp = operationId;
                    changedEntity = passObj;
                } else if (kind === "voucher") {
                    const normCode = identifier.toUpperCase();
                    const vObj = targetState.vouchers.find(function (v) {
                        return v && (String(v.code || "").toUpperCase() === normCode || v.id === identifier);
                    });
                    if (!vObj) return { ok: false, reason: "NOT_FOUND" };
                    if (vObj.used) return { ok: false, reason: "ALREADY_USED", entity: vObj };
                    const nowTs = Date.now();
                    vObj.used = true;
                    vObj.usedAt = new Date(nowTs).toISOString().slice(0, 10);
                    vObj.lastRedeemOp = operationId;
                    changedEntity = vObj;
                } else {
                    return { ok: false, reason: "INVALID_KIND" };
                }

                targetState.redemptionLog[operationId] = {
                    kind: kind,
                    identifier: identifier,
                    at: Date.now(),
                    by: clientId
                };

                const effectiveUpdatedAt = Math.max(Date.now(), currentRemoteUpdatedAt + 1);
                const derivedSync = buildSyncPayloadFromState(targetState);
                lastLocalWrite = { updatedAt: effectiveUpdatedAt, clientId: clientId };

                tx.set(stateRef, {
                    json: JSON.stringify(targetState),
                    updatedAt: effectiveUpdatedAt,
                    updatedBy: clientId
                }, { merge: true });

                tx.set(syncRef, {
                    json: JSON.stringify(derivedSync),
                    updatedAt: effectiveUpdatedAt,
                    updatedBy: clientId
                }, { merge: true });

                return {
                    ok: true,
                    state: targetState,
                    entity: changedEntity,
                    updatedAt: effectiveUpdatedAt
                };
            });

            if (result && result.ok && result.updatedAt) {
                lastAppliedUpdatedAt = Math.max(lastAppliedUpdatedAt, result.updatedAt);
            }
            return result;
        } catch (err) {
            console.warn("Firebase tranzakciós beváltási hiba:", err);
            return { ok: false, reason: "TX_ERROR" };
        }
    };

    onSnapshot(stateRef, function (snap) {
        if (!snap.exists()) return;
        const data = snap.data();
        if (!data || !data.json) return;

        const remoteUpdatedAt = Number(data.updatedAt) || 0;
        const remoteAuthor = String(data.updatedBy || "");

        if (remoteUpdatedAt > 0 && remoteUpdatedAt < lastAppliedUpdatedAt) {
            return;
        }
        if (remoteUpdatedAt > 0 && remoteUpdatedAt === lastLocalWrite.updatedAt && remoteAuthor === clientId) {
            lastAppliedUpdatedAt = Math.max(lastAppliedUpdatedAt, remoteUpdatedAt);
            return;
        }

        try {
            const remoteState = safeParseState(data.json);
            if (!remoteState) return;
            lastAppliedUpdatedAt = Math.max(lastAppliedUpdatedAt, remoteUpdatedAt || Date.now());
            if (typeof window.__moshokuOnCloudState === "function") {
                window.__moshokuOnCloudState(remoteState);
            }
        } catch (err) {
            console.warn("Firebase feldolgozási hiba:", err);
        }
    }, function (err) {
        console.warn("Firebase figyelési hiba:", err);
    });
} catch (err) {
    console.warn("Firebase inicializálási hiba:", err);
}
```[cite: 16]

Ezzel a teljes **v2.3.3**-as csomag (`index.html`, `admin.html`, `css/admin.css`, `js/admin-core.js`, `js/admin-passes.js`, `js/admin-qr.js`, `js/admin-print.js`, `js/admin-firebase.js`) egy kézben van. Feltöltés előtt érdemes még egy gyors füsttesztet futtatni a QR-beváltásra és a naplezárás-megerősítőre.