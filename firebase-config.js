// firebase-config.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// PASTE YOUR CONFIG OBJECT HERE
const firebaseConfig = {
  apiKey: "AIzaSyCbcseCYX9Wpd6awONtMHHkyhovwpsuv7A",
  authDomain: "architect-os2026.firebaseapp.com",
  projectId: "architect-os2026",
  storageBucket: "architect-os2026.firebasestorage.app",
  messagingSenderId: "944579124406",
  appId: "1:944579124406:web:3955e71ec5a6e92e759a17",
  measurementId: "G-GF2EVBVWBK"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);