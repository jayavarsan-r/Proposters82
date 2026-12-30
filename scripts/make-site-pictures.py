"""
Makes the pictures the site is dressed with. Needs Pillow.

  python3 scripts/make-site-pictures.py rooms <folder with living.jpg, desk.jpg, loft.jpg and evening.jpg>
  python3 scripts/make-site-pictures.py people <folder with dog.jpg, path.jpg and the others in PEOPLE>
  python3 scripts/make-site-pictures.py strip       the strip of posters in the footer

The photos are from Unsplash: rooms 2600 px wide, people 1600. assets/rooms/README.md and
assets/photos/README.md say where to get them. app/lib/rooms.ts holds how big each room is, so change
both together.
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'rooms'
SMALL = ROOT / 'assets' / 'posters' / 'small'

# The part of each photo that is used: left, top, right, bottom. All are 4:3, with the free wall in the middle.
CROPS = {
    'living': (0, 48, 2600, 1998),
    'desk': (57, 0, 2582, 1894),
    'loft': (417, 480, 2177, 1800),
    'evening': (0, 0, 2600, 1950),
}
# "Your photos" on the home page. The middle of what is kept, as a part of the width and height, and how
# much of the height is kept. All become 3:4 with the people in the middle, so any print can cut them.
PEOPLE = {
    'path': (0.5, 0.60, 0.75),
    'dog': (0.52, 0.5, 1),
    'dancing': (0.62, 0.5, 1),
    'sparkler': (0.52, 0.42, 0.8),
    'graduation': (0.53, 0.5, 1),
    'rooftop': (0.36, 0.5, 1),
    'sunset': (0.52, 0.72, 0.5),
    'shore': (0.7, 0.5, 1),
}
# Bright posters, because they shine through letters on black
STRIP = [
    'a3-09', 'a3c-19', 'a6-045', 'a6-031', 'a4-28', 'a6-047', 'a3c-30', 'a6-077', 'a4-26', 'a3b-06',
    'a4-05', 'a6b-069', 'a3n-16', 'a4-13', 'a6-035', 'a6b-049', 'a6b-139', 'a6-034', 'a4-01', 'a3-08',
]


def room(name: str, folder: Path) -> None:
    photo = Image.open(folder / f'{name}.jpg').convert('RGB')
    if name == 'desk':  # No brand marks in the shop's pictures
        mark = (1290, 1238, 1348, 1298)
        clean = photo.crop((1370, 1238, 1428, 1298)).filter(ImageFilter.GaussianBlur(4))
        photo.paste(clean, mark)
    if name == 'evening':  # More wall above the sofa: the plain top of the photo again, upside down
        more = CROPS[name][3] - photo.height
        taller = Image.new('RGB', (photo.width, photo.height + more))
        taller.paste(ImageOps.flip(photo.crop((0, 0, photo.width, more))), (0, 0))
        taller.paste(photo, (0, more))
        photo = taller
    photo = photo.crop(CROPS[name])
    if name == 'living':  # The plant stands on the right, where the text never covers it
        photo = ImageOps.mirror(photo)
    for width, end in ((1920, ''), (900, '-small')):
        photo.resize((width, width * 3 // 4), Image.Resampling.LANCZOS).save(OUT / f'{name}{end}.webp', quality=78, method=6)


def person(name: str, folder: Path) -> None:
    photo = Image.open(folder / f'{name}.jpg').convert('RGB')
    x, y, part = PEOPLE[name]
    height = min(photo.height * part, photo.width * 4 / 3)
    width = height * 3 / 4
    left = min(max(photo.width * x - width / 2, 0), photo.width - width)
    top = min(max(photo.height * y - height / 2, 0), photo.height - height)
    photo = photo.crop((round(left), round(top), round(left + width), round(top + height)))
    out = ROOT / 'assets' / 'photos'
    out.mkdir(parents=True, exist_ok=True)
    for size, end in (((840, 1120), ''), ((240, 320), '-small')):
        photo.resize(size, Image.Resampling.LANCZOS).save(out / f'{name}{end}.webp', quality=78, method=6)


def strip() -> None:
    tile = (150, 212)
    half = len(STRIP) // 2
    sheet = Image.new('RGB', (tile[0] * half, tile[1] * 2))
    for index, name in enumerate(STRIP):
        poster = ImageOps.fit(Image.open(SMALL / f'{name}.webp').convert('RGB'), tile, Image.Resampling.LANCZOS)
        sheet.paste(poster, ((index % half) * tile[0], (index // half) * tile[1]))
    sheet.save(OUT / 'poster-strip.webp', quality=72, method=6)


OUT.mkdir(parents=True, exist_ok=True)
match sys.argv[1:]:
    case ['rooms', folder]:
        for name in CROPS:
            room(name, Path(folder))
    case ['people', folder]:
        for name in PEOPLE:
            person(name, Path(folder))
    case ['strip']:
        strip()
    case _:
        sys.exit(__doc__)
