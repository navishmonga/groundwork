import re
from typing import List, Dict, Any, Optional
from backend.app.pipeline.parser import ParsedBlock

class ChunkData:
    def __init__(
        self,
        chunk_index: int,
        text: str,
        token_count: int,
        page_number: Optional[int] = None,
        section: Optional[str] = None
    ):
        self.chunk_index = chunk_index
        self.text = text
        self.token_count = token_count
        self.page_number = page_number
        self.section = section

    def to_dict(self) -> Dict[str, Any]:
        return {
            "chunk_index": self.chunk_index,
            "text": self.text,
            "token_count": self.token_count,
            "page_number": self.page_number,
            "section": self.section
        }

def estimate_tokens(text: str) -> int:
    """
    Fast, reliable heuristic: ~4 characters per token for English text.
    """
    return max(1, len(text) // 4)

def split_into_sentences(text: str) -> List[str]:
    # Split on sentence boundaries (. ! ?) followed by space or newline
    parts = re.split(r'(?<=[.!?])\s+', text)
    return [p.strip() for p in parts if p.strip()]

def chunk_document_blocks(
    blocks: List[ParsedBlock],
    chunk_size: int = 800,
    chunk_overlap: int = 150
) -> List[ChunkData]:
    """
    Splits document blocks into overlapping chunks while preserving
    page number and section provenance.
    """
    if chunk_overlap >= chunk_size:
        chunk_overlap = chunk_size // 4

    chunks: List[ChunkData] = []
    chunk_index = 0

    for block in blocks:
        text = block.text
        if len(text) <= chunk_size:
            chunks.append(ChunkData(
                chunk_index=chunk_index,
                text=text,
                token_count=estimate_tokens(text),
                page_number=block.page_number,
                section=block.section
            ))
            chunk_index += 1
            continue

        sentences = split_into_sentences(text)
        current_chunk_sentences: List[str] = []
        current_length = 0

        for sentence in sentences:
            sentence_len = len(sentence) + 1
            if current_length + sentence_len > chunk_size and current_chunk_sentences:
                chunk_str = " ".join(current_chunk_sentences).strip()
                chunks.append(ChunkData(
                    chunk_index=chunk_index,
                    text=chunk_str,
                    token_count=estimate_tokens(chunk_str),
                    page_number=block.page_number,
                    section=block.section
                ))
                chunk_index += 1

                # Calculate overlap: keep recent sentences up to chunk_overlap
                overlap_sentences: List[str] = []
                overlap_len = 0
                for s in reversed(current_chunk_sentences):
                    if overlap_len + len(s) + 1 <= chunk_overlap:
                        overlap_sentences.insert(0, s)
                        overlap_len += len(s) + 1
                    else:
                        break

                current_chunk_sentences = overlap_sentences
                current_length = sum(len(s) + 1 for s in current_chunk_sentences)

            current_chunk_sentences.append(sentence)
            current_length += sentence_len

        if current_chunk_sentences:
            chunk_str = " ".join(current_chunk_sentences).strip()
            chunks.append(ChunkData(
                chunk_index=chunk_index,
                text=chunk_str,
                token_count=estimate_tokens(chunk_str),
                page_number=block.page_number,
                section=block.section
            ))
            chunk_index += 1

    return chunks
