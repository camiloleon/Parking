import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

// Esta configuración es pública por diseño: lo que protege los datos son las
// reglas de firestore.rules, no la apiKey.
const firebaseConfig = {
  apiKey: "AIzaSyAqpifk6obChJRn62d7OU9nI-xYNl08UeM",
  authDomain: "parksanjoseph.firebaseapp.com",
  projectId: "parksanjoseph",
  storageBucket: "parksanjoseph.firebasestorage.app",
  messagingSenderId: "143939796752",
  appId: "1:143939796752:web:4734e45a168a6c19bfaf95"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

// `npm run dev:local` trabaja contra el emulador, nunca contra los datos reales.
if (import.meta.env.VITE_EMULADOR) {
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
}
