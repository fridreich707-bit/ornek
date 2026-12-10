// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDrRlTvxIPkXKTSwgbxJIX2fUfFsL-AdsQ",
  authDomain: "ornek-math.firebaseapp.com",
  projectId: "ornek-math",
  storageBucket: "ornek-math.firebasestorage.app",
  messagingSenderId: "960443556473",
  appId: "1:960443556473:web:98b1a1881122c87dd46aa8"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);// Firebase config for Ornek Math.
// Paste the whole block from Firebase console (Project settings > Your apps > Ornek web > Config) below this line,
// replacing the line "const firebaseConfig = null;". Until then the site runs in demo mode.
const firebaseConfig = null;
