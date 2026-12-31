"""Downloads open map data around Orenburg from Overture Maps (S3, no account needed).

    pip install pyarrow shapely
    python fetch.py raw && python build.py raw ../data
"""
import os, sys
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse
import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.parquet as pq
from pyarrow import fs

RELEASE = "2026-12-16.0"
BOX = (55.02, 51.735, 55.21, 51.865)
LAYERS = [("transportation", "segment"), ("buildings", "building"), ("base", "water"), ("base", "land_use"),
          ("base", "land"), ("base", "infrastructure")]

def fetch(layer, out):
    theme, kind = layer
    proxy = urlparse(os.environ.get("HTTPS_PROXY", ""))
    opts = {}
    if proxy.hostname:
        opts["proxy_options"] = dict(scheme=proxy.scheme, host=proxy.hostname, port=proxy.port,
                                     **(dict(username=proxy.username, password=proxy.password) if proxy.username else {}))
    s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", **opts)
    data = ds.dataset(f"overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={kind}/", filesystem=s3)
    b = lambda k: pc.field("bbox", k)
    table = data.to_table(filter=(b("xmin") < BOX[2]) & (b("xmax") > BOX[0]) & (b("ymin") < BOX[3]) & (b("ymax") > BOX[1]))
    pq.write_table(table, f"{out}/{kind}.parquet")
    print(kind, table.num_rows)

if __name__ == "__main__":
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(lambda l: fetch(l, out), LAYERS))
