import re
from pathlib import Path
from typing import Any

import pandas as pd
import pymupdf as fitz
from docx import Document as WordDocument
from pptx import Presentation

Record = dict[str, Any]


def clean_text(text: str) -> str:
    """Normalize horizontal whitespace while preserving line and table structure."""
    normalized = str(text).replace("\r\n", "\n").replace("\r", "\n")
    lines = [re.sub(r"[ \t\f\v]+", " ", line).strip() for line in normalized.split("\n")]
    collapsed = re.sub(r"\n{3,}", "\n\n", "\n".join(lines))
    return collapsed.strip()


def make_record(
    number: int,
    text: str,
    location_type: str,
    label: str,
) -> Record | None:
    cleaned = clean_text(text)
    if not cleaned:
        return None

    return {
        "page": number,
        "text": cleaned,
        "location_type": location_type,
        "location_label": label,
    }


def extract_pdf_pages(file_path: str) -> list[Record]:
    records: list[Record] = []
    document = fitz.open(file_path)

    try:
        for page_number, page in enumerate(document, start=1):
            record = make_record(
                page_number,
                page.get_text("text"),
                "page",
                f"Page {page_number}",
            )
            if record:
                records.append(record)
    finally:
        document.close()

    return records


def extract_docx(file_path: str) -> list[Record]:
    document = WordDocument(file_path)
    records: list[Record] = []

    paragraphs = [
        p.text.strip()
        for p in document.paragraphs
        if p.text.strip()
    ]

    for table in document.tables:
        for row in table.rows:
            row_text = " | ".join(cell.text.strip() for cell in row.cells)
            if row_text.strip(" |"):
                paragraphs.append(row_text)

    group_size = 10
    for start in range(0, len(paragraphs), group_size):
        group = paragraphs[start : start + group_size]
        record = make_record(
            len(records) + 1,
            "\n".join(group),
            "section",
            f"Word section {len(records) + 1}",
        )
        if record:
            records.append(record)

    return records


def extract_pptx(file_path: str) -> list[Record]:
    presentation = Presentation(file_path)
    records: list[Record] = []

    for slide_number, slide in enumerate(presentation.slides, start=1):
        parts: list[str] = []

        for shape in slide.shapes:
            if shape.has_text_frame and shape.text.strip():
                parts.append(shape.text.strip())

            if shape.has_table:
                for row in shape.table.rows:
                    parts.append(" | ".join(cell.text.strip() for cell in row.cells))

        record = make_record(
            slide_number,
            "\n".join(parts),
            "slide",
            f"Slide {slide_number}",
        )
        if record:
            records.append(record)

    return records


def extract_excel(file_path: str) -> list[Record]:
    records: list[Record] = []
    sheets = pd.read_excel(file_path, sheet_name=None, header=None)
    record_number = 0
    rows_per_record = 30

    for sheet_name, dataframe in sheets.items():
        dataframe = dataframe.fillna("")

        for start in range(0, len(dataframe), rows_per_record):
            section = dataframe.iloc[start : start + rows_per_record]
            text = (
                f"Sheet: {sheet_name}\n"
                "Columns and rows:\n"
                + section.to_string(index=False, header=False)
            )
            record_number += 1
            record = make_record(
                record_number,
                text,
                "sheet",
                f"Sheet {sheet_name}, rows {start + 1}-{start + len(section)}",
            )
            if record:
                records.append(record)

    return records


def extract_csv(file_path: str) -> list[Record]:
    try:
        dataframe = pd.read_csv(file_path).fillna("")
    except pd.errors.EmptyDataError:
        return []

    records: list[Record] = []
    rows_per_record = 30

    for start in range(0, len(dataframe), rows_per_record):
        section = dataframe.iloc[start : start + rows_per_record]
        text = "CSV data:\n" + section.to_string(index=False)
        record = make_record(
            len(records) + 1,
            text,
            "rows",
            f"Rows {start + 1}-{start + len(section)}",
        )
        if record:
            records.append(record)

    return records


def extract_text_file(file_path: str) -> list[Record]:
    content = Path(file_path).read_text(encoding="utf-8-sig", errors="replace")
    paragraphs = [
        p.strip()
        for p in re.split(r"\n\s*\n", content)
        if p.strip()
    ]

    records: list[Record] = []
    group_size = 10

    for start in range(0, len(paragraphs), group_size):
        group = paragraphs[start : start + group_size]
        record = make_record(
            len(records) + 1,
            "\n\n".join(group),
            "section",
            f"Text section {len(records) + 1}",
        )
        if record:
            records.append(record)

    return records


def extract_document(file_path: str) -> list[Record]:
    extension = Path(file_path).suffix.lower()
    extractors = {
        ".pdf": extract_pdf_pages,
        ".docx": extract_docx,
        ".pptx": extract_pptx,
        ".xlsx": extract_excel,
        ".xls": extract_excel,
        ".csv": extract_csv,
        ".txt": extract_text_file,
        ".md": extract_text_file,
    }

    extractor = extractors.get(extension)
    if extractor is None:
        raise ValueError(f"Unsupported file format: {extension}")

    records = extractor(file_path)
    if not records:
        raise ValueError("No readable text was found in this document.")

    return records
