# 🤝 Sahayak AI - Next-Generation Multi-Modal Assistive Platform

> **Empowering complete academic and daily-living independence for individuals with visual, mobility, and cognitive impairments through real-time multi-modal artificial intelligence.**

---

## 🌟 Executive Overview

**Sahayak AI** is an end-to-end, multi-modal assistive ecosystem designed to dismantle physical and informational barriers across university campuses and surrounding urban environments. The platform integrates:

1. **AI Vision & Spatial Obstacle HUD**: Real-time obstacle classification, distance estimation, and 3D binaural directional audio cueing.
2. **Clinical Medicine & Expiry Date Inspector**: High-speed OCR and neural date parsing that extracts drug names, dosages, and active chemical compositions, providing instant voice expiry alerts.
3. **Familiar Faces Memory System**: Visual face embedding database with instant spoken announcements when friends or professors approach.
4. **Dual-Mode Accessible Navigation**:
   - **Campus Blueprint Engine**: Multi-floor indoor/outdoor step-free pathfinding with Dijkstra graph optimization.
   - **Wider City & Regional Transit Map**: Interactive OpenStreetMap (Leaflet.js) routing between campus gates and key city transit hubs (Metro, hospitals, bus feeder terminals, and 24x7 pharmacies).
   - **Speed vs. Accessibility Comparison**: Computes **⚡ Fastest Route** vs. **🛡️ Step-Free / Slower (100% Ramp & Elevator Assured)** routes with comparative travel metrics.
5. **Universal Conversational AI (Bilingual EN & हिन्दी)**:
   - Resilient multi-turn conversational memory with pronoun and follow-up coreference resolution.
   - Integrated safe math evaluator, real-time date/clock, and live Wikipedia REST API search.
   - 100% natural, fluent Hindi text generation and authentic Indian Hindi Text-to-Speech (`hi-IN`) synthesis.
6. **Classroom Speech Transcriber & Auto-Study Notes**: Real-time classroom lecture speech captioning with high-contrast subtitles and automated revision notes generation.
7. **Assistive Utility Toolkit**: Grade-1 & Grade-2 Braille encoder/decoder, currency & color identifier, surface safety & tactile pavement inspector, and fall detection with automated SOS dispatch.

---

## 🏗️ System Architecture

```
                          ┌──────────────────────────────────────┐
                          │         Browser Client (UI/HUD)       │
                          │   HTML5 • Vanilla CSS3 • Vanilla JS   │
                          └──────────────────┬───────────────────┘
                                             │
                       HTTP / JSON REST & Web Speech / Canvas Stream
                                             │
                                             ▼
                          ┌──────────────────────────────────────┐
                          │       FastAPI Core Backend Engine     │
                          │        (Uvicorn Async Web Server)     │
                          └──────┬───────────┬────────────┬──────┘
                                 │           │            │
       ┌─────────────────────────┴─┐         │            └─────────────────────────┐
       ▼                           ▼         ▼                                      ▼
┌──────────────────┐    ┌──────────────────┐ ┌──────────────────┐        ┌──────────────────┐
│   Conversational │    │ Multi-Modal OCR  │ │ Dijkstra Routing │        │ Leaflet Regional │
│   & Memory Core  │    │ & Vision Pipeline│ │ Engine (Campus)  │        │ Transit Mapping  │
│  - Session State │    │ - Medicine OCR   │ │ - Floor 0, 1, 2  │        │ - OpenStreetMap  │
│  - Coreference   │    │ - Expiry Parsing │ │ - Gentle Ramps   │        │ - Metro Stations │
│  - Free Google   │    │ - Currency/Color │ │ - Tactile Pavers │        │ - Trauma Hubs    │
│    Translate API │    │ - Face Matching  │ │ - Elevators Only │        │ - Speed Metrics  │
│  - Wikipedia REST│    │ - Scene Analysis │ │ - Dual Speed Calc│        │ - Dual Polyline  │
└──────────────────┘    └──────────────────┘ └──────────────────┘        └──────────────────┘
```

---

## 🚀 Key Modules & Capabilities

### 1. 👁️ Precision Camera HUD & Live Obstacle Collision Avoidance
- **Client-Side TensorFlow.js COCO-SSD**: Processes camera frames locally at 30+ FPS without transmitting video to the cloud, guaranteeing user privacy.
- **Dynamic Proximity Zones**:
  - `🟢 Clear (Safe)`: Path ahead is unobstructed (> 2.5 meters).
  - `🟡 Caution`: Objects detected within 1.5 - 2.5 meters; subtle chime triggered.
  - `🔴 Danger / Collision Alert`: Objects within 1.5 meters; immediate spoken warning and optional device vibration.
- **Directional Audio Panning**: Spatial sound cues notify whether an obstacle is approaching from the left, center, or right.

### 2. 💊 Medicine & Expiry Date Verification
- Extracts pharmaceutical brand names and generic compounds (e.g., *Paracetamol*, *Crocin*, *Amoxicillin*).
- Regex-driven expiry date parser detects date formats (`MM/YY`, `EXP: DD-MM-YYYY`, `Best Before: MM/YYYY`).
- Alerts users immediately with an audible warning chime if the medication is expired.

### 3. 🗺️ Dual-Mode Campus & City Transit Navigation
- **Campus Blueprint**: Vector SVG schematic across Ground Floor (0), First Floor (1), and Second Floor (2).
- **Wider Regional City Transit**: Interactive Leaflet map featuring 7 regional hubs:
  - 🚇 University Metro Station (Yellow Line)
  - 🚌 Campus Bus Terminal (Feeder Routes)
  - 🏥 City General Hospital & Emergency Trauma
  - 🏡 South Campus Hostels
  - 💊 24x7 Accessible City Pharmacy
  - 🔬 National Science & Tech Research Park
  - 🚆 Central Railway Station Connector
- **Faster vs. Step-Free Speed Comparison**:
  - **⚡ Fastest Route**: Direct path evaluated at brisk walking pace (80 m/min).
  - **🛡️ Step-Free / Slower Route**: 100% stair-free path traversing gentle ramps, tactile pavers, and elevators at safe cane/wheelchair pace (55 m/min).

### 4. 🧠 Universal Conversational AI with Hindi & English Support
- **Conversational Memory**: Retains conversation history across user turns. Handles pronouns (*"it"*, *"this"*, *"ye"*, *"iska"*) and follow-up requests (*"explain it deeply"*, *"more details"*, *"in hindi"*).
- **Prompt Box Language Toggle**: One-click segmented switch (`[ 🌐 EN ]` vs `[ 🇮🇳 हिन्दी ]`).
- **Hindi Speech Synthesis**: Auto-detects Hindi and binds to native Indian Hindi voices (`Google हिन्दी`, `Microsoft Hemant/Kalpana`).

---

## 🔌 API Endpoint Reference

| Endpoint | Method | Description | Sample Request Body |
| :--- | :---: | :--- | :--- |
| `/ask` | `POST` | Universal bilingual AI assistant with conversational memory | `{"question": "uses of paracetamol", "language": "en", "history": []}` |
| `/route` | `POST` | Computes fastest vs. accessible route comparison | `{"current": "Main Gate", "destination": "University Metro Station"}` |
| `/regional-nodes` | `GET` | Returns all regional transit nodes and geographical coordinates | *None* |
| `/campus-facilities`| `GET` | Returns campus accessible facilities (ramps, elevators, braille) | *None* |
| `/set-language` | `POST` | Synchronizes active session language (`"en"` or `"hi"`) | `{"language": "hi"}` |
| `/scan-medicine` | `POST` | Scans medicine packaging, extracts drug name and expiry | `FormData(file: <image_blob>)` |
| `/recognize-face` | `POST` | Matches face against enrolled campus memory | `FormData(file: <image_blob>)` |
| `/summarize-lecture`| `POST` | Generates study revision notes from lecture speech transcript | `{"transcript": "In today's lecture on data structures..."}` |
| `/identify-currency-color`| `POST` | Identifies currency denomination and prominent colors | `FormData(file: <image_blob>)` |
| `/surroundings-summary`| `POST` | Inspects lighting, surface safety, and tactile guidance | `FormData(file: <image_blob>)` |
| `/braille-translate`| `POST` | Translates English text to Unicode Braille patterns | `{"text": "Hello world"}` |
| `/emergency` | `POST` | Triggers SOS broadcast and dispatches coordinates | `{"lat": 28.545, "lng": 77.192, "emergency_type": "fall_detected"}` |

---

## 💻 Installation & Quick Start

### 1. Prerequisites
- **Python**: Version 3.10, 3.11, 3.12, or 3.13
- **Modern Web Browser**: Google Chrome, Microsoft Edge, or Mozilla Firefox
- **Optional**: Tesseract OCR installed locally (if offline OCR fallback is desired)

### 2. Clone & Install Dependencies
```bash
git clone https://github.com/username/sahayak-AI_project.git
cd sahayak-AI_project-main/sahayak-AI_project-main

# Install required Python packages
pip install -r backend/requirements.txt
```

### 3. Environment Configuration (Optional)
Create or edit `backend/.env`:
```ini
# Optional: Cloud LLM Key (Platform runs 100% locally if omitted)
OPENAI_API_KEY=your_openai_api_key_here

# Optional: Custom Tesseract Binary Path (Windows)
TESSERACT_PATH=C:\Program Files\Tesseract-OCR\tesseract.exe
```

### 4. Launch the Server
```bash
python start_server.py
```
Open **`http://127.0.0.1:8000`** in your browser. The unified server serves both the FastAPI REST endpoints and the responsive frontend web application with live auto-reloading.

---

## ⌨️ Accessibility Shortcuts & Features

- **`Alt + V`**: Toggle Voice Input (Speech Recognition)
- **`Alt + S`**: Stop ongoing Speech Synthesis (Audio Mute)
- **`Alt + M`**: Open Medicine Scanner
- **`Alt + C`**: Toggle High-Contrast View (Yellow-on-Black / Night Mode)
- **`Alt + H`**: Trigger Instant Emergency SOS Dispatch
- **WCAG 2.1 AA Compliant**: All interactive elements include accessible ARIA labels, semantic roles, and keyboard navigation outlines.

---

## 📄 License & Attribution
Developed for the **Sahayak AI Accessibility Initiative**. Designed under open, accessible computing principles. Powered by Leaflet.js, OpenStreetMap, TensorFlow.js, and Wikipedia REST API.
