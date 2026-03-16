// ==========================================
// 1. STATE MANAGEMENT & PURE FIREBASE
// ==========================================
import { auth, db } from './firebase-config.js';
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { doc, getDoc, updateDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

let currentUserUid = null;

const getLogicalDate = (dateObj = new Date()) => {
    const d = new Date(dateObj);
    if (d.getHours() < 3) d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
};

// Default State for New Users
const defaultState = { 
    xp: 0, coins: 0, level: 1, theme: 'nerd-light', 
    name: 'Architect', username: 'architect_01', pfp: '',
    custom_bg: '',
    objective: 'Master Class 10 CBSE Syllabus',
    habits: [], tasks: [], history: { timerSessions: [] },
    lastEvalDate: getLogicalDate()
};

// In-Memory App State (Single Source of Truth)
let appState = { ...defaultState };

window.getDB = function() {
    return appState; 
};

window.saveDB = async function(dbObj) {
    dbObj.level = Math.floor(Math.sqrt(Math.max(0, dbObj.xp) / 15)) + 1;
    appState = dbObj;
    
    // Theme is saved to localStorage just to prevent flashing on reload
    if (appState.theme) {
        localStorage.setItem('architect_theme', appState.theme);
        document.body.className = `theme-${appState.theme}`;
        document.documentElement.className = `theme-${appState.theme}`;
    }
    
    window.updateUI();

    // Firebase Background Sync
    if (currentUserUid) {
        const userRef = doc(db, "users", currentUserUid);
        try { await updateDoc(userRef, appState); } 
        catch (error) { console.error("Firebase sync failed:", error); }
    }
};

window.addRewards = function(xpGain, coinGain) {
    appState.xp = Math.max(0, (appState.xp || 0) + parseInt(xpGain));
    appState.coins = Math.max(0, (appState.coins || 0) + parseInt(coinGain));
};

window.logTimerSession = function(minutes, sessionName) {
    if (!appState.history) appState.history = { timerSessions: [] };
    appState.history.timerSessions.push({
        logicalDate: getLogicalDate(),
        startTime: new Date(Date.now() - minutes * 60000).toISOString(),
        endTime: new Date().toISOString(),
        duration: minutes,
        name: sessionName || "Focus Session"
    });
};

// ==========================================
// 2. DAILY PENALTIES & STREAKS
// ==========================================
function evaluateDailies() {
    const logicalToday = getLogicalDate();
    if (!appState.lastEvalDate) appState.lastEvalDate = logicalToday;
    if (appState.lastEvalDate === logicalToday) return false;

    let xpPenalty = 0;
    let coinPenalty = 0;
    let modified = false;

    (appState.habits || []).forEach(h => {
        const lastDone = h.completedDates && h.completedDates.length 
            ? h.completedDates[h.completedDates.length - 1] : null;
        if (lastDone !== appState.lastEvalDate) { xpPenalty += 5; coinPenalty += 2; }
    });

    appState.tasks = (appState.tasks || []).filter(t => {
        if (!t.completed && t.createdLogicalDate !== logicalToday) {
            xpPenalty += 10; coinPenalty += 5; return false; 
        }
        return true; 
    });

    if (xpPenalty > 0 || coinPenalty > 0) {
        appState.xp = Math.max(0, appState.xp - xpPenalty);
        appState.coins = Math.max(0, appState.coins - coinPenalty);
        modified = true;
    }
    appState.lastEvalDate = logicalToday;
    return modified;
}

function calculateStreak(completedDates) {
    if (!completedDates || completedDates.length === 0) return 0;
    const dates = [...new Set(completedDates)].sort();
    let streak = 0;
    const todayStr = getLogicalDate();
    const today = new Date(todayStr);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    let currentDateCheck = dates.includes(todayStr) ? today : yesterday;

    for (let i = dates.length - 1; i >= 0; i--) {
        const d = new Date(dates[i]);
        if (d.getTime() === currentDateCheck.getTime()) {
            streak++; currentDateCheck.setDate(currentDateCheck.getDate() - 1);
        } else if (d.getTime() < currentDateCheck.getTime()) break;
    }
    return streak;
}

// ==========================================
// 3. UI UPDATER (DATABASE -> HTML)
// ==========================================
window.updateUI = function() {
    const logicalToday = getLogicalDate();

    // Stats
    const xpEl = document.getElementById('user-xp');
    const coinEl = document.getElementById('user-coins');
    const lvlEl = document.getElementById('lvlBadge');
    if (xpEl) xpEl.textContent = appState.xp;
    if (coinEl) coinEl.textContent = appState.coins;
    if (lvlEl) lvlEl.textContent = `Lvl ${appState.level}`;

    // Profile
    const nameEl = document.getElementById('userNameDisplay');
    const userEl = document.getElementById('userUsernameDisplay');
    const pfpEl = document.getElementById('userPfpDisplay');
    if (nameEl) nameEl.textContent = appState.name || "Architect";
    if (userEl) userEl.textContent = `@${appState.username || "architect_01"}`;
    if (pfpEl) {
        if (appState.pfp) {
            pfpEl.style.backgroundImage = `url(${appState.pfp})`;
            pfpEl.textContent = ''; 
        } else {
            pfpEl.style.backgroundImage = 'none';
            pfpEl.textContent = '🏗️';
        }
    }

    const goalEl = document.getElementById('userGoalDisplay');
    if (goalEl) goalEl.textContent = appState.objective || "Set your main objective!";

    // Custom BG
    if (appState.custom_bg) {
        document.body.style.backgroundImage = `url('${appState.custom_bg}')`;
        document.body.style.backgroundSize = "cover";
    }

    // Habits
    const habitContainer = document.getElementById('habitList');
    if (habitContainer) {
        habitContainer.innerHTML = (appState.habits || []).map((h, idx) => {
            const streak = calculateStreak(h.completedDates);
            const isDoneToday = (h.completedDates || []).includes(logicalToday);
            return `
            <li class="quest-item">
                <div class="quest-info">
                    <span class="quest-title">${h.name}</span>
                    <span class="quest-reward">Streak: 🔥 ${streak} ${isDoneToday ? '(Done Today)' : ''}</span>
                </div>
                <button class="btn claim-btn" onclick="window.checkHabit(${idx})" ${isDoneToday ? 'disabled style="background:#ccc; cursor:not-allowed"' : ''}>
                    ${isDoneToday ? 'Checked' : 'Check'}
                </button>
            </li>
            `;
        }).join('');
    }

    // Tasks
    const todoList = document.getElementById('todoList');
    if (todoList) {
        todoList.innerHTML = (appState.tasks || []).map((task, idx) => `
            <li class="quest-item">
                <div class="quest-info ${task.completed ? 'completed-text' : ''}">
                    <span class="quest-title">${task.text}</span>
                    <span class="quest-reward">${task.completed ? 'Completed!' : '+10 XP | +5 💰'}</span>
                </div>
                <button class="btn claim-btn" onclick="window.claimTask(${idx})" ${task.completed ? 'disabled style="opacity:0.5"' : ''}>
                    ${task.completed ? 'Done ✅' : 'Claim'}
                </button>
            </li>
        `).join('');
    }
};

// ==========================================
// 4. SMART TIMER ENGINE (REFRESH-PROOF)
// ==========================================
const alarmSound = new Audio('https://actions.google.com/sounds/v1/alarms/beep_short.ogg');
let timerInterval = null;

// LocalStorage used strictly for Timer memory across refreshes
let activeTimer = JSON.parse(localStorage.getItem('architect_active_timer')) || {
    isRunning: false,
    endTime: null,
    durationSec: 0,
    phase: 'focus', // 'focus', 'shortBreak', 'longBreak'
    sessionName: '',
    pomodoros: 0,
    config: { focus: 25, short: 5, long: 15, interval: 4, autoBreak: false }
};

function saveTimerState() {
    if (activeTimer.isRunning) {
        localStorage.setItem('architect_active_timer', JSON.stringify(activeTimer));
    } else {
        localStorage.removeItem('architect_active_timer'); 
    }
}

function updateTimerUI(remainingSeconds) {
    const timerDisplay = document.getElementById('timerDisplay');
    const progressBar = document.getElementById('progressBar');
    
    if (remainingSeconds < 0) remainingSeconds = 0;
    const mins = Math.floor(remainingSeconds / 60).toString().padStart(2, '0');
    const secs = Math.floor(remainingSeconds % 60).toString().padStart(2, '0');
    const displayString = `${mins}:${secs}`;
    
    if (timerDisplay) timerDisplay.textContent = displayString;
    
    // Colors & Titles based on Phase
    let color = 'var(--primary-color, #0056b3)'; 
    if (activeTimer.phase !== 'focus') color = '#10b981'; // Green for breaks
    
    document.title = `${displayString} - ${activeTimer.phase === 'focus' ? 'Focus' : 'Break'}`;
    if (timerDisplay) timerDisplay.style.color = color;

    if (progressBar && activeTimer.durationSec > 0) {
        const pct = ((activeTimer.durationSec - remainingSeconds) / activeTimer.durationSec) * 100;
        progressBar.style.width = `${pct}%`;
        progressBar.style.backgroundColor = color;
    }
}

function switchView(isActive) {
    const configView = document.getElementById('configTimerView');
    const activeView = document.getElementById('activeTimerView');
    if (configView) configView.style.display = isActive ? 'none' : 'block';
    if (activeView) activeView.style.display = isActive ? 'block' : 'none';

    if (isActive) {
        const nameEl = document.getElementById('currentSessionName');
        const countEl = document.getElementById('cycleCount');
        const totalEl = document.getElementById('cycleTotal');
        
        if (nameEl) nameEl.textContent = activeTimer.phase === 'focus' ? (activeTimer.sessionName || "Focus Session") : "Coffee Break ☕";
        if (countEl) countEl.textContent = activeTimer.pomodoros;
        if (totalEl) totalEl.textContent = activeTimer.config.interval;
    }
}

function startTimerLoop() {
    switchView(true);
    clearInterval(timerInterval);
    
    timerInterval = setInterval(() => {
        const now = Date.now();
        const remaining = (activeTimer.endTime - now) / 1000; 
        
        if (remaining <= 0) {
            alarmSound.play().catch(e => console.log("Audio auto-play blocked by browser.")); 
            handlePhaseComplete(); 
        } else {
            updateTimerUI(remaining);
        }
    }, 1000);
}

function handlePhaseComplete() {
    clearInterval(timerInterval);
    
    if (activeTimer.phase === 'focus') {
        window.addRewards(20, 10); 
        window.logTimerSession(activeTimer.config.focus, activeTimer.sessionName || "Focus Session");
        activeTimer.pomodoros += 1;
        
        // Decide next break
        if (activeTimer.pomodoros % activeTimer.config.interval === 0) {
            activeTimer.phase = 'longBreak';
            activeTimer.durationSec = activeTimer.config.long * 60;
        } else {
            activeTimer.phase = 'shortBreak';
            activeTimer.durationSec = activeTimer.config.short * 60;
        }
        window.saveDB(appState); 
    } else {
        // Break finished, back to focus
        activeTimer.phase = 'focus';
        activeTimer.durationSec = activeTimer.config.focus * 60;
    }

    if (activeTimer.config.autoBreak) {
        activeTimer.endTime = Date.now() + (activeTimer.durationSec * 1000);
        saveTimerState();
        startTimerLoop(); // Auto continue
    } else {
        // Stop and wait for user to click start again
        activeTimer.isRunning = false;
        saveTimerState();
        switchView(false);
        alert(`Time's up! Ready for ${activeTimer.phase === 'focus' ? 'Focus' : 'a Break'}?`);
    }
}

window.toggleTimer = function() {
    if (activeTimer.isRunning) return;

    activeTimer.sessionName = document.getElementById('sessionNameInput')?.value || "Focus Session";
    activeTimer.config.focus = parseInt(document.getElementById('focusTimeInput')?.value) || 25;
    activeTimer.config.short = parseInt(document.getElementById('breakTimeInput')?.value) || 5;
    activeTimer.config.long = parseInt(document.getElementById('longBreakTimeInput')?.value) || 15;
    activeTimer.config.interval = parseInt(document.getElementById('longBreakIntervalInput')?.value) || 4;
    activeTimer.config.autoBreak = document.getElementById('autoBreakCheck')?.checked || false;

    activeTimer.phase = 'focus'; 
    activeTimer.durationSec = activeTimer.config.focus * 60;
    activeTimer.endTime = Date.now() + (activeTimer.durationSec * 1000);
    activeTimer.isRunning = true;
    
    saveTimerState();
    startTimerLoop();
};

window.stopTimer = function(isFinished = false) {
    clearInterval(timerInterval);
    activeTimer.isRunning = false;
    saveTimerState(); 

    switchView(false);
    const pb = document.getElementById('progressBar');
    if (pb) pb.style.width = `0%`;

    if (!isFinished) {
        window.addRewards(-10, -5); 
        window.saveDB(appState); 
        alert("Focus broken! Penalty: -10 XP | -5 Coins ❌");
    }
    
    document.title = "Architect OS";
};

// ==========================================
// 5. TASKS & HABITS ACTIONS
// ==========================================
window.checkHabit = function(index) {
    const logicalToday = getLogicalDate();
    if (!appState.habits[index].completedDates) appState.habits[index].completedDates = [];
    if (appState.habits[index].completedDates.includes(logicalToday)) return; 
    
    appState.habits[index].completedDates.push(logicalToday);
    window.addRewards(5, 2); 
    window.saveDB(appState); 
};

window.claimTask = function(index) {
    if (!appState.tasks[index].completed) {
        appState.tasks[index].completed = true;
        appState.tasks[index].completedLogicalDate = getLogicalDate();
        window.addRewards(10, 5); 
        window.saveDB(appState); 
    }
};

const newTodoInput = document.getElementById('newTodoInput');
const addTodoBtn = document.getElementById('addTodoBtn');
if (addTodoBtn && newTodoInput) {
    addTodoBtn.addEventListener('click', () => {
        const taskText = newTodoInput.value.trim();
        if (!taskText) return; 
        
        if (!appState.tasks) appState.tasks = [];
        appState.tasks.push({ 
            text: taskText, 
            completed: false, 
            createdLogicalDate: getLogicalDate(),
            createdAt: new Date().toISOString()
        });
        
        window.saveDB(appState); 
        newTodoInput.value = ''; 
    });
    newTodoInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') addTodoBtn.click(); });
}

// ==========================================
// 6. DYNAMIC BACKGROUND (THEME)
// ==========================================
function extractAverageColor(base64Image) {
    const img = new Image();
    img.crossOrigin = "Anonymous"; 
    img.src = base64Image;
    img.onload = () => {
        try {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.width = 50; canvas.height = 50;
            ctx.drawImage(img, 0, 0, 50, 50);
            
            const pixelData = ctx.getImageData(25, 25, 1, 1).data;
            const r = pixelData[0] / 255, g = pixelData[1] / 255, b = pixelData[2] / 255;
            const max = Math.max(r, g, b), min = Math.min(r, g, b);
            let h, s, l = (max + min) / 2;

            if (max === min) { h = s = 0; } 
            else {
                const d = max - min;
                s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
                switch (max) {
                    case r: h = (g - b) / d + (g < b ? 6 : 0); break;
                    case g: h = (b - r) / d + 2; break;
                    case b: h = (r - g) / d + 4; break;
                }
                h /= 6;
            }
            const hDeg = Math.round(h * 360);
            const newColor = `hsl(${hDeg}, 85%, 60%)`; 
            document.documentElement.style.setProperty('--primary-color', newColor);
            document.documentElement.style.setProperty('--primary', newColor); 
        } catch (e) { console.log("Color extraction skipped."); }
    };
}

const bgBtn = document.getElementById('bgBtn');
const bgInput = document.getElementById('bgInput');
if (bgBtn && bgInput) {
    bgBtn.onclick = () => bgInput.click();
    bgInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64 = reader.result;
            try {
                appState.custom_bg = base64;
                window.saveDB(appState);
                document.body.style.backgroundImage = `url('${base64}')`;
                document.body.style.backgroundSize = "cover";
                extractAverageColor(base64); 
            } catch (err) { alert("Image too large! Try a smaller one."); }
        };
        reader.readAsDataURL(file);
    });
}

// ==========================================
// 7. MUSIC PLAYER (INDEXEDDB)
// ==========================================
const MUSIC_DB_NAME = "SlimeMusicDB";
const MUSIC_STORE = "tracks";
let musicDb;
let currentPlaylist = [];
let currentTrackIndex = 0;
let isShuffle = false;
let isRepeat = false; 

window.loadPlaylistFromDB = function() {
    if (!musicDb) return;
    const tx = musicDb.transaction(MUSIC_STORE, 'readonly');
    const store = tx.objectStore(MUSIC_STORE);
    store.getAll().onsuccess = (e) => {
        currentPlaylist = (e.target.result || []).filter(item => item.name);
        window.renderPlaylist();
    };
};

window.renderPlaylist = function() {
    const drawer = document.getElementById('playlistDrawer');
    if (!drawer) return;
    drawer.innerHTML = '';
    if (currentPlaylist.length === 0) {
        drawer.innerHTML = '<div style="padding:20px; text-align:center;">No music found. Click 📂 to import.</div>';
        return;
    }
    currentPlaylist.forEach((track, index) => {
        const div = document.createElement('div');
        div.className = `track-item ${index === currentTrackIndex ? 'playing' : ''}`;
        div.innerHTML = `<span>${index + 1}. ${track.name}</span>`;
        div.onclick = () => window.playTrack(index);
        drawer.appendChild(div);
    });
};

window.playTrack = function(index) {
    const audio = document.getElementById('audioPlayer');
    const title = document.getElementById('currentSongTitle');
    const playBtn = document.getElementById('playPauseBtn');
    
    if (currentPlaylist.length === 0 || !audio) return;
    if (index >= currentPlaylist.length) index = 0;
    if (index < 0) index = currentPlaylist.length - 1;
    
    currentTrackIndex = index;
    const track = currentPlaylist[index];
    audio.src = URL.createObjectURL(track.blob);
    if(title) title.textContent = track.name;
    audio.play();
    if(playBtn) playBtn.textContent = "⏸";
    window.renderPlaylist();
};

const request = indexedDB.open(MUSIC_DB_NAME, 1);
request.onupgradeneeded = (e) => {
    const d = e.target.result;
    if (!d.objectStoreNames.contains(MUSIC_STORE)) d.createObjectStore(MUSIC_STORE, { autoIncrement: true });
};
request.onsuccess = (e) => { 
    musicDb = e.target.result; 
    window.loadPlaylistFromDB(); 
};

document.addEventListener("DOMContentLoaded", () => {
    const audio = document.getElementById('audioPlayer');
    const playBtn = document.getElementById('playPauseBtn');
    const input = document.getElementById('folderInput');
    const listBtn = document.getElementById('listBtn');
    const drawer = document.getElementById('playlistDrawer');
    const folderBtn = document.getElementById('folderBtn');
    const nextBtn = document.getElementById('nextBtn');
    const prevBtn = document.getElementById('prevBtn');

    if (audio && playBtn && input) {
        if(listBtn && drawer) listBtn.onclick = () => drawer.classList.toggle('visible');
        if(folderBtn) folderBtn.onclick = () => input.click();

        input.addEventListener('change', async (e) => {
            const files = Array.from(e.target.files);
            const audioFiles = files.filter(f => f.type.startsWith('audio/'));
            if (audioFiles.length === 0) return alert("No audio files found.");

            const tx = musicDb.transaction(MUSIC_STORE, 'readwrite');
            tx.objectStore(MUSIC_STORE).clear(); 
            
            audioFiles.forEach(file => { musicDb.transaction(MUSIC_STORE, 'readwrite').objectStore(MUSIC_STORE).add({ name: file.name, blob: file }); });
            setTimeout(() => { window.loadPlaylistFromDB(); if(drawer) drawer.classList.add('visible'); }, 500);
        });

        playBtn.onclick = () => {
            if (audio.paused) {
                if (!audio.src && currentPlaylist.length > 0) window.playTrack(0);
                else if (audio.src) { audio.play(); playBtn.textContent = "⏸"; }
                else input.click();
            } else { audio.pause(); playBtn.textContent = "▶"; }
        };

        if(nextBtn) nextBtn.onclick = () => { if (isShuffle) window.playTrack(Math.floor(Math.random() * currentPlaylist.length)); else window.playTrack(currentTrackIndex + 1); };
        if(prevBtn) prevBtn.onclick = () => window.playTrack(currentTrackIndex - 1);
        audio.onended = () => { if (!isRepeat && nextBtn) nextBtn.click(); };
    }
});

// ==========================================
// 8. RANDOM QUOTES
// ==========================================
const quotes = [
    "Focus on being productive instead of busy.",
    "The secret of getting ahead is getting started.",
    "It’s not about having time. It’s about making time.",
    "Don't count the days, make the days count.",
    "Discipline is doing what needs to be done, even if you don't want to."
];

function setRandomQuote() {
    const quoteEl = document.getElementById('quoteDisplay');
    if(quoteEl) quoteEl.textContent = `"${quotes[Math.floor(Math.random() * quotes.length)]}"`;
}
setRandomQuote();

// ==========================================
// 9. FIREBASE AUTH & PAGE INIT
// ==========================================
async function fetchCloudData() {
    if (!currentUserUid) return;
    const userRef = doc(db, "users", currentUserUid);
    try {
        const docSnap = await getDoc(userRef);
        if (docSnap.exists()) {
            appState = docSnap.data(); 
            
            // Apply theme immediately
            if(appState.theme) {
                localStorage.setItem('architect_theme', appState.theme);
                document.body.className = `theme-${appState.theme}`;
                document.documentElement.className = `theme-${appState.theme}`;
            }

            if (evaluateDailies()) {
                window.saveDB(appState); 
            } else {
                window.updateUI();
            }
        } else {
            // New user template
            await setDoc(userRef, appState);
            window.updateUI();
        }
    } catch (e) { console.error("Error fetching Firebase data", e); }
}

onAuthStateChanged(auth, async (user) => {
    const authModal = document.getElementById('authModal');
    const appWrapper = document.getElementById('appWrapper');

    if (user) {
        currentUserUid = user.uid;
        if (authModal) authModal.style.display = 'none';
        if (appWrapper) {
            appWrapper.classList.remove('blurred-dashboard');
            appWrapper.style.pointerEvents = 'auto';
        }
        await fetchCloudData(); 
    } else {
        currentUserUid = null;
        if (window.location.pathname.includes("index.html") || window.location.pathname === "/" || window.location.pathname.endsWith("/")) {
            if (authModal) authModal.style.display = 'flex';
            if (appWrapper) {
                appWrapper.classList.add('blurred-dashboard');
                appWrapper.style.pointerEvents = 'none';
            }
        }
    }
});

document.addEventListener("DOMContentLoaded", () => {
    const stopBtn = document.getElementById('stopBtn');
    if (stopBtn) stopBtn.onclick = () => window.stopTimer(false);

    // Auto-Resume Timer on Refresh
    if (activeTimer.isRunning && activeTimer.endTime) {
        const remaining = (activeTimer.endTime - Date.now()) / 1000;
        if (remaining > 0) {
            startTimerLoop(); 
        } else {
            handlePhaseComplete(); 
        }
    }
});