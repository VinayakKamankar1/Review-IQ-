import os, json, hashlib, secrets
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")

from fastapi import FastAPI, UploadFile, File, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from datetime import datetime
from collections import defaultdict
from typing import Optional
import uuid
import tempfile

from storage import read_reviews, append_review, write_reviews
from nlp_processor import process_review

app = FastAPI(title="Customer Review Intelligence API")

# ── USER STORAGE ──────────────────────────────────────────────────────────────
USERS_FILE = os.path.join(os.path.dirname(__file__), "data", "users.json")

def _read_users():
    if not os.path.exists(USERS_FILE): return []
    with open(USERS_FILE, "r", encoding="utf-8") as f:
        try: return json.load(f)
        except: return []

def _write_users(users):
    with open(USERS_FILE, "w", encoding="utf-8") as f:
        json.dump(users, f, indent=2)

def _hash(pw: str) -> str:
    return hashlib.sha256(pw.encode()).hexdigest()

def _get_user_by_token(token: str):
    for u in _read_users():
        if u.get("token") == token:
            return u
    return None

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve the static HTML/CSS/JS frontend
_static_dir = os.path.join(os.path.dirname(__file__), "..", "frontend_static")
if os.path.isdir(_static_dir):
    app.mount("/ui", StaticFiles(directory=_static_dir, html=True), name="static")


class ReviewInput(BaseModel):
    text: str
    source: Optional[str] = "text"


# ─── /analyze ────────────────────────────────────────────────────────────────

@app.post("/analyze")
async def analyze(review: ReviewInput):
    if not review.text.strip():
        raise HTTPException(status_code=400, detail="Review text cannot be empty")

    result = process_review(review.text)
    record = {
        "id": str(uuid.uuid4()),
        "timestamp": datetime.utcnow().isoformat(),
        "source": review.source,
        **result,
    }
    append_review(record)
    return record


# ─── /upload ─────────────────────────────────────────────────────────────────

@app.post("/upload")
async def upload_reviews(file: UploadFile = File(...)):
    """Accept .txt, .json, or .csv files with reviews."""
    import csv, json, io

    content = await file.read()
    fname   = (file.filename or "").lower()
    texts   = []

    # ── CSV ──────────────────────────────────────────────────────────────────
    if fname.endswith(".csv"):
        decoded = content.decode("utf-8-sig")
        reader  = csv.DictReader(io.StringIO(decoded))
        headers = reader.fieldnames or []

        # Auto-detect the text column: prefer 'review', 'text', 'comment',
        # 'feedback', 'description', 'sentence' — fallback to first column
        TEXT_COLS = ["review", "text", "comment", "feedback",
                     "description", "sentence", "content", "message"]
        col = next(
            (h for h in headers if h.strip().lower() in TEXT_COLS),
            headers[0] if headers else None,
        )
        if not col:
            raise HTTPException(status_code=400, detail="CSV has no columns")

        for row in reader:
            val = row.get(col, "").strip()
            if val:
                texts.append(val)

        # If DictReader found no rows (no header row), treat every line as text
        if not texts:
            decoded2 = content.decode("utf-8-sig")
            for line in decoded2.splitlines():
                line = line.strip().strip('"').strip("'")
                if line:
                    texts.append(line)

    # ── JSON ─────────────────────────────────────────────────────────────────
    elif fname.endswith(".json"):
        try:
            items = json.loads(content)
            texts = [i if isinstance(i, str) else i.get("text", "") for i in items]
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid JSON file")

    # ── TXT (default) ────────────────────────────────────────────────────────
    else:
        decoded = content.decode("utf-8-sig")
        texts   = [line.strip() for line in decoded.splitlines() if line.strip()]

    texts = [t for t in texts if t]   # drop empties
    if not texts:
        raise HTTPException(status_code=400, detail="No review text found in file")

    results = []
    for text in texts:
        result = process_review(text)
        record = {
            "id":        str(uuid.uuid4()),
            "timestamp": datetime.utcnow().isoformat(),
            "source":    "upload",
            **result,
        }
        append_review(record)
        results.append(record)

    return {"processed": len(results), "reviews": results}


# ─── /voice ──────────────────────────────────────────────────────────────────

@app.post("/voice")
async def voice_review(file: UploadFile = File(...)):
    """Transcribe audio using Whisper and analyze."""
    try:
        import whisper
    except ImportError:
        raise HTTPException(status_code=501, detail="Whisper not installed. Use text input or install whisper.")

    # Accept any audio format — webm, wav, mp4, ogg
    ext = os.path.splitext(file.filename or "")[1] or ".webm"
    with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
        tmp.write(await file.read())
        tmp_path = tmp.name

    try:
        model = whisper.load_model("base")
        transcription = model.transcribe(tmp_path)
        text = transcription["text"].strip()
    finally:
        os.unlink(tmp_path)

    if not text:
        raise HTTPException(status_code=422, detail="Could not transcribe audio")

    result = process_review(text)
    record = {
        "id": str(uuid.uuid4()),
        "timestamp": datetime.utcnow().isoformat(),
        "source": "voice",
        "transcribed_text": text,
        **result,
    }
    append_review(record)
    return record


# ─── /trends ─────────────────────────────────────────────────────────────────

@app.get("/trends")
async def trends():
    reviews = read_reviews()
    daily: dict = defaultdict(lambda: {"positive": 0, "negative": 0, "neutral": 0, "total": 0})

    for r in reviews:
        date = r["timestamp"][:10]
        sentiment = r.get("sentiment", "neutral")
        daily[date][sentiment] += 1
        daily[date]["total"] += 1

    sorted_dates = sorted(daily.keys())
    return [
        {
            "date": d,
            "positive": daily[d]["positive"],
            "negative": daily[d]["negative"],
            "neutral": daily[d]["neutral"],
            "total": daily[d]["total"],
        }
        for d in sorted_dates
    ]


# ─── /insights ───────────────────────────────────────────────────────────────

@app.get("/insights")
async def insights():
    reviews = read_reviews()
    if not reviews:
        return {
            "total": 0,
            "sentiment_distribution": {"positive": 0, "negative": 0, "neutral": 0},
            "aspect_breakdown": {},
            "languages": {},
            "insights": [],
        }

    total = len(reviews)
    sentiment_counts = defaultdict(int)
    aspect_sentiment: dict = defaultdict(lambda: defaultdict(int))
    languages = defaultdict(int)

    for r in reviews:
        sentiment_counts[r.get("sentiment", "neutral")] += 1
        languages[r.get("language", "en")] += 1
        for asp in r.get("aspects", []):
            aspect_sentiment[asp["aspect"]][asp["sentiment"]] += 1

    pos_pct = round(sentiment_counts["positive"] / total * 100, 1)
    neg_pct = round(sentiment_counts["negative"] / total * 100, 1)
    neu_pct = round(sentiment_counts["neutral"] / total * 100, 1)

    # Top positive and negative aspects
    top_positive = sorted(
        aspect_sentiment.items(),
        key=lambda x: x[1].get("positive", 0),
        reverse=True,
    )[:3]
    top_negative = sorted(
        aspect_sentiment.items(),
        key=lambda x: x[1].get("negative", 0),
        reverse=True,
    )[:3]

    insight_list = [
        f"{pos_pct}% of reviews are positive, {neg_pct}% negative, {neu_pct}% neutral.",
        f"Total reviews analyzed: {total}.",
    ]

    if top_positive:
        insight_list.append(
            f"Most praised aspects: {', '.join([a[0] for a in top_positive if a[1].get('positive', 0) > 0])}."
        )
    if top_negative:
        neg_aspects = [a[0] for a in top_negative if a[1].get("negative", 0) > 0]
        if neg_aspects:
            insight_list.append(f"Areas needing improvement: {', '.join(neg_aspects)}.")

    lang_list = sorted(languages.items(), key=lambda x: x[1], reverse=True)
    if len(lang_list) > 1:
        insight_list.append(
            f"Reviews received in {len(lang_list)} languages: {', '.join([l[0] for l in lang_list[:5]])}."
        )

    return {
        "total": total,
        "sentiment_distribution": dict(sentiment_counts),
        "aspect_breakdown": {k: dict(v) for k, v in aspect_sentiment.items()},
        "languages": dict(languages),
        "insights": insight_list,
    }


# ─── /reviews ────────────────────────────────────────────────────────────────

@app.get("/reviews")
async def get_reviews():
    return read_reviews()


@app.delete("/reviews/{review_id}")
async def delete_review(review_id: str):
    reviews = read_reviews()
    updated = [r for r in reviews if r["id"] != review_id]
    if len(updated) == len(reviews):
        raise HTTPException(status_code=404, detail="Review not found")
    write_reviews(updated)
    return {"deleted": review_id}

# ─── /translate ──────────────────────────────────────────────────────────────

class TranslateInput(BaseModel):
    text: str
    target_lang: str = "en"

@app.post("/translate")
async def translate_text(payload: TranslateInput):
    """Detect language, translate to target, then analyze sentiment + aspects."""
    from nlp_processor import detect_language, translate_to_english, preprocess, analyze_sentiment, extract_aspects
    from deep_translator import GoogleTranslator

    if not payload.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty")

    # Normalize language codes — deep-translator is case-sensitive
    LANG_NORMALIZE = {
        'zh-cn': 'zh-CN', 'zh-tw': 'zh-TW', 'zh': 'zh-CN',
        'ZH-CN': 'zh-CN', 'ZH': 'zh-CN',
    }
    target = LANG_NORMALIZE.get(payload.target_lang, payload.target_lang).strip()

    source_lang = detect_language(payload.text)

    # Translate to target language
    if source_lang == target or (source_lang == 'zh' and target == 'zh-CN'):
        translated = payload.text
    else:
        try:
            translated = GoogleTranslator(source='auto', target=target).translate(payload.text)
        except Exception as e:
            raise HTTPException(status_code=422, detail=f"Translation failed: {str(e)}")

    # Always analyze in English for NLP accuracy
    if target == 'en':
        english_text = translated
    elif source_lang == 'en':
        english_text = payload.text
    else:
        try:
            english_text = GoogleTranslator(source='auto', target='en').translate(payload.text)
        except Exception:
            english_text = translated

    clean = preprocess(english_text)
    sentiment_result = analyze_sentiment(clean)
    aspects = extract_aspects(clean)

    return {
        "original_text":   payload.text,
        "source_language": source_lang,
        "target_language": target,
        "translated_text": translated,
        "english_text":    english_text if target != "en" else None,
        "sentiment":       sentiment_result["sentiment"],
        "confidence":      sentiment_result["score"],
        "aspects":         aspects,
    }


@app.get("/languages")
async def get_languages():
    """Return all reviews grouped by language with per-language stats."""
    reviews = read_reviews()
    grouped: dict = defaultdict(list)
    for r in reviews:
        grouped[r.get("language", "en")].append(r)

    result = []
    for lang, items in sorted(grouped.items(), key=lambda x: len(x[1]), reverse=True):
        total = len(items)
        pos = sum(1 for r in items if r.get("sentiment") == "positive")
        neg = sum(1 for r in items if r.get("sentiment") == "negative")
        neu = sum(1 for r in items if r.get("sentiment") == "neutral")
        result.append({
            "language": lang,
            "total": total,
            "positive": pos,
            "negative": neg,
            "neutral": neu,
            "reviews": items,
        })
    return result

# ── AUTH ──────────────────────────────────────────────────────────────────────

class RegisterInput(BaseModel):
    name: str
    email: str
    password: str

class LoginInput(BaseModel):
    email: str
    password: str

class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    bio: Optional[str] = None
    company: Optional[str] = None
    current_password: Optional[str] = None
    new_password: Optional[str] = None

@app.post("/auth/register")
async def register(data: RegisterInput):
    data.name    = data.name.strip()
    data.email   = data.email.strip().lower()
    data.password = data.password.strip()

    if not data.name or not data.email or not data.password:
        raise HTTPException(400, "All fields are required")
    if len(data.password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters")
    if "@" not in data.email:
        raise HTTPException(400, "Invalid email address")

    users = _read_users()
    if any(u["email"] == data.email for u in users):
        raise HTTPException(409, "Email already registered")

    token = secrets.token_hex(32)
    user = {
        "id":         str(uuid.uuid4()),
        "name":       data.name,
        "email":      data.email,
        "password":   _hash(data.password),
        "token":      token,
        "bio":        "",
        "company":    "",
        "created_at": datetime.utcnow().isoformat(),
    }
    users.append(user)
    _write_users(users)
    return {"token": token, "user": {k: v for k, v in user.items() if k != "password"}}

@app.post("/auth/login")
async def login(data: LoginInput):
    data.email    = data.email.strip().lower()
    data.password = data.password.strip()
    users = _read_users()
    user  = next((u for u in users if u["email"] == data.email), None)
    if not user or user["password"] != _hash(data.password):
        raise HTTPException(401, "Invalid email or password")
    # Refresh token on login
    token = secrets.token_hex(32)
    user["token"] = token
    _write_users(users)
    return {"token": token, "user": {k: v for k, v in user.items() if k != "password"}}

@app.get("/auth/me")
async def get_me(authorization: Optional[str] = Header(None)):
    token = (authorization or "").replace("Bearer ", "").strip()
    user  = _get_user_by_token(token)
    if not user:
        raise HTTPException(401, "Not authenticated")
    return {k: v for k, v in user.items() if k != "password"}

@app.put("/auth/profile")
async def update_profile(data: ProfileUpdate, authorization: Optional[str] = Header(None)):
    token = (authorization or "").replace("Bearer ", "").strip()
    users = _read_users()
    idx   = next((i for i, u in enumerate(users) if u.get("token") == token), None)
    if idx is None:
        raise HTTPException(401, "Not authenticated")

    user = users[idx]

    if data.name    is not None: user["name"]    = data.name.strip()
    if data.bio     is not None: user["bio"]     = data.bio.strip()
    if data.company is not None: user["company"] = data.company.strip()

    if data.email is not None:
        new_email = data.email.strip().lower()
        if new_email != user["email"]:
            if any(u["email"] == new_email for i2, u in enumerate(users) if i2 != idx):
                raise HTTPException(409, "Email already in use")
            user["email"] = new_email

    if data.new_password:
        if not data.current_password:
            raise HTTPException(400, "Current password required")
        if user["password"] != _hash(data.current_password.strip()):
            raise HTTPException(400, "Current password is incorrect")
        if len(data.new_password) < 6:
            raise HTTPException(400, "New password must be at least 6 characters")
        user["password"] = _hash(data.new_password.strip())

    users[idx] = user
    _write_users(users)
    return {k: v for k, v in user.items() if k != "password"}

@app.post("/auth/logout")
async def logout(authorization: Optional[str] = Header(None)):
    token = (authorization or "").replace("Bearer ", "").strip()
    users = _read_users()
    for u in users:
        if u.get("token") == token:
            u["token"] = ""
            break
    _write_users(users)
    return {"ok": True}
