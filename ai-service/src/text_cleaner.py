from bs4 import BeautifulSoup


def strip_html(html_text):
    soup = BeautifulSoup(html_text, "html.parser")
    return soup.get_text(separator=" ", strip=True)


def remove_phrases(text, phrases):
    for phrase in phrases:
        text = text.replace(phrase, " ")
    return " ".join(text.split())