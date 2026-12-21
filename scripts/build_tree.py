#!/usr/bin/env python3
"""
StarWishTree 3D Gesture Christmas & 2027 New Year Photo Tree Builder
Pure Python stdlib (optionally uses Pillow if installed for crisp photo resize/compression).

Subcommands:
  doctor       Verify bundled offline 3D + MediaPipe engine integrity.
  build        Generate a standalone offline desktop 8-gesture tree folder (+ optional mobile single-file).
  pack-mobile  Package an existing generated tree folder into ONE WeChat-ready offline HTML file.
  customize    Update title, subtitle, theme, 2027 text, wishes, or photos in place.
  verify       Verify an output folder (and optional mobile HTML) for offline completeness and zero CDN URLs.
"""
from __future__ import annotations

import argparse
import base64
import io
import json
import mimetypes
from pathlib import Path
import re
import shutil
import sys
import urllib.request
import zipfile


SKILL_DIR = Path(__file__).resolve().parent.parent
ENGINE_DIR = SKILL_DIR / "assets" / "tree_app"
FLAT_ASSETS_DIR = SKILL_DIR / "assets"
SAMPLE_PHOTOS_DIR = SKILL_DIR / "samples" / "默认暖冬跨年插画"
FLAT_SAMPLES_DIR = SKILL_DIR / "samples"
MEDIAPIPE_CACHE_DIR = Path.home() / ".starwish_3d_tree_cache" / "mediapipe"

MEDIAPIPE_MIRRORS = [
    "https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/",
    "https://unpkg.com/@mediapipe/hands@0.4.1675469240/",
    "https://raw.githubusercontent.com/magicjacky/starwish-3d-tree/main/assets/tree_app/libs/mediapipe/",
]

VALID_THEMES = ("emerald", "aurora", "sakura", "newyear")
THEME_ALIASES = {
    "emerald": "emerald",
    "浓绿": "emerald",
    "拾光浓绿黑金": "emerald",
    "浓绿黑金": "emerald",
    "黑金": "emerald",
    "绿": "emerald",
    "aurora": "aurora",
    "冰晶": "aurora",
    "极光": "aurora",
    "极光冰晶蓝": "aurora",
    "蓝": "aurora",
    "sakura": "sakura",
    "粉雪": "sakura",
    "粉雪星光心": "sakura",
    "粉色": "sakura",
    "粉": "sakura",
    "爱心": "sakura",
    "newyear": "newyear",
    "跨年": "newyear",
    "2027": "newyear",
    "鎏金红火": "newyear",
    "2027鎏金红火": "newyear",
    "红金": "newyear",
    "新年": "newyear",
}

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}

CORE_ENGINE_FILES = [
    "index.html",
    "css/style.css",
    "libs/three.min.js",
    "js/themes.js",
    "js/audio.js",
    "js/stage3d.js",
    "js/gesture.js",
    "js/cinema.js",
    "js/app.js",
    "data/config.js",
]

MEDIAPIPE_FILES = [
    "hands.js",
    "hands.binarypb",
    "hand_landmark_full.tflite",
    "hand_landmark_lite.tflite",
    "hands_solution_packed_assets.data",
    "hands_solution_packed_assets_loader.js",
    "hands_solution_simd_wasm_bin.js",
    "hands_solution_simd_wasm_bin.wasm",
    "hands_solution_wasm_bin.js",
    "hands_solution_wasm_bin.wasm",
]

REQUIRED_ENGINE_FILES = CORE_ENGINE_FILES + [f"libs/mediapipe/{f}" for f in MEDIAPIPE_FILES]


def resolve_core_asset(rel: str) -> Path | None:
    """Resolve core asset from full layout (assets/tree_app/...) or flattened depth-2 layout (assets/<name>)."""
    p1 = ENGINE_DIR / rel
    if p1.exists():
        return p1
    p2 = FLAT_ASSETS_DIR / Path(rel).name
    if p2.exists():
        return p2
    return None


def resolve_sample_dir() -> Path:
    if SAMPLE_PHOTOS_DIR.exists() and collect_images(SAMPLE_PHOTOS_DIR):
        return SAMPLE_PHOTOS_DIR
    return FLAT_SAMPLES_DIR


def ensure_mediapipe_file(fname: str) -> Path | None:
    """Locate MediaPipe file from bundled repo, local user cache, or download once into user cache."""
    bundled = ENGINE_DIR / "libs" / "mediapipe" / fname
    if bundled.exists() and bundled.stat().st_size > 100:
        return bundled
    cached = MEDIAPIPE_CACHE_DIR / fname
    if cached.exists() and cached.stat().st_size > 100:
        return cached
    MEDIAPIPE_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    tmp = cached.with_suffix(cached.suffix + ".part")
    for base in MEDIAPIPE_MIRRORS:
        url = base + fname
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "StarWishTree-Skill/1.0"})
            with urllib.request.urlopen(req, timeout=25) as resp:
                data = resp.read()
            if len(data) > 100:
                tmp.write_bytes(data)
                tmp.replace(cached)
                return cached
        except Exception:
            continue
    if tmp.exists():
        try:
            tmp.unlink()
        except OSError:
            pass
    return None

DEFAULT_WISHES = [
    "愿这个冬天，有人为你留一盏暖灯",
    "愿所有奔赴，都有温柔的回响",
    "愿我们并肩走过，每一场落雪",
    "2027 此刻，还要一起看这棵树亮起",
]

DEFAULT_CAPTIONS = [
    "愿这个冬天，推开门总有一盏为你留着的暖灯。",
    "天气再冷，也别忘了给自己倒一杯甜热的可可。",
    "把一整年的温柔与好运，都挂在这棵树上送给你。",
    "所念皆星河，愿新的一年平安顺遂、万事胜意。",
    "愿你永远保有对生活的小惊喜，眼里有光。",
    "告别 2026，奔向 2027，来年此刻还要一起看烟花。",
    "这一年很忙，但和你在一起的瞬间我都好好存着。",
    "星光落在树梢，愿你的 2027 轻盈而闪亮。",
]

START_SERVER_PY = """#!/usr/bin/env python3
\"\"\"StarWishTree 本地离线静态服务启动器（显式声明 WASM/JS MIME，零端口冲突）\"\"\"
import functools
import http.server
import os
from pathlib import Path
import threading
import webbrowser


class OfflineTreeHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".wasm": "application/wasm",
        ".data": "application/octet-stream",
        ".tflite": "application/octet-stream",
        ".binarypb": "application/octet-stream",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
    }

    def log_message(self, format, *args):
        pass


def main():
    root = Path(__file__).resolve().parent
    os.chdir(root)
    handler = functools.partial(OfflineTreeHandler, directory=str(root))
    server = None
    port = 8765
    for p in range(8765, 8865):
        try:
            server = http.server.ThreadingHTTPServer(("127.0.0.1", p), handler)
            port = p
            break
        except OSError:
            continue
    if server is None:
        raise RuntimeError("8765-8864 端口全部被占用")
    url = f"http://127.0.0.1:{port}/index.html"
    print("=" * 58)
    print("  隔空手势 3D 圣诞跨年照片树 · 本地离线服务已启动")
    print("=" * 58)
    print(f"本地访问地址：{url}")
    print("玩法提示：进入浏览器后点击右上角「开启手势」并允许摄像头权限。")
    print("重要：游玩期间请保持本窗口开着，关闭本窗口将退出本地服务。")
    print("")
    threading.Timer(0.5, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
"""

WIN_LAUNCHER_BAT = """@echo off
chcp 65001 >nul
title 隔空手势 3D 圣诞跨年照片树（游玩期间请勿关闭）
cd /d "%~dp0"

where py >nul 2>nul
if %errorlevel%==0 (
  py -3 -X utf8 "%~dp0start_server.py"
  goto :end
)

where python >nul 2>nul
if %errorlevel%==0 (
  python -X utf8 "%~dp0start_server.py"
  goto :end
)

echo [提示] 本机未检测到 Python，请先安装 Python 3 或用 WorkBuddy 帮忙启动本地服务。

:end
pause
"""

MAC_LAUNCHER_CMD = """#!/bin/bash
cd "$(dirname "$0")"
python3 -X utf8 "./start_server.py"
"""

README_TXT = """==========================================================
  隔空手势 3D 圣诞跨年照片树 · 玩法与手势说明
==========================================================

【怎么打开电脑完整版（零终端，直接双击网页就能开摄像头手势！）】
1. 直接双击本文件夹里的「点我直接玩_3D圣诞跨年树.html」（推荐用 Chrome 或 Edge 打开）。
2. 全程不弹终端黑窗、不用装 Python、断网也能直接玩！
3. 进入页面后点击右上角「开启手势」并允许摄像头权限，等待约 2 秒模型加载完即可挥手操控。
   * 如果极少数旧版浏览器拦截了离线页摄像头，也可改用文件夹里的备用启动器。

【8 种隔空手势对照】
- 五指张开  -> 整棵树炸成满屏星空，照片水晶球悬浮展开
- 握紧拳头  -> 瞬间聚回 3D 发光圣诞树
- 剪刀手    -> 聚成 3D 浪漫爱心
- OK 手势   -> 聚成「2027」立体星光字阵并自动放烟花
- 手掌平移  -> 360° 随手旋转视角
- 拇食指捏合 -> 先让金色圆环光标套中并点亮某颗照片水晶球，再捏住打开拍立得悄悄话（张开手或握拳收起）
- 竖大拇指  -> 一键切换 4 套电影皮肤（拾光浓绿黑金 / 极光冰晶蓝 / 粉雪星光心 / 2027鎏金红火）
- 单食指指天 -> 一键启动 / 退出 18 秒代码螺旋画树演播（全屏录屏发朋友圈绝佳）

【发微信给朋友 / 家人看手机版】
- 直接把生成的「圣诞跨年星愿树_发微信手机版.html」通过微信发给对方；
- 对方在微信里或手机浏览器点开就能单指旋树、点水晶球看悄悄话、看 2027 烟花和 18 秒演播！
- 提示：手机打开本地离线网页时，系统浏览器会拦截摄像头，因此手机版自动使用触屏交互，完整 8 手势请在电脑端体验。

【键盘快捷操作】
- 数字键 1~5：切换 圣诞树 / 星空球 / 爱心 / 2027跨年 / 花环
- T：切换 4 套皮肤   P：启停 18 秒演播   F：放烟花
- M：开关八音盒音乐  H：隐藏/恢复全部按钮（方便录纯享视频）
"""


def normalize_theme(raw: str | None) -> str:
    if not raw:
        return "emerald"
    key = raw.strip().lower().replace(" ", "")
    for alias, target in THEME_ALIASES.items():
        if alias in key or key == alias:
            return target
    return "emerald"


def parse_wishes(raw: str | None) -> list[str]:
    if not raw:
        return list(DEFAULT_WISHES)
    parts = [p.strip() for p in re.split(r"[|\n]+", raw) if p.strip()]
    return parts if parts else list(DEFAULT_WISHES)


def collect_images(folder: Path) -> list[Path]:
    if not folder.exists() or not folder.is_dir():
        return []
    files = [
        p for p in sorted(folder.iterdir())
        if p.is_file() and p.suffix.lower() in IMAGE_EXTS
    ]
    return files[:12]


def process_photo(src: Path, dst: Path, max_dim: int = 860, crop_bottom_ratio: float = 0.0, jpeg_quality: int = 86) -> Path:
    try:
        from PIL import Image, ImageOps  # type: ignore

        with Image.open(src) as im:
            im = ImageOps.exif_transpose(im)
            if crop_bottom_ratio > 0.0:
                w, h = im.size
                cut = int(h * (1.0 - min(0.18, crop_bottom_ratio)))
                if cut > 64:
                    im = im.crop((0, 0, w, cut))
            # Center-square or fit inside max_dim preserving aspect ratio
            im.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
            if im.mode not in ("RGB",):
                im = im.convert("RGB")
            out_path = dst.with_suffix(".jpg")
            im.save(out_path, format="JPEG", quality=jpeg_quality, optimize=True)
            return out_path
    except Exception:
        shutil.copy2(src, dst)
        return dst


def image_to_data_uri(path: Path, max_dim: int = 512, jpeg_quality: int = 80) -> str:
    try:
        from PIL import Image, ImageOps  # type: ignore

        with Image.open(path) as im:
            im = ImageOps.exif_transpose(im)
            im.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
            if im.mode != "RGB":
                im = im.convert("RGB")
            buf = io.BytesIO()
            im.save(buf, format="JPEG", quality=jpeg_quality, optimize=True)
            b64 = base64.b64encode(buf.getvalue()).decode("ascii")
            return f"data:image/jpeg;base64,{b64}"
    except Exception:
        mime, _ = mimetypes.guess_type(str(path))
        mime = mime or "image/jpeg"
        b64 = base64.b64encode(path.read_bytes()).decode("ascii")
        return f"data:{mime};base64,{b64}"


def clean_photo_title(stem: str, index: int) -> str:
    cleaned = re.sub(r"^\d+[\s._-]+", "", stem).strip()
    return cleaned or f"冬日回忆 #{index + 1}"


def write_config_js(out_dir: Path, config: dict) -> None:
    cfg_path = out_dir / "data" / "config.js"
    cfg_path.parent.mkdir(parents=True, exist_ok=True)
    payload = "window.STARWISH_CONFIG = " + json.dumps(config, ensure_ascii=False, indent=2) + ";\n"
    cfg_path.write_text(payload, encoding="utf-8")


def read_config_js(out_dir: Path) -> dict:
    cfg_path = out_dir / "data" / "config.js"
    if not cfg_path.exists():
        raise FileNotFoundError(f"未找到配置文件：{cfg_path}")
    raw = cfg_path.read_text(encoding="utf-8")
    m = re.search(r"window\.STARWISH_CONFIG\s*=\s*(\{[\s\S]*\})\s*;?", raw)
    if not m:
        raise ValueError(f"无法解析配置文件：{cfg_path}")
    return json.loads(m.group(1))


def cmd_doctor(_args: argparse.Namespace) -> int:
    missing_core = [rel for rel in CORE_ENGINE_FILES if resolve_core_asset(rel) is None]
    bundled_mp = sum(
        1 for f in MEDIAPIPE_FILES
        if (ENGINE_DIR / "libs" / "mediapipe" / f).exists() or (MEDIAPIPE_CACHE_DIR / f).exists()
    )
    samples = collect_images(resolve_sample_dir())
    try:
        import PIL  # type: ignore  # noqa: F401
        has_pil = True
    except Exception:
        has_pil = False

    report = {
        "ok": len(missing_core) == 0,
        "skill_dir": str(SKILL_DIR),
        "layout": "full" if ENGINE_DIR.exists() else "compact_depth2",
        "missing_core_files": missing_core,
        "mediapipe_local_ready": f"{bundled_mp}/{len(MEDIAPIPE_FILES)}",
        "mediapipe_cache_dir": str(MEDIAPIPE_CACHE_DIR),
        "sample_photos_count": len(samples),
        "pillow_available": has_pil,
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if not missing_core else 1


def build_mediapipe_file_bundle(out_dir: Path) -> Path:
    """Pack local MediaPipe binary/WASM assets into a CORS-free JS bundle for direct file:// double-click."""
    mp_dir = out_dir / "libs" / "mediapipe"
    assets = [
        ("hands.binarypb", "application/octet-stream"),
        ("hand_landmark_full.tflite", "application/octet-stream"),
        ("hands_solution_packed_assets.data", "application/octet-stream"),
        ("hands_solution_packed_assets_loader.js", "application/javascript"),
        ("hands_solution_simd_wasm_bin.js", "application/javascript"),
        ("hands_solution_simd_wasm_bin.wasm", "application/wasm"),
        ("hands_solution_wasm_bin.js", "application/javascript"),
        ("hands_solution_wasm_bin.wasm", "application/wasm"),
    ]
    bundle = {}
    for fname, mime in assets:
        fp = mp_dir / fname
        if fp.exists() and fp.stat().st_size > 0:
            bundle[fname] = {
                "m": mime,
                "b": base64.b64encode(fp.read_bytes()).decode("ascii"),
            }
    out_js = mp_dir / "mp_bundle.js"
    out_js.write_text("window.STARWISH_MP_BUNDLE = " + json.dumps(bundle) + ";\n", encoding="utf-8")
    return out_js


def build_photos_into_dir(
    out_dir: Path,
    photos_dir: Path | None,
    captions: list[str] | None,
    crop_watermark: bool = False,
) -> tuple[list[dict], bool]:
    used_default = False
    imgs = collect_images(photos_dir) if photos_dir else []
    if not imgs:
        imgs = collect_images(resolve_sample_dir())
        used_default = True

    dst_photos = out_dir / "photos"
    if dst_photos.exists():
        shutil.rmtree(dst_photos)
    dst_photos.mkdir(parents=True, exist_ok=True)

    photo_entries: list[dict] = []
    cap_list = captions or DEFAULT_CAPTIONS
    for idx, src in enumerate(imgs):
        dst_base = dst_photos / f"{idx + 1:02d}_{src.stem}{src.suffix.lower()}"
        saved = process_photo(
            src,
            dst_base,
            max_dim=900,
            crop_bottom_ratio=0.075 if crop_watermark else 0.0,
            jpeg_quality=88,
        )
        # Embed crisp data URI in config.js so direct file:// double-click never taints WebGL CanvasTexture!
        data_uri = image_to_data_uri(saved, max_dim=760, jpeg_quality=86)
        photo_entries.append({
            "title": clean_photo_title(src.stem, idx),
            "caption": cap_list[idx % len(cap_list)],
            "file": f"photos/{saved.name}",
            "src": data_uri,
        })
    return photo_entries, used_default


def cmd_build(args: argparse.Namespace) -> int:
    out_dir = Path(args.output).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    # Copy offline 3D core engine cleanly (supports both full repo & compact depth-2 package)
    for rel in CORE_ENGINE_FILES:
        src = resolve_core_asset(rel)
        if src is None:
            print(f"[ERROR] 缺少核心引擎文件：{rel}", file=sys.stderr)
            return 1
        dst = out_dir / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)

    # Copy or hydrate local offline MediaPipe 8-gesture model files (cached locally after first fetch)
    mp_ok = 0
    mp_missing: list[str] = []
    for fname in MEDIAPIPE_FILES:
        src_mp = ensure_mediapipe_file(fname)
        if src_mp is not None:
            dst_mp = out_dir / "libs" / "mediapipe" / fname
            dst_mp.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src_mp, dst_mp)
            mp_ok += 1
        else:
            mp_missing.append(fname)

    photos_dir = Path(args.photos).resolve() if args.photos else None
    captions = [c.strip() for c in args.captions.split("|") if c.strip()] if args.captions else None
    photo_entries, used_default = build_photos_into_dir(
        out_dir,
        photos_dir,
        captions,
        crop_watermark=bool(args.crop_watermark),
    )

    theme_key = normalize_theme(args.theme)
    wishes = parse_wishes(args.wishes)
    config = {
        "title": args.title or "把回忆，藏进一树星光",
        "subtitle": args.subtitle or "Merry Christmas & 2027 · 致最特别的你",
        "defaultTheme": theme_key,
        "newYearText": args.newyear_text or "2027",
        "isMobileSingleFile": False,
        "wishes": wishes,
        "photos": photo_entries,
    }
    write_config_js(out_dir, config)

    # Build CORS-free MediaPipe JS bundle so direct file:// double-click supports webcam 8 gestures with ZERO terminal!
    if mp_ok > 0:
        build_mediapipe_file_bundle(out_dir)

    # Create primary direct double-click Chinese entry HTML (identical to index.html)
    direct_html = out_dir / "点我直接玩_3D圣诞跨年树.html"
    shutil.copy2(out_dir / "index.html", direct_html)

    # Keep backup local HTTP launcher quietly for browsers that block file:// camera (e.g. Firefox/Safari)
    (out_dir / "start_server.py").write_text(START_SERVER_PY, encoding="utf-8")
    (out_dir / "备用_本地服务启动器.bat").write_text(WIN_LAUNCHER_BAT, encoding="utf-8", newline="\r\n")
    (out_dir / "手势与玩法说明.txt").write_text(README_TXT, encoding="utf-8")
    # Remove old launcher name if regenerating into existing folder
    old_bat = out_dir / "点我启动手势圣诞跨年树.bat"
    if old_bat.exists():
        old_bat.unlink()

    mobile_out = None
    if args.with_mobile:
        mobile_out = pack_mobile_html(out_dir, out_dir / "圣诞跨年星愿树_发微信手机版.html", wishes=wishes)

    res = {
        "ok": True,
        "output_dir": str(out_dir),
        "direct_open_html": str(direct_html),
        "backup_launcher_windows": str(out_dir / "备用_本地服务启动器.bat"),
        "theme": theme_key,
        "newyear_text": config["newYearText"],
        "photos_count": len(photo_entries),
        "used_default_illustrations": used_default,
        "mobile_html": str(mobile_out) if mobile_out else None,
        "mobile_html_kb": round(mobile_out.stat().st_size / 1024, 1) if mobile_out else None,
    }
    print(json.dumps(res, ensure_ascii=False, indent=2))
    return 0


def pack_mobile_html(
    source_dir: Path,
    out_html: Path,
    wishes: list[str] | None = None,
    title: str | None = None,
    subtitle: str | None = None,
    theme: str | None = None,
    newyear_text: str | None = None,
) -> Path:
    cfg = read_config_js(source_dir)
    if title:
        cfg["title"] = title
    if subtitle:
        cfg["subtitle"] = subtitle
    if theme:
        cfg["defaultTheme"] = normalize_theme(theme)
    if newyear_text:
        cfg["newYearText"] = newyear_text
    if wishes:
        cfg["wishes"] = wishes
    cfg["isMobileSingleFile"] = True

    embedded_photos = []
    for p in cfg.get("photos", []):
        file_rel = str(p.get("file", ""))
        src_val = str(p.get("src", ""))
        img_path = (source_dir / file_rel).resolve() if file_rel else None
        if img_path and img_path.exists():
            data_uri = image_to_data_uri(img_path, max_dim=540, jpeg_quality=80)
        elif src_val.startswith("data:image/"):
            data_uri = src_val
        else:
            fallback_path = (source_dir / src_val).resolve()
            if fallback_path.exists():
                data_uri = image_to_data_uri(fallback_path, max_dim=540, jpeg_quality=80)
            else:
                continue
        embedded_photos.append({
            "title": p.get("title", ""),
            "caption": p.get("caption", ""),
            "src": data_uri,
        })
    cfg["photos"] = embedded_photos

    html_tpl = (source_dir / "index.html").read_text(encoding="utf-8")
    css_code = (source_dir / "css" / "style.css").read_text(encoding="utf-8")
    three_code = (source_dir / "libs" / "three.min.js").read_text(encoding="utf-8")
    themes_code = (source_dir / "js" / "themes.js").read_text(encoding="utf-8")
    audio_code = (source_dir / "js" / "audio.js").read_text(encoding="utf-8")
    stage_code = (source_dir / "js" / "stage3d.js").read_text(encoding="utf-8")
    cinema_code = (source_dir / "js" / "cinema.js").read_text(encoding="utf-8")
    app_code = (source_dir / "js" / "app.js").read_text(encoding="utf-8")
    cfg_js = "window.STARWISH_CONFIG = " + json.dumps(cfg, ensure_ascii=False) + ";"

    def safe_script(js: str) -> str:
        return js.replace("</script>", "<\\/script>")

    inline_scripts = "\n".join([
        f"<script>{safe_script(three_code)}</script>",
        f"<script>{safe_script(themes_code)}</script>",
        f"<script>{safe_script(audio_code)}</script>",
        f"<script>{safe_script(stage_code)}</script>",
        f"<script>{safe_script(cinema_code)}</script>",
        f"<script>{safe_script(cfg_js)}</script>",
        f"<script>{safe_script(app_code)}</script>",
    ])

    packed = html_tpl.replace(
        '<link rel="stylesheet" href="css/style.css" />',
        f"<style>\n{css_code}\n</style>",
    )
    packed = re.sub(
        r"<!-- Pure Local Scripts[\s\S]*?</body>",
        lambda _m: inline_scripts + "\n</body>",
        packed,
    )

    out_html.parent.mkdir(parents=True, exist_ok=True)
    out_html.write_text(packed, encoding="utf-8")
    return out_html


def cmd_pack_mobile(args: argparse.Namespace) -> int:
    src_dir = Path(args.dir).resolve()
    out_html = Path(args.output).resolve() if args.output else (src_dir / "圣诞跨年星愿树_发微信手机版.html")
    wishes = parse_wishes(args.wishes) if args.wishes else None
    saved = pack_mobile_html(
        src_dir,
        out_html,
        wishes=wishes,
        title=args.title,
        subtitle=args.subtitle,
        theme=args.theme,
        newyear_text=args.newyear_text,
    )
    print(json.dumps({
        "ok": True,
        "mobile_html": str(saved),
        "size_kb": round(saved.stat().st_size / 1024, 1),
    }, ensure_ascii=False, indent=2))
    return 0


def cmd_customize(args: argparse.Namespace) -> int:
    out_dir = Path(args.dir).resolve()
    cfg = read_config_js(out_dir)

    if args.title:
        cfg["title"] = args.title
    if args.subtitle:
        cfg["subtitle"] = args.subtitle
    if args.theme:
        cfg["defaultTheme"] = normalize_theme(args.theme)
    if args.newyear_text:
        cfg["newYearText"] = args.newyear_text
    if args.wishes:
        cfg["wishes"] = parse_wishes(args.wishes)
    if args.photos:
        captions = [c.strip() for c in args.captions.split("|") if c.strip()] if args.captions else None
        photo_entries, _ = build_photos_into_dir(
            out_dir,
            Path(args.photos).resolve(),
            captions,
            crop_watermark=bool(args.crop_watermark),
        )
        cfg["photos"] = photo_entries

    write_config_js(out_dir, cfg)
    mobile_out = None
    if args.with_mobile:
        mobile_out = pack_mobile_html(out_dir, out_dir / "圣诞跨年星愿树_发微信手机版.html")

    print(json.dumps({
        "ok": True,
        "updated_dir": str(out_dir),
        "title": cfg["title"],
        "theme": cfg["defaultTheme"],
        "newyear_text": cfg["newYearText"],
        "photos_count": len(cfg.get("photos", [])),
        "mobile_html": str(mobile_out) if mobile_out else None,
    }, ensure_ascii=False, indent=2))
    return 0


def cmd_verify(args: argparse.Namespace) -> int:
    out_dir = Path(args.dir).resolve()
    issues: list[str] = []

    for rel in REQUIRED_ENGINE_FILES:
        if not (out_dir / rel).exists():
            issues.append(f"缺少文件：{rel}")

    if not (out_dir / "点我直接玩_3D圣诞跨年树.html").exists():
        issues.append("缺少直开主网页：点我直接玩_3D圣诞跨年树.html")
    if not (out_dir / "libs" / "mediapipe" / "mp_bundle.js").exists():
        issues.append("缺少免终端手势离线包：libs/mediapipe/mp_bundle.js")

    # Verify zero external http/https CDN references in HTML & custom JS
    ext_url_re = re.compile(r"https?://", re.I)
    for rel in ("index.html", "css/style.css", "js/themes.js", "js/audio.js", "js/stage3d.js", "js/gesture.js", "js/cinema.js", "js/app.js", "data/config.js"):
        fp = out_dir / rel
        if fp.exists():
            txt = fp.read_text(encoding="utf-8", errors="ignore")
            hits = ext_url_re.findall(txt)
            if hits:
                issues.append(f"{rel} 发现 {len(hits)} 处外部 http/https 引用")

    cfg = read_config_js(out_dir)
    for p in cfg.get("photos", []):
        src = str(p.get("src", ""))
        if not src.startswith("data:image/") and not (out_dir / src).exists():
            issues.append(f"照片缺失：{src}")

    mobile_html = out_dir / "圣诞跨年星愿树_发微信手机版.html"
    mobile_kb = round(mobile_html.stat().st_size / 1024, 1) if mobile_html.exists() else None
    if mobile_html.exists():
        mtxt = mobile_html.read_text(encoding="utf-8", errors="ignore")
        # Ignore http://www.w3.org inside SVG/Three if any; check external script/link src
        bad_tags = re.findall(r'(?:src|href)=["\']https?://', mtxt, re.I)
        if bad_tags:
            issues.append(f"手机单文件发现外部资源链接：{bad_tags[:3]}")

    print(json.dumps({
        "ok": len(issues) == 0,
        "dir": str(out_dir),
        "photos_count": len(cfg.get("photos", [])),
        "theme": cfg.get("defaultTheme"),
        "newyear_text": cfg.get("newYearText"),
        "mobile_html_kb": mobile_kb,
        "issues": issues,
    }, ensure_ascii=False, indent=2))
    return 0 if not issues else 1


def main() -> int:
    parser = argparse.ArgumentParser(description="StarWishTree 3D Gesture Photo Christmas & 2027 New Year Tree Builder")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("doctor", help="检查离线引擎完整性")

    p_build = sub.add_parser("build", help="一键生成完整离线桌面版（可选同时生成微信手机单文件版）")
    p_build.add_argument("--output", required=True, help="输出文件夹路径")
    p_build.add_argument("--photos", default=None, help="本地照片文件夹路径（留空或为空目录时自动使用 6 张无水印暖冬跨年插画）")
    p_build.add_argument("--theme", default="emerald", help="默认皮肤：emerald / aurora / sakura / newyear（支持中文名）")
    p_build.add_argument("--title", default="把回忆，藏进一树星光", help="主标题")
    p_build.add_argument("--subtitle", default="Merry Christmas & 2027 · 致最特别的你", help="副标题")
    p_build.add_argument("--newyear-text", default="2027", help="跨年 3D 立体星光字阵（默认 2027）")
    p_build.add_argument("--wishes", default=None, help="18 秒演播 4 句祝福，用 | 分隔")
    p_build.add_argument("--captions", default=None, help="每张照片水晶球的悄悄话，用 | 分隔")
    p_build.add_argument("--crop-watermark", action="store_true", help="自动裁切照片底部 7.5%% 以去除常见 AI 生图平台右下角水印")
    p_build.add_argument("--with-mobile", action="store_true", help="同时打包微信手机触屏离线单文件 HTML")

    p_mob = sub.add_parser("pack-mobile", help="把已生成的成品打包成微信可直开的手机离线单文件 HTML")
    p_mob.add_argument("--dir", required=True, help="已生成的树成品文件夹路径")
    p_mob.add_argument("--output", default=None, help="输出单文件 HTML 路径（默认存在成品文件夹内）")
    p_mob.add_argument("--wishes", default=None, help="覆盖演播 4 句祝福，用 | 分隔")
    p_mob.add_argument("--title", default=None, help="覆盖主标题")
    p_mob.add_argument("--subtitle", default=None, help="覆盖副标题")
    p_mob.add_argument("--theme", default=None, help="覆盖默认皮肤")
    p_mob.add_argument("--newyear-text", default=None, help="覆盖跨年 3D 立体字阵")

    p_cust = sub.add_parser("customize", help="在已有成品上原地改标题/皮肤/2027字阵/祝福/照片（不重写 3D 代码）")
    p_cust.add_argument("--dir", required=True, help="已生成的成品文件夹路径")
    p_cust.add_argument("--photos", default=None, help="替换新的照片文件夹")
    p_cust.add_argument("--theme", default=None, help="新默认皮肤")
    p_cust.add_argument("--title", default=None, help="新主标题")
    p_cust.add_argument("--subtitle", default=None, help="新副标题")
    p_cust.add_argument("--newyear-text", default=None, help="新跨年立体字阵")
    p_cust.add_argument("--wishes", default=None, help="新演播 4 句祝福，用 | 分隔")
    p_cust.add_argument("--captions", default=None, help="新照片悄悄话，用 | 分隔")
    p_cust.add_argument("--crop-watermark", action="store_true", help="替换照片时自动裁切底部 7.5%% 水印")
    p_cust.add_argument("--with-mobile", action="store_true", help="顺便刷新手机离线单文件 HTML")

    p_ver = sub.add_parser("verify", help="验证成品文件夹与手机单文件的离线完整性")
    p_ver.add_argument("--dir", required=True, help="待验证成品文件夹路径")

    args = parser.parse_args()
    if args.cmd == "doctor":
        return cmd_doctor(args)
    if args.cmd == "build":
        return cmd_build(args)
    if args.cmd == "pack-mobile":
        return cmd_pack_mobile(args)
    if args.cmd == "customize":
        return cmd_customize(args)
    if args.cmd == "verify":
        return cmd_verify(args)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
