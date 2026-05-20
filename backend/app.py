import os
import json
import io
from flask import Flask, request, jsonify
from flask_cors import CORS
from groq import Groq
import pdfplumber
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
CORS(app)

client = Groq(api_key=os.getenv("GROQ_API_KEY"))

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB


def extract_text_from_pdf(file_bytes: bytes) -> str:
    pages = []
    with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
        for page in pdf.pages:
            text = page.extract_text()
            if text:
                pages.append(text)
    return "\n".join(pages).strip()


def extract_text_from_file(file) -> str:
    file_bytes = file.read()

    if len(file_bytes) > MAX_FILE_SIZE:
        raise ValueError("File too large. Maximum size is 10MB.")

    filename = file.filename.lower()

    if filename.endswith(".pdf"):
        return extract_text_from_pdf(file_bytes)

    try:
        return file_bytes.decode("utf-8").strip()
    except UnicodeDecodeError:
        return file_bytes.decode("latin-1").strip()


def build_prompt(resume_text: str, job_description: str) -> str:
    if job_description:
        context = f"""You are an expert resume coach, ATS specialist, and hiring manager with 15+ years of experience.
Analyze this resume against the provided job description.

RESUME:
{resume_text}

JOB DESCRIPTION:
{job_description}

Task: Provide a detailed analysis of how well this resume matches the job description."""
    else:
        context = f"""You are an expert resume coach, ATS specialist, and hiring manager with 15+ years of experience.
Analyze this resume and provide comprehensive feedback.

RESUME:
{resume_text}

Task: Provide a detailed resume analysis with actionable improvement recommendations."""

    return f"""{context}

Return a JSON object with EXACTLY these fields (no markdown, no code blocks, raw JSON only):
{{
  "overall_score": <integer 0-100 representing overall resume quality>,
  "ats_score": <integer 0-100 representing ATS compatibility>,
  "summary": "<2-3 sentence overall assessment of the resume>",
  "strengths": [
    "<specific strength with brief explanation>",
    "<specific strength with brief explanation>",
    "<specific strength with brief explanation>"
  ],
  "weaknesses": [
    "<specific weakness with brief explanation>",
    "<specific weakness with brief explanation>",
    "<specific weakness with brief explanation>"
  ],
  "skill_gaps": [
    "<skill required by job but missing from resume>",
    "..."
  ],
  "matching_skills": [
    "<skill that matches job requirements>",
    "..."
  ],
  "suggestions": [
    {{
      "section": "<resume section name e.g. Summary, Experience, Skills, Education>",
      "issue": "<what is wrong or missing>",
      "fix": "<specific actionable improvement>"
    }}
  ],
  "keywords_to_add": [
    "<important industry keyword or phrase to include>",
    "..."
  ],
  "formatting_issues": [
    "<specific formatting problem if any>",
    "..."
  ]
}}

Rules:
- overall_score and ats_score must be integers between 0 and 100
- Provide at least 3 strengths, 3 weaknesses, and 4 suggestions
- Be specific and actionable — avoid generic advice
- If no job description was provided, leave skill_gaps as an empty array []
- Return ONLY the raw JSON object, nothing else"""


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "model": "llama-3.3-70b-versatile"})


@app.route("/analyze", methods=["POST"])
def analyze_resume():
    if "resume" not in request.files:
        return jsonify({"error": "No resume file provided"}), 400

    file = request.files["resume"]
    job_description = request.form.get("job_description", "").strip()

    if not file or file.filename == "":
        return jsonify({"error": "No file selected"}), 400

    try:
        resume_text = extract_text_from_file(file)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        return jsonify({"error": f"Could not read file: {str(e)}"}), 400

    if not resume_text or len(resume_text) < 50:
        return jsonify({"error": "Resume appears empty or unreadable. Try a different file."}), 400

    prompt = build_prompt(resume_text, job_description)

    try:
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=4096,
            temperature=0.3,
        )

        result_text = response.choices[0].message.content.strip()

        # Strip any accidental markdown fences
        if result_text.startswith("```json"):
            result_text = result_text[7:]
        if result_text.startswith("```"):
            result_text = result_text[3:]
        if result_text.endswith("```"):
            result_text = result_text[:-3]
        result_text = result_text.strip()

        analysis = json.loads(result_text)

        # Ensure all required fields exist with defaults
        defaults = {
            "overall_score": 0,
            "ats_score": 0,
            "summary": "",
            "strengths": [],
            "weaknesses": [],
            "skill_gaps": [],
            "matching_skills": [],
            "suggestions": [],
            "keywords_to_add": [],
            "formatting_issues": [],
        }
        for key, default in defaults.items():
            if key not in analysis:
                analysis[key] = default

        # Clamp scores to 0-100
        analysis["overall_score"] = max(0, min(100, int(analysis["overall_score"])))
        analysis["ats_score"] = max(0, min(100, int(analysis["ats_score"])))

        return jsonify(analysis)

    except json.JSONDecodeError:
        return jsonify({"error": "AI returned an unreadable response. Please try again."}), 500
    except Exception as e:
        return jsonify({"error": f"Analysis failed: {str(e)}"}), 500


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    print(f"Starting AI Resume Analyzer backend on port {port}")
    app.run(debug=True, host="0.0.0.0", port=port)
