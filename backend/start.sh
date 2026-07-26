#!/bin/bash
echo "Installing Python dependencies..."
pip install -r requirements.txt

echo "Downloading spaCy model..."
python -m spacy download en_core_web_sm

echo "Starting FastAPI server..."
uvicorn main:app --reload --host 0.0.0.0 --port 8000
