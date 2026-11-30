#!/usr/bin/env python3
"""Server-side conversion helpers for Global PDF Tools.
Called by Node with explicit argument lists (no shell). Each command reads a file inside the private job dir
and writes its output there. Exit code != 0 means failure; the message on stderr is shown to the user.
"""
import json
import sys


def pdf2docx(src, dst):
    from pdf2docx import Converter
    cv = Converter(src)
    try:
        cv.convert(dst)
    finally:
        cv.close()


def pdf2xlsx(src, dst):
    """Extract tables with PyMuPDF. Cell text is read in the PDF's own order (clip per cell),
    which keeps Hindi/Devanagari conjuncts and matras intact. Pages without a table go to a
    sheet as text lines."""
    import fitz  # PyMuPDF
    from openpyxl import Workbook
    wb = Workbook()
    wb.remove(wb.active)
    found_any = False
    doc = fitz.open(src)

    def cell_text(page, bbox):
        if not bbox:
            return ""
        r = fitz.Rect(bbox)
        txt = page.get_text("text", clip=r + (-0.5, -0.5, 0.5, 0.5), sort=False)
        return " ".join(t.strip() for t in txt.splitlines() if t.strip())

    for pi, page in enumerate(doc, 1):
        try:
            tables = page.find_tables().tables
        except Exception:
            tables = []
        if tables:
            for ti, tab in enumerate(tables, 1):
                ws = wb.create_sheet(f"P{pi}-T{ti}"[:31])
                for row in tab.rows:
                    ws.append([cell_text(page, c) for c in row.cells])
                found_any = True
        else:
            text = page.get_text("text") or ""
            if text.strip():
                ws = wb.create_sheet(f"P{pi}-text"[:31])
                for line in text.splitlines():
                    if line.strip():
                        ws.append([line])
                found_any = True
    if not found_any:
        sys.stderr.write("No tables or text found. The PDF may be scanned; run OCR first.\n")
        sys.exit(3)
    wb.save(dst)


def pdf2pptx(src, dst):
    """Each PDF page becomes a full-slide image (faithful layout; text not editable)."""
    import fitz  # PyMuPDF
    from pptx import Presentation
    from pptx.util import Emu
    import io
    doc = fitz.open(src)
    prs = Presentation()
    first = doc[0].rect
    prs.slide_width = Emu(int(first.width * 12700))
    prs.slide_height = Emu(int(first.height * 12700))
    blank = prs.slide_layouts[6]
    for page in doc:
        pix = page.get_pixmap(dpi=150)
        slide = prs.slides.add_slide(blank)
        slide.shapes.add_picture(io.BytesIO(pix.tobytes("png")), 0, 0, prs.slide_width, prs.slide_height)
    prs.save(dst)


def verify(src):
    """Report every signature: integrity (document not modified after signing), coverage, signer, time.
    Trust (whether the signer's certificate chains to a trusted CA) is reported separately and requires
    trust roots configured via TRUST_ROOTS_PEM; without them 'trusted' is reported as unknown, never faked."""
    import os
    from pyhanko.pdf_utils.reader import PdfFileReader
    from pyhanko.sign.validation import validate_pdf_signature
    from pyhanko_certvalidator import ValidationContext
    roots = []
    pem = os.environ.get("TRUST_ROOTS_PEM")
    if pem and os.path.exists(pem):
        from asn1crypto import pem as apem, x509
        with open(pem, "rb") as f:
            for _, _, der in apem.unarmor(f.read(), multiple=True):
                roots.append(x509.Certificate.load(der))
    vc = ValidationContext(trust_roots=roots or None, allow_fetching=False)
    out = {"signatures": [], "trustRootsConfigured": bool(roots)}
    with open(src, "rb") as f:
        r = PdfFileReader(f)
        for sig in r.embedded_signatures:
            try:
                st = validate_pdf_signature(sig, vc)
                out["signatures"].append({
                    "field": sig.field_name,
                    "signer": st.signing_cert.subject.human_friendly if st.signing_cert else None,
                    "signingTime": str(st.signer_reported_dt) if st.signer_reported_dt else None,
                    "intact": bool(st.intact), "valid": bool(st.valid),
                    "trusted": bool(st.trusted) if roots else "unknown (no trust roots configured)",
                    "coverage": str(st.coverage), "modificationLevel": str(st.modification_level),
                })
            except Exception as e:  # report per-signature failure honestly
                out["signatures"].append({"field": sig.field_name, "error": str(e)})
    if not out["signatures"]:
        out["message"] = "This PDF contains no digital signatures."
    print(json.dumps(out))


if __name__ == "__main__":
    cmd, *args = sys.argv[1:]
    try:
        {"pdf2docx": pdf2docx, "pdf2xlsx": pdf2xlsx, "pdf2pptx": pdf2pptx, "verify": verify}[cmd](*args)
    except SystemExit:
        raise
    except Exception as e:
        sys.stderr.write(f"{type(e).__name__}: {e}\n")
        sys.exit(1)
