"""How close the recording is to the text. Whisper writes figures ("39 %"), the text has words ("trente-neuf pour cent")."""
import re, unicodedata
from difflib import SequenceMatcher
from num2words import num2words

flat = lambda s: re.sub(r"[\W_]", "", unicodedata.normalize("NFD", s.lower()).encode("ascii", "ignore").decode())
def spell(s, lang, how):
    s = re.sub(r"(?<=\d)[ \u00a0\u202f.](?=\d{3}(?!\d))" if lang == "fr" else r"(?<=\d),(?=\d{3}(?!\d))", "", s).replace("%", " pour cent " if lang == "fr" else " percent ").replace("$", " dollars ").replace("€", " euros ")
    def one(m):
        x = m[0].replace(",", ".")
        try: return " " + (" ".join(num2words(int(d), lang=lang) for d in x if d.isdigit()) if how == "digits" else num2words(int(x), lang=lang, to="year") if how == "year" and re.fullmatch(r"\d{4}", x) else num2words(float(x) if "." in x else int(x), lang=lang)) + " "
        except Exception: return m[0]
    return re.sub(r"\d+(?:[.,]\d+)?", one, s)
def closeness(text, heard, lang):
    a = flat(text); return max(SequenceMatcher(None, a, flat(spell(heard, lang, h) if h else heard), autojunk=False).ratio() for h in ("", "words", "year", "digits"))
