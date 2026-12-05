"""Download map tiles ONCE (with internet) so the city console map works fully offline.

Usage:  python tools/download_tiles.py --lat 12.923 --lon 77.515 --km 4
Saves to resq/city/tiles/{z}/{x}/{y}.png (zoom 12-16 by default, a few hundred tiles).
Respects the OpenStreetMap tile usage policy: small area, a real User-Agent, 0.25 s between requests.
Never run it at the venue on the shared network; do it the night before.
"""
import argparse
import math
import os
import time
import urllib.request

OUT = os.path.join(os.path.dirname(__file__), "..", "resq", "city", "tiles")
URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
UA = "REsq-mesh-hackathon-demo/1.0 (student project; offline cache of a small area)"


def deg2tile(lat, lon, z):
    n = 2 ** z
    x = int((lon + 180) / 360 * n)
    y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    return x, y


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lat", type=float, default=12.923)
    ap.add_argument("--lon", type=float, default=77.515)
    ap.add_argument("--km", type=float, default=4.0, help="half-width of the square area")
    ap.add_argument("--zmin", type=int, default=12)
    ap.add_argument("--zmax", type=int, default=16)
    a = ap.parse_args()
    dlat = a.km / 111.0
    dlon = a.km / (111.0 * math.cos(math.radians(a.lat)))
    jobs = []
    for z in range(a.zmin, a.zmax + 1):
        x0, y0 = deg2tile(a.lat + dlat, a.lon - dlon, z)
        x1, y1 = deg2tile(a.lat - dlat, a.lon + dlon, z)
        jobs += [(z, x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]
    if len(jobs) > 1500:
        raise SystemExit(f"{len(jobs)} tiles is too many for the OSM policy; reduce --km or --zmax")
    print(f"{len(jobs)} tiles to fetch")
    for i, (z, x, y) in enumerate(jobs, 1):
        path = os.path.join(OUT, str(z), str(x), f"{y}.png")
        if os.path.exists(path):
            continue
        os.makedirs(os.path.dirname(path), exist_ok=True)
        req = urllib.request.Request(URL.format(z=z, x=x, y=y), headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=20) as r, open(path, "wb") as f:
            f.write(r.read())
        if i % 25 == 0:
            print(f"  {i}/{len(jobs)}")
        time.sleep(0.25)
    print("done ->", os.path.abspath(OUT))


if __name__ == "__main__":
    main()
