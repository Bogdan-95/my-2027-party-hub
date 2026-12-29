import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent


class LinkAndMetaParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.links: list[dict[str, str]] = []
        self.assets: list[str] = []
        self.scripts_open = 0
        self.scripts_close = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr_map = {k: (v or "") for k, v in attrs}
        if tag == "a" and "href" in attr_map:
            self.links.append(attr_map)
        if tag == "link" and attr_map.get("href"):
            self.assets.append(attr_map["href"])
        if tag in ("img", "script") and attr_map.get("src"):
            self.assets.append(attr_map["src"])
        if tag == "script":
            self.scripts_open += 1

    def handle_endtag(self, tag: str) -> None:
        if tag == "script":
            self.scripts_close += 1


def read_index() -> str:
    index_path = ROOT / "index.html"
    assert index_path.exists(), "index.html отсутствует в корне репозитория"
    return index_path.read_text(encoding="utf-8")


def test_required_files_exist_and_non_empty() -> None:
    required = [
        "index.html",
        "manifest.webmanifest",
        "sw.js",
        ".github/workflows/deploy.yml",
        "assets/icon-192.png",
        "assets/icon-512.png",
        "assets/apple-touch-icon.png",
        "assets/favicon.ico",
    ]
    for rel in required:
        p = ROOT / rel
        assert p.exists(), f"Отсутствует файл: {rel}"
        assert p.stat().st_size > 0, f"Файл пустой (0 байт): {rel}"


def test_no_junk_files_in_repo() -> None:
    zone_files = list(ROOT.rglob("*Zone.Identifier"))
    assert not zone_files, f"Найдены лишние Zone.Identifier: {zone_files}"


def test_manifest_valid_and_icons_exist() -> None:
    raw = (ROOT / "manifest.webmanifest").read_text(encoding="utf-8")
    data = json.loads(raw)
    assert data.get("name"), "В manifest.webmanifest нет поля name"
    assert data.get("start_url") == "./", "start_url должен быть './' для GitHub Pages"
    icons = data.get("icons", [])
    assert len(icons) >= 2, "В manifest.webmanifest должно быть минимум 2 иконки"
    for icon in icons:
        src = icon["src"].lstrip("./")
        assert (ROOT / src).exists(), f"Иконка из манифеста не найдена: {src}"


def test_service_worker_has_lifecycle_handlers() -> None:
    sw = (ROOT / "sw.js").read_text(encoding="utf-8")
    for event_name in ("install", "activate", "fetch"):
        assert f'"{event_name}"' in sw or f"'{event_name}'" in sw, (
            f"В sw.js отсутствует обработчик '{event_name}'"
        )


def test_deploy_workflow_configured() -> None:
    yml = (ROOT / ".github/workflows/deploy.yml").read_text(encoding="utf-8")
    assert "actions/upload-pages-artifact" in yml, "В deploy.yml нет upload-pages-artifact"
    assert "actions/deploy-pages" in yml, "В deploy.yml нет deploy-pages"


def test_html_syntax_and_no_broken_comments() -> None:
    html = read_index()
    assert "<!—" not in html, "Найден сломанный комментарий '<!—', замени на '<!--'"
    assert "</html>" in html.lower(), "Отсутствует закрывающий тег </html>"
    parser = LinkAndMetaParser()
    parser.feed(html)
    assert parser.scripts_open == parser.scripts_close, (
        f"Несоответствие тегов <script>: открыто {parser.scripts_open}, закрыто {parser.scripts_close}"
    )


def test_local_asset_references_exist() -> None:
    html = read_index()
    parser = LinkAndMetaParser()
    parser.feed(html)
    for ref in parser.assets:
        if ref.startswith(("http://", "https://", "data:", "//")):
            continue
        clean = ref.split("?")[0].split("#")[0].lstrip("./")
        if clean:
            assert (ROOT / clean).exists(), f"Битая локальная ссылка в index.html: {ref}"


def test_external_links_valid_and_safe_for_ios() -> None:
    html = read_index()
    parser = LinkAndMetaParser()
    parser.feed(html)

    skip_domains = (
        "fonts.googleapis.com",
        "fonts.gstatic.com",
        "cdn.tailwindcss.com",
        "www.w3.org",
        "cdn.jsdelivr.net",
        "unpkg.com",
        "cdnjs.cloudflare.com",
        "github.io",
    )

    found_urls = {a["href"] for a in parser.links if a["href"].startswith(("http://", "https://"))}
    for match in re.findall(r'https?://[^\s"\'<>`\\]+', html):
        clean = re.sub(r"\$\{[^}]+\}", "test", match).rstrip("),;")
        found_urls.add(clean)

    app_urls = [u for u in found_urls if not any(d in u for d in skip_domains)]
    assert len(app_urls) >= 8, f"Слишком мало внешних ссылок: {len(app_urls)}"

    rutube_links = []
    youtube_links = []
    for href in app_urls:
        parsed = urlparse(href)
        assert parsed.scheme == "https", f"Ссылка не на HTTPS: {href}"
        assert " " not in href, f"В URL есть пробел: {href}"
        if "rutube.ru" in parsed.netloc:
            rutube_links.append(href)
        if "youtube.com" in parsed.netloc or "youtu.be" in parsed.netloc:
            youtube_links.append(href)

    assert len(youtube_links) >= 1, "Не найдены ссылки на YouTube"
    assert len(rutube_links) >= 1, "Не найдены ссылки на RuTube"
    assert 'target="_blank"' in html or "target='_blank'" in html, "В шаблоне ссылок нет target='_blank'"
    assert "noopener" in html, "В шаблоне ссылок нет rel='noopener'"


def test_core_features_present_in_index() -> None:
    html = read_index()
    assert "+03:00" in html or "Europe/Moscow" in html, "Не найдена привязка таймера к МСК"
    assert "богдан" in html.lower(), "Не найдена проверка имени администратора"
    assert re.search(r"AudioContext|webkitAudioContext", html), "Не найден Web Audio API"




def test_ascii_tree_module_wired() -> None:
    js_path = ROOT / "assets" / "ascii-tree.js"
    assert js_path.exists() and js_path.stat().st_size > 1000, "assets/ascii-tree.js отсутствует"
    assert "ascii-tree.js" in read_index(), "assets/ascii-tree.js не подключён в index.html"
    sw_text = (ROOT / "sw.js").read_text(encoding="utf-8")
    assert "ascii-tree.js" in sw_text, "assets/ascii-tree.js не добавлен в sw.js"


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
