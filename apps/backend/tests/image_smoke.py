"""
Runtime smoke test for one backend process: ``api`` or ``worker``.

It exercises the code paths whose dependencies are imported lazily, by a library on our
behalf, or only reached through a fallback branch, so a package missing from an extra
shows up here instead of in production. Importing the entrypoint does not find these:
``transformers`` is imported by langchain inside ``embed_query``, and the chat-upload
fallbacks swallow ``ImportError`` and return a "libraries not available" string.

Run it inside a built image, where it proves that image's own dependency set
(``uv sync --extra api`` or ``--extra worker``), its system binaries and its baked-in
data, with no network:

    docker run --rm -i --network none <image> python - api < tests/image_smoke.py

``tests/test_image_smoke.py`` runs the same checks under pytest with ``--lenient``, which
skips the checks that need tesseract, ffmpeg, git or the NLTK data on the host and
never downloads that data.

Everything it reads is generated in a temp directory; nothing is fetched.
"""

from __future__ import annotations

import json
import logging
import os
import shutil
import struct
import sys
import tempfile
import traceback
import warnings
import zipfile
from unittest import mock

LIBRARIES_NOT_AVAILABLE = "libraries not available"


# ---------------------------------------------------------------------------
# Fixtures, generated with the libraries both processes already ship.
# ---------------------------------------------------------------------------


def _make_docx_with_header_only(path: str) -> str:
    """A DOCX whose only text is in the page header: python-docx's body walk finds nothing."""
    import docx

    document = docx.Document()
    document.sections[0].header.paragraphs[0].text = "smoke header text"
    document.save(path)
    return "smoke header text"


def _make_xlsx(path: str) -> str:
    import openpyxl

    workbook = openpyxl.Workbook()
    sheet = workbook.active
    sheet.append(["name", "value"])
    sheet.append(["smoke cell text", 42])
    workbook.save(path)
    return "smoke cell text"


def _biff12_record(record_id: int, payload: bytes = b"") -> bytes:
    """One BIFF12 record: the type as pyxlsb's ids store it (little-endian), then a 7-bit varint length."""
    out = bytearray(record_id.to_bytes(1 if record_id <= 0xFF else 2, "little"))
    length = len(payload)
    while True:
        byte, length = length & 0x7F, length >> 7
        out.append(byte | (0x80 if length else 0))
        if not length:
            return bytes(out) + payload


def _biff12_string(text: str) -> bytes:
    return struct.pack("<I", len(text)) + text.encode("utf-16-le")


def _make_xlsb(path: str) -> str:
    """A one-sheet XLSB. No library we ship writes the format, so the parts are built here.

    The cell text goes through the shared-string table, the way Excel stores it. The
    package carries [Content_Types].xml because unstructured checks it is OOXML first.
    """
    rows = [["name", "value"], ["smoke xlsb text", 42]]
    strings: list[str] = []

    sheet = _biff12_record(0x0181)  # WORKSHEET
    sheet += _biff12_record(0x0194, struct.pack("<4I", 0, len(rows) - 1, 0, 1))  # DIMENSION
    sheet += _biff12_record(0x0191)  # SHEETDATA
    for row_index, row in enumerate(rows):
        sheet += _biff12_record(0x0000, struct.pack("<I", row_index) + bytes(21))  # ROW
        for col_index, value in enumerate(row):
            cell = struct.pack("<II", col_index, 0)
            if isinstance(value, str):
                strings.append(value)
                sheet += _biff12_record(0x0007, cell + struct.pack("<I", len(strings) - 1))  # STRING
            else:
                sheet += _biff12_record(0x0005, cell + struct.pack("<d", value))  # FLOAT
    sheet += _biff12_record(0x0192) + _biff12_record(0x0182)  # /SHEETDATA, /WORKSHEET

    shared = _biff12_record(0x019F, struct.pack("<II", len(strings), len(strings)))  # SST
    for text in strings:
        shared += _biff12_record(0x0013, b"\x00" + _biff12_string(text))  # SI
    shared += _biff12_record(0x01A0)  # /SST

    book = _biff12_record(0x0183) + _biff12_record(0x018F)  # WORKBOOK, SHEETS
    book += _biff12_record(  # SHEET
        0x019C, struct.pack("<II", 0, 1) + _biff12_string("rId1") + _biff12_string("Sheet1")
    )
    book += _biff12_record(0x0190) + _biff12_record(0x0184)  # /SHEETS, /WORKBOOK

    with zipfile.ZipFile(path, "w") as package:
        package.writestr(
            "[Content_Types].xml",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="bin" ContentType="application/vnd.ms-excel.sheet.binary.macroEnabled.main"/>'
            "</Types>",
        )
        package.writestr(
            "xl/_rels/workbook.bin.rels",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" Target="worksheets/sheet1.bin" Type='
            '"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet"/>'
            "</Relationships>",
        )
        package.writestr("xl/workbook.bin", book)
        package.writestr("xl/worksheets/sheet1.bin", sheet)
        package.writestr("xl/sharedStrings.bin", shared)
    return "smoke xlsb text"


def _make_pptx(path: str) -> str:
    import pptx

    presentation = pptx.Presentation()
    slide = presentation.slides.add_slide(presentation.slide_layouts[0])
    slide.shapes.title.text = "smoke slide title"
    presentation.save(path)
    return "smoke slide title"


# unstructured asks NLTK whether a lone cell or a body paragraph is a sentence. The table
# and the title slide above never get that far, so these two fixtures carry one.
SMOKE_SENTENCE = "The farmers planted the corn early because the spring was warm."


def _make_xlsx_with_sentence(path: str) -> str:
    import openpyxl

    workbook = openpyxl.Workbook()
    sheet = workbook.active
    sheet["A1"] = "name"
    sheet["B1"] = "value"
    sheet["A2"] = "corn"
    sheet["B2"] = 42
    sheet["A4"] = SMOKE_SENTENCE
    workbook.save(path)
    return SMOKE_SENTENCE


def _make_pptx_with_sentence(path: str) -> str:
    import pptx

    presentation = pptx.Presentation()
    slide = presentation.slides.add_slide(presentation.slide_layouts[1])
    slide.shapes.title.text = "smoke slide title"
    slide.placeholders[1].text = SMOKE_SENTENCE
    presentation.save(path)
    return SMOKE_SENTENCE


def _make_pdf(path: str) -> str:
    import fitz

    document = fitz.open()
    document.new_page().insert_text((72, 72), "smoke pdf text")
    document.save(path)
    document.close()
    return "smoke pdf text"


def _page_text(documents) -> str:
    return "\n".join(document.page_content for document in documents)


# ---------------------------------------------------------------------------
# API checks
# ---------------------------------------------------------------------------


def check_api_entrypoint(tmp: str, lenient: bool) -> None:
    """The module gunicorn loads, with everything it imports at module level."""
    # main.py builds its SQLAlchemy engine at import time and refuses to without a database
    # configuration. The engine is lazy, so a host that cannot resolve is enough.
    for name, value in (
        ("POSTGRES_USERNAME", "smoke"),
        ("POSTGRES_PASSWORD", "smoke"),
        ("POSTGRES_ENDPOINT", "db.invalid"),
        ("POSTGRES_PORT", "5432"),
        ("POSTGRES_DATABASE", "smoke"),
    ):
        os.environ.setdefault(name, value)

    import ai_ta_backend.main  # noqa: F401


class _FakeTokenizer:
    """Stands in for the tokenizer AutoTokenizer would download from the Hugging Face hub."""

    def encode(self, text, add_special_tokens=False):
        self._words = text.split()
        return list(range(len(self._words)))

    def decode(self, token_ids):
        return " ".join(self._words[i] for i in token_ids)


def check_api_embeddings_without_tiktoken(tmp: str, lenient: bool) -> None:
    """Every embedding model except text-embedding-ada-002 takes langchain's transformers path.

    Same construction as RetrievalService.__init__ and _resolve_embedding_client. The HTTP
    call is answered in-process and the tokenizer download is replaced, so the only real
    things under test are the import of ``transformers`` and the request it leads to.
    """
    import httpx
    import openai
    import transformers
    from langchain.embeddings.openai import OpenAIEmbeddings

    requests_seen = []

    def embeddings_endpoint(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        requests_seen.append(body)
        inputs = body["input"] if isinstance(body["input"], list) else [body["input"]]
        return httpx.Response(
            200,
            json={
                "object": "list",
                "model": body["model"],
                "usage": {"prompt_tokens": 1, "total_tokens": 1},
                "data": [
                    {"object": "embedding", "index": i, "embedding": [0.1, 0.2, 0.3]}
                    for i, _ in enumerate(inputs)
                ],
            },
        )

    api_base = "http://embeddings.invalid/v1"
    client = OpenAIEmbeddings(
        model="Qwen/Qwen3-Embedding-8B",
        openai_api_key="smoke",
        openai_api_base=api_base,
        tiktoken_enabled=False,
        # The sync client, with its transport swapped for the in-process endpoint above.
        client=openai.OpenAI(
            api_key="smoke",
            base_url=api_base,
            http_client=httpx.Client(transport=httpx.MockTransport(embeddings_endpoint)),
        ).embeddings,
    )
    with mock.patch.object(
        transformers.AutoTokenizer, "from_pretrained", return_value=_FakeTokenizer()
    ):
        document_vector = client.embed_documents(["a chunk of an uploaded chat file"])[0]
        query_vector = client.embed_query("Instruct: retrieve\nQuery: smoke")

    assert len(document_vector) == 3 and len(query_vector) == 3, (document_vector, query_vector)
    assert [r["model"] for r in requests_seen] == ["Qwen/Qwen3-Embedding-8B"] * 2, requests_seen
    assert requests_seen[0]["input"] == ["a chunk of an uploaded chat file"], requests_seen[0]


def check_api_chat_upload_fallbacks(tmp: str, lenient: bool) -> None:
    """The second-chance loaders behind /process-chat-file must load, not report missing libraries."""
    from langchain.document_loaders import (
        Docx2txtLoader,
        UnstructuredExcelLoader,
        UnstructuredPowerPointLoader,
    )

    from ai_ta_backend.service.retrieval_service import RetrievalService

    docx_path = os.path.join(tmp, "header_only.docx")
    header_text = _make_docx_with_header_only(docx_path)
    # Through the service: the primary python-docx pass finds no body text, so the result
    # comes from the Docx2txtLoader fallback (or from its "not available" string).
    extracted = RetrievalService._extract_docx_content(None, docx_path)
    assert LIBRARIES_NOT_AVAILABLE not in extracted, extracted
    assert header_text in extracted, extracted
    assert header_text in _page_text(Docx2txtLoader(docx_path).load())

    xlsx_path = os.path.join(tmp, "sheet.xlsx")
    cell_text = _make_xlsx(xlsx_path)
    assert cell_text in _page_text(UnstructuredExcelLoader(xlsx_path, mode="elements").load())

    # openpyxl cannot open .xlsb, so the text only comes from the fallback, which needs pyxlsb.
    xlsb_path = os.path.join(tmp, "sheet.xlsb")
    xlsb_text = _make_xlsb(xlsb_path)
    extracted = RetrievalService._extract_excel_content(None, xlsb_path)
    assert LIBRARIES_NOT_AVAILABLE not in extracted, extracted
    assert xlsb_text in extracted, extracted

    pptx_path = os.path.join(tmp, "deck.pptx")
    title_text = _make_pptx(pptx_path)
    assert title_text in _page_text(UnstructuredPowerPointLoader(pptx_path).load())


# ---------------------------------------------------------------------------
# Worker checks
# ---------------------------------------------------------------------------


def _import_worker_modules():
    """Import worker.py and ingest.py the way the image runs them: by bare name, from their folder."""
    import ai_ta_backend

    rabbitmq_dir = os.path.join(os.path.dirname(ai_ta_backend.__file__), "rabbitmq")
    sys.path.insert(0, rabbitmq_dir)
    import ingest
    import worker

    return worker, ingest


def check_worker_entrypoint(tmp: str, lenient: bool) -> None:
    _import_worker_modules()


def check_worker_document_loaders(tmp: str, lenient: bool) -> None:
    """The loaders ingest.py uses, taken from its own namespace so the import path is the real one."""
    _, ingest = _import_worker_modules()

    docx_path = os.path.join(tmp, "header_only.docx")
    header_text = _make_docx_with_header_only(docx_path)
    assert header_text in _page_text(ingest.Docx2txtLoader(docx_path).load())

    xlsx_path = os.path.join(tmp, "sheet.xlsx")
    cell_text = _make_xlsx(xlsx_path)
    assert cell_text in _page_text(ingest.UnstructuredExcelLoader(xlsx_path, mode="elements").load())

    xlsb_path = os.path.join(tmp, "sheet.xlsb")
    xlsb_text = _make_xlsb(xlsb_path)
    assert xlsb_text in _page_text(ingest.UnstructuredExcelLoader(xlsb_path, mode="elements").load())

    pptx_path = os.path.join(tmp, "deck.pptx")
    title_text = _make_pptx(pptx_path)
    assert title_text in _page_text(ingest.UnstructuredPowerPointLoader(pptx_path).load())

    pdf_path = os.path.join(tmp, "page.pdf")
    pdf_text = _make_pdf(pdf_path)
    with ingest.fitz.open(pdf_path) as document:
        assert pdf_text in document[0].get_text()
    with ingest.pdfplumber.open(pdf_path) as pdf:
        assert pdf_text in pdf.pages[0].extract_text()


def check_worker_system_binaries(tmp: str, lenient: bool) -> None:
    """tesseract, ffmpeg and git are installed by the Dockerfile, not by uv."""
    _, ingest = _import_worker_modules()

    missing = [name for name in ("tesseract", "ffmpeg", "git") if shutil.which(name) is None]
    if missing and lenient:
        raise _Skipped(f"not installed on this host: {', '.join(missing)}")
    assert not missing, f"missing from the image: {missing}"

    image = ingest.Image.new("RGB", (240, 80), "white")
    assert isinstance(ingest.pytesseract.image_to_string(image), str)

    # mp3 encode and decode both shell out to ffmpeg.
    mp3_path = os.path.join(tmp, "silence.mp3")
    ingest.AudioSegment.silent(duration=300).export(mp3_path, format="mp3")
    assert len(ingest.AudioSegment.from_file(mp3_path, "mp3")) > 0

    import git

    assert git.Git().version().startswith("git version")


def check_nltk_data(tmp: str, lenient: bool) -> None:
    """unstructured needs these two NLTK packages; both Dockerfiles bake them in (a runtime fetch gets a 403).

    The API reaches them through the chat-upload fallbacks (.xls, .xlt, .xla), the worker through ingest.
    """
    import nltk

    try:
        nltk.data.find("tokenizers/punkt_tab")
        nltk.data.find("taggers/averaged_perceptron_tagger_eng")
    except LookupError:
        if lenient:
            raise _Skipped("NLTK data not downloaded on this host")
        raise

    from langchain.document_loaders import UnstructuredExcelLoader, UnstructuredPowerPointLoader

    xlsx_path = os.path.join(tmp, "sentence.xlsx")
    sentence = _make_xlsx_with_sentence(xlsx_path)
    assert sentence in _page_text(UnstructuredExcelLoader(xlsx_path, mode="elements").load())

    pptx_path = os.path.join(tmp, "sentence.pptx")
    sentence = _make_pptx_with_sentence(pptx_path)
    assert sentence in _page_text(UnstructuredPowerPointLoader(pptx_path).load())


# ---------------------------------------------------------------------------


class _Skipped(Exception):
    pass


CHECKS = {
    "api": [
        check_api_entrypoint,
        check_api_embeddings_without_tiktoken,
        check_api_chat_upload_fallbacks,
        check_nltk_data,
    ],
    "worker": [
        check_worker_entrypoint,
        check_worker_document_loaders,
        check_worker_system_binaries,
        check_nltk_data,
    ],
}


def main(argv: list[str]) -> int:
    args = [a for a in argv if not a.startswith("--")]
    if len(args) != 1 or args[0] not in CHECKS:
        print(f"usage: image_smoke.py {{{'|'.join(CHECKS)}}} [--lenient]", file=sys.stderr)
        return 2
    lenient = "--lenient" in argv

    # The worker configures DEBUG logging on import and langchain warns on every legacy
    # import path; neither helps read a pass/fail list.
    warnings.filterwarnings("ignore")
    logging.disable(logging.WARNING)

    if lenient:
        # ingest.py downloads its NLTK data on import when it is missing. In an image that
        # is the Dockerfile's job and the run has no network; on a developer machine or a
        # CI runner the smoke test should not fetch anything either.
        import nltk

        nltk.download = lambda *args, **kwargs: False

    failed = 0
    for check in CHECKS[args[0]]:
        with tempfile.TemporaryDirectory() as tmp:
            try:
                check(tmp, lenient)
            except _Skipped as skipped:
                print(f"SKIP {check.__name__}: {skipped}", flush=True)
            except Exception:
                failed += 1
                print(f"FAIL {check.__name__}", flush=True)
                traceback.print_exc()
            else:
                print(f"ok   {check.__name__}", flush=True)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
