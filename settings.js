// settings.js
import { auth, db } from './firebase-config.js'; 
import { signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js"; 

document.addEventListener('DOMContentLoaded', () => {

    // ==========================================
    // 1. ACCOUNT & FIREBASE LOGOUT LOGIC
    // ==========================================
    const accountStatusText = document.getElementById('accountStatusText');
    const logoutBtn = document.getElementById('logoutBtn') || document.getElementById('loginRedirectBtn');

    onAuthStateChanged(auth, (user) => {
        if (user) {
            if (accountStatusText) accountStatusText.textContent = `Signed in as: ${user.email}`;
            if (logoutBtn) {
                logoutBtn.textContent = "Log Out";
                logoutBtn.classList.add('btn-logout'); 
                logoutBtn.onclick = async () => {
                    try {
                        await signOut(auth);
                        localStorage.removeItem('architect_db');
                        localStorage.removeItem('architect_theme');
                        window.location.href = "index.html";
                    } catch (error) { alert("Error logging out: " + error.message); }
                };
            }
            // Jaise hi user login confirm ho, Firebase se data fetch karo
            setTimeout(fetchCloudData, 100); 
        } else {
            window.location.href = "index.html";
        }
    });

    // ==========================================
    // 2. CLOUD DATA RETRIEVAL (FIREBASE SE PULL)
    // ==========================================
    const fetchCloudData = async () => {
        if (!auth.currentUser) return;
        
        try {
            const userRef = doc(db, "users", auth.currentUser.uid);
            const docSnap = await getDoc(userRef);
            
            if (docSnap.exists()) {
                const cloudData = docSnap.data();
                const localDb = window.getDB();
                let isUpdated = false;
                
                // Cloud se data local DB mein daalo
                if (cloudData.focusTarget) { localDb.focusTarget = cloudData.focusTarget; isUpdated = true; }
                if (cloudData.name) { localDb.name = cloudData.name; isUpdated = true; }
                if (cloudData.username) { localDb.username = cloudData.username; isUpdated = true; }
                if (cloudData.pfp) { localDb.pfp = cloudData.pfp; isUpdated = true; }
                if (cloudData.objective) { localDb.objective = cloudData.objective; isUpdated = true; }
                if (cloudData.habits) { localDb.habits = cloudData.habits; isUpdated = true; }
                
                if (isUpdated) {
                    window.saveDB(localDb);
                    
                    // UI Inputs ko update karo
                    const focusTargetInput = document.getElementById('focusTargetInput');
                    if (focusTargetInput) focusTargetInput.value = localDb.focusTarget;
                    
                    const nameInput = document.getElementById('editNameInput');
                    if (nameInput) nameInput.value = localDb.name;
                    
                    const usernameInput = document.getElementById('editUsernameInput');
                    if (usernameInput) usernameInput.value = localDb.username;
                    
                    const pfpDisplay = document.getElementById('userPfpDisplay');
                    if (pfpDisplay && localDb.pfp) {
                        pfpDisplay.style.backgroundImage = `url(${localDb.pfp})`;
                        pfpDisplay.classList.add('has-pfp');
                        pfpDisplay.textContent = '';
                    }

                    // Renders ko dubara chalao taaki screen update ho jaye
                    window.renderObjective(localDb.objective);
                    window.renderHabits(localDb.habits);
                    if (typeof window.renderAnalyticsEngine === 'function') {
                        window.renderAnalyticsEngine();
                    }
                    if (typeof window.updateUI === 'function') window.updateUI();
                }
            }
        } catch (error) {
            console.error("Error fetching data from Firebase:", error);
        }
    };

    // ==========================================
    // 3. CORE SETTINGS & PROFILE LOGIC (FIREBASE PUSH)
    // ==========================================
    const initSettings = () => {
        if (typeof window.getDB === 'undefined' || typeof window.saveDB === 'undefined') {
            return setTimeout(initSettings, 50); 
        }
        
        const localDb = window.getDB();
        
      themeSelect.addEventListener('change', async (e) => {
    const newTheme = e.target.value;

    // 1. Local UI instantly badlo
    document.documentElement.className = `theme-${newTheme}`;
    document.body.className = `theme-${newTheme}`;
    localStorage.setItem('architect_theme', newTheme);

    // 2. Local DB object update karo (overwrite nahi)
    const localDb = window.getDB();
    localDb.theme = newTheme;
    window.saveDB(localDb);

    // 3. DATABASE FIX: Sirf theme bhejo, merge true ke saath
    if (auth.currentUser) {
        try {
            const userRef = doc(db, "users", auth.currentUser.uid);
            // MERGE: TRUE sabse important hai yahan
            await setDoc(userRef, { theme: newTheme }, { merge: true });
            console.log("✅ Theme synced to Cloud without touching other data!");
        } catch (error) {
            console.error("Theme sync error:", error);
        }
    }
});

// settings.js ke andar theme wala section replace karo
themeSelect.addEventListener('change', async (e) => {
    const newTheme = e.target.value;

    // 1. Local updates (Instantly)
    document.documentElement.className = `theme-${newTheme}`;
    document.body.className = `theme-${newTheme}`;
    localStorage.setItem('architect_theme', newTheme);

    const localDb = window.getDB();
    localDb.theme = newTheme;
    window.saveDB(localDb);

    // 2. Firebase Cloud Sync (Sirf theme update hogi, PFP ko hath bhi nahi lagayega)
    if (auth.currentUser) {
        try {
            const userRef = doc(db, "users", auth.currentUser.uid);
            // Humne yahan sirf { theme } bheja hai, isliye pfp safe rahega
            await setDoc(userRef, { theme: newTheme }, { merge: true });
            console.log("✅ Theme updated. Profile picture remains untouched.");
        } catch (error) {
            console.error("Error syncing theme:", error);
        }
    }
});
        // --- Profile Upload Logic ---
        const nameInput = document.getElementById('editNameInput');
        const usernameInput = document.getElementById('editUsernameInput');
        const pfpUpload = document.getElementById('pfpUpload');
        const saveBtn = document.getElementById('saveProfileBtn');
        let currentPfp = localDb.pfp;

        if (nameInput) nameInput.value = localDb.name || '';
        if (usernameInput) usernameInput.value = localDb.username || '';

        if (pfpUpload) {
            pfpUpload.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (file) {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                        currentPfp = event.target.result;
                        const pfpDisplay = document.getElementById('userPfpDisplay');
                        if (pfpDisplay) {
                            pfpDisplay.style.backgroundImage = `url(${currentPfp})`;
                            pfpDisplay.classList.add('has-pfp');
                            pfpDisplay.textContent = '';
                        }
                    };
                    reader.readAsDataURL(file);
                }
            });
        }

        if (saveBtn) {
            saveBtn.addEventListener('click', async () => {
                const updatedDb = window.getDB();
                updatedDb.name = nameInput.value.trim() || 'Architect';
                updatedDb.username = usernameInput.value.trim() || 'architect_01';
                if (currentPfp) updatedDb.pfp = currentPfp;
                
                // Local save
                window.saveDB(updatedDb);
                if (typeof window.updateUI === 'function') window.updateUI(); 
                
                saveBtn.textContent = "SYNCING ☁️...";
                
                // Firebase Database Push
                if (auth.currentUser) {
                    try {
                        const userRef = doc(db, "users", auth.currentUser.uid);
                        await setDoc(userRef, { 
                            name: updatedDb.name,
                            username: updatedDb.username,
                            pfp: updatedDb.pfp || ""
                        }, { merge: true });
                        
                        saveBtn.textContent = "CLOUD SAVED ✅";
                        saveBtn.classList.add('btn-success');
                    } catch (error) {
                        console.error("Firebase Profile Sync Error:", error);
                        saveBtn.textContent = "ERROR";
                        saveBtn.classList.add('btn-error');
                    }
                } else {
                    saveBtn.textContent = "SAVED LOCALLY ✅";
                }

                setTimeout(() => {
                    saveBtn.textContent = "Save Profile";
                    saveBtn.classList.remove('btn-success', 'btn-error');
                }, 2000);
            });
        }

        // --- Objective Logic ---
        window.saveObjective = async (val) => {
            const currentDb = window.getDB();
            currentDb.objective = val;
            window.saveDB(currentDb);
            window.renderObjective(currentDb.objective);

            if (auth.currentUser) {
                try {
                    const userRef = doc(db, "users", auth.currentUser.uid);
                    await setDoc(userRef, { objective: val }, { merge: true });
                } catch (error) {
                    console.error("Firebase Sync Error (Objective):", error);
                }
            }
        };

        window.renderObjective = (val) => {
            const display = document.getElementById('objectiveDisplay');
            if (display) {
                display.innerHTML = val 
                    ? `<span class="objective-text">🚀 ${val}</span>` 
                    : `<span class="objective-placeholder">No objective set. Define your mission.</span>`;
            }
        };

        // --- Habits Logic ---
        const syncHabitsToFirebase = async (habitsArray) => {
            if (auth.currentUser) {
                try {
                    const userRef = doc(db, "users", auth.currentUser.uid);
                    await setDoc(userRef, { habits: habitsArray }, { merge: true });
                } catch (error) {
                    console.error("Firebase Sync Error (Habits):", error);
                }
            }
        };

        window.addHabit = (val) => {
            if (!val.trim()) return;
            const currentDb = window.getDB();
            if (!currentDb.habits) currentDb.habits = [];
            currentDb.habits.push({ id: Date.now(), name: val, completedDates: [] });
            window.saveDB(currentDb);
            window.renderHabits(currentDb.habits);
            syncHabitsToFirebase(currentDb.habits); // Sync
            if (typeof window.renderAnalyticsEngine === 'function') window.renderAnalyticsEngine(); 
        };

        window.deleteHabit = (id) => {
            const currentDb = window.getDB();
            currentDb.habits = (currentDb.habits || []).filter(h => h.id !== id);
            window.saveDB(currentDb);
            window.renderHabits(currentDb.habits);
            syncHabitsToFirebase(currentDb.habits); // Sync
            if (typeof window.renderAnalyticsEngine === 'function') window.renderAnalyticsEngine(); 
        };

        window.renderHabits = (habits) => {
            const list = document.getElementById('habitsList');
            if (list) {
                list.innerHTML = (habits || []).map(h => `
                    <div class="habit-item">
                        <span class="habit-name">${h.name}</span>
                        <button onclick="window.deleteHabit(${h.id})" class="btn-delete-habit">Delete</button>
                    </div>
                `).join('');
            }
        };

        // ==========================================
        // 4. DETAILED ANALYTICS & TIMEFRAME ENGINE
        // ==========================================
        
        let currentView = 'today'; 
        let customDateValue = new Date().toISOString().split('T')[0];

        // Controls
        const focusTargetInput = document.getElementById('focusTargetInput');
        const saveTargetBtn = document.getElementById('saveTargetBtn');
        const timeframeSelect = document.getElementById('timeframeSelect');
        const customDateSelector = document.getElementById('customDateSelector');

        if (focusTargetInput && saveTargetBtn) {
            focusTargetInput.value = localDb.focusTarget || 120;
            
            saveTargetBtn.addEventListener('click', async () => {
                const newTarget = parseInt(focusTargetInput.value) || 120;
                
                const updatedDb = window.getDB();
                updatedDb.focusTarget = newTarget;
                window.saveDB(updatedDb);
                
                saveTargetBtn.textContent = "SYNCING...";
                
                if (auth.currentUser) {
                    try {
                        const userRef = doc(db, "users", auth.currentUser.uid);
                        await setDoc(userRef, { focusTarget: newTarget }, { merge: true });
                        saveTargetBtn.textContent = "CLOUD SAVED ☁️";
                        saveTargetBtn.classList.add('btn-success');
                    } catch (error) {
                        console.error("Firebase Sync Error:", error);
                        saveTargetBtn.textContent = "ERROR";
                        saveTargetBtn.classList.add('btn-error');
                    }
                } else {
                    saveTargetBtn.textContent = "SAVED LOCALLY";
                }

                setTimeout(() => {
                    saveTargetBtn.textContent = "SET";
                    saveTargetBtn.classList.remove('btn-success', 'btn-error');
                }, 2000);
                
                window.renderAnalyticsEngine(); 
            });
        }

        if (timeframeSelect) {
            timeframeSelect.addEventListener('change', (e) => {
                currentView = e.target.value;
                if (currentView === 'custom') {
                    customDateSelector.classList.remove('hidden');
                    customDateSelector.value = customDateValue;
                } else {
                    customDateSelector.classList.add('hidden');
                }
                window.renderAnalyticsEngine();
            });
        }

        if (customDateSelector) {
            customDateSelector.addEventListener('change', (e) => {
                customDateValue = e.target.value;
                window.renderAnalyticsEngine();
            });
        }

        // Date Helpers
        const getLogicalToday = () => {
            const d = new Date();
            if (d.getHours() < 3) d.setDate(d.getDate() - 1); 
            return d.toISOString().split('T')[0];
        };

        const getWeekRange = () => {
            const curr = new Date();
            if (curr.getHours() < 3) curr.setDate(curr.getDate() - 1);
            const first = curr.getDate() - curr.getDay() + (curr.getDay() === 0 ? -6 : 1);
            const start = new Date(curr.setDate(first));
            const end = new Date(curr.setDate(first + 6));
            return { start: start.toISOString().split('T')[0], end: end.toISOString().split('T')[0] };
        };

        window.renderAnalyticsEngine = () => {
            const container = document.getElementById('analyticsContainer');
            if (!container) return;

            const data = window.getDB(); 
            const sessions = data.history?.timerSessions || [];
            const tasks = data.tasks || [];
            const habits = data.habits || [];
            
            const dailyTargetMins = data.focusTarget || 120; 
            const todayLogical = getLogicalToday();
            
            let startDate = '', endDate = '', targetMultiplier = 1;
            const weekRange = getWeekRange();

            if (currentView === 'today') {
                startDate = todayLogical; endDate = todayLogical; targetMultiplier = 1;
            } else if (currentView === 'week') {
                startDate = weekRange.start; endDate = weekRange.end; targetMultiplier = 7;
            } else if (currentView === 'month') {
                const d = new Date();
                startDate = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split('T')[0];
                endDate = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split('T')[0];
                targetMultiplier = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
            } else if (currentView === 'custom') {
                startDate = customDateValue; endDate = customDateValue; targetMultiplier = 1;
            }

            let periodFocusMins = 0;
            sessions.forEach(s => {
                const mins = Number(s.duration) || 0;
                if (s.logicalDate >= startDate && s.logicalDate <= endDate) {
                    periodFocusMins += mins;
                }
            });

            const periodFocusHours = (periodFocusMins / 60).toFixed(1);
            const periodTargetHours = ((dailyTargetMins * targetMultiplier) / 60).toFixed(1);
            let efficiency = Math.round((periodFocusMins / (dailyTargetMins * targetMultiplier)) * 100);
            if (isNaN(efficiency)) efficiency = 0;
            
            let effClass = 'eff-low';
            if (efficiency >= 100) effClass = 'eff-high';
            else if (efficiency > 50) effClass = 'eff-med';

            const completedTasks = tasks.filter(t => t.completed).length;
            const totalTasks = tasks.length;
            const taskRate = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

            let activeHabitsCount = 0;
            const habitHTML = habits.map(h => {
                const datesSet = new Set(h.completedDates || []);
                let statusHTML = '';

                if (currentView === 'today' || currentView === 'custom') {
                    const checkDate = currentView === 'today' ? todayLogical : customDateValue;
                    const isDone = datesSet.has(checkDate);
                    statusHTML = isDone 
                        ? `<span class="badge badge-success">✅ DONE</span>` 
                        : `<span class="badge badge-error">❌ MISSED</span>`;
                    if (isDone) activeHabitsCount++;
                } else {
                    let count = 0;
                    datesSet.forEach(d => { if (d >= startDate && d <= endDate) count++; });
                    const maxDays = currentView === 'week' ? 7 : targetMultiplier;
                    const ratio = count / maxDays;
                    
                    let barClass = 'bar-low';
                    if (ratio >= 0.7) barClass = 'bar-high';
                    else if (ratio > 0) barClass = 'bar-med';
                    
                    statusHTML = `
                        <div class="habit-progress-wrapper">
                            <span class="habit-fraction">${count}/${maxDays}</span>
                            <div class="progress-track">
                                <div class="progress-fill ${barClass}" style="width: ${(ratio * 100)}%;"></div>
                            </div>
                        </div>
                    `;
                    if (count > 0) activeHabitsCount++;
                }

                return `
                    <div class="habit-report-row">
                        <span class="habit-report-name">${h.name}</span>
                        ${statusHTML}
                    </div>
                `;
            }).join('') || '<div class="empty-state">No habits tracked yet. Time to build some.</div>';

            container.innerHTML = `
                <div class="analytics-dashboard">
                    <div class="analytics-header-ribbon">
                        <div class="ribbon-title">${currentView} REPORT</div>
                        <div class="ribbon-date">${startDate} ${startDate !== endDate ? '— ' + endDate : ''}</div>
                    </div>

                    <div class="analytics-grid">
                        <div class="stat-card">
                            <div class="stat-icon">🎯</div>
                            <h4 class="stat-title">Efficiency</h4>
                            <p class="stat-value ${effClass}">${efficiency}%</p>
                            <p class="stat-subtitle">${periodFocusHours} / ${periodTargetHours} hrs</p>
                            <div class="progress-track">
                                <div class="progress-fill ${effClass}" style="width: ${Math.min(100, efficiency)}%;"></div>
                            </div>
                        </div>

                        <div class="stat-card">
                            <div class="stat-icon">⏳</div>
                            <h4 class="stat-title">Deep Work</h4>
                            <p class="stat-value">${periodFocusHours}<span class="stat-unit">hrs</span></p>
                            <p class="stat-subtitle">Total Time Logged</p>
                        </div>

                        <div class="stat-card">
                            <div class="stat-icon">📋</div>
                            <h4 class="stat-title">Task Success</h4>
                            <p class="stat-value">${taskRate}%</p>
                            <p class="stat-subtitle">${completedTasks} of ${totalTasks} Completed</p>
                        </div>
                    </div>

                    <div class="habit-consistency-card">
                        <div class="habit-card-header">
                            <h3 class="habit-card-title">🔄 Habit Consistency</h3>
                            <span class="badge badge-neutral">${activeHabitsCount} Active</span>
                        </div>
                        <div class="habit-list-container">
                            ${habitHTML}
                        </div>
                    </div>
                </div>
            `;
        };

        // --- Final Bootstrapping ---
        window.renderObjective(localDb.objective);
        window.renderHabits(localDb.habits);
        window.renderAnalyticsEngine(); 
    };

    // Kickoff
    initSettings();
});


// settings.js ke andar saveProfileBtn wala section update karo
saveBtn.addEventListener('click', async () => {
    const updatedDb = window.getDB();
    
    const newName = nameInput.value.trim() || 'Architect';
    const newUsername = usernameInput.value.trim() || 'architect_01';
    
    // YAHAN HAI LOGIC: Agar currentPfp khali hai toh purana wala hi use karo
    const finalPfp = currentPfp || updatedDb.pfp || "";

    // Local DB Update
    updatedDb.name = newName;
    updatedDb.username = newUsername;
    updatedDb.pfp = finalPfp;
    window.saveDB(updatedDb);
    
    saveBtn.textContent = "SYNCING ☁️...";

    if (auth.currentUser) {
        try {
            const userRef = doc(db, "users", auth.currentUser.uid);
            
            // Sirf wahi data bhej rahe hain jo profile ka hai
            await setDoc(userRef, { 
                name: newName,
                username: newUsername,
                pfp: finalPfp
            }, { merge: true });

            saveBtn.textContent = "CLOUD SAVED ✅";
            saveBtn.classList.add('btn-success');
        } catch (error) {
            saveBtn.textContent = "ERROR";
            saveBtn.classList.add('btn-error');
        }
    }

    setTimeout(() => {
        saveBtn.textContent = "Save Profile";
        saveBtn.classList.remove('btn-success', 'btn-error');
    }, 2000);
});