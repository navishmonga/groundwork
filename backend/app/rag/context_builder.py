from typing import List, Dict, Any, Tuple

def build_context_block(chunks: List[Dict[str, Any]]) -> Tuple[str, Dict[int, Dict[str, Any]]]:
    """
    Constructs a delimited context string from retrieved chunks and
    returns a mapping of 1-based source indices to chunk metadata.
    """
    if not chunks:
        return "No relevant context found in workspace documents.", {}

    context_segments = []
    source_map: Dict[int, Dict[str, Any]] = {}

    for idx, chunk in enumerate(chunks, start=1):
        filename = chunk.get("filename", "Unknown Document")
        page = chunk.get("page_number")
        section = chunk.get("section")
        
        prov_parts = [f"Doc: {filename}"]
        if page:
            prov_parts.append(f"p.{page}")
        if section and section != f"Page {page}":
            prov_parts.append(f"sec: {section}")

        header = f"[Source {idx} | {', '.join(prov_parts)}]"
        body = chunk.get("text", "").strip()
        context_segments.append(f"{header}\n{body}")

        source_map[idx] = {
            "source_idx": idx,
            "document_id": chunk.get("document_id"),
            "filename": filename,
            "chunk_id": chunk.get("id"),
            "page_number": page,
            "section": section,
            "excerpt": body[:240] + ("..." if len(body) > 240 else "")
        }

    formatted_context = "\n\n".join(context_segments)
    return formatted_context, source_map
