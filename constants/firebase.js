import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyD_mIl6V0XL9XgltqJOLLWTgg9phQAgI_g",
  authDomain: "defect-tracker-8592c.firebaseapp.com",
  projectId: "defect-tracker-8592c",
  storageBucket: "defect-tracker-8592c.appspot.com",
  messagingSenderId: "822066508825",
  appId: "1:822066508825:web:1b82cddbf7873a3560e688"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
