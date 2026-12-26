from bs4 import BeautifulSoup


def strip_html(html_text):
    soup = BeautifulSoup(html_text, "html.parser")
    return soup.get_text(separator=" ", strip=True)


def remove_phrases(text, phrases):
    for phrase in phrases:
        text = text.replace(phrase, " ")
    return " ".join(text.split())


def normalize_separators(text, canonical, alternatives):
    for alt in alternatives:
        text = text.replace(alt, canonical)
    return text


def strip_trailing_markers(text, markers):
    text = text.rstrip()
    for marker in markers:
        if text.endswith(marker):
            text = text[: -len(marker)].rstrip()
    return text
