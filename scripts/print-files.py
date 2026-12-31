#!/usr/bin/env python3
"""Makes print files from the owner's designs, with the names the portal knows them by.

  npm run print-files                    all designs
  npm run print-files smoke kratos       only these

They land in print-files/ as <design>.<size>.png, cut to the shape of the paper exactly like the pictures in
the shop. Then open Print files in the portal, choose that folder once, and the planner finds every design.
The originals in design/ are only read. The folder is not uploaded and not in git.
"""
import ast
import importlib.util
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'print-files'
spec = importlib.util.spec_from_file_location('import_designs', Path(__file__).with_name('import-designs.py'))
designs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(designs)

PAPER = {'a3': (3508, 4961), 'a4': (2480, 3508), 'a6': (1240, 1754)}


def slug_of(title: str) -> str:
    """The same as toSlug() in app/data/demo/catalogue.ts."""
    return re.sub(r'[^a-z0-9]+', '-', re.sub(r"[’'.]", '', title.lower())).strip('-')


def all_designs() -> dict[str, list[str]]:
    lines = re.findall(r"""^  \['([^']+)', ('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")""", (ROOT / 'app/data/demo/designs.ts').read_text(), re.M)
    splits = {slug_of(f"{designs.SPLITS[int(file[4:]) // 100]['name']}, sheet {int(file[4:]) % 100}"): [file] for file in designs.SPLIT_FILES}
    return {slug_of(ast.literal_eval(title)): files.split() for files, title in lines} | splits


def make(job: tuple[str, str]) -> str:
    slug, name = job
    size = name[:2]
    target = OUT / f'{slug}.{size}.png'
    if target.exists():
        return target.name
    picture = designs.read(name).convert('RGB')
    if name[-1] in 'wv':
        picture = picture.rotate(90 if name.endswith('w') else -90, expand=True)
    wide = name[-1] in 'wv'
    width, height = PAPER[size][::-1] if wide else PAPER[size]
    # Only cut to shape. A smaller file stays as it is: the planner makes it larger once, not twice
    scale = min(1, picture.width / width, picture.height / height)
    shape = (round(width * scale), round(height * scale))
    ready = ImageOps.fit(picture, shape, Image.LANCZOS, centering=designs.KEEP.get(name, (0.5, 0.5)))
    # A half-written file would look like a finished one next time
    part = target.with_suffix('.part')
    ready.save(part, format='PNG', compress_level=4)
    part.rename(target)
    return target.name


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    names = all_designs()
    wanted = set(sys.argv[1:])
    unknown = wanted - names.keys()
    if unknown:
        sys.exit(f'No design has this name: {", ".join(sorted(unknown))}')
    jobs = [(slug, name) for slug, files in names.items() if not wanted or slug in wanted for name in files]
    with ProcessPoolExecutor(4) as workers:
        for index, made in enumerate(workers.map(make, jobs), 1):
            print(f'{index} of {len(jobs)}  {made}', end='\r' if index < len(jobs) else '\n', flush=True)
    print(f'They are in {OUT}')
