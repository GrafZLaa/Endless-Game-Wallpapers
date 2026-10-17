"""Validate prepared GLBs, textures, metadata and GitHub file-size suitability.

Usage: python tools/verify_prepared_assets.py
Requires numpy and Pillow, like prepare_download_assets.py.
"""
import hashlib
import json
import struct
import argparse
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
TYPES = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
DTYPES = {5126: '<f4', 5125: '<u4', 5123: '<u2'}


def verify(asset):
    folder = ROOT / asset['path']
    file = folder / asset['model']
    raw = file.read_bytes()
    magic, version, length, json_length, json_type = struct.unpack_from('<5I', raw)
    assert (magic, version, length, json_type) == (0x46546C67, 2, len(raw), 0x4E4F534A)
    gltf = json.loads(raw[20:20 + json_length])
    bin_length, bin_type = struct.unpack_from('<2I', raw, 20 + json_length)
    binary = raw[28 + json_length:]
    assert bin_type == 0x004E4942 and bin_length == len(binary)
    assert len(binary) - gltf['buffers'][0]['byteLength'] < 4
    assert hashlib.sha256(raw).hexdigest() == asset['modelSha256']
    assert len(gltf['meshes']) == len(gltf['nodes']) == asset['meshCount']
    assert len(gltf['materials']) == asset['materialCount']
    assert set(gltf['scenes'][0]['nodes']) == set(range(len(gltf['nodes'])))

    def array(index):
        a = gltf['accessors'][index]
        view = gltf['bufferViews'][a['bufferView']]
        dtype, width = np.dtype(DTYPES[a['componentType']]), TYPES[a['type']]
        offset = view.get('byteOffset', 0) + a.get('byteOffset', 0)
        assert offset % dtype.itemsize == 0
        assert a['count'] * width * dtype.itemsize <= view['byteLength']
        assert offset + a['count'] * width * dtype.itemsize <= len(binary)
        return np.frombuffer(binary, dtype=dtype, count=a['count'] * width, offset=offset).reshape(-1, width)

    triangles, vertices, low, high = 0, 0, np.full(3, np.inf), np.full(3, -np.inf)
    for mesh in gltf['meshes']:
        for prim in mesh['primitives']:
            pos, normal, uv = [array(prim['attributes'][name]) for name in ('POSITION', 'NORMAL', 'TEXCOORD_0')]
            indices = array(prim['indices'])
            assert len(pos) == len(normal) == len(uv) and np.isfinite(pos).all() and np.isfinite(normal).all() and np.isfinite(uv).all()
            assert len(indices) % 3 == 0 and indices.max() < len(pos)
            assert 0 <= prim['material'] < len(gltf['materials'])
            assert np.linalg.norm(normal, axis=1).max() <= 1.0001
            triangles += len(indices) // 3
            vertices += len(pos)
            low, high = np.minimum(low, pos.min(0)), np.maximum(high, pos.max(0))
    assert triangles == asset['sourceTriangles'], 'Triangle loss during conversion'
    assert vertices == asset['vertices']
    assert np.allclose(low, asset['bounds']['min']) and np.allclose(high, asset['bounds']['max'])
    for image in gltf.get('images', []):
        path = folder / image['uri']
        assert path.resolve().is_relative_to(folder.resolve()) and path.is_file()
        with Image.open(path) as source:
            source.verify()
    for material in json.loads((folder / 'materials.json').read_text()).values():
        for key in ('map', 'normal', 'spec', 'ao', 'alpha'):
            if key in material:
                assert (folder / 'tex' / material[key]).is_file()
    if asset['kind'] == 'ship':
        meta = json.loads((folder / 'ship_meta.json').read_text())
        assert len(meta['waterline']['halfBeam']) == len(meta['waterline']['y']) == 128
        assert min(meta['waterline']['halfBeam']) > 0
    files = [p for p in folder.rglob('*') if p.is_file()]
    assert all(p.stat().st_size < 100 * 1024 * 1024 for p in files), 'File exceeds GitHub regular Git limit'
    return {'id': asset['id'], 'triangles': triangles, 'files': len(files), 'bytes': sum(p.stat().st_size for p in files), 'largestBytes': max(p.stat().st_size for p in files)}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--manifest', default='assets/imports-2026-10-17.json')
    args = parser.parse_args()
    assets = json.loads((ROOT / args.manifest).read_text(encoding='utf-8'))['assets']
    assert len(assets) == 7
    results = [verify(a) for a in assets]
    for r in results:
        print(f"{r['id']}: OK, {r['triangles']:,} triangles, {r['files']} files, largest {r['largestBytes']/1048576:.2f} MiB")
    print(f"TOTAL: {sum(r['files'] for r in results)} files, {sum(r['bytes'] for r in results)/1048576:.2f} MiB")
