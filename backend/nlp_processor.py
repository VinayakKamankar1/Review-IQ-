import re
import os
from typing import Dict, List

# Suppress symlink warning on Windows
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")

import nltk
from transformers import pipeline
from langdetect import detect
from deep_translator import GoogleTranslator

# Download required NLTK data (runs once)
for _pkg, _path in [
    ("punkt_tab", "tokenizers/punkt_tab"),
    ("averaged_perceptron_tagger_eng", "taggers/averaged_perceptron_tagger_eng"),
    ("punkt", "tokenizers/punkt"),
]:
    try:
        nltk.data.find(_path)
    except LookupError:
        nltk.download(_pkg, quiet=True)

# Load BERT sentiment pipeline (DistilBERT — fast & accurate)
sentiment_pipeline = pipeline(
    "sentiment-analysis",
    model="distilbert-base-uncased-finetuned-sst-2-english",
    truncation=True,
    max_length=512,
)

# Aspect keyword categories
ASPECT_CATEGORIES = {
    "quality":     ["quality", "build", "material", "durable", "sturdy", "cheap", "solid", "well-made"],
    "price":       ["price", "cost", "expensive", "cheap", "affordable", "value", "worth", "money"],
    "service":     ["service", "support", "staff", "help", "response", "customer", "team"],
    "delivery":    ["delivery", "shipping", "arrived", "package", "fast", "slow", "late", "dispatch"],
    "usability":   ["easy", "use", "interface", "design", "simple", "complicated", "intuitive", "user-friendly"],
    "performance": ["performance", "speed", "efficient", "lag", "smooth", "fast", "slow", "responsive"],
}


def detect_language(text: str) -> str:
    try:
        return detect(text)
    except Exception:
        return "en"


def translate_to_english(text: str, source_lang: str) -> str:
    if source_lang == "en":
        return text
    try:
        return GoogleTranslator(source='auto', target="en").translate(text)
    except Exception:
        return text


def preprocess(text: str) -> str:
    text = re.sub(r"[^\w\s.,!?']", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def analyze_sentiment(text: str) -> Dict:
    result = sentiment_pipeline(text[:512])[0]
    label = result["label"].lower()
    score = round(result["score"], 4)
    if score < 0.65:
        return {"sentiment": "neutral", "score": score}
    sentiment = "positive" if label == "positive" else "negative"
    return {"sentiment": sentiment, "score": score}


def _sentence_sentiment(sentence: str) -> str:
    result = sentiment_pipeline(sentence[:512])[0]
    label = result["label"].lower()
    score = result["score"]
    if score < 0.65:
        return "neutral"
    return "positive" if label == "positive" else "negative"


def extract_aspects(text: str) -> List[Dict]:
    """
    POS-tag with NLTK to find nouns/adjectives, then match against
    aspect keyword categories. Falls back to overall sentiment if none found.
    """
    sentences = nltk.sent_tokenize(text)
    found: dict = {}

    for sent in sentences:
        tokens = nltk.word_tokenize(sent.lower())
        tagged = nltk.pos_tag(tokens)
        # Collect nouns and adjectives
        content_words = [w for w, pos in tagged if pos.startswith(("NN", "JJ", "VB"))]

        for category, keywords in ASPECT_CATEGORIES.items():
            if category in found:
                continue
            for word in content_words:
                if any(kw in word or word in kw for kw in keywords):
                    found[category] = _sentence_sentiment(sent)
                    break

    if not found:
        overall = analyze_sentiment(text)
        return [{"aspect": "general", "sentiment": overall["sentiment"]}]

    return [{"aspect": cat, "sentiment": sent} for cat, sent in found.items()]


def process_review(text: str) -> Dict:
    lang = detect_language(text)
    translated = translate_to_english(text, lang)
    clean = preprocess(translated)
    sentiment_result = analyze_sentiment(clean)
    aspects = extract_aspects(clean)
    return {
        "original_text": text,
        "translated_text": translated if lang != "en" else None,
        "language": lang,
        "sentiment": sentiment_result["sentiment"],
        "confidence": sentiment_result["score"],
        "aspects": aspects,
    }
