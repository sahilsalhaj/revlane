import re
import unicodedata
from dataclasses import dataclass
from decimal import Decimal
from typing import Iterable


TOKEN_RE = re.compile(r"[a-z0-9]+")
ALPHA_NUM_RE = re.compile(r"([a-z]+)([0-9]+)|([0-9]+)([a-z]+)")
SYNONYMS = {
    "gtr": ["gt", "r", "gtr"],
    "gtr34": ["gt", "r", "34", "r34"],
    "r34": ["r", "34", "r34"],
    "minigt": ["mini", "gt", "minigt"],
    "kaidohouse": ["kaido", "house", "kaidohouse"],
}


def normalize_query(value: str) -> str:
    ascii_value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    return "".join(TOKEN_RE.findall(ascii_value.lower()))


def tokenize(value: str) -> list[str]:
    raw_tokens = TOKEN_RE.findall(unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii").lower())
    tokens: list[str] = []
    for token in raw_tokens:
        tokens.append(token)
        for match in ALPHA_NUM_RE.finditer(token):
            split_parts = [part for part in match.groups() if part]
            tokens.extend(split_parts)
    normalized = normalize_query(value)
    tokens.extend(SYNONYMS.get(normalized, []))
    tokens.extend(SYNONYMS.get("".join(raw_tokens), []))
    return dedupe(tokens)


def dedupe(values: Iterable[str]) -> list[str]:
    seen: set[str] = set()
    output: list[str] = []
    for value in values:
        if value and value not in seen:
            output.append(value)
            seen.add(value)
    return output


def edit_distance_limited(left: str, right: str, limit: int = 2) -> int:
    if abs(len(left) - len(right)) > limit:
        return limit + 1
    previous = list(range(len(right) + 1))
    for index, left_char in enumerate(left, start=1):
        current = [index]
        row_min = current[0]
        for right_index, right_char in enumerate(right, start=1):
            insert = current[right_index - 1] + 1
            delete = previous[right_index] + 1
            replace = previous[right_index - 1] + (left_char != right_char)
            value = min(insert, delete, replace)
            current.append(value)
            row_min = min(row_min, value)
        if row_min > limit:
            return limit + 1
        previous = current
    return previous[-1]


@dataclass(frozen=True)
class SearchDocument:
    id: str
    name: str
    brand: str
    scale: str
    tags: list[str]
    price: Decimal
    quantity_remaining: int
    vehicle_brand: str = ""
    slug: str = ""
    description: str = ""
    seller_internal_tag: str | None = None


def build_search_document_text(
    name: str,
    slug: str,
    description: str,
    brand: str,
    scale: str,
    tags: list[str],
    seller_internal_tag: str | None,
    vehicle_brand: str = "",
) -> str:
    raw = " ".join([name, slug, description, brand, vehicle_brand, scale, " ".join(tags), seller_internal_tag or ""])
    tokens = tokenize(raw)
    return " ".join(dedupe([raw.lower(), normalize_query(raw), *tokens]))


def score_document(query: str, doc: SearchDocument) -> float:
    normalized_query = normalize_query(query)
    if not normalized_query:
        return 0

    fields = {
        "name": doc.name,
        "slug": doc.slug,
        "description": doc.description,
        "brand": doc.brand,
        "vehicle_brand": doc.vehicle_brand,
        "scale": doc.scale,
        "tags": " ".join(doc.tags),
        "seller_internal_tag": doc.seller_internal_tag or "",
    }
    haystack = " ".join(fields.values())
    normalized_haystack = normalize_query(haystack)
    score = 0.0

    if normalized_query == normalize_query(doc.name):
        score += 260
    if normalized_query == normalize_query(doc.brand):
        score += 180
    if normalized_query == normalize_query(doc.vehicle_brand):
        score += 170
    if normalized_query in [normalize_query(tag) for tag in doc.tags]:
        score += 150
    if normalize_query(doc.name).startswith(normalized_query):
        score += 120
    if normalized_query in normalized_haystack:
        score += 95

    query_tokens = tokenize(query)
    field_weights = {
        "name": 34,
        "slug": 22,
        "brand": 30,
        "vehicle_brand": 29,
        "scale": 12,
        "tags": 28,
        "description": 8,
        "seller_internal_tag": 14,
    }
    for token in query_tokens:
        normalized_token = normalize_query(token)
        for field, value in fields.items():
            field_tokens = tokenize(value)
            normalized_value = normalize_query(value)
            weight = field_weights[field]
            if normalized_token == normalized_value:
                score += weight * 4
            elif normalized_token in [normalize_query(field_token) for field_token in field_tokens]:
                score += weight * 3
            elif normalized_value.startswith(normalized_token):
                score += weight * 1.75
            elif normalized_token in normalized_value:
                score += weight
            elif len(normalized_token) >= 4:
                best_distance = min(
                    (edit_distance_limited(normalized_token, normalize_query(field_token), 2) for field_token in field_tokens),
                    default=3,
                )
                if best_distance == 1:
                    score += weight * 1.25
                elif best_distance == 2 and len(normalized_token) >= 6:
                    score += weight * 0.65

    if len(query_tokens) > 1:
        searchable_tokens = set(tokenize(haystack))
        matched_tokens = sum(1 for token in query_tokens if normalize_query(token) in searchable_tokens)
        score += (matched_tokens / len(query_tokens)) * 40

    if doc.quantity_remaining > 0:
        score += 4

    return round(score, 3)


def rank_documents(query: str, docs: Iterable[SearchDocument]) -> list[tuple[SearchDocument, float]]:
    scored = [(doc, score_document(query, doc)) for doc in docs]
    return sorted((item for item in scored if item[1] > 0), key=lambda item: item[1], reverse=True)
