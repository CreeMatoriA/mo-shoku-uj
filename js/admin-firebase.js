import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getFirestore, doc, runTransaction, onSnapshot } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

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

const clientId = "admin_" + Math.random().toString(36).slice(2, 10);
let lastAppliedUpdatedAt = 0;
let lastLocalWrite = { updatedAt: 0, clientId: "" };

function buildSyncPayloadFromState(adminState) {
    const settings = (adminState && adminState.settings) || {};
    const slotsByDate = (adminState && adminState.slotsByDate) || {};
    const slots = {};

    Object.keys(slotsByDate).forEach(function (dk) {
        slots[dk] = {};
        ALL_HOURS.forEach(function (h) {
            const v = slotsByDate[dk] && slotsByDate[dk][h];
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
        maxDaysAhead: Number(settings.maxDaysAhead) || 7,
        closedDates: (adminState && adminState.closedDates) || {},
        openDates: (adminState && adminState.openDates) || {},
        customWindows: (adminState && adminState.customWindows) || {},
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
        if (!adminState || typeof adminState !== "object") return;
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
        } catch (err) {
            console.warn("Firebase tranzakciós mentési hiba:", err);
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