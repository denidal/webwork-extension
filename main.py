from fastapi import FastAPI, File, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

# --- PDF Reading, Question Extraction, & PDF Generation ---
# --- PDF Reading, Question Extraction, & PDF Generation ---
from system.pdf_extractor.pdf_builder import build_pdf_with_visual
from system.pdf_extractor.pdf_parser import extract_text, render_page_png
from system.pdf_extractor.question_finder import find_questions
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def root():
    return {"status": "ok", "endpoint": "/extract-questions"}


@app.get("/favicon.ico", include_in_schema=False)
def favicon():
    return Response(status_code=204)


# PDF extraction method: accepts an uploaded PDF, extracts questions, and returns a new PDF
@app.post("/extract-questions")
async def extract_questions(file: UploadFile = File(...)):
    pdf_bytes = await file.read()

    text = extract_text(pdf_bytes)

    questions = find_questions(text) or ["No practice questions found."]

    page_png = render_page_png(pdf_bytes, page_index=0, dpi=150)

    pdf = build_pdf_with_visual(questions, png_bytes=page_png)

    return StreamingResponse(
        pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="practice_questions.pdf"'},
    )