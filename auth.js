import { auth, db } from './firebase-config.js';
import { 
    signInWithEmailAndPassword, 
    createUserWithEmailAndPassword 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const authBtn = document.getElementById('authBtn');
const authTitle = document.getElementById('authTitle');
const toggleAuth = document.getElementById('toggleAuth');
const toggleText = document.getElementById('toggleText');
const emailInput = document.getElementById('emailInput');
const passwordInput = document.getElementById('passwordInput');

let isLoginMode = true;

// 1. IMPROVED TOGGLE LOGIC
toggleAuth.addEventListener('click', () => {
    isLoginMode = !isLoginMode;
    
    authTitle.textContent = isLoginMode ? "Welcome to Architect OS" : "Create Your Account";
    authBtn.textContent = isLoginMode ? "Log In" : "Sign Up";
    toggleText.textContent = isLoginMode ? "Don't have an account?" : "Already have an account?";
    toggleAuth.textContent = isLoginMode ? "Sign Up" : "Log In";
});

// 2. SECURE AUTH LOGIC
document.getElementById('authForm').addEventListener('submit', async (e) => {
    e.preventDefault(); // Prevents page refresh

    const email = emailInput.value.trim();
    const password = passwordInput.value.trim();

    // Strict Email Lock
    if (!email.includes('@')) {
        alert("Please enter a valid email address.");
        return;
    }

    authBtn.textContent = "Processing...";
    authBtn.disabled = true;

    try {
        if (isLoginMode) {
            // LOGIN
            await signInWithEmailAndPassword(auth, email, password);
            console.log("Verified User!");
            window.location.href = "index.html"; 
} else {
            // --- SIGNUP LOGIC ---
            console.log("Attempting Signup...");
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            // 1. Create the Database Entry
            await setDoc(doc(db, "users", user.uid), {
                uid: user.uid,
                xp: 0,
                coins: 0,
                level: 1,
                theme: 'light',
                name: 'Architect',
                username: 'user_' + Math.floor(Math.random() * 1000),
                pfp: '',
                tasks: [],
                habits: []
            });

            // 2. Open the Custom Popup instead of alert
            const successModal = document.getElementById('successModal');
            const continueBtn = document.getElementById('continueBtn');
            const closeSuccess = document.getElementById('closeSuccess');

            if (successModal) {
                successModal.style.display = 'flex';
                
                // Clicking Continue or 'X' sends them to the app
                const goToDashboard = () => window.location.href = "index.html";
                
                continueBtn.onclick = goToDashboard;
                closeSuccess.onclick = goToDashboard;
            } else {
                // Fallback if modal isn't found
                window.location.href = "index.html";
            }
        }
    } catch (error) {
        console.error("Auth Error:", error.code);
        authBtn.disabled = false;
        authBtn.textContent = isLoginMode ? "Log In" : "Sign Up";
        
        // Handle specific errors
        if (error.code === 'auth/invalid-credential') {
            alert("Incorrect email or password. Please try again.");
        } else if (error.code === 'auth/email-already-in-use') {
            alert("This email is already in use. Try logging in.");
        } else if (error.code === 'auth/weak-password') {
            alert("Password is too weak. Please use at least 6 characters.");
        } else {
            alert(error.message);
        }
    }
});