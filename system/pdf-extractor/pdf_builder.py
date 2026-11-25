import io
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas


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