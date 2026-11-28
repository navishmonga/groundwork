import re
from typing import Dict, Any, List
from backend.app.pipeline.parser import ParsedBlock

def clean_text(raw_text: str) -> str:
    """
    Cleans extracted document text:
    1. Removes non-printable/control characters (preserving newlines/tabs).
    2. De-hyphenates line-wrapped words (e.g., 'docu-\nment' -> 'document').
    3. Normalizes repeated spaces and blank lines.
    """
    if not raw_text:
        return ""

    # Remove null bytes and odd control characters
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", raw_text)

    # De-hyphenate line wraps: letter + hyphen + newline + letter -> letter + letter
    text = re.sub(r"(\w+)-\n(\w+)", r"\1\2", text)

    # Normalize carriage returns
    text = text.replace("\r\n", "\n").replace("\r", "\n")

    # Collapse excessive horizontal whitespace
    text = re.sub(r"[ \t]+", " ", text)

    # Collapse more than 2 consecutive newlines into 2
    text = re.sub(r"\n{3,}", "\n\n", text)

    return text.strip()

def clean_blocks(blocks: List[ParsedBlock]) -> List[ParsedBlock]:
    cleaned = []
    for b in blocks:
        t = clean_text(b.text)
        if t:
            cleaned.append(ParsedBlock(text=t, page_number=b.page_number, section=b.section))
    return cleaned

def extract_metadata_from_blocks(blocks: List[ParsedBlock], filename: str) -> Dict[str, Any]:
    """
    Infers document metadata from cleaned content.
    """
    all_text = " ".join([b.text for b in blocks])
    words = all_text.split()
    word_count = len(words)

    # Inferred title: first non-empty line under 120 chars, or filename
    title = filename
    for b in blocks:
        lines = [line.strip() for line in b.text.split("\n") if line.strip()]
        if lines:
            candidate = lines[0]
            if len(candidate) <= 120:
                title = candidate
                break

    # Maximum page number observed
    pages = [b.page_number for b in blocks if b.page_number is not None]
    page_count = max(pages) if pages else 1

    return {
        "title": title,
        "word_count": word_count,
        "page_count": page_count,
        "character_count": len(all_text)
    }
