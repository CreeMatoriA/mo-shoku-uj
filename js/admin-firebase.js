/* ===== MOSHOKU THERAPY — ADMIN FIREBASE SZINKRON v2.4.0 ===== */
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getFirestore, doc, getDoc, runTransaction, onSnapshot, collection } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";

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
    const inboxCol = collection(db, "bookings");
    const auth = getAuth(app);
    let unsubscribers = [];
    let saveQueue = Promise.resolve();

    function localToday() {
        const d = new Date();
        return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }

    /* A nyilvános foglaltsági lista (személyes adatok nélkül) karbantartása */
    function writePublicSlots(tx, oldBookings, newBookings) {
        const today = localToday();
        Object.keys(oldBookings).forEach(function (key) {
            if (!newBookings[key]) tx.delete(doc(db, "public_slots", key));
        });
        Object.keys(newBookings).forEach(function (key) {
            const b = newBookings[key];
            if (b && b.date >= today) tx.set(doc(db, "public_slots", key), { date: b.date, time: b.time });
        });
    }

    async function saveNow(adminState, derivedSync) {
        try {
            const savedAt = await runTransaction(db, async function (tx) {
                const stateSnap = await tx.get(stateRef);
                const data = stateSnap.exists() ? (stateSnap.data() || {}) : {};
                const remoteAt = Number(data.updatedAt) || 0;

                /* Elavult állapot nem írhatja felül a másik eszköz módosítását */
                if (remoteAt > lastAppliedUpdatedAt && data.updatedBy !== clientId) {
                    throw new Error("STALE_STATE");
                }

                const remoteState = safeParseState(data.json) || {};
                const effectiveUpdatedAt = Math.max(Date.now(), remoteAt + 1);
                lastLocalWrite = { updatedAt: effectiveUpdatedAt, clientId: clientId };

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

                writePublicSlots(tx, remoteState.bookings || {}, adminState.bookings || {});
                return effectiveUpdatedAt;
            });

            lastAppliedUpdatedAt = Math.max(lastAppliedUpdatedAt, savedAt);
            return true;
        } catch (err) {
            console.warn("Firebase tranzakciós mentési hiba:", err);
            if (err && err.message === "STALE_STATE") {
                await window.__moshokuCloudPull();
                window.alert("A módosítás nem került mentésre, mert közben a felhőben újabb adat keletkezett. Az adatok frissültek, kérlek végezd el újra.");
            }
            return false;
        }
    }

    window.__moshokuCloudSave = function (adminState, syncPayload) {
        if (!auth.currentUser || !adminState || typeof adminState !== "object") return Promise.resolve(false);
        /* Pillanatkép a hívás idejéből, a mentések sorban futnak */
        const stateCopy = JSON.parse(JSON.stringify(adminState));
        const syncCopy = syncPayload && typeof syncPayload === "object"
            ? JSON.parse(JSON.stringify(syncPayload))
            : buildSyncPayloadFromState(stateCopy);
        saveQueue = saveQueue.then(function () { return saveNow(stateCopy, syncCopy); });
        return saveQueue;
    };

    window.__moshokuCloudPull = async function () {
        if (!auth.currentUser) return null;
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
        if (!auth.currentUser) return { ok: false, reason: "NOT_AUTHENTICATED" };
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

    function listenState() {
        return onSnapshot(stateRef, function (snap) {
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
    }

    /* Weboldalról érkező foglalások beemelése a naptárba */
    async function importBookings(ids) {
        try {
            const result = await runTransaction(db, async function (tx) {
                const stateSnap = await tx.get(stateRef);
                if (!stateSnap.exists()) return null;
                const data = stateSnap.data() || {};
                const state = safeParseState(data.json);
                if (!state) return null;

                const inbox = [];
                for (const id of ids) {
                    const snap = await tx.get(doc(db, "bookings", id));
                    if (snap.exists()) inbox.push({ id: id, b: snap.data() });
                }

                state.bookings = state.bookings || {};
                state.slotsByDate = state.slotsByDate || {};
                const done = [];
                const conflicts = [];

                inbox.forEach(function (item) {
                    const b = item.b;
                    const key = b.date + "_" + b.time;
                    if (key !== item.id || state.bookings[key]) {
                        conflicts.push(item.id);
                        return;
                    }
                    state.bookings[key] = {
                        date: String(b.date),
                        time: String(b.time),
                        name: String(b.name || ""),
                        treatment: String(b.treatment || ""),
                        phone: String(b.phone || ""),
                        email: String(b.email || ""),
                        notes: String(b.notes || "")
                    };
                    state.slotsByDate[b.date] = state.slotsByDate[b.date] || {};
                    state.slotsByDate[b.date][b.time] = "green";
                    done.push(item.id);
                });

                if (!done.length) return { state: null, conflicts: conflicts };

                const updatedAt = Math.max(Date.now(), (Number(data.updatedAt) || 0) + 1);
                tx.set(stateRef, { json: JSON.stringify(state), updatedAt: updatedAt, updatedBy: clientId }, { merge: true });
                tx.set(syncRef, { json: JSON.stringify(buildSyncPayloadFromState(state)), updatedAt: updatedAt, updatedBy: clientId }, { merge: true });
                done.forEach(function (id) { tx.delete(doc(db, "bookings", id)); });
                return { state: state, updatedAt: updatedAt, conflicts: conflicts };
            });

            if (!result) return;
            if (result.state) {
                lastAppliedUpdatedAt = Math.max(lastAppliedUpdatedAt, result.updatedAt);
                lastLocalWrite = { updatedAt: result.updatedAt, clientId: clientId };
                if (typeof window.__moshokuOnCloudState === "function") window.__moshokuOnCloudState(result.state);
            }
            if (result.conflicts.length) {
                console.warn("Ütköző webes foglalás, kézi ellenőrzés kell (bookings gyűjtemény):", result.conflicts);
                window.alert("Ütköző webes foglalás érkezett: " + result.conflicts.join(", ") + ". Nézd meg a Firebase 'bookings' gyűjteményt!");
            }
        } catch (err) {
            console.warn("Webes foglalás beemelési hiba:", err);
        }
    }

    function listenInbox() {
        return onSnapshot(inboxCol, function (snap) {
            const ids = snap.docs.map(function (d) { return d.id; });
            if (ids.length) saveQueue = saveQueue.then(function () { return importBookings(ids); });
        }, function (err) {
            console.warn("Foglalás figyelési hiba:", err);
        });
    }

    /* ===== BEJELENTKEZÉS ===== */
    window.__moshokuLogin = function () {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        return signInWithPopup(auth, provider);
    };
    window.__moshokuLogout = function () {
        return signOut(auth);
    };

    onAuthStateChanged(auth, function (user) {
        unsubscribers.forEach(function (stop) { stop(); });
        unsubscribers = user ? [listenState(), listenInbox()] : [];
        window.__moshokuUser = user || null;
        window.dispatchEvent(new CustomEvent("moshoku-auth", { detail: { user: user || null } }));
    });
} catch (err) {
    console.warn("Firebase inicializálási hiba:", err);
}
