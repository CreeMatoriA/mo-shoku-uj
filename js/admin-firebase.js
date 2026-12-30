import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getFirestore, doc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyD623vDePsRHrAHmNoAzrTmJU7Mw68cG5g",
    authDomain: "moshoku-therapy.firebaseapp.com",
    projectId: "moshoku-therapy",
    storageBucket: "moshoku-therapy.firebasestorage.app",
    messagingSenderId: "152850925363",
    appId: "1:152850925363:web:997a18317689c46f0a6046",
    measurementId: "G-LT5DP7S0CR"
};

try {
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);
    const stateRef = doc(db, "moshoku", "admin_state");
    const syncRef = doc(db, "moshoku", "sync_state");

    window.__moshokuCloudSave = function (adminState, syncPayload) {
        setDoc(stateRef, { json: JSON.stringify(adminState), updatedAt: Date.now() }, { merge: true }).catch(function (err) {
            console.warn("Firebase mentési hiba (admin_state):", err);
        });
        if (syncPayload) {
            setDoc(syncRef, { json: JSON.stringify(syncPayload), updatedAt: Date.now() }, { merge: true }).catch(function (err) {
                console.warn("Firebase mentési hiba (sync_state):", err);
            });
        }
    };

    onSnapshot(stateRef, function (snap) {
        if (!snap.exists()) return;
        const data = snap.data();
        if (!data || !data.json) return;
        try {
            const remoteState = JSON.parse(data.json);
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