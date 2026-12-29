"""gear3d.js 모델 → assets/gear/*.webp. 프로젝트 폴더에서 `python -m http.server 5173`을 켜둔 상태로 실행."""
import base64, pathlib, re, subprocess, sys, tempfile
chrome = sys.argv[1] if len(sys.argv) > 1 else r"C:\Program Files\Google\Chrome\Application\chrome.exe"
out = pathlib.Path(__file__).resolve().parent.parent / "assets" / "gear"
out.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    dom = subprocess.run([chrome, "--headless=new", "--enable-unsafe-swiftshader", f"--user-data-dir={tmp}", "--virtual-time-budget=60000", "--dump-dom",
                          "http://127.0.0.1:5173/tools/render-icons.html"], capture_output=True, timeout=240).stdout.decode("utf-8", "ignore")
found = re.findall(r'<img[^>]*?id="(\w+)"[^>]*?src="data:image/webp;base64,([^"]+)"', dom)
for name, data in found:
    (out / f"{name}.webp").write_bytes(base64.b64decode(data))
print(len(found), "icons", sum(f.stat().st_size for f in out.glob("*.webp")) // 1024, "KB")
sys.exit(len(found) != 17)
