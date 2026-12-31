#!/usr/bin/env python3
"""Makes the web copies of the owner's print files, in assets/posters: <name>.webp (750 px wide) and
small/<name>.webp (400 px) for the pages, and <name>.jpg for link previews, which not every app reads as WebP.

Only designs with a line in app/data/demo/designs.ts are made, and only when their picture is not
there yet. Delete a picture to have it made again. The print files are only read, never changed.

It also writes how many pixels wide each print file is to app/data/demo/print-files.json. The shop
offers a design bigger than it was made only when that is enough.

Needs Pillow, and pdftoppm from poppler. Run it with: npm run import-designs
"""
import io
import json
import os
import re
import subprocess
import zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
DESIGN = ROOT / 'design'
VIJAY = Path(os.environ.get('VIJAY_DIR', ROOT.parent / 'custoe_print' / 'vijay_edit'))
OUT = ROOT / 'assets' / 'posters'

# The first part of a name says where the file is
SOURCES = {
    'a3': DESIGN / 'A3',
    'a4': DESIGN / 'A4.pdf',
    'a6': DESIGN / 'a6.zip',
    'a3b': DESIGN / 'A3 new collections .zip',
    'a3c': DESIGN / 'Copy of A3 Prints new.zip',
    'a3n': DESIGN / 'anime_collection.zip',
    'a4b': DESIGN / 'A4 Print new 2811.pdf',
    'a6b': DESIGN / 'All A6 Prints.zip',
    'a4v': VIJAY / 'Vijay-6A4_fullqilaity.jpg',  # one picture for six sheets
    'a6v': VIJAY / 'WhatsApp Unknown 2026-12-25 at 2.34.30 PM',  # numbered by file name
}
# One picture on several A4 sheets, by its number
SPLITS = {split['number']: split for split in json.loads((ROOT / 'app/data/demo/splits.json').read_text())}
SPLIT_FILES = [f'a4s-{number * 100 + sheet + 1}' for number, split in SPLITS.items() for sheet in range(split['columns'] * split['rows'])]
# Which part to keep when a file is not shaped like paper: across, down. The middle is 0.5, 0.5.
KEEP = {
    'a3c-30': (0.5, 0), 'a3n-08': (0.5, 0), 'a3n-13': (0.5, 0), 'a3n-14': (0.5, 0),
    'a6v-01': (0.5, 0.8), 'a6v-02': (0.5, 1), 'a6v-03': (0.5, 1), 'a6v-08': (0.5, 1), 'a6v-13': (0.5, 0.65),
}
PAPER = 210 / 297


def read(name: str) -> Image.Image:
    kind, number = re.fullmatch(r'(a\d[a-z]?)-(\d+)[wv]?', name).groups()
    number = int(number)
    if kind == 'a4s':
        split, sheet = SPLITS[number // 100], number % 100 - 1
        whole = Image.open(DESIGN / split['file'])
        columns, rows = split['columns'], split['rows']
        # As much of the middle as has the shape of all the sheets together
        width = min(whole.width, round(whole.height * PAPER * columns / rows)) // columns
        height = min(whole.height, round(whole.width / PAPER / columns * rows)) // rows
        left, top = (whole.width - width * columns) // 2, (whole.height - height * rows) // 2
        row, column = divmod(sheet, columns)
        return whole.crop((left + column * width, top + row * height, left + (column + 1) * width, top + (row + 1) * height))
    source = SOURCES[kind]
    if kind == 'a4v':
        sheets = Image.open(source)
        width, height = sheets.width // 3, sheets.height // 2
        row, column = divmod(number - 1, 3)
        return sheets.crop((column * width, row * height, (column + 1) * width, (row + 1) * height))
    if kind == 'a6v':
        picture = Image.open(sorted(source.glob('*.jpeg'))[number - 1]).convert('L')
        if number == 6:  # a square with black around it: more black on top keeps its words whole
            tall = Image.new('L', (picture.width, round(picture.width / PAPER)))
            tall.paste(picture, (0, tall.height - picture.height))
            return tall
        return picture
    if source.suffix == '.pdf':
        page = subprocess.run(
            ['pdftoppm', '-r', '115', '-png', '-f', str(number), '-l', str(number), source],
            check=True, capture_output=True,
        ).stdout
        picture = Image.open(io.BytesIO(page))
        # Pages can have a thin dark line along an edge
        x, y = picture.width // 100, picture.height // 100
        return picture.crop((x, y, picture.width - x, picture.height - y))
    if source.suffix == '.zip':
        with zipfile.ZipFile(source) as files:
            return Image.open(io.BytesIO(files.read(f'{number}.png')))
    return Image.open(source / f'{number}.png')


def width_on_paper(name: str) -> int:
    """How many pixels of the file end up across the short side of the paper."""
    if name.startswith(('a4-', 'a4b-')):
        return 950  # the pictures in these PDF pages are 716 to 1086 wide
    width, height = read(name).size
    if name[-1] in 'wv':
        width, height = min(width, height), max(width, height)
    return round(min(width, height * PAPER))


def make(name: str) -> str:
    picture = read(name).convert('RGB')
    if name[-1] in 'wv':
        picture = picture.rotate(90 if name.endswith('w') else -90, expand=True)
    shape = (1061, 750) if name[-1] in 'wv' else (750, 1061)
    keep = KEEP.get(name, (0.5, 0.5))
    large = ImageOps.fit(picture, shape, Image.LANCZOS, centering=keep)
    if not (OUT / f'{name}.jpg').exists():
        large.save(OUT / f'{name}.jpg', quality=78, optimize=True, progressive=True)
    large.save(OUT / f'{name}.webp', quality=76, method=6)
    small = large.resize((round(shape[0] * 400 / 750), round(shape[1] * 400 / 750)), Image.LANCZOS)
    small.save(OUT / 'small' / f'{name}.webp', quality=74, method=6)
    return name


if __name__ == '__main__':
    (OUT / 'small').mkdir(parents=True, exist_ok=True)
    lines = re.findall(r"^  \['([^']+)'", (ROOT / 'app/data/demo/designs.ts').read_text(), re.M) + SPLIT_FILES
    # Only the first file of a line is shown
    missing = [name for name in (line.split()[0] for line in lines) if not all((OUT / file).exists() for file in (f'{name}.jpg', f'{name}.webp', f'small/{name}.webp'))]
    files = sorted({name for line in lines for name in line.split()})
    with ProcessPoolExecutor(4) as workers:
        made = list(workers.map(make, missing))
        widths = dict(zip(files, workers.map(width_on_paper, files)))
    (ROOT / 'app/data/demo/print-files.json').write_text(json.dumps(widths, indent=1) + '\n')
    print(f'Made {len(made)} pictures. {len(list(OUT.glob("*.jpg")))} are in {OUT}')
