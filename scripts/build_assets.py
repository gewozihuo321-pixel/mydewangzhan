import os
import re
import json
import time
import hashlib
import subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = None

SRC_ROOT = Path(r"c:\Users\28488\Desktop\作品集\作品集")
OUT_ROOT = Path(r"c:\Users\28488\Desktop\vibe知识大赏\portfolio-site")
ASSETS_DIR = OUT_ROOT / "assets"
THUMBS_DIR = ASSETS_DIR / "thumbs"
FULL_DIR = ASSETS_DIR / "full"
VIDEOS_DIR = ASSETS_DIR / "videos"
PREVIEWS_DIR = ASSETS_DIR / "previews"
POSTERS_DIR = ASSETS_DIR / "posters"

for d in (THUMBS_DIR, FULL_DIR, VIDEOS_DIR, PREVIEWS_DIR, POSTERS_DIR):
    d.mkdir(parents=True, exist_ok=True)


def natural_key(s: str):
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", s)]


def slug_id(rel_path: str) -> str:
    h = hashlib.md5(rel_path.encode("utf-8")).hexdigest()[:10]
    return h


# Curated series metadata mapping by relative folder path
SERIES_META = {
    r"3C电子数码类\耳机": {
        "seriesId": "3c-headphones",
        "category": "product-3c",
        "categoryLabel": "3C 产品渲染",
        "title": "声学头戴耳机 · 材质光影系列",
        "titleEn": "ACOUSTIC HEADPHONES STUDIO",
        "subtitle": "9K 级高精产品渲染 · 阳极氧化金属、蛋白皮与微距声学腔体光影表现",
        "tags": ["Product CGI", "9K Master", "Shader & Lighting"],
        "order": 1,
    },
    r"3C电子数码类\键盘": {
        "seriesId": "3c-keyboard",
        "category": "product-3c",
        "categoryLabel": "3C 产品渲染",
        "title": "机械键盘",
        "titleEn": "MECHANICAL KEYBOARD",
        "subtitle": "CNC 金属机身与半透键帽的光影结构语言，覆盖工业级棚拍与氛围布光",
        "tags": ["3C Hardware", "Keycap Subsurface", "Studio Lookdev"],
        "order": 2,
    },
    r"3C电子数码类\扫地机器人": {
        "seriesId": "3c-robovac",
        "category": "product-3c",
        "categoryLabel": "3C 产品渲染",
        "title": "旗舰扫地机器人 · 家居工业渲染",
        "titleEn": "SMART ROBOT VACUUM",
        "subtitle": "9K 竖幅高精度硬件主视觉，呈现激光雷达模组、磨砂机身与极简空间融光",
        "tags": ["Smart Home", "9K Portrait", "Industrial CGI"],
        "order": 3,
    },
    r"3C电子数码类\电脑桌面外设": {
        "seriesId": "3c-desk",
        "category": "product-3c",
        "categoryLabel": "3C 产品渲染",
        "title": "数字创意桌面外设 · 空间场景渲染",
        "titleEn": "CREATIVE DESKTOP ECOSYSTEM",
        "subtitle": "桌面外设生态与情绪化环境布光，构建沉浸式个人工作站氛围",
        "tags": ["Desktop Scene", "4K Render", "Mood Lighting"],
        "order": 4,
    },
    r"3C电子数码类\芯片存储kv设计+设计思路": {
        "seriesId": "brand-biwin-kv",
        "category": "brand-kv",
        "categoryLabel": "品牌 KV 与平面空间",
        "title": "BIWIN 芯片存储（虚拟） · 品牌全案 KV 与空间设计",
        "titleEn": "BIWIN STORAGE (CONCEPT) · BRAND KV & CES SPACE",
        "subtitle": "从 X570 PRO 爆炸拆解、3D 包装样机到活动主视觉多端延展与 CES 展会空间，完整呈现 3D + AIGC 商业视觉闭环",
        "tags": ["Brand KV", "Packaging 3D", "CES Exhibition", "3D + AIGC"],
        "order": 5,
    },
    r"汽车系列渲染图\比亚迪\比亚迪汉EV": {
        "seriesId": "auto-byd-han",
        "category": "automotive",
        "categoryLabel": "汽车视觉 CGI",
        "title": "比亚迪 汉 EV · 赤帝红奇境巡礼",
        "titleEn": "BYD HAN EV · CRIMSON ODYSSEY",
        "subtitle": "以赤帝红金属车漆为核心，跨越极光冰湖、玄武岩熔岩裂隙、千本鸟居、雪原松林等七大视觉地貌",
        "tags": ["Automotive CGI", "Car Paint Shader", "Environment Lookdev"],
        "order": 6,
    },
    r"汽车系列渲染图\比亚迪\比亚迪海豹08": {
        "seriesId": "auto-byd-seal08",
        "category": "automotive",
        "categoryLabel": "汽车视觉 CGI",
        "title": "比亚迪 海豹 08 · 外观与棚拍展示",
        "titleEn": "BYD SEAL 08 · EXTERIOR & STUDIO",
        "subtitle": "海洋美学曲面反光控制，涵盖动态实景与纯净棚拍多角度外观视觉方案",
        "tags": ["Automotive CGI", "Studio Lighting", "Exterior Showcase"],
        "order": 7,
    },
    r"汽车系列渲染图\小鹏": {
        "seriesId": "auto-xpeng-interior",
        "category": "automotive",
        "categoryLabel": "汽车视觉 CGI",
        "title": "汽车内饰创意展示 · 未来概念座舱",
        "titleEn": "CONCEPT INTERIOR VISUALIZATION",
        "subtitle": "4K 竖幅座舱内饰细节精修，还原真皮缝线、木纹饰板与氛围灯漫反射层次",
        "tags": ["Interior CGI", "Material Realism", "Automotive"],
        "order": 8,
    },
    r"汽车系列渲染图\小鹏\小鹏G9L": {
        "seriesId": "auto-xpeng-g9l",
        "category": "automotive",
        "categoryLabel": "汽车视觉 CGI",
        "title": "小鹏 G9L · 旗舰 SUV 外观视觉",
        "titleEn": "XPENG G9L · FLAGSHIP SUV",
        "subtitle": "未来科技感旗舰轮廓塑造，强化车身腰线高光与建筑感空间构图",
        "tags": ["Automotive CGI", "SUV", "Architectural Scene"],
        "order": 9,
    },
    r"汽车系列渲染图\小鹏\小鹏P7": {
        "seriesId": "auto-xpeng-p7",
        "category": "automotive",
        "categoryLabel": "汽车视觉 CGI",
        "title": "小鹏 P7 · 轿跑光影竖版海报",
        "titleEn": "XPENG P7 · COUPE EDITORIAL",
        "subtitle": "低趴流线轿跑美学，针对移动端与海报展陈打造的竖幅光影大片",
        "tags": ["Automotive CGI", "Coupe", "Editorial Poster"],
        "order": 10,
    },
    r"汽车系列渲染图\小鹏\小鹏M03": {
        "seriesId": "auto-xpeng-m03",
        "category": "automotive",
        "categoryLabel": "汽车视觉 CGI",
        "title": "小鹏 MONA M03 · 都市先锋外观",
        "titleEn": "XPENG M03 · URBAN AVANT-GARDE",
        "subtitle": "年轻化智能掀背轿跑，多视角城市光影与金属漆面反射呈现",
        "tags": ["Automotive CGI", "Urban Light", "Exterior"],
        "order": 11,
    },
    r"汽车系列渲染图\比亚迪\比亚迪大唐EV": {
        "seriesId": "auto-byd-tang",
        "category": "automotive",
        "categoryLabel": "汽车视觉 CGI",
        "title": "比亚迪 大唐 EV · 东方旗舰美学",
        "titleEn": "BYD TANG EV · ORIENTAL FLAGSHIP",
        "subtitle": "大气沉稳的旗舰 SUV 比例与龙颜前脸光影雕琢，竖幅画廊级构图",
        "tags": ["Automotive CGI", "Flagship SUV", "Portrait"],
        "order": 12,
    },
    r"汽车系列渲染图\比亚迪\比亚迪海鸥": {
        "seriesId": "auto-byd-seagull",
        "category": "automotive",
        "categoryLabel": "汽车视觉 CGI",
        "title": "比亚迪 海鸥 · 灵动都市系列渲染",
        "titleEn": "BYD SEAGULL · COMPACT MOBILITY",
        "subtitle": "10 组丰富色彩与场景化灯光实验，展现紧凑纯电车型的轻盈锋芒",
        "tags": ["Automotive CGI", "Color Study", "10 Shots"],
        "order": 13,
    },
    r"汽车系列渲染图\特斯拉": {
        "seriesId": "auto-tesla",
        "category": "automotive",
        "categoryLabel": "汽车视觉 CGI",
        "title": "特斯拉 · 极简科技银幕渲染",
        "titleEn": "TESLA · MINIMALIST CINEMATIC",
        "subtitle": "宽银幕电影画幅下的极简工业线条、冷调金属反射与高对比影调",
        "tags": ["Automotive CGI", "Widescreen", "Minimal Tech"],
        "order": 14,
    },
}

VIDEO_META = {
    r"三维动态设计视频\宇树机器人动态设计.mp4": {
        "id": "vid-unitree",
        "category": "motion-3d",
        "categoryLabel": "三维动态设计",
        "title": "宇树机器人 · 三维产品动态视觉大片",
        "titleEn": "UNITREE ROBOTICS · 3D MOTION FILM",
        "description": "硬核机械关节特写与赛博科技棚拍运镜，融合金属机械材质、体积光束与节奏化剪辑，打造商业发布会级动态视觉。",
        "tags": ["3D Motion", "Robotics", "2.5K 1440P", "Commercial Reel"],
        "posterTime": 44.5,
        "previewStart": 10.0,
        "order": 1,
    },
    r"三维动态设计视频\电竞桌动态设计.mp4": {
        "id": "vid-esports-desk",
        "category": "motion-3d",
        "categoryLabel": "三维动态设计",
        "title": "旗舰电竞桌 · 工业结构动态演示",
        "titleEn": "PRO GAMING DESK · MOTION DESIGN",
        "description": "围绕灯效、结构细节与桌面生态展开的商业产品动画，通过丝滑镜头调度突出材质质感与工业设计语言。",
        "tags": ["3D Motion", "3C Hardware", "2.5K 1440P", "Product Animation"],
        "posterTime": 49.4,
        "previewStart": 8.0,
        "order": 2,
    },
    r"可视化科普视频\AI算力中心拆解科普视频.mp4": {
        "id": "vid-ai-datacenter",
        "category": "visual-science",
        "categoryLabel": "三维可视化科普",
        "title": "AI 算力中心 · 硬核三维结构拆解",
        "titleEn": "AI COMPUTE DATACENTER · 3D EXPLAINER",
        "description": "21:9 电影宽银幕三维数字孪生可视化，逐层拆解 GPU 集群、液冷架构与高速光互连系统。",
        "tags": ["3D Visualization", "21:9 Ultrawide", "Tech Explainer", "Digital Twin"],
        "posterTime": 26.0,
        "previewStart": 14.0,
        "order": 3,
    },
    r"三维动态设计视频\桌子动态设计.mp4": {
        "id": "vid-desk-motion",
        "category": "motion-3d",
        "categoryLabel": "三维动态设计",
        "title": "桌子动态设计 · 三维产品动画",
        "titleEn": "DESK MOTION DESIGN · 3D FILM",
        "description": "模块桌面与原木框架结构的组装动态演示，融合精细材质表现、建筑感斜射光影与流畅镜头语言。",
        "tags": ["3D Motion", "Product Design", "2.5K 1440P", "Product Animation"],
        "posterTime": 38.0,
        "previewStart": 8.0,
        "order": 4,
    },
}


def clean_item_title(filename: str) -> str:
    stem = Path(filename).stem
    stem = stem.replace("扫地器机人", "扫地机器人")
    stem = re.sub(r"\s+", " ", stem).strip()
    stem = stem.replace("_", " · ")
    return stem


def process_image(task):
    src_path, rel_path, folder_rel = task
    item_id = slug_id(rel_path)
    thumb_path = THUMBS_DIR / f"{item_id}.webp"
    full_path = FULL_DIR / f"{item_id}.webp"

    with Image.open(src_path) as im:
        im = ImageOps.exif_transpose(im)
        orig_w, orig_h = im.size
        if im.mode not in ("RGB", "RGBA"):
            im = im.convert("RGB")
        elif im.mode == "RGBA":
            bg = Image.new("RGB", im.size, (8, 10, 14))
            bg.paste(im, mask=im.split()[3])
            im = bg

        # Full-res web master (max 2400px)
        if not full_path.exists():
            full_im = im.copy()
            full_im.thumbnail((2400, 2400), Image.Resampling.LANCZOS)
            full_im.save(full_path, "WEBP", quality=90, method=4)
            fw, fh = full_im.size
        else:
            with Image.open(full_path) as f_im:
                fw, fh = f_im.size

        # Grid thumbnail (max 1080px)
        if not thumb_path.exists():
            thumb_im = im.copy()
            thumb_im.thumbnail((1080, 1080), Image.Resampling.LANCZOS)
            thumb_im.save(thumb_path, "WEBP", quality=83, method=4)
            tw, th = thumb_im.size
        else:
            with Image.open(thumb_path) as t_im:
                tw, th = t_im.size

    orig_mb = round(src_path.stat().st_size / 1048576, 2)
    res_badge = "9K" if max(orig_w, orig_h) >= 7000 else ("4K" if max(orig_w, orig_h) >= 3400 else ("2.5K" if max(orig_w, orig_h) >= 2200 else "HD"))

    return {
        "id": item_id,
        "folder": folder_rel,
        "filename": src_path.name,
        "title": clean_item_title(src_path.name),
        "thumb": f"assets/thumbs/{item_id}.webp",
        "full": f"assets/full/{item_id}.webp",
        "origWidth": orig_w,
        "origHeight": orig_h,
        "width": fw,
        "height": fh,
        "aspect": round(orig_w / orig_h, 4),
        "origMB": orig_mb,
        "resBadge": res_badge,
    }


def probe_video(fp: Path):
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "stream=codec_type,width,height,r_frame_rate:format=duration",
            "-of", "json", str(fp)
        ],
        text=True,
    )
    data = json.loads(out)
    vstream = next(s for s in data["streams"] if s["codec_type"] == "video")
    dur = float(data["format"]["duration"])
    return int(vstream["width"]), int(vstream["height"]), dur


def format_duration(sec: float) -> str:
    m = int(sec // 60)
    s = int(round(sec % 60))
    if s == 60:
        m += 1
        s = 0
    return f"{m:02d}:{s:02d}"


def process_video(rel_path: str, meta: dict):
    src_path = SRC_ROOT / rel_path
    vid_id = meta["id"]
    w, h, dur = probe_video(src_path)

    poster_path = POSTERS_DIR / f"{vid_id}.webp"
    preview_path = PREVIEWS_DIR / f"{vid_id}_preview.mp4"
    web_video_path = VIDEOS_DIR / f"{vid_id}.mp4"

    # 1. Poster frame (crisp 1600px wide webp)
    if not poster_path.exists():
        tmp_png = POSTERS_DIR / f"{vid_id}_tmp.png"
        t = min(meta["posterTime"], max(1.0, dur * 0.25))
        subprocess.run(
            ["ffmpeg", "-y", "-ss", str(t), "-i", str(src_path), "-frames:v", "1", "-vf", "scale='min(1600,iw)':-2", str(tmp_png)],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        )
        with Image.open(tmp_png) as pim:
            pim.convert("RGB").save(poster_path, "WEBP", quality=88, method=4)
        tmp_png.unlink(missing_ok=True)

    # 2. Short 6-second silent hover/hero preview clip (960px wide, faststart)
    if not preview_path.exists():
        st = min(meta["previewStart"], max(0.0, dur - 7.0))
        subprocess.run(
            [
                "ffmpeg", "-y", "-ss", str(st), "-t", "6", "-i", str(src_path),
                "-an", "-vf", "scale='min(1080,iw)':-2",
                "-c:v", "libx264", "-preset", "fast", "-crf", "24",
                "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                str(preview_path),
            ],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        )

    # 3. Full web-ready faststart H.264 MP4 (max 1920px wide or 2134px for 21:9, crisp CRF 21)
    if not web_video_path.exists():
        max_w = 2048 if (w / h) > 2.0 else 1920
        subprocess.run(
            [
                "ffmpeg", "-y", "-i", str(src_path),
                "-vf", f"scale='min({max_w},iw)':-2",
                "-c:v", "libx264", "-preset", "fast", "-crf", "22",
                "-g", "30", "-keyint_min", "30", "-bf", "0", "-tune", "fastdecode",
                "-maxrate", "6M", "-bufsize", "12M",
                "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "128k",
                "-movflags", "+faststart",
                str(web_video_path),
            ],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        )

    res_label = "3K 21:9" if w >= 3000 else ("2.5K 1440P" if w >= 2400 else "1080P HD")
    return {
        "id": vid_id,
        "category": meta["category"],
        "categoryLabel": meta["categoryLabel"],
        "title": meta["title"],
        "titleEn": meta["titleEn"],
        "description": meta["description"],
        "tags": meta["tags"],
        "order": meta["order"],
        "src": f"assets/videos/{vid_id}.mp4",
        "preview": f"assets/previews/{vid_id}_preview.mp4",
        "poster": f"assets/posters/{vid_id}.webp",
        "width": w,
        "height": h,
        "aspect": round(w / h, 4),
        "duration": round(dur, 1),
        "durationText": format_duration(dur),
        "resLabel": res_label,
        "sizeMB": round(web_video_path.stat().st_size / 1048576, 1),
    }


def main():
    t0 = time.time()
    image_tasks = []
    for dp, _, fns in os.walk(SRC_ROOT):
        rel_dp = os.path.relpath(dp, SRC_ROOT)
        for fn in sorted(fns, key=natural_key):
            ext = Path(fn).suffix.lower()
            if ext in (".png", ".jpg", ".jpeg", ".webp"):
                fp = Path(dp) / fn
                rel_p = os.path.relpath(fp, SRC_ROOT)
                image_tasks.append((fp, rel_p, rel_dp))

    print(f"Processing {len(image_tasks)} images with 8 threads...")
    processed_images = []
    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = [ex.submit(process_image, t) for t in image_tasks]
        for f in as_completed(futs):
            processed_images.append(f.result())

    print(f"Images done in {time.time() - t0:.1f}s")

    # Group images into curated series
    by_folder = {}
    for img in processed_images:
        by_folder.setdefault(img["folder"], []).append(img)

    series_list = []
    all_items = []
    for folder_rel, meta in sorted(SERIES_META.items(), key=lambda kv: kv[1]["order"]):
        imgs = sorted(by_folder.get(folder_rel, []), key=lambda x: natural_key(x["filename"]))
        if not imgs:
            print(f"WARNING: No images found for {folder_rel}")
            continue
        # Attach series info to each image
        for idx, img in enumerate(imgs):
            img["seriesId"] = meta["seriesId"]
            img["seriesTitle"] = meta["title"]
            img["category"] = meta["category"]
            img["categoryLabel"] = meta["categoryLabel"]
            img["indexInSeries"] = idx + 1
            img["seriesCount"] = len(imgs)
            all_items.append(img)

        series_list.append({
            **meta,
            "count": len(imgs),
            "cover": imgs[0]["thumb"],
            "coverFull": imgs[0]["full"],
            "items": [i["id"] for i in imgs],
        })

    # Verify no unmapped folders
    mapped = set(SERIES_META.keys())
    unmapped = set(by_folder.keys()) - mapped
    if unmapped:
        print("WARNING: Unmapped image folders:", unmapped)

    # Process videos (2 parallel ffmpeg jobs)
    t1 = time.time()
    print(f"Processing {len(VIDEO_META)} videos (posters + hover previews + web MP4)...")
    videos_list = []
    with ThreadPoolExecutor(max_workers=2) as ex:
        futs = [ex.submit(process_video, rel, meta) for rel, meta in VIDEO_META.items()]
        for f in as_completed(futs):
            videos_list.append(f.result())
    videos_list.sort(key=lambda v: v["order"])
    print(f"Videos done in {time.time() - t1:.1f}s")

    # Hero showcase picks (high-impact images across all pillars)
    def pick_item(series_id, idx=0):
        matches = [i for i in all_items if i["seriesId"] == series_id]
        return matches[min(idx, len(matches) - 1)] if matches else None

    hero_picks = [
        pick_item("auto-byd-han", 2),       # 汉_赤帝红_极光冰湖
        pick_item("3c-headphones", 0),      # 耳机 (1) 9K
        pick_item("3c-keyboard", 0),        # 机械键盘渲染图 (1)
        pick_item("brand-biwin-kv", 6),     # 活动主视觉_KV
        pick_item("auto-byd-seal08", 4),    # 比亚迪海豹08外观渲染 (1)
        pick_item("3c-desk", 0),            # 电脑桌面创意渲染 4K
    ]
    hero_slides = [
        {
            "id": p["id"],
            "title": p["title"],
            "seriesTitle": p["seriesTitle"],
            "categoryLabel": p["categoryLabel"],
            "image": p["full"],
            "resBadge": p["resBadge"],
            "dims": f"{p['origWidth']} × {p['origHeight']}",
        }
        for p in hero_picks if p is not None
    ]

    manifest = {
        "artist": {
            "name": "陈星灿",
            "nameEn": "CHEN XINGCAN",
            "role": "三维产品渲染师 · 品牌视觉与动态设计师",
            "roleEn": "3D PRODUCT VISUALIZATION · BRAND CGI & MOTION DIRECTOR",
            "location": "中国 · 广东 / 广西",
            "experience": "2+ 年商业视觉与产品渲染经验",
            "education": "广西艺术学院 · 广告学（本科）",
            "email": "2848830548@qq.com",
            "phone": "18077692665",
            "bio": "专注于 3C 数码硬件写实渲染、新能源汽车 CGI 视觉大片、品牌主视觉 KV 与 CES 空间展陈设计，以及三维动态与科学可视化制作。深度融合 Blender / Cinema 4D / Octane / KeyShot 与 AIGC 自动化工作流，追求光学级材质真实感与品牌观赏品质。",
            "skills": [
                {"group": "3D 建模与写实渲染", "items": ["Blender", "Cinema 4D", "Octane Render", "KeyShot", "UE5 实时渲染"]},
                {"group": "动态视觉与后期合成", "items": ["After Effects", "Premiere Pro", "Photoshop", "实拍合成精修", "产品功能动画"]},
                {"group": "品牌视觉与 AI 工作流", "items": ["品牌主视觉 KV", "3D 包装与展馆空间", "ComfyUI / SD", "脚本与 MCP 批量提效"]},
            ],
            "timeline": [
                {
                    "period": "2026.11 — 至今",
                    "company": "广东砹脉数字营销有限公司",
                    "title": "AIGC 视觉设计师",
                    "summary": "结合 AIGC、Photoshop 与 After Effects 打造高一致性 IP 视觉与动态片段，沉淀可复用的商业生成与精修管线。",
                },
                {
                    "period": "2024.01 — 2026.09",
                    "company": "广东蔓纶化妆品有限公司",
                    "title": "三维产品渲染师",
                    "summary": "独立主导产品建模、材质灯光、写实渲染、功能演示动画与实拍合成，并引入 AIGC 与脚本工具全面提升多批次视觉交付质量。",
                },
                {
                    "period": "2020.09 — 2024.06",
                    "company": "广西艺术学院",
                    "title": "广告学（本科）",
                    "summary": "系统学习三维建模与动画、商业摄影、平面构成与品牌传播学，建立产品美学与商业视觉策略基础。",
                },
            ],
        },
        "stats": {
            "totalWorks": len(all_items) + len(videos_list),
            "totalImages": len(all_items),
            "totalVideos": len(videos_list),
            "totalSeries": len(series_list),
            "product3cCount": sum(1 for i in all_items if i["category"] == "product-3c"),
            "brandKvCount": sum(1 for i in all_items if i["category"] == "brand-kv"),
            "automotiveCount": sum(1 for i in all_items if i["category"] == "automotive"),
        },
        "heroSlides": hero_slides,
        "videos": videos_list,
        "series": series_list,
        "items": all_items,
    }

    js_out = ASSETS_DIR / "portfolio-data.js"
    js_out.write_text(
        "window.PORTFOLIO_DATA = " + json.dumps(manifest, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )

    total_size_mb = sum(f.stat().st_size for f in ASSETS_DIR.rglob("*") if f.is_file()) / 1048576
    print(f"ALL DONE in {time.time() - t0:.1f}s!")
    print(f"Manifest written: {js_out}")
    print(f"Total works: {manifest['stats']['totalWorks']} ({manifest['stats']['totalImages']} images + {manifest['stats']['totalVideos']} videos)")
    print(f"Optimized assets total size: {total_size_mb:.1f} MB (down from 1356.9 MB!)")


if __name__ == "__main__":
    main()
