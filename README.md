# AI Resume Analyzer

An AI-powered resume analysis web app built with **Claude AI** (Anthropic), Python/Flask backend, and vanilla HTML/CSS/JS frontend.

## Features
- Upload resume as PDF or TXT
- Paste job description for targeted analysis
- Get overall & ATS scores (animated)
- Strengths and weaknesses breakdown
- Skill gap analysis vs job description
- Actionable improvement suggestions
- Keyword recommendations (click to copy)
- Formatting issue detection

## Project Structure
```
ai-resume-analyzer/
├── frontend/
│   ├── index.html      # Main HTML page
│   ├── style.css       # Styles
│   └── script.js       # Frontend logic
└── backend/
    ├── app.py           # Flask API
    ├── requirements.txt # Python dependencies
    └── .env.example     # Environment variables template
```

## Setup

### 1. Backend
```bash
cd backend

# Create virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # Mac/Linux

# Install dependencies
pip install -r requirements.txt

# Set up environment
copy .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY

# Run server
python app.py
```
Backend runs on http://localhost:5000

### 2. Frontend
Open `frontend/index.html` directly in your browser — no build step needed.

## Getting Your API Key
1. Go to https://console.anthropic.com
2. Sign up / log in
3. Navigate to API Keys
4. Create a new key and copy it into your `.env` file

## Usage
1. Start the backend server
2. Open `frontend/index.html` in a browser
3. Upload your resume (PDF or TXT)
4. Optionally paste a job description
5. Click **Analyze Resume**
6. Review your detailed AI-powered analysis
