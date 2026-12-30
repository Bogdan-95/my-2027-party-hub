import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

def read_index() -> str:
    return (ROOT / "index.html").read_text(encoding="utf-8")

def test_required_files_exist_and_non_empty() -> None:
    required = [
        "index.html",
        "manifest.webmanifest",
        "sw.js",
        "assets/ascii-tree.js",
        "assets/icon-192.png",
        "assets/icon-512.png",
    ]
    for rel in required:
        p = ROOT / rel
        assert p.exists(), f"Отсутствует файл: {rel}"
        assert p.stat().st_size > 0, f"Файл пустой: {rel}"

def test_no_eight_person_limit() -> None:
    html = read_index().lower()
    assert "8 взрослых" not in html, "В index.html осталось упоминание '8 взрослых'"

def test_live_tab_present() -> None:
    html = read_index()
    assert "tab-live" in html, "Не найдена вкладка Живые"
    assert "Живые активности" in html, "Не найден заголовок Живые активности"

def test_toasts_present() -> None:
    html = read_index()
    assert "throwToastBtn" in html, "Не найдена кнопка тоста"
    assert "TOASTS" in html, "Не найден массив тостов"

def test_ascii_tree_wired() -> None:
    html = read_index()
    assert "ascii-tree.js" in html, "ascii-tree.js не подключён"
    js = (ROOT / "assets" / "ascii-tree.js").read_text(encoding="utf-8")
    assert "GOAT_ART" in js or "🐐" in js or "goat" in js.lower(), "Не найдена анимация козы"

def test_html_syntax_basic() -> None:
    html = read_index()
    assert "</html>" in html.lower()
    assert "<script" in html.lower()

def test_font_3x5_has_happy_new_year_letters() -> None:
    js = (ROOT / "assets" / "ascii-tree.js").read_text(encoding="utf-8")
    for ch in "HAPPYNEWYEAR":
        assert f'"{ch}"' in js, f"В FONT_3X5 нет буквы {ch}"

def test_no_broken_game_links() -> None:
    html = read_index()
    assert "fishbowl.online" not in html, "Осталась битая ссылка fishbowl.online"
    assert "impostergame.app" not in html, "Осталась битая ссылка impostergame.app"

def test_karaoke_no_duplicate_urls() -> None:
    html = read_index()
    import re
    urls = re.findall(r'url:\s*"([^"]+)"', html)
    karaoke_urls = [u for u in urls if "rutube" in u.lower()]
    assert len(karaoke_urls) == len(set(karaoke_urls)), "В KARAOKE есть дубликаты URL"

def test_no_music_toggle() -> None:
    html = read_index()
    assert "musicToggleBtn" not in html, "Осталась кнопка музыки"
    assert "startMusic" not in html, "Остался код музыки"

if __name__ == "__main__":
    tests = [v for k, v in list(globals().items()) if k.startswith("test_") and callable(v)]
    failed = 0
    for fn in tests:
        try:
            fn()
            print(f"PASS  {fn.__name__}")
        except AssertionError as exc:
            failed += 1
            print(f"FAIL  {fn.__name__}: {exc}")
    print(f"\nИтого: {len(tests) - failed}/{len(tests)} пройдено")
    sys.exit(1 if failed else 0)
