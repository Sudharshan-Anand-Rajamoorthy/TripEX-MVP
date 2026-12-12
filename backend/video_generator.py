import asyncio
import hashlib
import os
import shutil
import tempfile
from typing import Any, Optional
import httpx

STATIC_VIDEOS_DIR = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "static", "videos"
)
WIKIPEDIA_API_URL = "https://en.wikipedia.org/w/api.php"
FALLBACK_VIDEO_URL = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4"


def _ensure_videos_dir() -> None:
    os.makedirs(STATIC_VIDEOS_DIR, exist_ok=True)


async def _fetch_wikimedia_image(query: str, client: httpx.AsyncClient) -> Optional[bytes]:
    """Fetch a real travel/landmark photo from Wikipedia PageImages (free, no key)."""
    params = {
        "action": "query",
        "generator": "search",
        "gsrsearch": query,
        "gsrlimit": 5,
        "prop": "pageimages",
        "piprop": "thumbnail",
        "pithumbsize": 1280,
        "format": "json",
    }
    headers = {"User-Agent": "TripEX/1.0 (https://github.com/tripex)"}
    try:
        resp = await client.get(WIKIPEDIA_API_URL, params=params, headers=headers)
        resp.raise_for_status()
        pages = (resp.json().get("query") or {}).get("pages") or {}
        for page in pages.values():
            thumb = (page.get("thumbnail") or {}).get("source")
            if not thumb or thumb.lower().endswith(".svg"):
                continue
            img_resp = await client.get(thumb, headers=headers)
            if img_resp.status_code == 200 and len(img_resp.content) > 5000:
                return img_resp.content
    except Exception:
        return None
    return None


async def generate_cinematic_video(
    destination: str,
    overlays: list[dict[str, Any]],
) -> str:
    """
    Placeholder for future cinematic video generation.
    Currently returns a sample video URL.
    TODO: Integrate actual video generation library (e.g., MoviePy, FFmpeg)
    """
    return FALLBACK_VIDEO_URL
    """
    Generates (or returns cached) a 16s Ken Burns + crossfade MP4 reel for the
    destination using free Wikimedia photos and local ffmpeg.
    Returns '/static/videos/<hash>.mp4' on success, or FALLBACK_VIDEO_URL.
    """
    if not shutil.which("ffmpeg"):
        return FALLBACK_VIDEO_URL

    _ensure_videos_dir()
    city = destination.split(",")[0].strip() or destination
    scene_titles = [str(o.get("title", "")).strip() for o in overlays[:4] if o.get("title")]
    cache_key = hashlib.sha1(f"{city}|{'|'.join(scene_titles)}".encode("utf-8")).hexdigest()[:16]
    out_filename = f"{cache_key}.mp4"
    out_path = os.path.join(STATIC_VIDEOS_DIR, out_filename)

    if os.path.exists(out_path) and os.path.getsize(out_path) > 10000:
        return f"/static/videos/{out_filename}"

    queries = [f"{city} skyline", f"{city} old town", f"{city} museum", f"{city} landmark"]
    for idx, title in enumerate(scene_titles[:4]):
        clean_title = title.split("(")[0].strip()
        if clean_title and "welcome" not in clean_title.lower() and "budget" not in clean_title.lower():
            queries[idx] = f"{city} {clean_title}"

    sem = asyncio.Semaphore(2)

    async def _bounded_fetch(q: str, client: httpx.AsyncClient) -> Optional[bytes]:
        async with sem:
            return await _fetch_wikimedia_image(q, client)

    async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
        fetched = await asyncio.gather(*[_bounded_fetch(q, client) for q in queries])

    images = [img for img in fetched if img is not None]
    if not images:
        # Retry with broad city queries
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
            broad = await asyncio.gather(
                _fetch_wikimedia_image(city, client),
                _fetch_wikimedia_image(f"{city} architecture", client),
            )
        images = [img for img in broad if img is not None]

    if not images:
        return FALLBACK_VIDEO_URL

    # Ensure 4 frames (repeating available images if fewer than 4 were found)
    while len(images) < 4:
        images.append(images[len(images) % len(images)])
    images = images[:4]

    try:
        with tempfile.TemporaryDirectory() as tmpdir:
            cmd = ["ffmpeg", "-y"]
            for i, img_bytes in enumerate(images):
                img_path = os.path.join(tmpdir, f"scene_{i}.jpg")
                with open(img_path, "wb") as f:
                    f.write(img_bytes)
                cmd.extend(["-i", img_path])

            # 4 scenes x 4.5s with 0.5s crossfades = 16.5s total, matching 1s/5s/9s/13s overlays
            filter_complex = (
                "[0:v]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,"
                "zoompan=z='min(zoom+0.0012,1.12)':d=108:s=1280x720:fps=24,setsar=1[v0];"
                "[1:v]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,"
                "zoompan=z='min(zoom+0.0012,1.12)':x='iw/2-(iw/zoom/2)+on*0.3':d=108:s=1280x720:fps=24,setsar=1[v1];"
                "[2:v]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,"
                "zoompan=z='min(zoom+0.0012,1.12)':d=108:s=1280x720:fps=24,setsar=1[v2];"
                "[3:v]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,"
                "zoompan=z='min(zoom+0.0012,1.12)':x='iw/2-(iw/zoom/2)-on*0.3':d=108:s=1280x720:fps=24,setsar=1[v3];"
                "[v0][v1]xfade=transition=fade:duration=0.5:offset=4.0[x01];"
                "[x01][v2]xfade=transition=fade:duration=0.5:offset=8.0[x02];"
                "[x02][v3]xfade=transition=fade:duration=0.5:offset=12.0,format=yuv420p[vout]"
            )

            cmd.extend([
                "-filter_complex", filter_complex,
                "-map", "[vout]",
                "-c:v", "libx264",
                "-pix_fmt", "yuv420p",
                "-preset", "veryfast",
                "-crf", "26",
                "-movflags", "+faststart",
                "-an",
                out_path,
            ])

            proc = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            _, _ = await asyncio.wait_for(proc.communicate(), timeout=45.0)
            if proc.returncode == 0 and os.path.exists(out_path) and os.path.getsize(out_path) > 10000:
                return f"/static/videos/{out_filename}"
    except Exception:
        pass

    return FALLBACK_VIDEO_URL
