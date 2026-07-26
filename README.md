# 🌟 ReviewIQ — Customer Review Intelligence Dashboard

<div align="center">

![ReviewIQ Banner](https://img.shields.io/badge/ReviewIQ-Intelligence%20Dashboard-7c3aed?style=for-the-badge&logo=star&logoColor=white)

[![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.10+-3776AB?style=flat-square&logo=python&logoColor=white)](https://python.org)
[![HuggingFace](https://img.shields.io/badge/HuggingFace-DistilBERT-FFD21E?style=flat-square&logo=huggingface&logoColor=black)](https://huggingface.co/)
[![Chart.js](https://img.shields.io/badge/Chart.js-4.4-FF6384?style=flat-square&logo=chartdotjs&logoColor=white)](https://chartjs.org)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

**A full-stack AI-powered customer review analysis platform with multilingual support, sentiment analysis, aspect extraction, and PDF reporting — no database required.**

[Features](#-features) • [Tech Stack](#-tech-stack) • [Quick Start](#-quick-start) • [API Reference](#-api-reference) • [Screenshots](#-project-structure)

</div>

---

## 📌 Overview

ReviewIQ is a complete customer sentiment intelligence system that lets you:

- **Analyze** customer reviews using BERT-based NLP in real time
- **Translate** reviews from 20+ languages and analyze sentiment in any language
- **Upload** bulk datasets (CSV / TXT / JSON) and get instant analysis
- **Visualize** sentiment trends, aspect breakdowns, and language distributions
- **Download** professional PDF reports of individual or bulk analysis results
- **Manage** your account with a full authentication system

All data is stored in JSON files — no database setup required.

---

## ✨ Features

### 🔐 Authentication
- User registration and login with email + password
- SHA-256 password hashing, token-based sessions
- Profile management — update name, email, bio, company, password
- All pages protected with auth guard

### 📊 Dashboard
- Real-time stat cards (Total, Positive, Negative, Neutral) with animated counters
- Submit reviews via **text input**, **voice** (Web Speech API), or **file upload**
- Instant analysis output panel — sentiment emoji, confidence %, aspects, translation
- Bulk upload results panel with summary stats + full table
- 3 live charts: Sentiment doughnut, Aspect bar, Trend line
- View All modal with search + filter
- Download reports: CSV, JSON, TXT, **PDF**

### 💬 Reviews Page
- Full searchable and filterable review table
- Sentiment filter chips (All / Positive / Negative / Neutral)
- Inline review submission + bulk file upload

### 💡 AI Insights
- Dynamically generated insight bullets from stored data
- Sentiment breakdown, aspect analysis, trend charts
- Language distribution visualization

### 📈 Analytics
- Full sentiment trend history
- Aspect radar chart
- Sentiment ratio pie chart
- Summary stat cards with percentage rates

### 🌍 Languages Page
- Reviews automatically grouped by detected language
- Language hero cards with flags, review counts, sentiment bars
- Drill-down view per language with:
  - Sentiment + aspect charts
  - Full review table with original text and translation toggle
  - Per-language sentiment filtering

### 🔤 Translator Page
- **Single Review**: type in any language → translate → analyze sentiment + aspects
  - Side-by-side text comparison (original vs translated)
  - Download single-review PDF report
  - Save to Reviews
- **Bulk Upload**: drag-and-drop CSV/TXT/JSON
  - Translates every row to selected target language
  - Live progress bar
  - Full results table
  - Download bulk PDF report

### 👤 Profile Page
- Gradient header with user initials avatar
- Edit personal information
- Change password with current password verification
- Sign out

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Pure HTML5 + CSS3 + Vanilla JavaScript |
| **Charts** | Chart.js 4 (doughnut, bar, line, radar, pie) |
| **Fonts** | Inter + Space Grotesk + JetBrains Mono (Google Fonts) |
| **Backend** | FastAPI (Python) |
| **NLP — Sentiment** | HuggingFace DistilBERT (`distilbert-base-uncased-finetuned-sst-2-english`) |
| **NLP — Aspects** | NLTK POS tagging |
| **Translation** | deep-translator (Google Translate API) |
| **Language Detection** | langdetect |
| **Speech** | Web Speech API (browser-native) |
| **Auth** | SHA-256 hashing + random hex tokens |
| **Storage** | JSON files (zero database setup) |

---

## 🚀 Quick Start

### Prerequisites
- Python 3.10+
- pip
- A modern browser (Chrome or Edge recommended for voice input)

### 1. Clone the repository

```bash
git clone https://github.com/VinayakKamankar1/Review-IQ-.git
cd Review-IQ-
```

### 2. Install Python dependencies

```bash
cd backend
pip install fastapi uvicorn[standard] python-multipart aiofiles \
            transformers torch nltk langdetect deep-translator
```

### 3. Start the backend server

```bash
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

> The first run downloads the DistilBERT model weights (~250 MB) and NLTK data automatically.

### 4. Open the app

```
http://localhost:8000/ui
```

You will be redirected to the **Sign Up** page. Create your account — there are no default credentials.

---

## 📁 Project Structure

```
Review-IQ-/
│
├── backend/
│   ├── main.py                  # FastAPI app — all API endpoints + auth
│   ├── nlp_processor.py         # NLP pipeline (DistilBERT + NLTK)
│   ├── storage.py               # JSON read/write helpers
│   ├── requirements.txt
│   └── data/
│       ├── reviews.json         # Stored reviews (auto-created)
│       └── users.json           # Registered users (passwords hashed)
│
├── frontend_static/
│   ├── index.html               # Redirects to login
│   ├── login.html               # Sign in page
│   ├── signup.html              # Create account page
│   ├── profile.html             # User profile & settings
│   ├── dashboard.html           # Main dashboard
│   ├── reviews.html             # All reviews page
│   ├── insights.html            # AI insights page
│   ├── analytics.html           # Deep analytics page
│   ├── languages.html           # Multilingual review explorer
│   ├── translator.html          # Translation + analysis tool
│   │
│   ├── css/
│   │   ├── base.css             # Layout, sidebar, topbar, CSS variables
│   │   ├── components.css       # Cards, buttons, table, charts, modals
│   │   └── auth.css             # Auth & profile page styles
│   │
│   └── js/
│       ├── api.js               # Fetch helpers with auth token injection
│       ├── shared.js            # Auth guard, chart builders, table builder
│       ├── dashboard.js         # Dashboard logic + PDF generation
│       ├── reviews.js           # Reviews page logic
│       ├── insights.js          # Insights page logic
│       ├── analytics.js         # Analytics page logic
│       ├── languages.js         # Languages page logic
│       └── translator.js        # Translator page logic
│
├── sample_reviews.csv           # Example CSV for testing bulk upload
└── README.md
```

---

## 🔌 API Reference

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/auth/register` | Register new user `{name, email, password}` |
| `POST` | `/auth/login` | Login `{email, password}` → returns token |
| `GET` | `/auth/me` | Get current user (requires Bearer token) |
| `PUT` | `/auth/profile` | Update profile / change password |
| `POST` | `/auth/logout` | Invalidate session token |

### Reviews & NLP

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/analyze` | Analyze a single review `{text, source}` |
| `POST` | `/upload` | Bulk upload `.csv` / `.txt` / `.json` |
| `POST` | `/translate` | Translate + analyze `{text, target_lang}` |
| `POST` | `/voice` | Transcribe audio + analyze (Whisper) |
| `GET` | `/reviews` | Get all stored reviews |
| `DELETE` | `/reviews/{id}` | Delete a review |
| `GET` | `/trends` | Sentiment counts by date |
| `GET` | `/insights` | AI-generated summary + aspect breakdown |
| `GET` | `/languages` | Reviews grouped by language |

> All review endpoints require `Authorization: Bearer <token>` header.

---

## 🧠 NLP Pipeline

```
Raw text input
    │
    ▼
langdetect ──────────────── Detect source language
    │
    ▼
deep-translator ─────────── Translate to English (if not English)
    │
    ▼
Regex preprocessing ──────── Clean punctuation, whitespace
    │
    ▼
DistilBERT ───────────────── Sentiment: POSITIVE / NEGATIVE (+ confidence score)
    │                         Maps to: positive / negative / neutral (if score < 0.65)
    ▼
NLTK POS tagging ─────────── Extract nouns/adjectives per sentence
    │                         Match against 6 aspect categories
    ▼
JSON storage ─────────────── Persist result with timestamp, language, source
```

**Aspect categories:** `quality` · `price` · `service` · `delivery` · `usability` · `performance`

---

## 📄 CSV Upload Format

The upload endpoint auto-detects the text column by name. Supported column names:

```
review  text  comment  feedback  description  sentence  content  message
```

Falls back to the first column if none match.

**Example:**
```csv
review,rating,date
"Great product, fast delivery!",5,2024-01-01
"Terrible service, very disappointed",1,2024-01-02
"Le produit est excellent mais cher",4,2024-01-03
```

---

## 🌐 Supported Languages (Translator)

English · French · Spanish · German · Italian · Portuguese · Arabic · Chinese · Japanese · Korean · Hindi · Russian · Dutch · Turkish · Polish · Swedish · Ukrainian · Indonesian · Vietnamese · Thai

---

## 📝 Notes

- **No default credentials** — sign up first at `/ui/signup.html`
- Voice input requires Chrome or Edge (Web Speech API)
- Server-side Whisper transcription: `pip install openai-whisper`
- spaCy replaced with NLTK due to Windows App Control policy blocking Cython extensions
- PDF reports open in a new tab and use the browser's print-to-PDF feature
- The frontend is served as static files by FastAPI at `/ui/`

---

## 📜 License

MIT License — see [LICENSE](LICENSE) for details.

---

<div align="center">
Built with ❤️ using FastAPI + DistilBERT + Vanilla JS
</div>
