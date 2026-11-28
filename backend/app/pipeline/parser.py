from pathlib import Path
from typing import List, Dict, Any, Optional
import pypdf
import docx

class ParsedBlock:
    def __init__(self, text: str, page_number: Optional[int] = None, section: Optional[str] = None):
        self.text = text
        self.page_number = page_number
        self.section = section

    def to_dict(self) -> Dict[str, Any]:
        return {
            "text": self.text,
            "page_number": self.page_number,
            "section": self.section
        }

def parse_pdf(file_path: Path) -> List[ParsedBlock]:
    """
    Page-aware PDF text extractor using pypdf.
    Preserves 1-indexed page number for accurate RAG citations.
    """
    blocks: List[ParsedBlock] = []
    reader = pypdf.PdfReader(str(file_path))
    for page_idx, page in enumerate(reader.pages):
        page_num = page_idx + 1
        page_text = page.extract_text() or ""
        if page_text.strip():
            blocks.append(ParsedBlock(
                text=page_text,
                page_number=page_num,
                section=f"Page {page_num}"
            ))
    return blocks

def parse_docx(file_path: Path) -> List[ParsedBlock]:
    """
    DOCX parser preserving headings and structural sections.
    """
    blocks: List[ParsedBlock] = []
    doc = docx.Document(str(file_path))
    current_section = "Introduction"
    current_paragraphs: List[str] = []

    for paragraph in doc.paragraphs:
        text = paragraph.text.strip()
        if not text:
            continue
        
        # Check if heading
        if paragraph.style.name.startswith("Heading"):
            if current_paragraphs:
                blocks.append(ParsedBlock(
                    text="\n".join(current_paragraphs),
                    page_number=1,
                    section=current_section
                ))
                current_paragraphs = []
            current_section = text
        else:
            current_paragraphs.append(text)

    if current_paragraphs:
        blocks.append(ParsedBlock(
            text="\n".join(current_paragraphs),
            page_number=1,
            section=current_section
        ))

    return blocks

def parse_txt(file_path: Path) -> List[ParsedBlock]:
    """
    TXT parser with multi-encoding fallback.
    """
    content = ""
    for encoding in ("utf-8", "utf-8-sig", "latin-1", "cp1252"):
        try:
            with open(file_path, "r", encoding=encoding) as f:
                content = f.read()
            break
        except UnicodeDecodeError:
            continue

    if not content.strip():
        return []

    # Break large text into logical sections if double-newline separated
    sections = [s.strip() for s in content.split("\n\n") if s.strip()]
    return [ParsedBlock(text=s, page_number=1, section=f"Section {i+1}") for i, s in enumerate(sections)]

def extract_document_blocks(file_path: Path, file_type: str) -> List[ParsedBlock]:
    ext = file_type.lower().lstrip(".")
    if ext == "pdf":
        return parse_pdf(file_path)
    elif ext in ("docx", "doc"):
        return parse_docx(file_path)
    elif ext in ("txt", "md", "markdown"):
        return parse_txt(file_path)
    else:
        raise ValueError(f"Unsupported file format: .{ext}. Supported formats are PDF, DOCX, TXT.")
