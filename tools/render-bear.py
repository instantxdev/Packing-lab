"""3D 곰 얼굴 → 앱 아이콘, 안드로이드 시작 화면, 웹 로딩 그림. `python -m http.server 5173`을 켜둔 상태로 실행. (Pillow 필요)"""
import base64, io, pathlib, re, subprocess, sys, tempfile
from PIL import Image, ImageDraw
chrome = sys.argv[1] if len(sys.argv) > 1 else r"C:\Program Files\Google\Chrome\Application\chrome.exe"
root = pathlib.Path(__file__).resolve().parent.parent
app, res = root / "assets" / "app", root / "android" / "app" / "src" / "main" / "res"
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    dom = subprocess.run([chrome, "--headless=new", "--enable-unsafe-swiftshader", f"--user-data-dir={tmp}", "--virtual-time-budget=60000", "--dump-dom",
                          "http://127.0.0.1:5173/tools/render-bear.html"], capture_output=True, timeout=240).stdout.decode("utf-8", "ignore")
img = {k: Image.open(io.BytesIO(base64.b64decode(v))) for k, v in re.findall(r'<img[^>]*?id="(\w+)"[^>]*?src="data:image/png;base64,([^"]+)"', dom)}
if len(img) != 3: sys.exit("렌더링 실패")
fit = lambda im, n: im.resize((n, n), Image.LANCZOS)
square, adaptive = img["square"].convert("RGB"), img["adaptive"].convert("RGB")
for n in (180, 192, 512): fit(square, n).save(app / f"icon-{n}.png", optimize=True)
fit(square, 512).save(root / "store" / "icon-512.png", optimize=True)
fit(img["head"], 320).save(app / "bear.webp", quality=90)
# 안드로이드 12+ 시작 화면은 가운데 2/3 원 안만 보인다
splash = Image.new("RGBA", (576, 576)); splash.alpha_composite(fit(img["head"], 320), (128, 128)); splash.save(res / "drawable-nodpi" / "splash_bear.png", optimize=True)
def masked(im, n, r):  # 4배로 그려 줄여서 가장자리를 매끈하게
    m = Image.new("L", (n * 4, n * 4)); ImageDraw.Draw(m).rounded_rectangle((0, 0, n * 4 - 1, n * 4 - 1), n * 4 * r, fill=255)
    out = fit(im, n).convert("RGBA"); out.putalpha(fit(m, n)); return out
for d, k in {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}.items():
    p = res / f"mipmap-{d}"
    fit(adaptive, int(108 * k)).save(p / "ic_launcher_art.png", optimize=True)
    masked(square, int(48 * k), .22).save(p / "ic_launcher.png", optimize=True)
    masked(adaptive.crop((171, 171, 853, 853)), int(48 * k), .5).save(p / "ic_launcher_round.png", optimize=True)
print("완료")
