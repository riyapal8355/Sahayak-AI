// ==========================================
// SAHAYAK AI - VERSION 3.5 UNIFIED ASSISTIVE ENGINE
// ==========================================

const API_BASE = window.location.origin.startsWith("http") ? "" : "http://127.0.0.1:8000";

let cameraStream = null;
let currentExtractedText = "";
let currentRouteData = null;
let currentCurrencyResult = null;
let currentMedicineReport = "";
let speechPlaybackRate = 1.0;
let soundFXEnabled = true;

// TensorFlow COCO-SSD state
let cocoModel = null;
let isLiveDetectionRunning = false;
let detectionAnimationId = null;
let lastObstacleAlertTime = 0;
let lastSpokenObstacle = "";

// Live Navigation Simulation state
let liveNavInterval = null;
let liveNavStepIndex = 0;

// Campus Facilities State
let allFacilities = [];

// Audio Synthesizer Context
let audioCtx = null;
let currentAudioElement = null; // Active neural streaming audio playback

// Classroom Lecture Transcriber State
let lectureRecognition = null;
let isLectureTranscribing = false;
let lectureFullTranscript = "";
let currentGeneratedNotes = "";
let currentLectureLanguage = "en-IN"; // "en-IN" or "hi-IN"

// Low-Vision Zoom & Compass
let currentCameraZoom = 1.0;
let currentHeading = 45;

// Visualizer State
let visualizerAnimationId = null;
let isVisualizerActive = false;

// Wider City & Regional Transit Map State
let cityMapInstance = null;
let cityMapMarkers = {};
let cityRoutePolylines = { fastest: null, accessible: null };
let currentMapMode = "campus"; // "campus" or "city"
let currentSpeedMode = "accessible"; // "accessible" or "fastest"
let regionalNodesData = null;

// Chat Language & Conversational Memory State
let currentChatLanguage = "en"; // "en" or "hi"
let chatConversationHistory = []; // [{role: "user", content: "..."}, {role: "assistant", content: "..."}]
let speechVoices = [];

function loadSpeechVoices() {
    if (!("speechSynthesis" in window)) return;
    speechVoices = window.speechSynthesis.getVoices();
}

if ("speechSynthesis" in window) {
    loadSpeechVoices();
    window.speechSynthesis.onvoiceschanged = loadSpeechVoices;
}

// ==========================================
// INITIALIZATION
// ==========================================

window.addEventListener("DOMContentLoaded", () => {
    loadProfile();
    applyAccessibilityPreferences();
    initChatLanguage();
    checkBackendHealth();
    setupEnterKey();
    preloadAIModel();
    initAudioVisualizer();
    loadFacilities();
    initGeolocation();
    initCompass();
    initCityMap();
    renderKnownFacesList();
    // Compute and draw initial default Dijkstra route immediately
    findRoute();
});

async function checkBackendHealth() {
    const badge = document.getElementById("systemStatusText");
    try {
        const res = await fetch(`${API_BASE}/api/health`);
        if (res.ok) {
            const data = await res.json();
            if (badge) {
                const mode = data.openai_configured ? "Cloud Core (GPT-4o)" : "Local Resilient AI";
                badge.textContent = `Online • ${mode} • v3.5 Platform`;
            }
        }
    } catch (e) {
        if (badge) badge.textContent = "AI Ready (Local Mode)";
    }
}

async function preloadAIModel() {
    if (typeof cocoSsd !== "undefined") {
        try {
            cocoModel = await cocoSsd.load();
            const badge = document.getElementById("proximityText");
            if (badge) badge.textContent = "Live Vision: Model Loaded";
        } catch (err) {
            console.warn("TensorFlow COCO-SSD load notice:", err);
        }
    }
}


// ==========================================
// WEB AUDIO SYNTHESIZER
// ==========================================

function getAudioContext() {
    if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) audioCtx = new AudioContext();
    }
    if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume();
    }
    return audioCtx;
}

function playSound(type) {
    if (!soundFXEnabled) return;
    try {
        const ctx = getAudioContext();
        if (!ctx) return;

        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.connect(gain);
        gain.connect(ctx.destination);

        if (type === "shutter") {
            osc.type = "triangle";
            osc.frequency.setValueAtTime(800, now);
            osc.frequency.exponentialRampToValueAtTime(100, now + 0.08);
            gain.gain.setValueAtTime(0.3, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
            osc.start(now);
            osc.stop(now + 0.08);
        } else if (type === "ping") {
            osc.type = "sine";
            osc.frequency.setValueAtTime(1200, now);
            osc.frequency.exponentialRampToValueAtTime(800, now + 0.2);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
            osc.start(now);
            osc.stop(now + 0.2);
        } else if (type === "hazard") {
            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.setValueAtTime(880, now + 0.1);
            gain.gain.setValueAtTime(0.35, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
            osc.start(now);
            osc.stop(now + 0.25);
        } else if (type === "success") {
            osc.type = "sine";
            osc.frequency.setValueAtTime(523.25, now);
            osc.frequency.setValueAtTime(659.25, now + 0.1);
            osc.frequency.setValueAtTime(783.99, now + 0.2);
            gain.gain.setValueAtTime(0.25, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
            osc.start(now);
            osc.stop(now + 0.4);
        }
    } catch (e) {
        console.warn("Audio cue error:", e);
    }
}

function toggleSoundFX() {
    soundFXEnabled = !soundFXEnabled;
    const icon = document.getElementById("soundIcon");
    if (icon) {
        icon.className = soundFXEnabled ? "fa-solid fa-volume-high" : "fa-solid fa-volume-xmark";
    }
    const profileToggle = document.getElementById("soundEffectsToggle");
    if (profileToggle) profileToggle.checked = soundFXEnabled;
    if (soundFXEnabled) playSound("success");
}

function toggleSoundFXFromProfile(enabled) {
    soundFXEnabled = enabled;
    const icon = document.getElementById("soundIcon");
    if (icon) {
        icon.className = soundFXEnabled ? "fa-solid fa-volume-high" : "fa-solid fa-volume-xmark";
    }
}


// ==========================================
// GLOWING AUDIO WAVEFORM VISUALIZER
// ==========================================

function initAudioVisualizer() {
    const canvas = document.getElementById("audioVisualizer");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    let step = 0;
    function renderWave() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const bars = 18;
        const barWidth = 3;
        const gap = (canvas.width - bars * barWidth) / (bars - 1);

        for (let i = 0; i < bars; i++) {
            let height = 4;
            if (isVisualizerActive) {
                height = Math.sin(step * 0.2 + i * 0.4) * 12 + Math.cos(step * 0.15 + i * 0.3) * 6 + 14;
                height = Math.max(4, Math.min(28, height));
            }

            const x = i * (barWidth + gap);
            const y = (canvas.height - height) / 2;

            const grad = ctx.createLinearGradient(0, y, 0, y + height);
            grad.addColorStop(0, "#635bff");
            grad.addColorStop(1, "#06b6d4");

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.roundRect(x, y, barWidth, height, [2]);
            ctx.fill();
        }

        step++;
        visualizerAnimationId = requestAnimationFrame(renderWave);
    }

    renderWave();
}

function setVisualizerActive(active) {
    isVisualizerActive = active;
}


// ==========================================
// ACCESSIBILITY: CONTRAST & FONT SCALING
// ==========================================

function toggleContrast() {
    const isContrast = document.body.classList.toggle("high-contrast");
    localStorage.setItem("sahayak_contrast", isContrast ? "true" : "false");
    const contrastBtn = document.getElementById("contrastToggle");
    if (contrastBtn) contrastBtn.classList.toggle("active", isContrast);
}

function adjustFontSize(delta) {
    if (delta > 0) {
        if (!document.body.classList.contains("font-large")) {
            document.body.classList.add("font-large");
            localStorage.setItem("sahayak_fontsize", "large");
        } else {
            document.body.classList.remove("font-large");
            document.body.classList.add("font-xlarge");
            localStorage.setItem("sahayak_fontsize", "xlarge");
        }
    } else {
        if (document.body.classList.contains("font-xlarge")) {
            document.body.classList.remove("font-xlarge");
            document.body.classList.add("font-large");
            localStorage.setItem("sahayak_fontsize", "large");
        } else {
            document.body.classList.remove("font-large");
            localStorage.setItem("sahayak_fontsize", "normal");
        }
    }
}

function applyAccessibilityPreferences() {
    if (localStorage.getItem("sahayak_contrast") === "true") {
        document.body.classList.add("high-contrast");
        const contrastBtn = document.getElementById("contrastToggle");
        if (contrastBtn) contrastBtn.classList.add("active");
    }

    const fontSize = localStorage.getItem("sahayak_fontsize");
    if (fontSize === "large") document.body.classList.add("font-large");
    if (fontSize === "xlarge") document.body.classList.add("font-xlarge");
}

function scrollAssistant() {
    const el = document.getElementById("assistant");
    if (el) el.scrollIntoView({ behavior: "smooth" });
}

function scrollToNavigation() {
    const el = document.getElementById("navigation");
    if (el) el.scrollIntoView({ behavior: "smooth" });
}

function scrollToClassroom() {
    const el = document.getElementById("classroom");
    if (el) el.scrollIntoView({ behavior: "smooth" });
}


// ==========================================
// CAMERA & SCANNER HUD
// ==========================================

async function startCamera() {
    const video = document.getElementById("camera");
    const placeholder = document.getElementById("cameraPlaceholder");
    const capturedImg = document.getElementById("capturedImage");
    const reticle = document.getElementById("hudReticle");

    if (capturedImg) capturedImg.style.display = "none";

    try {
        if (cameraStream) {
            cameraStream.getTracks().forEach(track => track.stop());
        }

        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false
        });

        video.srcObject = cameraStream;
        video.style.display = "block";
        if (placeholder) placeholder.style.display = "none";
        if (reticle) reticle.style.display = "block";

        playSound("ping");
        addAIMessage("Precision Camera HUD active. Toggle 'Live Obstacles' or scan medicine & currency.");
    } catch (error) {
        console.error("Camera error:", error);
        alert("Camera could not be accessed. You can use the 'Upload' button to test any image or document.");
    }
}

function triggerLaserScanner(duration = 1600) {
    const laser = document.getElementById("laserScanner");
    if (laser) {
        laser.style.display = "block";
        setTimeout(() => { laser.style.display = "none"; }, duration);
    }
}

function getCanvasBlobFromVideo() {
    const video = document.getElementById("camera");
    const canvas = document.getElementById("canvas");

    if (!cameraStream || video.videoWidth === 0 || video.videoHeight === 0) {
        return null;
    }

    const context = canvas.getContext("2d");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const capturedImage = document.getElementById("capturedImage");
    if (capturedImage) {
        capturedImage.src = canvas.toDataURL("image/jpeg");
        capturedImage.style.display = "block";
    }

    playSound("shutter");
    return new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.92));
}


// ==========================================
// LOW-VISION DIGITAL MAGNIFIER & CONTRAST
// ==========================================

function updateCameraZoom(val) {
    currentCameraZoom = parseFloat(val) || 1.0;
    const zoomText = document.getElementById("zoomVal");
    if (zoomText) zoomText.textContent = `${currentCameraZoom.toFixed(1)}x`;

    const video = document.getElementById("camera");
    const canvas = document.getElementById("detectionCanvas");

    if (video) {
        video.style.transform = `scale(${currentCameraZoom})`;
        video.style.transformOrigin = "center center";
    }
    if (canvas) {
        canvas.style.transform = `scale(${currentCameraZoom})`;
        canvas.style.transformOrigin = "center center";
    }
}

function setCameraFilter(filterType) {
    document.querySelectorAll(".preset-btn").forEach(b => b.classList.remove("active"));
    if (window.event && window.event.target) window.event.target.classList.add("active");

    const video = document.getElementById("camera");
    if (!video) return;

    if (filterType === "yellow-black") {
        video.style.filter = "grayscale(100%) contrast(300%) brightness(120%) drop-shadow(0 0 10px #facc15)";
    } else if (filterType === "invert") {
        video.style.filter = "invert(100%) contrast(150%)";
    } else if (filterType === "sharpen") {
        video.style.filter = "contrast(180%) brightness(105%) saturate(120%)";
    } else {
        video.style.filter = "none";
    }
}


// ==========================================
// REAL-TIME TENSORFLOW.JS OBSTACLE DETECTION
// ==========================================

async function toggleLiveDetection() {
    const btn = document.getElementById("btnLiveDetection");
    const alertBanner = document.getElementById("proximityAlert");
    const alertText = document.getElementById("proximityText");
    const alertIcon = document.getElementById("proximityIcon");

    if (isLiveDetectionRunning) {
        isLiveDetectionRunning = false;
        if (detectionAnimationId) cancelAnimationFrame(detectionAnimationId);

        const canvas = document.getElementById("detectionCanvas");
        if (canvas) {
            const ctx = canvas.getContext("2d");
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }

        if (btn) {
            btn.innerHTML = '<i class="fa-solid fa-radar"></i> Live Obstacles: OFF';
            btn.classList.remove("active");
        }
        if (alertBanner) {
            alertBanner.className = "proximity-banner clear";
            alertText.textContent = "Live Obstacles: Paused";
            alertIcon.className = "fa-solid fa-shield-check";
        }
        speakText("Live obstacle detection paused.");
        return;
    }

    if (!cameraStream) {
        await startCamera();
        if (!cameraStream) return;
    }

    if (!cocoModel && typeof cocoSsd !== "undefined") {
        if (btn) btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Loading AI Model...';
        try {
            cocoModel = await cocoSsd.load();
        } catch (e) {
            alert("TensorFlow model loading error.");
            return;
        }
    }

    isLiveDetectionRunning = true;
    if (btn) {
        btn.innerHTML = '<i class="fa-solid fa-radar"></i> Live Obstacles: ON';
        btn.classList.add("active");
    }
    playSound("ping");
    speakText("Live obstacle detection active.");

    runLiveDetectionLoop();
}

async function runLiveDetectionLoop() {
    if (!isLiveDetectionRunning) return;

    const video = document.getElementById("camera");
    const canvas = document.getElementById("detectionCanvas");

    if (!video || !canvas || video.readyState < 2) {
        detectionAnimationId = requestAnimationFrame(runLiveDetectionLoop);
        return;
    }

    if (canvas.width !== video.clientWidth || canvas.height !== video.clientHeight) {
        canvas.width = video.clientWidth;
        canvas.height = video.clientHeight;
    }

    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (cocoModel) {
        try {
            const predictions = await cocoModel.detect(video);
            processObstaclePredictions(predictions, ctx, canvas.width, canvas.height, video.videoWidth, video.videoHeight);
        } catch (err) {
            console.warn("Detection frame error:", err);
        }
    }

    detectionAnimationId = requestAnimationFrame(runLiveDetectionLoop);
}

function processObstaclePredictions(predictions, ctx, viewW, viewH, vidW, vidH) {
    const alertBanner = document.getElementById("proximityAlert");
    const alertText = document.getElementById("proximityText");
    const alertIcon = document.getElementById("proximityIcon");

    const scaleX = viewW / vidW;
    const scaleY = viewH / vidH;

    let highestThreat = "clear";
    let threatMessage = "Path Ahead Clear";
    let obstacleToAnnounce = "";

    predictions.forEach(pred => {
        if (pred.score < 0.45) return;

        const [x, y, width, height] = pred.bbox;
        const mappedX = x * scaleX;
        const mappedY = y * scaleY;
        const mappedW = width * scaleX;
        const mappedH = height * scaleY;

        const screenAreaPercent = (mappedW * mappedH) / (viewW * viewH);
        const centerX = mappedX + mappedW / 2;
        let position = "in front";
        if (centerX < viewW * 0.35) position = "on your left";
        else if (centerX > viewW * 0.65) position = "on your right";

        let boxColor = "#22c55e";
        if (screenAreaPercent > 0.16) {
            boxColor = "#ef4444";
            if (highestThreat !== "danger") {
                highestThreat = "danger";
                threatMessage = `WARNING: ${pred.class} ${position} (< 1m)!`;
                obstacleToAnnounce = `Warning: ${pred.class} ${position}, less than one meter away`;
                playSound("hazard");
            }
        } else if (screenAreaPercent > 0.06) {
            boxColor = "#f59e0b";
            if (highestThreat === "clear") {
                highestThreat = "caution";
                threatMessage = `Caution: ${pred.class} ${position}`;
                obstacleToAnnounce = `${pred.class} ${position}`;
            }
        }

        ctx.strokeStyle = boxColor;
        ctx.lineWidth = 3;
        ctx.strokeRect(mappedX, mappedY, mappedW, mappedH);

        ctx.fillStyle = boxColor;
        const label = `${pred.class.toUpperCase()} ${Math.round(pred.score * 100)}%`;
        ctx.font = "bold 12px sans-serif";
        const textW = ctx.measureText(label).width;
        ctx.fillRect(mappedX, mappedY - 20, textW + 8, 20);

        ctx.fillStyle = "#ffffff";
        ctx.fillText(label, mappedX + 4, mappedY - 5);
    });

    if (alertBanner) {
        alertBanner.className = `proximity-banner ${highestThreat}`;
        alertText.textContent = threatMessage;
        alertIcon.className = highestThreat === "danger" 
            ? "fa-solid fa-triangle-exclamation" 
            : (highestThreat === "caution" ? "fa-solid fa-circle-exclamation" : "fa-solid fa-shield-check");
    }

    const audioAlertsEnabled = document.getElementById("obstacleAudioAlerts");
    const shouldAudioAlert = audioAlertsEnabled ? audioAlertsEnabled.checked : true;

    if (shouldAudioAlert && obstacleToAnnounce) {
        const now = Date.now();
        if (now - lastObstacleAlertTime > 3500 || lastSpokenObstacle !== obstacleToAnnounce) {
            lastObstacleAlertTime = now;
            lastSpokenObstacle = obstacleToAnnounce;
            speakText(obstacleToAnnounce);
        }
    }
}


// ==========================================
// MEDICINE & EXPIRY DATE SCANNER
// ==========================================

async function scanMedicine() {
    if (!cameraStream) {
        await startCamera();
        if (!cameraStream) return;
    }

    triggerLaserScanner(2200);
    addAIMessage("Inspecting medicine strip & expiry date with high precision...");

    const blob = await getCanvasBlobFromVideo();
    if (!blob) return;

    const formData = new FormData();
    formData.append("file", blob, "medicine-scan.jpg");

    try {
        const response = await fetch(`${API_BASE}/scan-medicine`, {
            method: "POST",
            body: formData
        });

        const data = await response.json();
        if (data.success) {
            currentMedicineReport = data.answer;
            displayMedicineResult(data);

            if (data.is_expired) {
                playSound("hazard");
                speakText("WARNING: Medicine appears expired or close to expiry. Do not consume without medical consultation.");
            } else {
                playSound("success");
                speakText(data.answer);
            }
            addAIMessage(`<strong>Medicine Safety Inspection:</strong><br>${data.answer.replace(/\n/g, "<br>")}`);
        }
    } catch (e) {
        console.error("Medicine scan error:", e);
        addAIMessage("Could not complete medicine scan.");
    }
}

function displayMedicineResult(data) {
    const card = document.getElementById("medicineCard");
    const details = document.getElementById("medicineDetails");
    if (card && details) {
        details.innerHTML = data.answer.replace(/\n/g, "<br>");
        if (data.is_expired) {
            details.style.borderLeft = "4px solid #ef4444";
            details.style.backgroundColor = "#fef2f2";
        } else {
            details.style.borderLeft = "4px solid #10b981";
            details.style.backgroundColor = "#f0fdf4";
        }
        card.style.display = "block";
        card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
}

function closeMedicineCard() {
    const card = document.getElementById("medicineCard");
    if (card) card.style.display = "none";
}

function speakMedicineResult() {
    if (currentMedicineReport) speakText(currentMedicineReport);
}


// ==========================================
// FAMILIAR FACES & PERSON MEMORY
// ==========================================

function getKnownFaces() {
    try {
        return JSON.parse(localStorage.getItem("sahayak_known_faces") || "[]");
    } catch (e) {
        return [];
    }
}

function openFaceMemoryModal() {
    const modal = document.getElementById("faceMemoryModal");
    if (modal) modal.style.display = "flex";
    renderKnownFacesList();
}

function closeFaceMemoryModal() {
    const modal = document.getElementById("faceMemoryModal");
    if (modal) modal.style.display = "none";
}

function saveFaceContact() {
    const nameInput = document.getElementById("faceContactName");
    const roleInput = document.getElementById("faceContactRole");
    const name = (nameInput ? nameInput.value : "").trim();
    const role = (roleInput ? roleInput.value : "").trim() || "Campus Contact";

    if (!name) {
        alert("Please enter a contact name.");
        return;
    }

    const faces = getKnownFaces();
    faces.push({ id: "face-" + Date.now(), name, role, addedAt: new Date().toLocaleDateString() });
    localStorage.setItem("sahayak_known_faces", JSON.stringify(faces));

    if (nameInput) nameInput.value = "";
    if (roleInput) roleInput.value = "";

    renderKnownFacesList();
    playSound("success");
    speakText(`Saved ${name} to Face Memory.`);
}

function deleteFaceContact(id) {
    let faces = getKnownFaces().filter(f => f.id !== id);
    localStorage.setItem("sahayak_known_faces", JSON.stringify(faces));
    renderKnownFacesList();
}

function renderKnownFacesList() {
    const container = document.getElementById("knownFacesList");
    if (!container) return;

    const faces = getKnownFaces();
    if (faces.length === 0) {
        container.innerHTML = `<div class="empty-faces"><i class="fa-solid fa-user-slash"></i> No campus contacts saved yet. Add a friend or professor above.</div>`;
        return;
    }

    container.innerHTML = faces.map(f => `
        <div class="known-face-item">
            <div class="face-avatar-ring"><i class="fa-solid fa-user"></i></div>
            <div class="face-info">
                <strong>${f.name}</strong>
                <span>${f.role} &bull; Added ${f.addedAt}</span>
            </div>
            <button onclick="deleteFaceContact('${f.id}')" class="del-face-btn" title="Remove Contact"><i class="fa-solid fa-trash"></i></button>
        </div>
    `).join("");
}

async function recognizeApproachingPerson() {
    if (!cameraStream) {
        await startCamera();
        if (!cameraStream) return;
    }

    addAIMessage("Analyzing person in front against your familiar contacts...");
    const blob = await getCanvasBlobFromVideo();
    if (!blob) return;

    const knownFaces = getKnownFaces();
    const formData = new FormData();
    formData.append("file", blob, "face-recognize.jpg");
    formData.append("known_faces_json", JSON.stringify(knownFaces));

    try {
        const res = await fetch(`${API_BASE}/recognize-face`, {
            method: "POST",
            body: formData
        });

        const data = await res.json();
        if (data.success && data.message) {
            addAIMessage(`<strong>Person Identification:</strong> ${data.message}`);
            playSound("ping");
            speakText(data.message);
        }
    } catch (e) {
        console.error("Face recognition error:", e);
    }
}


// ==========================================
// CLASSROOM LECTURE TRANSCRIBER & AUTO-NOTES
// ==========================================

function toggleLectureLanguage() {
    currentLectureLanguage = (currentLectureLanguage === "en-IN") ? "hi-IN" : "en-IN";
    const label = document.getElementById("lectureLangText");
    if (label) {
        label.textContent = (currentLectureLanguage === "hi-IN") ? "हिन्दी (hi-IN)" : "English (en-IN)";
    }
    const wasTranscribing = isLectureTranscribing;
    if (wasTranscribing) {
        toggleLectureTranscription(); // Pause
        setTimeout(toggleLectureTranscription, 250); // Restart with new language
    }
    playSound("click");
    speakText(currentLectureLanguage === "hi-IN" ? "कक्षा प्रतिलेखन भाषा हिन्दी में सेट की गई।" : "Classroom transcription set to English.", currentLectureLanguage === "hi-IN" ? "hi" : "en");
}

function toggleLectureTranscription() {
    const btn = document.getElementById("btnToggleLecture");
    const subtitles = document.getElementById("subtitlesDisplay");

    if (isLectureTranscribing) {
        isLectureTranscribing = false;
        if (lectureRecognition) {
            try { lectureRecognition.stop(); } catch (e) {}
            lectureRecognition = null;
        }
        if (btn) {
            btn.innerHTML = '<i class="fa-solid fa-microphone"></i> Start Transcribing';
            btn.classList.remove("active");
        }
        playSound("ping");
        const isHi = (currentLectureLanguage === "hi-IN" || currentChatLanguage === "hi");
        addAIMessage(isHi ? "कक्षा प्रतिलेखन रोका गया। अब आप 'Generate Study Notes' पर क्लिक कर सकते हैं।" : "Classroom transcription paused. You can now click 'Generate Study Notes'.");
        return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        alert("Speech Recognition not supported in this browser. Please use Chrome or Edge.");
        return;
    }

    try {
        lectureRecognition = new SpeechRecognition();
        lectureRecognition.continuous = true;
        lectureRecognition.interimResults = true;

        lectureRecognition.lang = currentLectureLanguage || ((currentChatLanguage === "hi") ? "hi-IN" : "en-IN");

        isLectureTranscribing = true;
        if (btn) {
            btn.innerHTML = '<i class="fa-solid fa-microphone-slash"></i> Pause Transcription';
            btn.classList.add("active");
        }
        playSound("success");

        const isHi = (lectureRecognition.lang === "hi-IN");
        if (subtitles && !lectureFullTranscript) {
            subtitles.innerHTML = `<span class="transcribing-pulse">● ${isHi ? "व्याख्याता को सुन रहा हूँ..." : "Listening to instructor..."}</span>`;
        }

        lectureRecognition.onresult = (event) => {
            let interim = "";
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    lectureFullTranscript += " " + event.results[i][0].transcript;
                } else {
                    interim += event.results[i][0].transcript;
                }
            }

            if (subtitles) {
                subtitles.innerHTML = `<strong>${lectureFullTranscript}</strong> <span style="opacity:0.7">${interim}</span>`;
                subtitles.scrollTop = subtitles.scrollHeight;
            }
        };

        lectureRecognition.onend = () => {
            if (isLectureTranscribing) {
                try { lectureRecognition.start(); } catch (e) {}
            }
        };

        lectureRecognition.start();
    } catch (e) {
        console.error("Lecture transcriber error:", e);
    }
}

async function generateLectureNotes() {
    if (!lectureFullTranscript || lectureFullTranscript.trim().length < 15) {
        alert("Please transcribe a longer lecture segment first before generating notes.");
        return;
    }

    const topicInput = document.getElementById("lectureTopic");
    const topic = (topicInput ? topicInput.value : "") || "Classroom Lecture";

    const isHi = (currentLectureLanguage === "hi-IN" || currentChatLanguage === "hi");
    addAIMessage(isHi ? "व्याख्यान से संरचित रिवीजन अध्ययन नोट्स तैयार किए जा रहे हैं..." : "Generating structured revision study notes from lecture transcript...");
    const card = document.getElementById("lectureNotesCard");
    const content = document.getElementById("notesContent");
    const time = document.getElementById("notesTimestamp");

    if (card && content) {
        content.innerHTML = isHi ? "<em>व्याख्यान के मुख्य बिंदुओं का विश्लेषण किया जा रहा है...</em>" : "<em>Analyzing lecture points and extracting key definitions...</em>";
        card.style.display = "block";
    }

    try {
        const res = await fetch(`${API_BASE}/summarize-lecture`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 
                transcript: lectureFullTranscript, 
                topic,
                language: isHi ? "hi" : "en"
            })
        });

        const data = await res.json();
        if (data.success && data.notes) {
            currentGeneratedNotes = data.notes;
            if (content) content.innerHTML = data.notes.replace(/\n/g, "<br>");
            if (time) time.textContent = data.timestamp;
            playSound("success");
            speakText(isHi ? "रिवीजन स्टडी नोट्स तैयार हैं। आप इन्हें पढ़ या डाउनलोड कर सकते हैं।" : "Study notes generated. Ready to review or download.", isHi ? "hi" : "en");
        }
    } catch (e) {
        console.error("Notes error:", e);
    }
}

function downloadLectureNotes() {
    if (!currentGeneratedNotes && !lectureFullTranscript) {
        alert("No lecture notes available to save.");
        return;
    }

    const textToSave = currentGeneratedNotes || lectureFullTranscript;
    const blob = new Blob([textToSave], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Sahayak-Lecture-Notes-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    playSound("success");
}

function clearLectureTranscript() {
    lectureFullTranscript = "";
    currentGeneratedNotes = "";
    const subtitles = document.getElementById("subtitlesDisplay");
    const card = document.getElementById("lectureNotesCard");
    if (subtitles) subtitles.innerHTML = `<span class="subtitle-placeholder">Transcript cleared. Click 'Start Transcribing' to record.</span>`;
    if (card) card.style.display = "none";
}


// ==========================================
// ACCESSIBLE AUDIO COMPASS & CLOCK BEARINGS
// ==========================================

function initCompass() {
    if (window.DeviceOrientationEvent) {
        window.addEventListener("deviceorientation", (event) => {
            if (event.webkitCompassHeading) {
                currentHeading = Math.round(event.webkitCompassHeading);
            } else if (event.alpha) {
                currentHeading = Math.round(360 - event.alpha);
            }
            updateCompassDial(currentHeading);
        });
    }
}

function updateCompassDial(heading) {
    const needle = document.getElementById("compassNeedle");
    const headingText = document.getElementById("compassHeadingText");
    if (needle) needle.style.transform = `translate(-50%, -100%) rotate(${heading}deg)`;

    const cardinal = getCardinal(heading);
    if (headingText) headingText.textContent = `Heading: ${heading}° (${cardinal})`;
}

function getCardinal(deg) {
    const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    return directions[Math.round(deg / 45) % 8];
}

function announceCompassBearing() {
    const cardinal = getCardinal(currentHeading);
    const announcement = (
        `Facing ${cardinal}, ${currentHeading} degrees. `
        + "Central Library is straight ahead at 12 o'clock. "
        + "Administration Block is to your right at 3 o'clock. "
        + "Main Gate is behind you at 6 o'clock."
    );

    playSound("ping");
    speakText(announcement);
    addAIMessage(`<strong>Audio Compass:</strong> ${announcement}`);
}


// ==========================================
// CURRENCY & COLOR IDENTIFIER
// ==========================================

async function identifyCurrencyAndColor() {
    if (!cameraStream) {
        await startCamera();
        if (!cameraStream) return;
    }

    triggerLaserScanner(1800);
    addAIMessage("Inspecting central banknote & color palette...");

    const blob = await getCanvasBlobFromVideo();
    if (!blob) return;

    const formData = new FormData();
    formData.append("file", blob, "currency-inspect.jpg");

    try {
        const response = await fetch(`${API_BASE}/identify-currency-color`, {
            method: "POST",
            body: formData
        });

        const data = await response.json();
        if (data.success) {
            currentCurrencyResult = data;
            displayCurrencyResult(data);
            speakText(data.answer);
            addAIMessage(`<strong>Currency & Color:</strong> ${data.answer}`);
            playSound("success");
        }
    } catch (e) {
        console.error("Currency inspection error:", e);
    }
}

function displayCurrencyResult(data) {
    const card = document.getElementById("currencyCard");
    const details = document.getElementById("currencyDetails");
    const swatch = document.getElementById("colorSwatch");

    if (card && details) {
        details.innerHTML = data.answer.replace(/\. /g, ".<br>");
        if (swatch && data.rgb) {
            swatch.style.backgroundColor = `rgb(${data.rgb[0]}, ${data.rgb[1]}, ${data.rgb[2]})`;
        }
        card.style.display = "block";
        card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
}

function closeCurrencyCard() {
    const card = document.getElementById("currencyCard");
    if (card) card.style.display = "none";
}

function speakCurrencyResult() {
    if (currentCurrencyResult && currentCurrencyResult.answer) {
        speakText(currentCurrencyResult.answer);
    }
}


// ==========================================
// AI VISION (WHOLE SCENE)
// ==========================================

async function captureImage() {
    if (!cameraStream) {
        await startCamera();
        if (!cameraStream) return;
    }

    triggerLaserScanner(1500);
    addAIMessage("Analyzing surroundings with Sahayak Vision...");

    const blob = await getCanvasBlobFromVideo();
    if (!blob) return;

    const formData = new FormData();
    formData.append("file", blob, "camera-capture.jpg");

    try {
        const response = await fetch(`${API_BASE}/analyze-image`, {
            method: "POST",
            body: formData
        });

        const data = await response.json();
        if (data.success) {
            addAIMessage(data.answer);
            speakText(data.answer);
            playSound("success");
        }
    } catch (err) {
        console.error("Vision error:", err);
    }
}


// ==========================================
// SMART READER & OCR
// ==========================================

async function captureForDocument() {
    if (!cameraStream) {
        await startCamera();
        if (!cameraStream) return;
    }

    triggerLaserScanner(2000);
    addAIMessage("Scanning document frame with high-accuracy filters...");
    const blob = await getCanvasBlobFromVideo();
    if (!blob) return;

    processDocumentBlob(blob, "scanned-doc.jpg");
}

function handleFileUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const capturedImage = document.getElementById("capturedImage");
    const video = document.getElementById("camera");
    const placeholder = document.getElementById("cameraPlaceholder");
    const reticle = document.getElementById("hudReticle");

    if (capturedImage) {
        capturedImage.src = URL.createObjectURL(file);
        capturedImage.style.display = "block";
    }
    if (video) video.style.display = "none";
    if (placeholder) placeholder.style.display = "none";
    if (reticle) reticle.style.display = "none";

    playSound("shutter");
    addAIMessage(`Uploaded '${file.name}'. Transcribing text...`);
    processDocumentBlob(file, file.name);
}

async function processDocumentBlob(blobOrFile, filename) {
    const formData = new FormData();
    formData.append("file", blobOrFile, filename);

    try {
        const response = await fetch(`${API_BASE}/read-document`, {
            method: "POST",
            body: formData
        });

        const data = await response.json();
        if (data.success && data.text && data.text.length > 15) {
            currentExtractedText = data.text;
            displayOCRResult(data.text);
            addAIMessage("Document transcribed. Click 'Read Aloud' or translate into Hindi.");
            playSound("success");
            
            const voice = document.getElementById("voiceGuidance");
            if (voice && voice.checked) speakText(data.text);
            return;
        }
    } catch (err) {
        console.warn("Backend OCR notice, using Tesseract.js:", err);
    }

    if (typeof Tesseract !== "undefined") {
        addAIMessage("Transcribing with in-browser Tesseract.js engine...");
        try {
            const res = await Tesseract.recognize(blobOrFile, "eng");
            const clientText = res.data.text.trim();
            if (clientText) {
                currentExtractedText = clientText;
                displayOCRResult(clientText);
                addAIMessage("Text extracted via client OCR filter.");
                playSound("success");
                speakText(clientText);
                return;
            }
        } catch (clientErr) {
            console.warn("Client OCR error:", clientErr);
        }
    }
}

function displayOCRResult(text) {
    const ocrCard = document.getElementById("ocrCard");
    const ocrText = document.getElementById("ocrText");
    const summaryBox = document.getElementById("summaryBox");
    if (summaryBox) summaryBox.style.display = "none";

    if (ocrCard && ocrText) {
        ocrText.textContent = text;
        ocrCard.style.display = "block";
        ocrCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
}

function closeOCRCard() {
    const ocrCard = document.getElementById("ocrCard");
    if (ocrCard) ocrCard.style.display = "none";
}

function speakOCRText() {
    if (currentExtractedText) speakText(currentExtractedText);
}

function copyOCRText() {
    if (!currentExtractedText) return;
    navigator.clipboard.writeText(currentExtractedText)
        .then(() => alert("Transcribed text copied to clipboard!"))
        .catch(() => alert("Could not copy text."));
}

function updateSpeechRate(val) {
    speechPlaybackRate = parseFloat(val) || 1.0;
    const speedVal = document.getElementById("speedVal");
    if (speedVal) speedVal.textContent = `${speechPlaybackRate.toFixed(1)}x`;
}

async function translateExtractedText() {
    if (!currentExtractedText) {
        alert("Please scan or upload a document first.");
        return;
    }

    const langSelect = document.getElementById("language");
    const targetLang = (langSelect && langSelect.value === "Hindi") ? "Hindi" : "English";

    addAIMessage(`Translating document into ${targetLang}...`);

    try {
        const res = await fetch(`${API_BASE}/translate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: currentExtractedText, target_lang: targetLang })
        });

        const data = await res.json();
        if (data.success && data.translated_text) {
            currentExtractedText = data.translated_text;
            displayOCRResult(data.translated_text);
            playSound("success");
            speakText(data.translated_text);
        }
    } catch (e) {
        console.error("Translation error:", e);
    }
}

async function summarizeExtractedText() {
    if (!currentExtractedText) return;

    const summaryBox = document.getElementById("summaryBox");
    if (summaryBox) {
        summaryBox.innerHTML = "Generating 3 key bullet points...";
        summaryBox.style.display = "block";
    }

    try {
        const res = await fetch(`${API_BASE}/summarize-document`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: currentExtractedText })
        });

        const data = await res.json();
        if (data.success && data.summary) {
            if (summaryBox) {
                summaryBox.innerHTML = `<strong><i class="fa-solid fa-list-check"></i> Key Points:</strong><br>${data.summary.replace(/\n/g, "<br>")}`;
            }
            playSound("success");
            speakText(data.summary);
        }
    } catch (e) {
        console.error("Summary error:", e);
    }
}


// ==========================================
// CHAT & VOICE COMMANDS
// ==========================================

function setChatLanguage(lang, announce = true) {
    currentChatLanguage = lang;
    try {
        localStorage.setItem("sahayak_chat_lang", lang);
    } catch (e) {}

    // Inform backend of language preference
    fetch(`${API_BASE}/set-language`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: lang })
    }).catch(() => {});

    const btnEn = document.getElementById("langBtnEn");
    const btnHi = document.getElementById("langBtnHi");
    const input = document.getElementById("questionInput");

    if (btnEn) btnEn.classList.toggle("active", lang === "en");
    if (btnHi) btnHi.classList.toggle("active", lang === "hi");

    const globalLangSelect = document.getElementById("language");
    if (globalLangSelect) {
        globalLangSelect.value = (lang === "hi") ? "Hindi" : "English";
    }

    if (input) {
        input.placeholder = (lang === "hi")
            ? "हिन्दी में कुछ भी पूछें (जैसे: 'पैरासिटामोल के उपयोग', 'लाइब्रेरी कहाँ है')..."
            : "Ask something or speak a command ('Check medicine', 'Library')...";
    }

    updatePromptChipsLanguage(lang);

    if (announce) {
        playSound("click");
        if (lang === "hi") {
            speakText("नमस्ते! हिन्दी भाषा चुनी गई है। अब मैं आपसे हिन्दी में बात करूँगा।", "hi");
        } else {
            speakText("English language selected. How can I assist you?", "en");
        }
    }
}

function initChatLanguage() {
    const saved = localStorage.getItem("sahayak_chat_lang") || "en";
    setChatLanguage(saved, false);
}

function updatePromptChipsLanguage(lang) {
    const chipsContainer = document.getElementById("chatPromptChips");
    if (!chipsContainer) return;
    if (lang === "hi") {
        chipsContainer.innerHTML = `
            <button class="prompt-chip" onclick="quickPrompt('दवा चेक करो')">दवा चेक करो</button>
            <button class="prompt-chip" onclick="quickPrompt('सामने कौन है?')">सामने कौन है?</button>
            <button class="prompt-chip" onclick="quickPrompt('नजदीकी रैंप कहाँ है?')">नजदीकी रैंप</button>
            <button class="prompt-chip" onclick="quickPrompt('लाइब्रेरी कहाँ है?')">लाइब्रेरी कहाँ है?</button>
        `;
    } else {
        chipsContainer.innerHTML = `
            <button class="prompt-chip" onclick="quickPrompt('Scan Medicine')">Scan Medicine</button>
            <button class="prompt-chip" onclick="quickPrompt('Who is in front?')">Who is in front?</button>
            <button class="prompt-chip" onclick="quickPrompt('Where is the nearest ramp?')">Nearest Ramp</button>
            <button class="prompt-chip" onclick="quickPrompt('Where is Central Library?')">Where is Library?</button>
        `;
    }
}

function quickPrompt(text) {
    const input = document.getElementById("questionInput");
    if (input) input.value = text;
    sendQuestion(text);
}

async function sendQuestion(customText = null) {
    const input = document.getElementById("questionInput");
    const question = (customText || (input ? input.value : "")).trim();

    if (!question) return;

    addUserMessage(question);
    if (input && !customText) input.value = "";

    const handled = handleVoiceCommandIntent(question);
    if (handled) return;

    try {
        const currLoc = document.getElementById("currentLocation") ? document.getElementById("currentLocation").value : "Main Gate";
        const mobility = document.getElementById("mobilityMode") ? document.getElementById("mobilityMode").value : "wheelchair";
        const avoidStairs = document.getElementById("avoidStairs") ? document.getElementById("avoidStairs").checked : true;

        const response = await fetch(`${API_BASE}/ask`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                question: question,
                current_location: currLoc,
                mobility: mobility,
                avoid_stairs: avoidStairs,
                language: currentChatLanguage,
                history: chatConversationHistory.slice(-10)
            })
        });

        const data = await response.json();
        if (data.success && data.answer) {
            let messageHtml = data.answer;

            // Seamless map integration: If backend recognized a navigation or location query
            if (data.navigation) {
                const nav = data.navigation;
                const currSelect = document.getElementById("currentLocation");
                const destSelect = document.getElementById("destination");

                if (currSelect && nav.origin) currSelect.value = nav.origin;
                if (destSelect && nav.destination) destSelect.value = nav.destination;

                // Update Faster vs. Accessible comparison badges
                const fastBadge = document.getElementById("fastestTimeBadge");
                const accBadge = document.getElementById("accessibleTimeBadge");
                const compText = document.getElementById("speedComparisonText");

                if (nav.comparison) {
                    if (fastBadge) fastBadge.textContent = nav.comparison.fastest_time || "--";
                    if (accBadge) accBadge.textContent = nav.comparison.accessible_time || "--";
                    if (compText) compText.textContent = nav.comparison.summary;
                }

                currentRouteData = {
                    success: true,
                    current: nav.origin,
                    destination: nav.destination,
                    map_type: nav.map_type,
                    is_regional: nav.is_regional,
                    fastest: nav.fastest,
                    accessible: nav.accessible,
                    comparison: nav.comparison,
                    distance: nav.distance,
                    estimated_time: nav.estimated_time,
                    path: nav.path,
                    steps: nav.steps,
                    features: nav.features,
                    route: data.answer
                };

                // Switch map mode
                if (nav.map_type === "city" || nav.is_regional) {
                    setMapMode("city");
                    renderRouteOnCityMap(currentRouteData);
                } else {
                    setMapMode("campus");
                    if (nav.floor !== undefined) {
                        switchFloorView(nav.floor, false);
                    }
                    if (nav.path && nav.path.length >= 1) {
                        renderRouteOnMap(nav.path, nav.origin, nav.destination);
                    }
                }

                const summaryEl = document.getElementById("routeSummaryText");
                if (summaryEl) {
                    summaryEl.innerHTML = `<strong>Optimal Path: ${nav.origin} → ${nav.destination}</strong><br><span style="font-size:13px; color:#64748b;">${nav.distance} (${nav.estimated_time}) • ${nav.comparison ? nav.comparison.summary : 'Step-free Route'}</span>`;
                }
                const metricsEl = document.getElementById("routeMetrics");
                if (metricsEl) {
                    metricsEl.style.display = "flex";
                    const distEl = document.getElementById("metricDistance");
                    const timeEl = document.getElementById("metricTime");
                    if (distEl) distEl.textContent = nav.distance;
                    if (timeEl) timeEl.textContent = nav.estimated_time;
                }
                if (nav.steps) {
                    const stepList = document.getElementById("stepList");
                    if (stepList) {
                        stepList.innerHTML = nav.steps.map((step, idx) => `
                            <li class="step-item" id="stepItem-${idx}">
                                <div class="step-number">${idx + 1}</div>
                                <div class="step-text">${step}</div>
                            </li>
                        `).join("");
                    }
                }
                const speakBtn = document.getElementById("btnSpeakRoute");
                if (speakBtn) speakBtn.style.display = "inline-flex";

                // Append interactive action buttons to chat message
                messageHtml += `
                    <div class="chat-nav-actions">
                        <button type="button" onclick="scrollToNavigation()" class="chat-action-btn"><i class="fa-solid fa-map-location-dot"></i> View on Map</button>
                        <button type="button" onclick="scrollToNavigation(); setTimeout(startLiveNavigation, 500);" class="chat-action-btn live-btn"><i class="fa-solid fa-compass"></i> Start Live Navigation</button>
                    </div>
                `;

                // Smoothly focus map view
                setTimeout(scrollToNavigation, 450);
            }

            addAIMessage(messageHtml);
            speakText(data.answer);
        }
    } catch (error) {
        console.error("Ask AI error:", error);
        const errAnswer = "Sahayak AI: Ready to assist. Vision, medicine check, and navigation are operational.";
        addAIMessage(errAnswer);
        speakText(errAnswer);
    }
}

function handleVoiceCommandIntent(transcript) {
    const t = transcript.toLowerCase();

    if (t.includes("medicine") || t.includes("dawa") || t.includes("pill") || t.includes("expiry")) {
        openAssistant("medicine");
        scanMedicine();
        return true;
    }

    if (t.includes("person") || t.includes("friend") || t.includes("chehra") || t.includes("dost") || t.includes("who is")) {
        recognizeApproachingPerson();
        return true;
    }

    if (t.includes("lecture") || t.includes("class") || t.includes("notes") || t.includes("transcribe")) {
        scrollToClassroom();
        toggleLectureTranscription();
        return true;
    }

    if (t.includes("compass") || t.includes("heading") || t.includes("direction") || t.includes("orientation")) {
        announceCompassBearing();
        return true;
    }

    if (t.includes("currency") || t.includes("paisa") || t.includes("note") || t.includes("color") || t.includes("rang")) {
        openAssistant("currency");
        identifyCurrencyAndColor();
        return true;
    }

    if (t.includes("read document") || t.includes("scan doc") || t.includes("padho") || t.includes("notice padho")) {
        openAssistant("reader");
        captureForDocument();
        return true;
    }

    if (t.includes("emergency") || t.includes("sos") || t.includes("bachao") || t.includes("madad karo")) {
        triggerEmergencyAlert();
        return true;
    }

    return false;
}

function addUserMessage(message) {
    const conversation = document.getElementById("conversation");
    const div = document.createElement("div");
    div.className = "user-message";
    div.innerText = message;
    conversation.appendChild(div);
    conversation.scrollTop = conversation.scrollHeight;

    chatConversationHistory.push({ role: "user", content: message });
    if (chatConversationHistory.length > 20) chatConversationHistory.shift();
}

function addAIMessage(message) {
    const conversation = document.getElementById("conversation");
    const div = document.createElement("div");
    div.className = "ai-message";
    div.innerHTML = message;
    conversation.appendChild(div);
    conversation.scrollTop = conversation.scrollHeight;

    const plainText = (div.innerText || div.textContent || message).replace(/\s+/g, " ").trim();
    chatConversationHistory.push({ role: "assistant", content: plainText });
    if (chatConversationHistory.length > 20) chatConversationHistory.shift();
}

function setupEnterKey() {
    const input = document.getElementById("questionInput");
    if (input) {
        input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") sendQuestion();
        });
    }
}


// ==========================================
// TEXT TO SPEECH & SPEECH RECOGNITION (HYBRID ENGINE)
// ==========================================

function stopCurrentSpeech() {
    if ("speechSynthesis" in window) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
    }
    if (currentAudioElement) {
        try {
            currentAudioElement.pause();
            currentAudioElement.currentTime = 0;
        } catch (e) {}
        currentAudioElement = null;
    }
    setVisualizerActive(false);
}

function hasNativeHindiVoice() {
    if (!("speechSynthesis" in window)) return false;
    const voiceList = (speechVoices && speechVoices.length > 0) ? speechVoices : (window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : []);
    if (!voiceList || voiceList.length === 0) return false;
    return voiceList.some(v => {
        const l = (v.lang || "").toLowerCase();
        const n = (v.name || "").toLowerCase();
        return l === "hi-in" || l === "hi_in" || l.startsWith("hi") ||
               n.includes("hindi") || n.includes("hemant") || n.includes("kalpana") ||
               n.includes("swara") || n.includes("lekha") || n.includes("neerja");
    });
}

function speakWithBrowserTTS(cleanText, isHindi = false) {
    if (!("speechSynthesis" in window)) return;
    try {
        window.speechSynthesis.cancel();
        const speech = new SpeechSynthesisUtterance(cleanText);
        speech.lang = isHindi ? "hi-IN" : "en-IN";
        speech.rate = speechPlaybackRate || 1.0;
        speech.pitch = 1.0;

        const voiceList = (speechVoices && speechVoices.length > 0) ? speechVoices : (window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : []);
        if (voiceList && voiceList.length > 0) {
            let matchedVoice = null;
            if (isHindi) {
                matchedVoice = voiceList.find(v => {
                    const l = (v.lang || "").toLowerCase();
                    const n = (v.name || "").toLowerCase();
                    return l === "hi-in" || l === "hi_in" || l.startsWith("hi") ||
                           n.includes("hindi") || n.includes("hemant") || n.includes("kalpana") ||
                           n.includes("swara") || n.includes("lekha") || n.includes("neerja");
                });
            } else {
                matchedVoice = voiceList.find(v => (v.lang || "").toLowerCase() === "en-in") ||
                               voiceList.find(v => (v.lang || "").startsWith("en") && (v.name || "").includes("Natural")) ||
                               voiceList.find(v => (v.lang || "").startsWith("en"));
            }
            if (matchedVoice) speech.voice = matchedVoice;
        }

        speech.onstart = () => setVisualizerActive(true);
        speech.onend = () => setVisualizerActive(false);
        speech.onerror = () => setVisualizerActive(false);

        window.speechSynthesis.speak(speech);
    } catch (e) {
        console.warn("Browser TTS error:", e);
        setVisualizerActive(false);
    }
}

function playNeuralTTS(cleanText, lang = "hi", fallbackToBrowser = true) {
    const voiceToggle = document.getElementById("voiceGuidance");
    if (voiceToggle && !voiceToggle.checked) return;

    stopCurrentSpeech();

    try {
        const url = `${API_BASE}/api/tts?text=${encodeURIComponent(cleanText)}&lang=${encodeURIComponent(lang)}`;
        const audio = new Audio(url);
        currentAudioElement = audio;

        audio.onplay = () => setVisualizerActive(true);
        audio.onended = () => {
            setVisualizerActive(false);
            if (currentAudioElement === audio) currentAudioElement = null;
        };
        audio.onerror = (e) => {
            console.warn("Neural TTS streaming notice, falling back to browser synthesis:", e);
            if (currentAudioElement === audio) currentAudioElement = null;
            setVisualizerActive(false);
            if (fallbackToBrowser) {
                speakWithBrowserTTS(cleanText, lang === "hi");
            }
        };

        const playPromise = audio.play();
        if (playPromise !== undefined) {
            playPromise.catch(err => {
                console.warn("Audio autoplay notice, trying browser synthesis:", err);
                if (fallbackToBrowser) {
                    speakWithBrowserTTS(cleanText, lang === "hi");
                } else {
                    setVisualizerActive(false);
                }
            });
        }
    } catch (e) {
        console.warn("playNeuralTTS exception:", e);
        if (fallbackToBrowser) speakWithBrowserTTS(cleanText, lang === "hi");
    }
}

function speakText(text, forcedLang = null) {
    const voiceToggle = document.getElementById("voiceGuidance");
    if (voiceToggle && !voiceToggle.checked) return;

    stopCurrentSpeech();

    const cleanText = (text || "")
        .replace(/[*#_`~•]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    if (!cleanText) return;

    // Auto-detect Hindi based on forcedLang, toggle, or Devanagari Unicode script
    const hasHindiChars = /[\u0900-\u097F]/.test(cleanText);
    const isHindi = (forcedLang === "hi") || (currentChatLanguage === "hi") || hasHindiChars;

    if (isHindi) {
        // Stream natural, human-like neural Hindi voice directly from /api/tts.
        // Falls back seamlessly to browser SpeechSynthesis if offline.
        playNeuralTTS(cleanText, "hi", true);
    } else {
        // For English, use instant local browser synthesis, fallback to neural TTS if unsupported
        if ("speechSynthesis" in window) {
            speakWithBrowserTTS(cleanText, false);
        } else {
            playNeuralTTS(cleanText, "en", false);
        }
    }
}

function startVoice() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        alert("Speech recognition is not supported in this browser. Please use Chrome or Edge.");
        return;
    }

    try {
        const recognition = new SpeechRecognition();
        const isHindi = (currentChatLanguage === "hi");

        recognition.lang = isHindi ? "hi-IN" : "en-IN";
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        const voiceBtn = document.getElementById("voiceBtn");
        if (voiceBtn) voiceBtn.classList.add("listening");

        setVisualizerActive(true);
        playSound("ping");
        addAIMessage(isHindi ? "सुन रहा हूँ... बोलिए।" : "Listening for voice command...");

        recognition.start();

        recognition.onresult = (event) => {
            const speechText = event.results[0][0].transcript;
            const input = document.getElementById("questionInput");
            if (input) input.value = speechText;
            sendQuestion(speechText);
        };

        recognition.onspeechend = () => {
            recognition.stop();
            if (voiceBtn) voiceBtn.classList.remove("listening");
            setVisualizerActive(false);
        };

        recognition.onerror = () => {
            if (voiceBtn) voiceBtn.classList.remove("listening");
            setVisualizerActive(false);
        };
    } catch (e) {
        console.error("Voice error:", e);
    }
}

function startVoiceFromHelp() {
    closeHelp();
    scrollAssistant();
    setTimeout(startVoice, 600);
}


// ==========================================
// CAMPUS ACCESSIBLE FACILITIES DIRECTORY
// ==========================================

async function loadFacilities() {
    try {
        const res = await fetch(`${API_BASE}/campus-facilities`);
        if (res.ok) {
            const data = await res.json();
            allFacilities = data.facilities || [];
            renderFacilities(allFacilities);
        }
    } catch (e) {
        console.warn("Facilities error:", e);
    }
}

function renderFacilities(facilities) {
    const grid = document.getElementById("facilitiesGrid");
    if (!grid) return;

    grid.innerHTML = facilities.map(fac => {
        let icon = "fa-restroom";
        if (fac.category === "Power") icon = "fa-bolt";
        else if (fac.category === "Academic") icon = "fa-graduation-cap";
        else if (fac.category === "Medical") icon = "fa-kit-medical";
        else if (fac.category === "Wellness") icon = "fa-spa";

        return `
            <div class="facility-card glass-card">
                <div class="facility-header">
                    <div class="fac-icon-wrap"><i class="fa-solid ${icon}"></i></div>
                    <span class="fac-category-badge">${fac.category}</span>
                </div>
                <h4>${fac.name}</h4>
                <p class="fac-location"><i class="fa-solid fa-building"></i> ${fac.building} &bull; ${fac.floor}</p>
                <div class="fac-features">
                    ${fac.features.map(f => `<span class="fac-tag"><i class="fa-solid fa-check"></i> ${f}</span>`).join("")}
                </div>
                <button onclick="routeToFacility('${fac.nearest_node}', '${fac.name}')" class="fac-route-btn">
                    <i class="fa-solid fa-location-arrow"></i> Step-Free Route Here
                </button>
            </div>
        `;
    }).join("");
}

function filterFacilities(cat) {
    document.querySelectorAll(".filter-btn").forEach(btn => btn.classList.remove("active"));
    const clickedBtn = window.event.target.closest(".filter-btn");
    if (clickedBtn) clickedBtn.classList.add("active");

    if (cat === "all") {
        renderFacilities(allFacilities);
    } else {
        const filtered = allFacilities.filter(f => f.category === cat);
        renderFacilities(filtered);
    }
}

function routeToFacility(buildingNode, facilityName) {
    const destSelect = document.getElementById("destination");
    if (destSelect) {
        destSelect.value = buildingNode;
        scrollToNavigation();
        findRoute();
        addAIMessage(`Calculating step-free route to <strong>${facilityName}</strong> at ${buildingNode}.`);
    }
}


// ==========================================
// DIJKSTRA CAMPUS NAVIGATION & LIVE SIMULATOR
// ==========================================

let currentMapClickMode = "dest";

function setMapClickMode(mode) {
    currentMapClickMode = mode;
    const btnStart = document.getElementById("btnModeStart");
    const btnDest = document.getElementById("btnModeDest");
    if (btnStart) btnStart.classList.toggle("active", mode === "start");
    if (btnDest) btnDest.classList.toggle("active", mode === "dest");
}

function swapRouteEndpoints() {
    const currSelect = document.getElementById("currentLocation");
    const destSelect = document.getElementById("destination");
    if (!currSelect || !destSelect) return;

    const temp = currSelect.value;
    currSelect.value = destSelect.value;
    destSelect.value = temp;

    findRoute();
    playSound("ping");
}

async function initCityMap() {
    const cityMapEl = document.getElementById("cityMap");
    if (!cityMapEl || typeof L === "undefined") return;

    if (!cityMapInstance) {
        cityMapInstance = L.map("cityMap", {
            zoomControl: true,
            scrollWheelZoom: true,
            attributionControl: true
        }).setView([28.5460, 77.1940], 15);

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: '© OpenStreetMap contributors | Sahayak AI Regional Transit'
        }).addTo(cityMapInstance);
    }

    try {
        const res = await fetch(`${API_BASE}/regional-nodes`);
        if (res.ok) {
            const data = await res.json();
            regionalNodesData = data.regional_nodes || {};

            Object.keys(regionalNodesData).forEach(name => {
                const node = regionalNodesData[name];
                let iconClass = "fa-location-dot";
                let iconColor = "#2563eb";
                if (node.category.includes("Transit") || node.category.includes("Feeder")) { iconClass = "fa-train-subway"; iconColor = "#0284c7"; }
                else if (node.category.includes("Health") || node.category.includes("Medical")) { iconClass = "fa-hospital"; iconColor = "#dc2626"; }
                else if (node.category.includes("Residential")) { iconClass = "fa-bed"; iconColor = "#d97706"; }
                else if (node.category.includes("Research")) { iconClass = "fa-microchip"; iconColor = "#7c3aed"; }

                const customHtml = `<div class="city-marker-pin" style="background:${iconColor}; color:#fff; width:30px; height:30px; border-radius:50%; display:flex; align-items:center; justify-content:center; box-shadow:0 3px 8px rgba(0,0,0,0.3); border:2px solid #fff;"><i class="fa-solid ${iconClass}"></i></div>`;
                const customIcon = L.divIcon({
                    html: customHtml,
                    className: "custom-leaflet-marker",
                    iconSize: [30, 30],
                    iconAnchor: [15, 30]
                });

                const marker = L.marker([node.lat, node.lng], { icon: customIcon }).addTo(cityMapInstance);
                marker.bindPopup(`
                    <div style="font-family:'Plus Jakarta Sans',sans-serif; min-width:180px;">
                        <strong style="color:#0f172a; font-size:13px;">${node.name}</strong><br>
                        <span style="font-size:11px; color:#64748b; font-weight:600;">${node.category}</span><br>
                        <div style="font-size:11px; margin-top:4px; color:#334155;">⚡ Fastest: ~${node.fast_time} min | 🛡️ Step-free: ~${node.acc_time} min</div>
                        <button onclick="selectRegionalDestination('${name}')" style="margin-top:8px; width:100%; background:#635bff; color:#fff; border:none; padding:5px 10px; border-radius:6px; font-size:11px; font-weight:700; cursor:pointer;">
                            Plan Route Here
                        </button>
                    </div>
                `);
                cityMapMarkers[name] = marker;
            });

            // Campus Main Gate pin
            const gateHtml = `<div class="city-marker-pin" style="background:#16a34a; color:#fff; width:32px; height:32px; border-radius:50%; display:flex; align-items:center; justify-content:center; box-shadow:0 3px 10px rgba(0,0,0,0.35); border:2px solid #fff;"><i class="fa-solid fa-archway"></i></div>`;
            const gateIcon = L.divIcon({
                html: gateHtml,
                className: "custom-leaflet-marker",
                iconSize: [32, 32],
                iconAnchor: [16, 32]
            });
            const gateMarker = L.marker([28.5450, 77.1925], { icon: gateIcon }).addTo(cityMapInstance);
            gateMarker.bindPopup(`<strong>Campus Main Gate</strong><br><span style="font-size:11px; color:#64748b;">Central Pedestrian & Transit Gateway</span>`);
            cityMapMarkers["Main Gate"] = gateMarker;
        }
    } catch (e) {
        console.warn("City map nodes load note:", e);
    }
}

function setMapMode(mode) {
    currentMapMode = mode;
    const campusSvg = document.getElementById("campusSvg");
    const cityMapEl = document.getElementById("cityMap");
    const floorBar = document.getElementById("floorSelectorBar");
    const tabCampus = document.getElementById("tabCampusMap");
    const tabCity = document.getElementById("tabCityMap");

    if (mode === "city") {
        if (campusSvg) campusSvg.style.display = "none";
        if (cityMapEl) cityMapEl.style.display = "block";
        if (floorBar) floorBar.style.display = "none";
        if (tabCampus) tabCampus.classList.remove("active");
        if (tabCity) tabCity.classList.add("active");

        if (cityMapInstance) {
            setTimeout(() => {
                cityMapInstance.invalidateSize();
                if (currentRouteData && currentRouteData.is_regional) {
                    renderRouteOnCityMap(currentRouteData);
                }
            }, 60);
        }
    } else {
        if (campusSvg) campusSvg.style.display = "block";
        if (cityMapEl) cityMapEl.style.display = "none";
        if (floorBar) floorBar.style.display = "flex";
        if (tabCampus) tabCampus.classList.add("active");
        if (tabCity) tabCity.classList.remove("active");
    }
}

function setRouteSpeedMode(mode) {
    currentSpeedMode = mode;
    const btnFast = document.getElementById("btnSpeedFast");
    const btnAcc = document.getElementById("btnSpeedAcc");

    if (btnFast) btnFast.classList.toggle("active", mode === "fastest");
    if (btnAcc) btnAcc.classList.toggle("active", mode === "accessible");

    if (currentRouteData) {
        applyActiveRouteSpeedView();
    }
}

function applyActiveRouteSpeedView() {
    if (!currentRouteData) return;

    const isFastest = (currentSpeedMode === "fastest");
    const routeObj = (isFastest && currentRouteData.fastest) 
        ? currentRouteData.fastest 
        : (currentRouteData.accessible || currentRouteData);

    const distEl = document.getElementById("metricDistance");
    const timeEl = document.getElementById("metricTime");
    const badgesEl = document.getElementById("routeBadges");
    const stepList = document.getElementById("stepList");
    const summaryEl = document.getElementById("routeSummaryText");

    if (distEl) distEl.textContent = `${routeObj.total_distance} m`;
    if (timeEl) timeEl.textContent = routeObj.estimated_time;

    if (badgesEl && routeObj.features) {
        badgesEl.innerHTML = routeObj.features.map(f => `<span class="badge"><i class="fa-solid fa-check"></i> ${f}</span>`).join("");
    }

    if (stepList && routeObj.turn_by_turn) {
        stepList.innerHTML = routeObj.turn_by_turn.map((step, idx) => `
            <li class="step-item" id="stepItem-${idx}">
                <div class="step-number">${idx + 1}</div>
                <div class="step-text">${step}</div>
            </li>
        `).join("");
    }

    if (summaryEl) {
        const modeLabel = isFastest ? "⚡ Fastest Route" : "🛡️ Step-Free Route";
        summaryEl.innerHTML = `<strong>${modeLabel}: ${currentRouteData.current} → ${currentRouteData.destination}</strong><br><span style="font-size:13px; color:#64748b;">${routeObj.total_distance}m (${routeObj.estimated_time}) • ${currentRouteData.comparison ? currentRouteData.comparison.summary : ''}</span>`;
    }

    // If on City Map or Regional, highlight corresponding city polyline
    if (currentMapMode === "city" || currentRouteData.is_regional) {
        renderRouteOnCityMap(currentRouteData);
    } else {
        // Campus SVG Map: update path coords and active stroke
        const routePath = document.getElementById("activeRoutePath");
        if (routePath) {
            routePath.setAttribute("stroke", isFastest ? "#0284c7" : "#16a34a");
        }
        renderRouteOnMap(routeObj.path_coords || routeObj.path, currentRouteData.current, currentRouteData.destination);
    }
}

function renderRouteOnCityMap(routeData) {
    if (!cityMapInstance || typeof L === "undefined") return;

    if (cityRoutePolylines.fastest) cityMapInstance.removeLayer(cityRoutePolylines.fastest);
    if (cityRoutePolylines.accessible) cityMapInstance.removeLayer(cityRoutePolylines.accessible);

    const fastPath = (routeData.fastest && routeData.fastest.path_coords) ? routeData.fastest.path_coords : [];
    const accPath = (routeData.accessible && routeData.accessible.path_coords) ? routeData.accessible.path_coords : [];

    const isFastestActive = (currentSpeedMode === "fastest");

    if (fastPath.length > 0) {
        cityRoutePolylines.fastest = L.polyline(fastPath, {
            color: "#0284c7",
            weight: isFastestActive ? 7 : 4,
            opacity: isFastestActive ? 0.95 : 0.45,
            dashArray: isFastestActive ? null : "6, 6"
        }).addTo(cityMapInstance);
        cityRoutePolylines.fastest.bindPopup(`<strong>⚡ Fastest Route</strong><br>${routeData.fastest.estimated_time} (${routeData.fastest.total_distance}m)`);
    }

    if (accPath.length > 0) {
        cityRoutePolylines.accessible = L.polyline(accPath, {
            color: "#16a34a",
            weight: !isFastestActive ? 7 : 4,
            opacity: !isFastestActive ? 0.95 : 0.45,
            dashArray: !isFastestActive ? null : "4, 6"
        }).addTo(cityMapInstance);
        cityRoutePolylines.accessible.bindPopup(`<strong>🛡️ Step-Free Accessible Route</strong><br>${routeData.accessible.estimated_time} (${routeData.accessible.total_distance}m)`);
    }

    const activePath = isFastestActive ? fastPath : accPath;
    if (activePath.length > 0) {
        cityMapInstance.fitBounds(L.polyline(activePath).getBounds(), { padding: [50, 50] });
    }
}

function selectRegionalDestination(name) {
    const destSelect = document.getElementById("destination");
    if (destSelect) {
        destSelect.value = name;
        findRoute();
    }
}

async function findRoute() {
    const current = document.getElementById("currentLocation").value;
    const destination = document.getElementById("destination").value;
    const mobility = document.getElementById("mobilityMode").value;
    const avoidStairs = document.getElementById("avoidStairs").checked;

    const summaryEl = document.getElementById("routeSummaryText");
    const metricsEl = document.getElementById("routeMetrics");
    const speakBtn = document.getElementById("btnSpeakRoute");

    summaryEl.textContent = "Computing optimal faster & step-free routes...";

    try {
        const response = await fetch(`${API_BASE}/route`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                current: current,
                destination: destination,
                mobility: mobility,
                avoid_stairs: avoidStairs
            })
        });

        const data = await response.json();
        if (data.success) {
            currentRouteData = data;

            // Update Faster vs. Accessible comparison badges
            const fastBadge = document.getElementById("fastestTimeBadge");
            const accBadge = document.getElementById("accessibleTimeBadge");
            const compText = document.getElementById("speedComparisonText");

            if (data.comparison) {
                if (fastBadge) fastBadge.textContent = data.comparison.fastest_time || "--";
                if (accBadge) accBadge.textContent = data.comparison.accessible_time || "--";
                if (compText) compText.textContent = data.comparison.summary;
            }

            if (metricsEl) metricsEl.style.display = "flex";
            if (speakBtn) speakBtn.style.display = "inline-flex";

            // Switch to City Map if regional destination, else Campus Map
            if (data.map_type === "city" || data.is_regional) {
                setMapMode("city");
            } else {
                setMapMode("campus");
                // Upper floor handling
                if (data.locations && data.locations[destination]) {
                    const destFloor = data.locations[destination].floor;
                    if (destFloor > 0) switchFloorView(destFloor, false);
                    else if (data.locations[current] && data.locations[current].floor > 0) switchFloorView(data.locations[current].floor, false);
                    else switchFloorView(0, false);
                }
            }

            applyActiveRouteSpeedView();
            playSound("success");
            speakText(data.route);
        }
    } catch (err) {
        console.error("Navigation error:", err);
    }
}

function renderRouteOnMap(pathCoords, currentLoc, destLoc) {
    const routePath = document.getElementById("activeRoutePath");
    const startPin = document.getElementById("startPin");
    const destPin = document.getElementById("destPin");
    const waypointContainer = document.getElementById("waypointMarkers");

    if (!routePath) return;

    // Reset waypoint markers container
    if (waypointContainer) waypointContainer.innerHTML = "";

    // Clear previous node highlight styles
    document.querySelectorAll(".map-node").forEach(node => {
        node.classList.remove("start-node-active", "dest-node-active", "path-node-active");
    });

    if (!pathCoords || pathCoords.length < 2) {
        routePath.setAttribute("d", "");
        if (pathCoords && pathCoords.length === 1 && startPin) {
            const pt = pathCoords[0];
            startPin.setAttribute("cx", pt[0]);
            startPin.setAttribute("cy", pt[1]);
            startPin.style.display = "block";
            if (destPin) destPin.style.display = "none";
        }
        return;
    }

    const d = pathCoords.map((pt, i) => `${i === 0 ? "M" : "L"} ${pt[0]} ${pt[1]}`).join(" ");
    routePath.setAttribute("d", d);

    const startPt = pathCoords[0];
    if (startPin) {
        startPin.setAttribute("cx", startPt[0]);
        startPin.setAttribute("cy", startPt[1]);
        startPin.style.display = "block";
    }

    const endPt = pathCoords[pathCoords.length - 1];
    if (destPin) {
        destPin.setAttribute("cx", endPt[0]);
        destPin.setAttribute("cy", endPt[1]);
        destPin.style.display = "block";
    }

    // Draw glowing waypoint circles on all intermediate turning points
    if (waypointContainer && pathCoords.length > 2) {
        for (let i = 1; i < pathCoords.length - 1; i++) {
            const wpt = pathCoords[i];
            const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            circle.setAttribute("cx", wpt[0]);
            circle.setAttribute("cy", wpt[1]);
            circle.setAttribute("r", "7");
            circle.setAttribute("fill", "#06b6d4");
            circle.setAttribute("stroke", "#ffffff");
            circle.setAttribute("stroke-width", "2.5");
            circle.classList.add("waypoint-dot");
            waypointContainer.appendChild(circle);
        }
    }

    // Highlight start and destination SVG nodes
    const startNodeEl = document.querySelector(`.map-node[data-name="${currentLoc}"]`);
    if (startNodeEl) startNodeEl.classList.add("start-node-active");

    const destNodeEl = document.querySelector(`.map-node[data-name="${destLoc}"]`);
    if (destNodeEl) destNodeEl.classList.add("dest-node-active");
}

function selectMapNode(buildingName) {
    const currSelect = document.getElementById("currentLocation");
    const destSelect = document.getElementById("destination");
    if (!currSelect || !destSelect) return;

    if (currentMapClickMode === "start") {
        currSelect.value = buildingName;
        // Auto-switch mode to destination for effortless two-click route planning!
        setMapClickMode("dest");
    } else {
        destSelect.value = buildingName;
    }

    findRoute();
}

function speakCurrentRoute() {
    if (currentRouteData && currentRouteData.route) {
        speakText(currentRouteData.route);
    }
}

function startLiveNavigation() {
    if (!currentRouteData || !currentRouteData.path || currentRouteData.path.length < 2) {
        findRoute();
        setTimeout(startLiveNavigation, 800);
        return;
    }

    stopLiveNavigation();

    const liveNavStatus = document.getElementById("liveNavStatus");
    const liveStepInstruction = document.getElementById("liveStepInstruction");
    const walker = document.getElementById("walkerMarker");

    if (liveNavStatus) liveNavStatus.style.display = "block";

    liveNavStepIndex = 0;
    const pathCoords = currentRouteData.path;
    const steps = currentRouteData.steps;

    if (walker) {
        walker.setAttribute("cx", pathCoords[0][0]);
        walker.setAttribute("cy", pathCoords[0][1]);
        walker.style.display = "block";
    }

    const announceStep = () => {
        if (liveNavStepIndex < pathCoords.length) {
            const pt = pathCoords[liveNavStepIndex];
            if (walker) {
                walker.setAttribute("cx", pt[0]);
                walker.setAttribute("cy", pt[1]);
            }

            document.querySelectorAll(".step-item").forEach(el => el.classList.remove("active-step"));
            const currentStepEl = document.getElementById(`stepItem-${liveNavStepIndex}`);
            if (currentStepEl) currentStepEl.classList.add("active-step");

            const instruction = steps[liveNavStepIndex] || `Proceeding along accessible path.`;
            if (liveStepInstruction) {
                liveStepInstruction.innerHTML = `<strong>Step ${liveNavStepIndex + 1} of ${pathCoords.length}:</strong> ${instruction}`;
            }

            playSound("ping");
            speakText(instruction);
            liveNavStepIndex++;
        } else {
            stopLiveNavigation();
            if (liveStepInstruction) {
                liveStepInstruction.innerHTML = `<strong>Destination Reached!</strong> You have arrived at ${currentRouteData.destination}.`;
            }
            playSound("success");
            speakText(`You have arrived safely at ${currentRouteData.destination}.`);
        }
    };

    announceStep();
    liveNavInterval = setInterval(announceStep, 4500);
}

function stopLiveNavigation() {
    if (liveNavInterval) {
        clearInterval(liveNavInterval);
        liveNavInterval = null;
    }
    const walker = document.getElementById("walkerMarker");
    if (walker) walker.style.display = "none";
    const liveNavStatus = document.getElementById("liveNavStatus");
    if (liveNavStatus) liveNavStatus.style.display = "none";
    document.querySelectorAll(".step-item").forEach(el => el.classList.remove("active-step"));
}


// ==========================================
// GEOLOCATION & EMERGENCY WHATSAPP SOS
// ==========================================

let userGPS = null;

function initGeolocation() {
    if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                userGPS = { lat: pos.coords.latitude.toFixed(5), lng: pos.coords.longitude.toFixed(5) };
                updateGPSDisplay();
            },
            (err) => {
                userGPS = { lat: "28.6139", lng: "77.2090" };
                updateGPSDisplay();
            },
            { timeout: 8000 }
        );
    }
}

function updateGPSDisplay() {
    const text = document.getElementById("gpsCoordText");
    const link = document.getElementById("whatsappSosLink");
    if (!userGPS) return;

    if (text) text.textContent = `Live GPS: ${userGPS.lat}° N, ${userGPS.lng}° E (Campus Active)`;

    if (link) {
        const msg = encodeURIComponent(
            `EMERGENCY SOS: I need immediate accessible escort/assistance on campus. My current GPS location: https://maps.google.com/?q=${userGPS.lat},${userGPS.lng}`
        );
        link.href = `https://api.whatsapp.com/send?text=${msg}`;
    }
}

async function triggerEmergencyAlert() {
    const emergencyMsg = document.getElementById("emergencyMessage");
    const name = document.getElementById("userName").value.trim() || "Sahayak User";
    const location = document.getElementById("currentLocation").value || "Campus Quadrangle";

    playSound("hazard");
    emergencyMsg.innerHTML = "Dispatching urgent security escort...";

    try {
        const res = await fetch(`${API_BASE}/emergency`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, location, gps: userGPS, type: "Urgent Campus Escort" })
        });

        const data = await res.json();
        if (data.success) {
            emergencyMsg.innerHTML = `
                <div style="background:#fef2f2; border:1px solid #f87171; padding:12px; border-radius:8px; margin-top:10px;">
                    <strong>Alert Dispatched! [${data.alert_id}]</strong><br>
                    <span>${data.message}</span>
                </div>
            `;
            speakText("Emergency alert dispatched. Campus security quick escort has been notified.");
        }
    } catch (e) {
        emergencyMsg.innerText = "Assistance logged. Please call Campus Security directly at 1800-SAHAYAK.";
    }
}


// ==========================================
// PROFILE MANAGEMENT
// ==========================================

function saveProfile() {
    const name = document.getElementById("userName").value.trim();
    const language = document.getElementById("language").value;
    const mobility = document.getElementById("profileMobility").value;
    const voiceGuidance = document.getElementById("voiceGuidance").checked;
    const obstacleAudioAlerts = document.getElementById("obstacleAudioAlerts").checked;
    const soundEffects = document.getElementById("soundEffectsToggle").checked;

    const profile = { name, language, mobility, voiceGuidance, obstacleAudioAlerts, soundEffects };
    localStorage.setItem("sahayakProfile", JSON.stringify(profile));

    const msg = document.getElementById("profileMessage");
    if (msg) {
        msg.textContent = "Accessibility preferences saved successfully!";
        setTimeout(() => { msg.textContent = ""; }, 3000);
    }

    playSound("success");
    speakText("Accessibility preferences updated.");
}

function loadProfile() {
    const saved = localStorage.getItem("sahayakProfile");
    if (!saved) return;

    try {
        const profile = JSON.parse(saved);
        if (profile.name) document.getElementById("userName").value = profile.name;
        if (profile.language) document.getElementById("language").value = profile.language;
        if (profile.mobility) {
            document.getElementById("profileMobility").value = profile.mobility;
            const mobSelect = document.getElementById("mobilityMode");
            if (mobSelect) mobSelect.value = profile.mobility;
        }
        if (profile.voiceGuidance !== undefined) {
            document.getElementById("voiceGuidance").checked = profile.voiceGuidance;
        }
        if (profile.obstacleAudioAlerts !== undefined) {
            document.getElementById("obstacleAudioAlerts").checked = profile.obstacleAudioAlerts;
        }
        if (profile.soundEffects !== undefined) {
            soundFXEnabled = profile.soundEffects;
            const fxToggle = document.getElementById("soundEffectsToggle");
            if (fxToggle) fxToggle.checked = soundFXEnabled;
            const soundIcon = document.getElementById("soundIcon");
            if (soundIcon) soundIcon.className = soundFXEnabled ? "fa-solid fa-volume-high" : "fa-solid fa-volume-xmark";
        }
    } catch (e) {
        console.error("Error loading profile:", e);
    }
}

function syncMobilityProfile() {
    const val = document.getElementById("profileMobility").value;
    const navMob = document.getElementById("mobilityMode");
    if (navMob) {
        navMob.value = val;
        findRoute();
    }
}

function onLanguageChange() {
    const lang = document.getElementById("language").value;
    const targetLang = (lang === "Hindi") ? "hi" : "en";
    setChatLanguage(targetLang, true);
}

function openHelp() {
    const modal = document.getElementById("helpModal");
    if (modal) modal.style.display = "flex";
    initGeolocation();
}

function closeHelp() {
    const modal = document.getElementById("helpModal");
    if (modal) modal.style.display = "none";
}

function openKeyboardHelp() {
    const modal = document.getElementById("keyboardHelpModal");
    if (modal) modal.style.display = "flex";
}

function closeKeyboardHelp() {
    const modal = document.getElementById("keyboardHelpModal");
    if (modal) modal.style.display = "none";
}

function openAssistant(type) {
    scrollAssistant();

    if (type === "vision") {
        setTimeout(startCamera, 600);
    } else if (type === "medicine") {
        setTimeout(() => {
            startCamera();
            addAIMessage("Hold a medicine strip or bottle within the reticle and click 'Medicine'.");
        }, 600);
    } else if (type === "currency") {
        setTimeout(() => {
            startCamera();
            addAIMessage("Hold an Indian banknote or object within the reticle and click 'Currency'.");
        }, 600);
    } else if (type === "reader") {
        setTimeout(() => {
            addAIMessage("Smart Reader ready. Use 'Scan Doc' with camera or 'Upload' to select an image.");
        }, 600);
    }
}

// ==========================================
// OPEN COMPASS MODAL
// ==========================================

function openCompassModal() {
    scrollToNavigation();
    setTimeout(() => {
        announceCompassBearing();
    }, 400);
}


// ==========================================
// 3D SPATIAL AUDIO TOGGLE
// ==========================================

let spatialAudioEnabled = true;

function toggleSpatialAudio() {
    spatialAudioEnabled = !spatialAudioEnabled;
    const btn = document.getElementById("spatialAudioToggle");
    const textEl = document.getElementById("spatialAudioText");
    const profileToggle = document.getElementById("spatialAudioProfileToggle");

    if (btn) btn.classList.toggle("active", spatialAudioEnabled);
    if (textEl) textEl.textContent = spatialAudioEnabled ? "3D Audio" : "Audio Off";
    if (profileToggle) profileToggle.checked = spatialAudioEnabled;

    const msg = spatialAudioEnabled
        ? "3D binaural spatial audio enabled. Obstacle alerts will pan left and right."
        : "Spatial audio disabled. Standard mono alerts active.";
    speakText(msg);
    if (spatialAudioEnabled) playSound("ping");
}

function toggleSpatialAudioFromProfile(enabled) {
    spatialAudioEnabled = enabled;
    const btn = document.getElementById("spatialAudioToggle");
    const textEl = document.getElementById("spatialAudioText");
    if (btn) btn.classList.toggle("active", spatialAudioEnabled);
    if (textEl) textEl.textContent = spatialAudioEnabled ? "3D Audio" : "Audio Off";
}


// ==========================================
// FALL & IMPACT DETECTION
// ==========================================

let fallDetectionActive = true;
let fallCountdownTimer = null;
let fallCountdownSeconds = 15;
const FALL_MOTION_THRESHOLD = 30;

function toggleFallDetection(enabled) {
    fallDetectionActive = enabled;
    if (enabled && window.DeviceMotionEvent) {
        window.addEventListener("devicemotion", handleDeviceMotion);
    } else {
        window.removeEventListener("devicemotion", handleDeviceMotion);
    }
}

function handleDeviceMotion(event) {
    if (!fallDetectionActive) return;
    const acc = event.accelerationIncludingGravity;
    if (!acc) return;
    const magnitude = Math.sqrt(
        (acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2
    );
    if (magnitude > FALL_MOTION_THRESHOLD) {
        triggerFallAlert();
    }
}

function triggerFallAlert() {
    const modal = document.getElementById("fallDetectionModal");
    if (!modal || modal.style.display === "flex") return;

    modal.style.display = "flex";
    playSound("hazard");
    speakText("Sudden impact detected. If you are safe, press Cancel. Emergency SOS will be sent in 15 seconds.");

    fallCountdownSeconds = 15;
    const countdownEl = document.getElementById("fallCountdownSecs");
    if (countdownEl) countdownEl.textContent = fallCountdownSeconds;

    fallCountdownTimer = setInterval(() => {
        fallCountdownSeconds--;
        if (countdownEl) countdownEl.textContent = fallCountdownSeconds;
        if (fallCountdownSeconds <= 0) {
            clearInterval(fallCountdownTimer);
            confirmFallEmergency();
        }
    }, 1000);
}

function cancelFallAlert() {
    if (fallCountdownTimer) { clearInterval(fallCountdownTimer); fallCountdownTimer = null; }
    const modal = document.getElementById("fallDetectionModal");
    if (modal) modal.style.display = "none";
    playSound("success");
    speakText("Fall alert cancelled. You are marked as safe.");
}

function confirmFallEmergency() {
    if (fallCountdownTimer) { clearInterval(fallCountdownTimer); fallCountdownTimer = null; }
    const modal = document.getElementById("fallDetectionModal");
    if (modal) modal.style.display = "none";
    openHelp();
    triggerEmergencyAlert();
    speakText("Emergency SOS dispatched. Campus security has been alerted to your location.");
}

// Initialize fall detection on page load
window.addEventListener("DOMContentLoaded", () => {
    const toggle = document.getElementById("fallDetectionToggle");
    if (toggle && toggle.checked && window.DeviceMotionEvent) {
        window.addEventListener("devicemotion", handleDeviceMotion);
    }
});


// ==========================================
// BRAILLE TRANSLATOR MODAL
// ==========================================

let currentBrailleResult = null;

function openBrailleModal() {
    const modal = document.getElementById("brailleModal");
    if (modal) modal.style.display = "flex";
    const input = document.getElementById("brailleInputText");
    if (input) setTimeout(() => input.focus(), 200);
}

function closeBrailleModal() {
    const modal = document.getElementById("brailleModal");
    if (modal) modal.style.display = "none";
}

async function translateToBraille(text) {
    if (!text || text.trim().length === 0) {
        const display = document.getElementById("brailleUnicodeDisplay");
        const cells = document.getElementById("brailleCellsContainer");
        if (display) display.innerHTML = '<span class="braille-placeholder">Type above to display Braille Unicode dots...</span>';
        if (cells) cells.innerHTML = "";
        currentBrailleResult = null;
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/braille-translate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text })
        });

        const data = await res.json();
        if (data.success) {
            currentBrailleResult = data;

            const display = document.getElementById("brailleUnicodeDisplay");
            if (display) {
                display.innerHTML = `<span class="braille-unicode-text" style="font-size:2rem; letter-spacing:4px;">${data.braille}</span>`;
            }

            const cellsContainer = document.getElementById("brailleCellsContainer");
            if (cellsContainer && data.cells) {
                cellsContainer.innerHTML = data.cells
                    .filter(cell => !cell.control)
                    .map(cell => `
                        <div class="braille-cell" title="${cell.char} → dots [${cell.dots.join(",")}]">
                            <div class="braille-dots" style="display:grid; grid-template-columns:1fr 1fr; gap:4px; margin-bottom:4px;">
                                ${[1,2,3,4,5,6].map(dot => `
                                    <div style="width:10px; height:10px; border-radius:50%;
                                         background:${cell.dots.includes(dot) ? '#635bff' : '#e2e8f0'};
                                         border:1px solid #94a3b8;"></div>
                                `).join("")}
                            </div>
                            <span style="font-size:11px; font-weight:600; color:#334155;">${cell.char === " " ? "⎵" : cell.char}</span>
                        </div>
                    `).join("");
            }
        }
    } catch (e) {
        console.error("Braille translation error:", e);
    }
}

function copyBrailleUnicode() {
    if (!currentBrailleResult || !currentBrailleResult.braille) {
        alert("No Braille text to copy. Please type something first.");
        return;
    }
    navigator.clipboard.writeText(currentBrailleResult.braille)
        .then(() => { playSound("success"); alert("Braille Unicode copied to clipboard!"); })
        .catch(() => alert("Could not copy to clipboard."));
}

function speakBrailleDescription() {
    if (!currentBrailleResult || !currentBrailleResult.cells) {
        speakText("No Braille text to describe. Please type something first.");
        return;
    }
    const chars = currentBrailleResult.cells
        .filter(c => !c.control)
        .map(c => {
            if (c.char === " ") return "space";
            const dots = c.dots.length > 0 ? `dots ${c.dots.join(", ")}` : "no dots";
            return `${c.char}: ${dots}`;
        })
        .join(". ");
    const description = `Braille description: ${chars}`;
    speakText(description);
    addAIMessage(`<strong>Braille Cell Dots:</strong><br>${description}`);
}

function pasteFromLastOCR() {
    if (!currentExtractedText) {
        alert("No scanned document text available. Please scan a document first.");
        return;
    }
    const input = document.getElementById("brailleInputText");
    if (input) {
        input.value = currentExtractedText.substring(0, 200);
        translateToBraille(input.value);
    }
}


// ==========================================
// FLOOR VIEW SWITCHER (SVG MAP)
// ==========================================

const FLOOR_NODES_MAP = {
    0: ["Main Gate", "Administration Block", "Junction A", "Junction B", "CSE Department", "CSE Lab", "Central Garden", "Library", "Cafeteria", "Auditorium"],
    1: ["Dean Academic Office", "CSE AI Research Lab", "Digital Library & Braille Center"],
    2: ["CSE Seminar Hall"]
};

function switchFloorView(floor, announce = true) {
    document.querySelectorAll(".floor-btn").forEach(btn => btn.classList.remove("active"));
    const activeBtn = document.getElementById(`btnFloor${floor}`);
    if (activeBtn) activeBtn.classList.add("active");

    const floorNodes = FLOOR_NODES_MAP[floor] || [];

    // Toggle Upper Floor specific node elements
    document.querySelectorAll(".upper-floor-node").forEach(node => {
        const nodeFloor = parseInt(node.getAttribute("data-floor") || "0");
        if (nodeFloor === floor) {
            node.style.display = "block";
            node.style.opacity = "1";
            node.style.pointerEvents = "auto";
        } else {
            node.style.display = "none";
        }
    });

    // Handle Ground floor landmark nodes
    document.querySelectorAll(".map-node:not(.upper-floor-node)").forEach(node => {
        if (floor === 0) {
            node.style.opacity = "1";
            node.style.pointerEvents = "auto";
        } else {
            // Keep subtle reference background for spatial orientation
            node.style.opacity = "0.18";
            node.style.pointerEvents = "none";
        }
    });

    // Toggle skywalk bridge on Level 1
    const skywalk = document.getElementById("skywalkBridgePath");
    if (skywalk) {
        skywalk.style.display = floor === 1 ? "block" : "none";
    }

    // Dim walkways on upper floors
    document.querySelectorAll("#campusSvg > path").forEach(path => {
        if (path.id === "activeRoutePath" || path.id === "skywalkBridgePath") return;
        path.style.opacity = floor === 0 ? "1" : "0.2";
    });

    if (announce) {
        const floorLabel = floor === 0 ? "Ground Floor" : `Level ${floor}`;
        const nodeList = floorNodes.length > 0 ? floorNodes.join(", ") : "All campus walkways";
        addAIMessage(`<strong>Floor View: ${floorLabel}</strong><br>Accessible locations: ${nodeList}`);
        speakText(`Showing ${floorLabel}. ${floorNodes.length} accessible locations on this level.`);
    }
}


// ==========================================
// SURROUNDINGS INSPECTION
// ==========================================

let currentSurroundingsResult = null;

async function inspectSurroundings() {
    if (!cameraStream) {
        await startCamera();
        if (!cameraStream) return;
    }

    triggerLaserScanner(2000);
    addAIMessage("Inspecting ambient lighting, walking surface, and corridor ahead...");

    const blob = await getCanvasBlobFromVideo();
    if (!blob) return;

    const formData = new FormData();
    formData.append("file", blob, "surroundings.jpg");

    try {
        const response = await fetch(`${API_BASE}/surroundings-summary`, {
            method: "POST",
            body: formData
        });

        const data = await response.json();
        if (data.success) {
            currentSurroundingsResult = data;
            displaySurroundingsResult(data);
            playSound("success");
            speakText(data.summary);
            addAIMessage(`<strong>Surroundings Report:</strong><br>${data.summary}`);
        } else {
            addAIMessage("Could not inspect surroundings. Please ensure the camera is active.");
        }
    } catch (e) {
        console.error("Surroundings inspection error:", e);
        addAIMessage("Surroundings inspection failed. Check camera connection.");
    }
}

function displaySurroundingsResult(data) {
    const card = document.getElementById("surroundingsCard");
    const lightEl = document.getElementById("surroundingsLight");
    const surfaceEl = document.getElementById("surroundingsSurface");
    const passageEl = document.getElementById("surroundingsPassage");
    const adviceEl = document.getElementById("surroundingsAdvice");

    if (!card) return;

    if (lightEl && data.lighting) {
        lightEl.textContent = `${data.lighting.desc} (${data.lighting.lux} Lux)`;
    }
    if (surfaceEl && data.surface) {
        surfaceEl.textContent = data.surface.type;
    }
    if (passageEl && data.passage) {
        passageEl.textContent = data.passage.status;
    }
    if (adviceEl && data.lighting && data.surface && data.passage) {
        adviceEl.innerHTML = [
            `💡 ${data.lighting.advice}`,
            `👣 ${data.surface.safety}`,
            `🚪 ${data.passage.advice}`
        ].map(p => `<div style="margin:4px 0; font-size:13px;">${p}</div>`).join("");
    }

    card.style.display = "block";
    card.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function speakSurroundingsResult() {
    if (currentSurroundingsResult && currentSurroundingsResult.summary) {
        speakText(currentSurroundingsResult.summary);
    }
}

function closeSurroundingsCard() {
    const card = document.getElementById("surroundingsCard");
    if (card) card.style.display = "none";
}


// Global Keyboard Accessibility Shortcuts (Alt+Key)
window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") {
        if (e.key === "Enter" && e.target.id === "questionInput") {
            sendQuestion();
        }
        return;
    }

    if (e.key === "Escape") {
        stopCurrentSpeech();
        closeHelp();
        closeKeyboardHelp();
        closeBrailleModal();
        closeFacilitiesModal();
    }

    if (e.altKey) {
        switch (e.key.toLowerCase()) {
            case "v":
                e.preventDefault();
                startVoice();
                break;
            case "s":
                e.preventDefault();
                stopCurrentSpeech();
                playSound("click");
                break;
            case "c":
                e.preventDefault();
                startCamera();
                break;
            case "m":
                e.preventDefault();
                scanMedicine();
                break;
            case "d":
                e.preventDefault();
                captureForDocument();
                break;
            case "n":
                e.preventDefault();
                scrollToNavigation();
                findRoute();
                break;
            case "b":
                e.preventDefault();
                openBrailleModal();
                break;
            case "h":
                e.preventDefault();
                openHelp();
                break;
            case "p":
                e.preventDefault();
                scrollToDocs();
                break;
        }
    }
});


// ==========================================
// PROJECT DOCUMENTATION SYSTEM
// ==========================================

let projectDocMarkdown = "";

function switchDocTab(tabName) {
    // Update Tab Buttons
    const tabButtons = document.querySelectorAll(".doc-tab-btn");
    tabButtons.forEach(btn => {
        btn.classList.remove("active");
        btn.setAttribute("aria-selected", "false");
    });

    const activeBtn = document.getElementById(`tab-btn-${tabName}`);
    if (activeBtn) {
        activeBtn.classList.add("active");
        activeBtn.setAttribute("aria-selected", "true");
    }

    // Update Tab Panes
    const panes = document.querySelectorAll(".doc-pane");
    panes.forEach(pane => pane.classList.remove("active"));

    const activePane = document.getElementById(`pane-${tabName}`);
    if (activePane) {
        activePane.classList.add("active");
    }

    // If switching to README tab and not loaded yet, fetch it
    if (tabName === "readme" && !projectDocMarkdown) {
        loadDocumentationFromApi();
    }

    // Audio cue feedback
    if (typeof playTone === "function") {
        try {
            playTone(520, 0.05, "sine");
        } catch (e) {}
    }
}

async function loadDocumentationFromApi() {
    const container = document.getElementById("rawMarkdownContent");
    try {
        const res = await fetch(`${API_BASE}/api/documentation`);
        if (res.ok) {
            const data = await res.json();
            if (data.success && data.markdown) {
                projectDocMarkdown = data.markdown;
                if (container) container.textContent = projectDocMarkdown;
                return;
            }
        }
    } catch (err) {
        console.warn("Doc fetch notice:", err);
    }

    // Built-in comprehensive fallback if backend endpoint is unreachable
    if (!projectDocMarkdown) {
        projectDocMarkdown = `# 🤝 Sahayak AI - Next-Generation Multi-Modal Assistive Platform

> **Empowering complete academic and daily-living independence for individuals with visual, mobility, and cognitive impairments through real-time multi-modal artificial intelligence.**

---

## 🌟 Executive Overview
Sahayak AI is an end-to-end, multi-modal assistive ecosystem designed to dismantle physical and informational barriers across university campuses and surrounding urban environments. The platform integrates:
1. AI Vision & Spatial Obstacle HUD (TensorFlow.js COCO-SSD)
2. Clinical Medicine & Expiry Date Inspector (OCR & Neural Regex)
3. Familiar Faces Memory System (Local face registration)
4. Dual-Mode Accessible Navigation (Campus Dijkstra + Regional Leaflet Transit)
5. Universal Conversational AI (Bilingual EN & हिन्दी with session coreference)
6. Classroom Speech Transcriber & Auto-Study Notes
7. Accessibility Toolset (Braille conversion, fall detection SOS, tactile pavement inspector)

---

## 🏗️ System Architecture
- Client Edge Tier: HTML5, CSS3, Vanilla JS, WebGL TF.js, Web Speech API, Web Audio API
- Backend Engine Tier: FastAPI, Python 3.10+, Uvicorn, Dijkstra Router, Tesseract OCR
- Real-time APIs: /ask, /route, /set-language, /emergency, /scan-medicine, /campus-facilities

---

## ⌨️ Global Keyboard Accessibility Shortcuts
- Alt + V: Toggle Voice Assistant (Microphone)
- Alt + S: Stop / Mute Active Speech
- Alt + M: Open Medicine Scanner
- Alt + C: Toggle High-Contrast View
- Alt + N: Launch Accessible Navigation
- Alt + B: Open Braille Translator
- Alt + H: Quick Accessibility Help Modal
- Esc: Close active modal dialog

For complete specifications, visit the REST API Specification and Architecture tabs in Sahayak AI.`;
        if (container) container.textContent = projectDocMarkdown;
    }
}

function copyDocumentation() {
    const textToCopy = projectDocMarkdown || (document.getElementById("rawMarkdownContent") ? document.getElementById("rawMarkdownContent").textContent : "");
    if (!textToCopy) {
        loadDocumentationFromApi().then(() => copyDocumentation());
        return;
    }

    navigator.clipboard.writeText(textToCopy).then(() => {
        const copyBtn = document.getElementById("copyDocsBtn");
        if (copyBtn) {
            const originalHTML = copyBtn.innerHTML;
            copyBtn.innerHTML = `<i class="fa-solid fa-check"></i> Copied!`;
            copyBtn.style.background = "#10b981";
            copyBtn.style.color = "#ffffff";
            setTimeout(() => {
                copyBtn.innerHTML = originalHTML;
                copyBtn.style.background = "";
                copyBtn.style.color = "";
            }, 2500);
        }
        if (typeof showToast === "function") {
            showToast("Complete Project Documentation copied to clipboard!", "success");
        } else if (typeof announceToScreenReader === "function") {
            announceToScreenReader("Project documentation copied to clipboard.");
        }
    }).catch(err => {
        console.error("Clipboard copy failed:", err);
    });
}

function downloadDocumentation() {
    const textToDownload = projectDocMarkdown || (document.getElementById("rawMarkdownContent") ? document.getElementById("rawMarkdownContent").textContent : "");
    const blob = new Blob([textToDownload || "Sahayak AI Documentation"], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sahayak-ai-documentation.md";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    if (typeof showToast === "function") {
        showToast("Downloaded sahayak-ai-documentation.md", "success");
    }
}

function copySnippet(elementId) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const text = el.innerText || el.textContent;
    navigator.clipboard.writeText(text).then(() => {
        if (typeof showToast === "function") {
            showToast("Snippet copied to clipboard!", "info");
        }
    });
}

function openDocsPage() {
    window.open("/docs.html", "_blank");
    if (typeof announceToScreenReader === "function") {
        announceToScreenReader("Opening Project Documentation in a new page.");
    }
}

function scrollToDocs() {
    openDocsPage();
}

// Auto-load docs markdown on startup
document.addEventListener("DOMContentLoaded", () => {
    loadDocumentationFromApi();
});