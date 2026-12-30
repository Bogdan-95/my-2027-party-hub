import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

def read_index() -> str:
    return (ROOT / "index.html").read_text(encoding="utf-8")

def read_js() -> str:
    return (ROOT / "assets" / "ascii-tree.js").read_text(encoding="utf-8")

def test_no_test_button_in_tree():
    js = read_js()
    html = read_index()
    assert "ascii-btn-demo" not in js, "Кнопка Тест всё ещё в ascii-tree.js"
    assert "Тест: 5 сек" not in js, "Текст кнопки Тест остался в JS"
    assert "ascii-btn-demo" not in html, "Кнопка Тест в HTML"

def test_rebuild_and_salute_buttons():
    js = read_js()
    assert "ascii-btn-rebuild" in js, "Нет кнопки Пересобрать"
    assert "ascii-btn-firework" in js, "Нет кнопки Салют"
    assert "Пересобрать" in js and "Салют" in js

def test_karaoke_section():
    html = read_index()
    assert "tab-karaoke" in html
    assert "KARAOKE" in html
    assert "rutube.ru" in html
    assert "renderKaraoke" in html

def test_fants_section():
    html = read_index()
    assert "tab-fants" in html
    assert "drawFantBtn" in html
    assert "FANTS" in html
    assert "Вытянуть фант" in html

def test_local_scoreboard():
    html = read_index()
    assert "tab-scoreboard" in html
    assert "localStorage" in html
    assert "addPlayerBtn" in html
    assert "partyPlayers" in html

def test_games_links():
    html = read_index()
    assert "target=\"_blank\"" in html
    assert "smehlist.online" in html
    assert "garticphone.com" in html

def test_colors_not_swamp():
    html = read_index().lower()
    assert "#f5c451" in html or "goldwarm" in html
    assert "#f97316" in html or "fieryorange" in html

def test_tree_fullscreen_hints():
    js = read_js()
    assert "82vh" in js or "max-height: 82vh" in js, "Ёлка не на весь экран"
    assert "ascii-countdown" in js

def test_no_syntax_error_in_scoreboard():
    html = read_index()
    # Ensure the broken quote pattern is gone
    assert 'class="text-sageGold">Пока никого нет' in html or "Пока никого нет" in html
    assert '|| "<li class="text-sageGold"' not in html, "Сломанная строка табло всё ещё есть"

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
    print(f"\nРасширенные: {len(tests) - failed}/{len(tests)} пройдено")
    sys.exit(1 if failed else 0)
