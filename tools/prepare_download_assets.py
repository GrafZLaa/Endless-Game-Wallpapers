"""Convert the seven user-supplied OBJ archives into the project's asset library.

Usage: python tools/prepare_download_assets.py [--downloads PATH]
Requires numpy and Pillow. Source archives are read in place; extracted originals
stay under ignored source_models/imports/. No scene settings or vessel roster change.
"""
import argparse
import hashlib
import json
import struct
import zipfile
from pathlib import Path, PurePosixPath

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ASSETS = [
    ('HMS_Rodney', 'rodney', 'ship', 'assets/british/rodney'),
    ('HMS_Prince_of_Wales', 'prince_of_wales', 'ship', 'assets/british/prince_of_wales'),
    ('HMS_Norfolk', 'norfolk', 'ship', 'assets/british/norfolk'),
    ('F6F-5', 'f6f5', 'aircraft', 'assets/aircraft/f6f5'),
    ('F4U-1D', 'f4u1d', 'aircraft', 'assets/aircraft/f4u1d'),
    ('SB2C-4', 'sb2c4', 'aircraft', 'assets/aircraft/sb2c4'),
    ('TBF-1C', 'tbf1c', 'aircraft', 'assets/aircraft/tbf1c'),
]
MAPS = {'map_Kd': 'map', 'map_Ks': 'spec', 'map_normal': 'normal', 'map_ao': 'ao', 'map_d': 'alpha'}
JAPANESE = [
    ('IJN_Suzutsuki', 'suzutsuki', 'ship', 'assets/tengo/suzutsuki'),
    ('IJN_Hatsuzuki', 'hatsuzuki', 'ship', 'assets/tengo/hatsuzuki'),
    ('IJN_Yukikaze', 'yukikaze', 'ship', 'assets/tengo/yukikaze'),
    ('IJN_Kagero', 'kagero', 'ship', 'assets/tengo/kagero'),
    ('IJN_Hatsuharu', 'hatsuharu', 'ship', 'assets/tengo/hatsuharu'),
    ('IJN_Kiyoshimo', 'kiyoshimo', 'ship', 'assets/tengo/kiyoshimo'),
    ('IJN_Agano', 'agano', 'ship', 'assets/tengo/agano'),
]
EXISTING_JAPANESE = {'suzutsuki', 'hatsuzuki', 'yukikaze', 'hatsuharu', 'agano'}


def save_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def sha(path):
    with path.open('rb') as source:
        return hashlib.file_digest(source, 'sha256').hexdigest()


def extract(archive, destination):
    destination.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(archive) as z:
        bad = z.testzip()
        if bad:
            raise ValueError(f'Archive CRC failed: {bad}')
        for item in z.infolist():
            relative = PurePosixPath(item.filename.replace('\\', '/'))
            if relative.is_absolute() or '..' in relative.parts or ':' in item.filename:
                raise ValueError(f'Unsafe archive path: {item.filename}')
            target = destination.joinpath(*relative.parts)
            if item.is_dir():
                target.mkdir(parents=True, exist_ok=True)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(z.read(item))


def read_materials(path):
    materials, current = {}, None
    for line in path.read_text(encoding='utf-8-sig').splitlines():
        bits = line.strip().split(maxsplit=1)
        if not bits or bits[0].startswith('#'):
            continue
        tag, value = bits[0], bits[1] if len(bits) > 1 else ''
        if tag == 'newmtl':
            current = materials.setdefault(value, {'color': [1, 1, 1], 'opacity': 1})
        elif current is not None:
            if tag in MAPS:
                current[MAPS[tag]] = Path(value.replace('\\', '/')).name
            elif tag == 'Kd':
                current['color'] = list(map(float, value.split()))
            elif tag == 'd':
                current['opacity'] = float(value)
    return materials


def convert(stem, key, kind, relative, downloads):
    archive = downloads / (stem + '.zip')
    source = ROOT / 'source_models' / 'imports' / key
    extract(archive, source)
    destination = ROOT / relative
    destination.mkdir(parents=True, exist_ok=True)
    textures = destination / 'tex'
    textures.mkdir(exist_ok=True)
    materials = read_materials(source / (stem + '.mtl'))
    # Only referenced images enter Git; unused source export files stay local.
    for name in sorted({m[k] for m in materials.values() for k in MAPS.values() if k in m}):
        src = source / 'textures' / name
        if not src.is_file():
            raise FileNotFoundError(src)
        with Image.open(src) as image:
            image.verify()
        (textures / name).write_bytes(src.read_bytes())

    positions, normals, uvs, parts = [], [], [], []
    name, material, part = stem, None, None
    counts = {'sourceTriangles': 0, 'lineRecordsOmitted': 0}
    with (source / (stem + '.obj')).open(encoding='utf-8-sig') as obj:
        for line in obj:
            bits = line.split()
            if not bits:
                continue
            tag = bits[0]
            if tag == 'v':
                positions.append(tuple(map(float, bits[1:4])))
            elif tag == 'vn':
                normals.append(tuple(map(float, bits[1:4])))
            elif tag == 'vt':
                uvs.append((float(bits[1]), 1 - float(bits[2])))
            elif tag in ('o', 'g'):
                name, part = ' '.join(bits[1:]), None
            elif tag == 'usemtl':
                material, part = ' '.join(bits[1:]), None
                if material not in materials:
                    raise ValueError(f'Unknown material {material}')
            elif tag == 'l':
                counts['lineRecordsOmitted'] += 1
            elif tag == 'f':
                if material is None:
                    raise ValueError('Face without material')
                if part is None:
                    part = [name, material, []]
                    parts.append(part)
                indices = []
                for token in bits[1:]:
                    values = token.split('/')
                    values += [''] * (3 - len(values))
                    index = []
                    for value, size in zip(values, (len(positions), len(uvs), len(normals))):
                        n = int(value) if value else 0
                        n = n if n >= 0 else size + n + 1
                        if n < 0 or n > size:
                            raise ValueError('OBJ index outside source array')
                        index.append(n)
                    if not index[0]:
                        raise ValueError('Face without position')
                    indices.append(tuple(index))
                for i in range(1, len(indices) - 1):
                    part[2].extend((indices[0], indices[i], indices[i + 1]))
                    counts['sourceTriangles'] += 1
    all_positions = np.asarray(positions, dtype=np.float32)
    if not np.isfinite(all_positions).all():
        raise ValueError('Nonfinite source geometry')
    used = np.array(sorted({v for _, _, face in parts for v, _, _ in face})) - 1
    vertices = all_positions[used]
    low, high = vertices.min(0), vertices.max(0)
    gltf = dict(asset={'version': '2.0', 'generator': 'Naval Voyages OBJ asset preparation'}, scene=0,
                scenes=[{'nodes': []}], nodes=[], meshes=[], materials=[], images=[], textures=[],
                samplers=[{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}],
                buffers=[{}], bufferViews=[], accessors=[])
    image_ids, binary = {}, bytearray()

    def texture(filename):
        if filename not in image_ids:
            n = len(gltf['images'])
            gltf['images'].append({'uri': 'tex/' + filename})
            gltf['textures'].append({'sampler': 0, 'source': n})
            image_ids[filename] = n
        return {'index': image_ids[filename]}

    for label, m in materials.items():
        pbr = {'baseColorFactor': [*m['color'], m['opacity']], 'metallicFactor': 0, 'roughnessFactor': .8}
        if 'map' in m:
            pbr['baseColorTexture'] = texture(m['map'])
        entry = {'name': label, 'pbrMetallicRoughness': pbr, 'doubleSided': True}
        if 'normal' in m:
            entry['normalTexture'] = texture(m['normal'])
        if 'ao' in m:
            entry['occlusionTexture'] = texture(m['ao'])
        if 'alpha' in m:
            # glTF takes coverage from base-colour alpha, whereas the source MTL
            # keeps it separately. Preserve both original files for the app loader.
            base = Image.open(textures / m['map']).convert('RGBA') if 'map' in m else Image.new('RGBA', (1, 1), 'white')
            alpha = Image.open(textures / m['alpha']).convert('L').resize(base.size, Image.Resampling.LANCZOS)
            base.putalpha(alpha)
            combined = 'gltf_' + m['alpha'].rsplit('.', 1)[0] + '.png'
            base.save(textures / combined)
            pbr['baseColorTexture'] = texture(combined)
            entry.update(alphaMode='MASK', alphaCutoff=.4)
        elif m['opacity'] < 1:
            entry['alphaMode'] = 'BLEND'
        # Match the existing ship shader's packed War Thunder specular mapping.
        if 'spec' in m:
            mr = 'gltf_' + Path(m['spec']).stem + '_mr.png'
            if not (textures / mr).exists():
                a = np.asarray(Image.open(textures / m['spec']).convert('RGB'), dtype=np.float32)
                out = np.zeros(a.shape, dtype=np.uint8)
                out[:, :, 0] = 255
                out[:, :, 1] = np.uint8(np.clip(.92 - a[:, :, 0] / 255 * 2.4, .3, .95) * 255 + .5)
                Image.fromarray(out).save(textures / mr)
            pbr.update(metallicRoughnessTexture=texture(mr), metallicFactor=1, roughnessFactor=1)
        gltf['materials'].append(entry)
    material_ids = {n: i for i, n in enumerate(materials)}

    def accessor(array, typ, target):
        binary.extend(b'\0' * (-len(binary) % 4))
        offset = len(binary)
        binary.extend(array.tobytes())
        view = len(gltf['bufferViews'])
        gltf['bufferViews'].append(dict(buffer=0, byteOffset=offset, byteLength=array.nbytes, target=target))
        value = dict(bufferView=view, componentType=5126 if array.dtype.kind == 'f' else (5123 if array.dtype.itemsize == 2 else 5125), count=len(array), type=typ)
        if typ == 'VEC3':
            value.update(min=array.min(0).tolist(), max=array.max(0).tolist())
        index = len(gltf['accessors'])
        gltf['accessors'].append(value)
        return index

    converted_vertices = 0
    for label, mat, face in parts:
        unique, ps, ns, ts, indices = {}, [], [], [], []
        missing_normal = False
        for triple in face:
            if triple not in unique:
                unique[triple] = len(ps)
                vi, ti, ni = triple
                ps.append(positions[vi - 1])
                ts.append(uvs[ti - 1] if ti else (0, 0))
                ns.append(normals[ni - 1] if ni else (0, 1, 0))
                missing_normal |= not ni
            indices.append(unique[triple])
        ps = np.array(ps, dtype='<f4')
        ns = np.array(ns, dtype='<f4')
        if missing_normal:
            tri = np.array(indices).reshape(-1, 3)
            face_normal = np.cross(ps[tri[:, 1]] - ps[tri[:, 0]], ps[tri[:, 2]] - ps[tri[:, 0]])
            ns.fill(0)
            for k in range(3):
                np.add.at(ns, tri[:, k], face_normal)
        ns /= np.maximum(np.linalg.norm(ns, axis=1, keepdims=True), 1e-12)
        attrs = {k: accessor(a, t, 34962) for k, a, t in [('POSITION', ps, 'VEC3'), ('NORMAL', ns, 'VEC3'), ('TEXCOORD_0', np.array(ts, dtype='<f4'), 'VEC2')]}
        ix = accessor(np.array(indices, dtype='<u2' if len(ps) <= 65536 else '<u4'), 'SCALAR', 34963)
        mesh = len(gltf['meshes'])
        gltf['meshes'].append({'name': label, 'primitives': [{'attributes': attrs, 'indices': ix, 'material': material_ids[mat]}]})
        node = len(gltf['nodes'])
        gltf['nodes'].append({'name': label, 'mesh': mesh})
        gltf['scenes'][0]['nodes'].append(node)
        converted_vertices += len(ps)
    gltf['buffers'][0]['byteLength'] = len(binary)
    data = json.dumps(gltf, separators=(',', ':')).encode()
    data += b' ' * (-len(data) % 4)
    binary.extend(b'\0' * (-len(binary) % 4))
    model = kind + '.glb'
    total = 28 + len(data) + len(binary)
    (destination / model).write_bytes(struct.pack('<5I', 0x46546C67, 2, total, len(data), 0x4E4F534A) + data + struct.pack('<2I', len(binary), 0x004E4942) + binary)
    save_json(destination / 'materials.json', materials)
    if kind == 'ship':
        zs = np.linspace(low[2], high[2], 128)
        near = vertices[np.abs(vertices[:, 1]) < .8]
        hb = [float(np.max(np.abs(p[:, 0]))) if len(p := near[np.abs(near[:, 2] - z) < (zs[1] - zs[0]) * 1.1]) else 0 for z in zs]
        valid = [i for i, v in enumerate(hb) if v > 0]
        if not valid:
            raise ValueError('No waterline samples; ship coordinates require inspection')
        hb = np.interp(np.arange(128), valid, [hb[i] for i in valid]).tolist()
        save_json(destination / 'ship_meta.json', {'bounds': {'min': [float(low[0]), float(-high[2]), float(low[1])], 'max': [float(high[0]), float(-low[2]), float(high[1])]}, 'waterline': {'y': (-zs[::-1]).tolist(), 'halfBeam': hb[::-1]}, 'turrets': []})
    report = dict(id=key, name=stem, kind=kind, path=relative, model=model,
                  sourceArchive=archive.name, sourceSha256=sha(archive), modelSha256=sha(destination / model),
                  bounds={'min': low.tolist(), 'max': high.tolist()}, extent=(high-low).tolist(),
                  axes='Source OBJ preserved: X lateral, Y up, Z longitudinal. No historical rescale or mirror applied.',
                  meshCount=len(gltf['meshes']), materialCount=len(materials), vertices=converted_vertices, **counts,
                  source='User-supplied download; original authorship/licensing not established by conversion.',
                  integration='Prepared library asset; not registered in vessel roster or battle scenes.',
                  limitations=['OBJ line primitives omitted (possible rigging).', 'No animation rig or historical configuration validation.'])
    save_json(destination / 'asset_meta.json', report)
    report['fileCount'] = len([p for p in destination.rglob('*') if p.is_file()])
    report['totalBytes'] = sum(p.stat().st_size for p in destination.rglob('*') if p.is_file())
    print(f"{stem}: {len(gltf['meshes'])} meshes, {counts['sourceTriangles']:,} triangles, {report['totalBytes']/1048576:.1f} MiB", flush=True)
    return report


def inspect_existing(stem, key, kind, relative, downloads):
    """Prove an already-published model matches the archive without rewriting it."""
    archive, folder = downloads / (stem + '.zip'), ROOT / relative
    positions, used, triangles, lines = [], set(), 0, 0
    with zipfile.ZipFile(archive) as z:
        if z.testzip():
            raise ValueError('Archive CRC failed: ' + stem)
        for raw in z.read(stem + '.obj').decode('utf-8-sig').splitlines():
            bits = raw.split()
            if not bits:
                continue
            if bits[0] == 'v':
                positions.append(tuple(map(float, bits[1:4])))
            elif bits[0] == 'f':
                triangles += len(bits) - 3
                used.update(int(t.split('/')[0]) - 1 for t in bits[1:])
            elif bits[0] == 'l':
                lines += 1
    vertices = np.asarray(positions, dtype=np.float32)[sorted(used)]
    data = (folder / 'ship.glb').read_bytes()
    length = struct.unpack_from('<I', data, 12)[0]
    g = json.loads(data[20:20 + length])
    primitives = [p for m in g['meshes'] for p in m['primitives']]
    actual_triangles = sum(g['accessors'][p['indices']]['count'] // 3 for p in primitives)
    low = np.min([g['accessors'][p['attributes']['POSITION']]['min'] for p in primitives], axis=0)
    high = np.max([g['accessors'][p['attributes']['POSITION']]['max'] for p in primitives], axis=0)
    if actual_triangles != triangles or not np.allclose(low, vertices.min(0)) or not np.allclose(high, vertices.max(0)):
        raise ValueError('Published geometry differs from source archive: ' + stem)
    report = dict(id=key, name=stem, kind=kind, path=relative, model='ship.glb',
                  sourceArchive=archive.name, sourceSha256=sha(archive), modelSha256=sha(folder / 'ship.glb'),
                  bounds={'min': low.tolist(), 'max': high.tolist()}, extent=(high-low).tolist(),
                  meshCount=len(g['meshes']), materialCount=len(g['materials']),
                  vertices=sum(g['accessors'][p['attributes']['POSITION']]['count'] for p in primitives),
                  sourceTriangles=triangles, lineRecordsOmitted=lines, alreadyPublished=True,
                  integration='Existing runtime asset; preserved byte-for-byte.',
                  fileCount=len([p for p in folder.rglob('*') if p.is_file()]),
                  totalBytes=sum(p.stat().st_size for p in folder.rglob('*') if p.is_file()))
    print(f'{stem}: already published; source triangle count and bounds match', flush=True)
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--downloads', type=Path, default=Path.home() / 'Downloads')
    parser.add_argument('--pack', choices=['british-aircraft', 'japanese'], default='british-aircraft')
    args = parser.parse_args()
    if args.pack == 'japanese':
        reports = [(inspect_existing if asset[1] in EXISTING_JAPANESE else convert)(*asset, args.downloads) for asset in JAPANESE]
        manifest = 'imports-japanese-2026-10-17.json'
    else:
        reports = [convert(*asset, args.downloads) for asset in ASSETS]
        manifest = 'imports-2026-10-17.json'
    save_json(ROOT / 'assets' / manifest, {'schemaVersion': 1, 'assets': reports})


if __name__ == '__main__':
    main()
