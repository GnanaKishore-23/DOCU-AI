
import re
import csv
from pathlib import Path

import pymupdf as fitz
import pandas as pd
from docx import Document as WordDocument
from pptx import Presentation


def clean_text(text: str) -> str:
    return re.sub(r"\s+", " ", str(text)).strip()


def make_record(number: int, text: str, location_type: str, label: str):
    text = clean_text(text)

    if not text:
        return None

    return {
        "page": number,
        "text": text,
        "location_type": location_type,
        "location_label": label
    }


# PDF extraction
def extract_pdf_pages(file_path: str):
    records = []
    document = fitz.open(file_path)

    try:
        for page_number, page in enumerate(document, start=1):
            record = make_record(
                page_number,
                page.get_text("text"),
                "page",
                f"Page {page_number}"
            )

            if record:
                records.append(record)
    finally:
        document.close()

    return records


# Word extraction
def extract_docx(file_path: str):
    document = WordDocument(file_path)
    records = []

    paragraphs = [
        p.text.strip()
        for p in document.paragraphs
        if p.text.strip()
    ]

    # Include table content
    for table_index, table in enumerate(document.tables, start=1):
        for row in table.rows:
            paragraphs.append(
                " | ".join(cell.text.strip() for cell in row.cells)
            )

    # Group paragraphs to create useful retrieval units
    group_size = 10

    for start in range(0, len(paragraphs), group_size):
        group = paragraphs[start:start + group_size]

        record = make_record(
            len(records) + 1,
            "\n".join(group),
            "section",
            f"Word section {len(records) + 1}"
        )

        if record:
            records.append(record)

    return records


# PowerPoint extraction
def extract_pptx(file_path: str):
    presentation = Presentation(file_path)
    records = []

    for slide_number, slide in enumerate(
        presentation.slides, start=1
    ):
        parts = []

        for shape in slide.shapes:
            if shape.has_text_frame:
                if shape.text.strip():
                    parts.append(shape.text.strip())

            if shape.has_table:
                for row in shape.table.rows:
                    parts.append(
                        " | ".join(cell.text for cell in row.cells)
                    )

        record = make_record(
            slide_number,
            "\n".join(parts),
            "slide",
            f"Slide {slide_number}"
        )

        if record:
            records.append(record)

    return records


# Excel extraction
def extract_excel(file_path: str):
    records = []

    sheets = pd.read_excel(
        file_path,
        sheet_name=None,
        header=None
    )

    record_number = 0

    for sheet_name, dataframe in sheets.items():
        dataframe = dataframe.fillna("")

        rows_per_record = 30

        for start in range(0, len(dataframe), rows_per_record):
            section = dataframe.iloc[
                start:start + rows_per_record
            ]

            text = (
                f"Sheet: {sheet_name}\n"
                f"Columns and rows:\n"
                + section.to_string(index=False, header=False)
            )

            record_number += 1

            record = make_record(
                record_number,
                text,
                "sheet",
                f"Sheet {sheet_name}, rows "
                f"{start + 1}-{start + len(section)}"
            )

            if record:
                records.append(record)

    return records


# CSV extraction
def extract_csv(file_path: str):
    dataframe = pd.read_csv(file_path).fillna("")
    records = []

    rows_per_record = 30

    for start in range(0, len(dataframe), rows_per_record):
        section = dataframe.iloc[
            start:start + rows_per_record
        ]

        text = (
            "CSV data:\n"
            + section.to_string(index=False)
        )

        record = make_record(
            len(records) + 1,
            text,
            "rows",
            f"Rows {start + 1}-{start + len(section)}"
        )

        if record:
            records.append(record)

    return records


# TXT and Markdown extraction
def extract_text_file(file_path: str):
    content = Path(file_path).read_text(
        encoding="utf-8-sig",
        errors="replace"
    )

    paragraphs = [
        p.strip()
        for p in re.split(r"\n\s*\n", content)
        if p.strip()
    ]

    records = []
    group_size = 10

    for start in range(0, len(paragraphs), group_size):
        group = paragraphs[start:start + group_size]

        record = make_record(
            len(records) + 1,
            "\n".join(group),
            "section",
            f"Text section {len(records) + 1}"
        )

        if record:
            records.append(record)

    return records


# Main file-type dispatcher
def extract_document(file_path: str):
    extension = Path(file_path).suffix.lower()

    extractors = {
        ".pdf": extract_pdf_pages,
        ".docx": extract_docx,
        ".pptx": extract_pptx,
        ".xlsx": extract_excel,
        ".xls": extract_excel,
        ".csv": extract_csv,
        ".txt": extract_text_file,
        ".md": extract_text_file
    }

    extractor = extractors.get(extension)

    if extractor is None:
        raise ValueError(
            f"Unsupported file format: {extension}"
        )

    records = extractor(file_path)

    if not records:
        raise ValueError(
            "No readable text was found in this document."
        )

    return records
