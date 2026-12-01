import io
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

import io
import fitz
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas


def build_question_pages_pdf(
    pdf_bytes: bytes,
    page_indices: list[int],
    fallback_questions: list[str] | None = None,
) -> io.BytesIO:
    """Extract original textbook pages containing practice questions into a new PDF."""
    out_buf = io.BytesIO()

    with fitz.open(stream=pdf_bytes, filetype="pdf") as src_doc:
        valid_pages = sorted({
            idx for idx in page_indices
            if 0 <= idx < len(src_doc)
        })

        if valid_pages:
            out_doc = fitz.open()
            for idx in valid_pages:
                out_doc.insert_pdf(src_doc, from_page=idx, to_page=idx)
            out_doc.save(out_buf)
            out_doc.close()
            out_buf.seek(0)
            return out_buf

    # Fallback if no pages matched: return a clean notice PDF instead of an empty/broken file
    c = canvas.Canvas(out_buf, pagesize=letter)
    _, height = letter
    c.drawString(50, height - 60, "No practice question pages were detected in the uploaded PDF.")
    if fallback_questions:
        y = height - 90
        for i, q in enumerate(fallback_questions, start=1):
            if y < 60:
                c.showPage()
                y = height - 60
            c.drawString(50, y, f"{i}. {q[:100]}")
            y -= 18
    c.save()
    out_buf.seek(0)
    return out_buf


def build_pdf_with_visual(questions: list[str], png_bytes: bytes | None = None) -> io.BytesIO:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=letter)
    width, height = letter
    y = height - 50

    for i, q in enumerate(questions, start=1):
        if y < 70:
            c.showPage()
            y = height - 50
        c.drawString(50, y, f"{i}. {q[:100]}")
        y -= 20

    if png_bytes:
        if questions:
            c.showPage()
        img = ImageReader(io.BytesIO(png_bytes))
        iw, ih = img.getSize()
        if iw > 0 and ih > 0:
            max_w = width - 100
            max_h = height - 120
            scale = min(max_w / iw, max_h / ih)
            draw_w, draw_h = iw * scale, ih * scale
            c.drawImage(img, 50, height - 60 - draw_h, width=draw_w, height=draw_h)
    elif not questions:
        c.showPage()

    c.save()
    buf.seek(0)
    return buf


def build_pdf(questions: list[str], png_bytes: bytes | None = None) -> io.BytesIO:
    return build_pdf_with_visual(questions, png_bytes=png_bytes)