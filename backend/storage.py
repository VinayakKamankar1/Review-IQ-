import json
import os
from typing import List, Dict

DATA_FILE = os.path.join(os.path.dirname(__file__), "data", "reviews.json")


def read_reviews() -> List[Dict]:
    if not os.path.exists(DATA_FILE):
        return []
    with open(DATA_FILE, "r", encoding="utf-8") as f:
        try:
            return json.load(f)
        except json.JSONDecodeError:
            return []


def write_reviews(reviews: List[Dict]) -> None:
    os.makedirs(os.path.dirname(DATA_FILE), exist_ok=True)
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(reviews, f, indent=2, ensure_ascii=False)


def append_review(review: Dict) -> None:
    reviews = read_reviews()
    reviews.append(review)
    write_reviews(reviews)
