import json
import shutil
import hashlib
from pathlib import Path
from PIL import Image, ImageOps

BRAIN = Path(r"C:\Users\28488\.gemini\antigravity\brain")
SITE = Path(r"c:\Users\28488\Desktop\vibe知识大赏\portfolio-site")
ASSETS = SITE / "assets"
GEN_DIR = ASSETS / "generated_interiors"
GEN_DIR.mkdir(parents=True, exist_ok=True)

# 4 newly generated exact-logo Concept Interior CGI renders + 3 Round-1 concept renders (BYD/Li Auto/XPENG)
SPECS = [
    ("xiaomi_ev_concept_interior_v2_3x4_1797934860361.jpg", "小米 · 赛博流体概念座舱", "小米_赛博流体概念座舱.jpg"),
    ("nio_concept_interior_3x4_1797934866570.jpg", "蔚来 · 极光浮岛概念座舱", "蔚来_极光浮岛概念座舱.jpg"),
    ("tesla_concept_interior_3x4_1797934846620.jpg", "特斯拉 · 星舰极简概念座舱", "特斯拉_星舰极简概念座舱.jpg"),
    ("arcfox_concept_interior_v2_3x4_1797934901259.jpg", "极狐 · 冰晶几何概念座舱", "极狐_冰晶几何概念座舱.jpg"),
    ("byd_luxury_ev_cockpit_3x4_final_1797934368777.jpg", "比亚迪 · 曜红禅意概念座舱", "比亚迪_曜红禅意座舱.jpg"),
    ("li_auto_smart_cockpit_3x4_1797934317525.jpg", "理想 · 苍穹云端概念座舱", "理想_苍穹云端座舱.jpg"),
    ("xpeng_flagship_cockpit_twilight_3x4_1797934330249.jpg", "小鹏 · 星轨未来概念座舱", "小鹏_星轨未来座舱.jpg"),
]

found = {}
for fname, title, out_name in SPECS:
    matches = list(BRAIN.rglob(fname))
    if not matches:
        # Fallback: already copied to GEN_DIR
        alt = GEN_DIR / out_name
        if alt.exists():
            matches = [alt]
        else:
            raise FileNotFoundError(f"Missing generated file: {fname}")
    found[fname] = (matches[0], title, out_name)
    print(f"FOUND: {matches[0]}")

data_js = ASSETS / "portfolio-data.js"
raw = data_js.read_text(encoding="utf-8").strip()
prefix = "window.PORTFOLIO_DATA = "
assert raw.startswith(prefix)
json_str = raw[len(prefix):].rstrip(";").strip()
manifest = json.loads(json_str)

SERIES_TITLE = "汽车内饰创意展示 · 未来概念座舱"
SERIES_EN = "CONCEPT INTERIOR VISUALIZATION"

new_items = []
for fname, title, out_name in SPECS:
    src_path, title, out_name = found[fname]
    dst_orig = GEN_DIR / out_name
    if src_path.resolve() != dst_orig.resolve():
        shutil.copy2(src_path, dst_orig)

    item_id = "gen_" + hashlib.md5(out_name.encode("utf-8")).hexdigest()[:8]
    thumb_path = ASSETS / "thumbs" / f"{item_id}.webp"
    full_path = ASSETS / "full" / f"{item_id}.webp"

    with Image.open(dst_orig) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        ow, oh = im.size

        full_im = im.copy()
        full_im.thumbnail((2400, 2400), Image.Resampling.LANCZOS)
        full_im.save(full_path, "WEBP", quality=91, method=4)
        fw, fh = full_im.size

        thumb_im = im.copy()
        thumb_im.thumbnail((1080, 1080), Image.Resampling.LANCZOS)
        thumb_im.save(thumb_path, "WEBP", quality=85, method=4)

    new_items.append({
        "id": item_id,
        "folder": "generated_interiors",
        "filename": out_name,
        "title": title,
        "thumb": f"assets/thumbs/{item_id}.webp",
        "full": f"assets/full/{item_id}.webp",
        "origWidth": ow,
        "origHeight": oh,
        "width": fw,
        "height": fh,
        "aspect": round(ow / oh, 4),
        "origMB": round(dst_orig.stat().st_size / 1048576, 2),
        "resBadge": "4K" if max(ow, oh) >= 2400 else "HD",
        "seriesId": "auto-xpeng-interior",
        "seriesTitle": SERIES_TITLE,
        "category": "automotive",
        "categoryLabel": "汽车视觉 CGI",
    })
    print(f"OPTIMIZED: {title} ({ow}x{oh}) -> {item_id}")

# Remove any old gen_ items before re-inserting
manifest["items"] = [it for it in manifest["items"] if not it["id"].startswith("gen_")]

orig_interior_items = [it for it in manifest["items"] if it["seriesId"] == "auto-xpeng-interior"]
for it in orig_interior_items:
    it["seriesTitle"] = SERIES_TITLE

orig_ids = [it["id"] for it in orig_interior_items]
gen_ids = [it["id"] for it in new_items]

# Showcase order:
# Top 3 visible initially: Original XPENG (1) + Xiaomi MI Concept + NIO Aurora Concept
# Expanded reveals all 11: + Tesla T Concept + ARCFOX Concept + BYD + Li Auto + XPENG Concept + Original XPENG (2,3,4)
combined_ids = [
    orig_ids[0], gen_ids[0], gen_ids[1],
    gen_ids[2], gen_ids[3], gen_ids[4],
    gen_ids[5], gen_ids[6], orig_ids[1], orig_ids[2], orig_ids[3],
]

last_orig_idx = max(i for i, it in enumerate(manifest["items"]) if it["seriesId"] == "auto-xpeng-interior")
manifest["items"] = manifest["items"][:last_orig_idx + 1] + new_items + manifest["items"][last_orig_idx + 1:]

id_to_item = {it["id"]: it for it in manifest["items"]}
for idx, cid in enumerate(combined_ids):
    id_to_item[cid]["indexInSeries"] = idx + 1
    id_to_item[cid]["seriesCount"] = len(combined_ids)

for s in manifest["series"]:
    if s["seriesId"] == "auto-xpeng-interior":
        s["title"] = SERIES_TITLE
        s["titleEn"] = SERIES_EN
        s["subtitle"] = "覆盖小鹏、小米、蔚来、特斯拉、极狐、比亚迪、理想的多品牌未来概念座舱创意渲染"
        s["count"] = len(combined_ids)
        s["items"] = combined_ids
        s["cover"] = id_to_item[combined_ids[0]]["thumb"]
        s["coverFull"] = id_to_item[combined_ids[0]]["full"]

manifest["stats"]["totalImages"] = len(manifest["items"])
manifest["stats"]["totalWorks"] = len(manifest["items"]) + len(manifest["videos"])
manifest["stats"]["automotiveCount"] = sum(1 for i in manifest["items"] if i["category"] == "automotive")

data_js.write_text(
    "window.PORTFOLIO_DATA = " + json.dumps(manifest, ensure_ascii=False, indent=2) + ";\n",
    encoding="utf-8",
)
total_imgs = manifest["stats"]["totalImages"]
print(f"UPDATED MANIFEST! Total images={total_imgs}, Concept interior series count={len(combined_ids)}")
