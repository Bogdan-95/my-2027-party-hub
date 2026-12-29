import math
import os
import struct
import time
import zlib

t0 = time.time()


def write_png(path, w, h, rgb_bytes):
    def chunk(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    raw = bytearray()
    stride = w * 3
    for y in range(h):
        raw.append(0)
        raw.extend(rgb_bytes[y * stride : (y + 1) * stride])
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
    with open(path, "wb") as f:
        f.write(
            b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", ihdr)
            + chunk(b"IDAT", zlib.compress(bytes(raw), 6))
            + chunk(b"IEND", b"")
        )


def write_ico_from_png(ico_path, png_path):
    with open(png_path, "rb") as f:
        png_data = f.read()
    # ICO header (6 bytes) + 1 entry (16 bytes) + PNG payload
    header = struct.pack("<HHH", 0, 1, 1)
    entry = struct.pack("<BBBBHHII", 64, 64, 0, 0, 1, 32, len(png_data), 22)
    with open(ico_path, "wb") as f:
        f.write(header + entry + png_data)


def render_icon(size):
    buf = bytearray(size * size * 3)
    cx = size * 0.5
    # Precompute colors
    bg = (5, 11, 9)
    gold = (245, 196, 81)
    orange = (249, 115, 22)
    red = (220, 38, 38)
    trunk = (120, 62, 32)
    tiers = [
        (0.18, 0.41, 0.18, (22, 128, 79)),
        (0.30, 0.56, 0.26, (16, 102, 64)),
        (0.45, 0.72, 0.33, (11, 79, 50)),
    ]
    ornaments = [
        (0.50, 0.31, 0.028, red),
        (0.42, 0.43, 0.030, gold),
        (0.58, 0.45, 0.028, orange),
        (0.49, 0.54, 0.032, gold),
        (0.36, 0.62, 0.030, red),
        (0.64, 0.61, 0.030, gold),
        (0.51, 0.66, 0.028, orange),
    ]
    inv = 1.0 / size
    idx = 0
    for y in range(size):
        ny = y * inv
        dy_glow = ny - 0.48
        for x in range(size):
            nx = x * inv
            dx = nx - 0.5
            # Background + emerald glow
            d2 = dx * dx + dy_glow * dy_glow
            g_boost = max(0.0, 1.0 - d2 * 3.8)
            r = int(bg[0] + 10 * g_boost)
            g = int(bg[1] + 55 * g_boost)
            b = int(bg[2] + 35 * g_boost)

            # Gold border
            if (0.04 <= nx <= 0.96 and 0.04 <= ny <= 0.96) and (
                nx < 0.055 or nx > 0.945 or ny < 0.055 or ny > 0.945
            ):
                r, g, b = 212, 175, 55

            # Trunk
            if 0.455 <= nx <= 0.545 and 0.69 <= ny <= 0.80:
                r, g, b = trunk

            # Spruce tiers
            for ty, by, hw, col in tiers:
                if ty <= ny <= by:
                    span = hw * (ny - ty) / (by - ty)
                    if abs(dx) <= span:
                        r, g, b = col
                        if abs(abs(dx) - span) < 0.008:
                            r, g, b = gold
                        break

            # Star on top
            sdx, sdy = nx - 0.5, ny - 0.155
            sd = math.hypot(sdx, sdy)
            if sd < 0.07:
                ang = math.atan2(sdy, sdx) + math.pi / 2
                star_r = 0.045 + 0.022 * math.cos(5 * ang)
                if sd <= star_r:
                    r, g, b = 255, 226, 130

            # Ornaments
            for ox, oy, orad, ocol in ornaments:
                if (nx - ox) ** 2 + (ny - oy) ** 2 <= orad * orad:
                    r, g, b = ocol
                    break

            buf[idx] = r
            buf[idx + 1] = g
            buf[idx + 2] = b
            idx += 3
    return buf


os.makedirs("test_assets", exist_ok=True)
for fname, sz in [
    ("icon-192.png", 192),
    ("icon-512.png", 512),
    ("apple-touch-icon.png", 180),
    ("_fav64.png", 64),
]:
    write_png(f"test_assets/{fname}", sz, sz, render_icon(sz))
write_ico_from_png("test_assets/favicon.ico", "test_assets/_fav64.png")
os.remove("test_assets/_fav64.png")

# OG preview 1200x630 (scale icon into center-left on dark emerald canvas)
# To keep it super fast, render 600x315 and double, or render 1200x630 directly? Let's test speed.
t1 = time.time()
print(f"Icons generated in {t1 - t0:.2f}s")
for f in sorted(os.listdir("test_assets")):
    print(f, os.path.getsize(f"test_assets/{f}"), "bytes")
