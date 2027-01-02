#!/usr/bin/env python3
"""Puts the owner's poster catalogue into the live shop, as drafts. It publishes nothing.

    npm run upload-catalogue                                 only counts, and uploads nothing
    npm run upload-catalogue -- --upload IND-A4-001 COL-MIN-01     these products
    npm run upload-catalogue -- --upload all                 every product that is not in the log yet
    npm run upload-catalogue -- --pictures                   pictures that were added to PICTURES since, for the drafts in the log
    npm run upload-catalogue -- --print-files                tells the print planner which files belong to each poster and set
    npm run upload-catalogue -- --print-files SPL-A4x6-031   the same for these only, after new ones were uploaded

The catalogue and its list are only read, never changed. Only the pictures in PICTURES and the A4 picture of a single
poster are used, and only as web copies: the print masters stay on this computer. Of those the shop gets the name, the
size and the fingerprint, so that the planner finds the right one. What is done stands in
upload-log.csv, so a run that was stopped goes on where it was.

Needs Pillow, and the keys in .env
"""
import csv
import hashlib
import io
import json
import os
import re
import shutil
import sys
import time
import urllib.error
import urllib.request
import uuid
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageCms, ImageOps

DESKTOP = Path(__file__).resolve().parents[3]
CATALOGUE = DESKTOP / 'Poster-Catalogue'
LIST = DESKTOP / 'Poster-Catalogue-Work' / 'Moved-Out-Of-Catalogue' / '05-Catalogue' / 'Products.csv'

EXPECTED = {'Individual Poster': 786, 'Split Poster': 159, 'Wall Collection': 45}
EXPECTED_PICTURES = 1488
# The only files that may be shown to visitors. A new one goes last, because the names in the store count them.
# Everything else in the catalogue is a print master.
PICTURES = {
    'Split Poster': [('Overview.png', ''), ('Wall-Preview.png', 'wall preview'), ('Assembly-Guide.png', 'how to place it')],
    'Wall Collection': [('Overview.png', ''), ('Wall-Preview-01.png', 'wall preview'), ('Wall-Preview-02.png', 'wall preview'), ('Wall-Layout.png', 'layout'), ('Assembly-Guide.png', 'how to place it')],
}
LONGEST = 1600
QUALITY = 82
# The shop shows a picture 400 or 800 px wide, and the largest one to look at closely
WIDTHS = (400, 800)
# A test run against another shop keeps its own log
WORK = Path(os.environ.get('UPLOAD_FOLDER') or DESKTOP / 'Poster-Upload')
LOG = WORK / 'upload-log.csv'
COPIES = WORK / 'web-copies'
BATCH = 10
TRIES = 3
LEAST_FREE = 1024 ** 3
# The shop takes no more customer photos at 900 MB (STORE_FULL in app/domain/photo-upload.ts), so stop well before
MOST_STORED = 700 * 1024 ** 2
STORE = 'design-pictures'
# Ids made from the catalogue's own codes: a second try makes the same thing again, never a second one
IDS = uuid.UUID('6f3d2c1e-8a47-4c55-9b0e-2d1f7a9c4e10')


# A category of the catalogue is a collection of the shop with the same name. These go into one the shop has already,
# and some into a second one too. The main one comes first.
COLLECTIONS = {
    'Tamil Cinema': ['cinema'], 'Hollywood': ['hollywood'], 'Cricket': ['cricket'], 'Football': ['football'], 'Music': ['music'], 'Anime': ['anime'],
    'Spiritual': ['devotional'], 'Motorsport': ['motorsport'],
    'Gaming': ['gaming', 'anime'], 'Web Series': ['web-series', 'hollywood'], 'Tamil Comedy': ['tamil-comedy', 'cinema'],
    'Cars': ['cars', 'motorsport'], 'Bikes': ['bikes', 'motorsport'], 'Formula 1': ['formula-1', 'motorsport'],
    'Marvel': ['marvel', 'superheroes'], 'DC': ['dc', 'superheroes'],
}
# Who is on a poster is only known from the owner's own list, never guessed from the picture
STARS = {
    ('Tamil Cinema', 'Vijay'): 'vijay', ('Cricket', 'MS Dhoni'): 'dhoni-kohli', ('Cricket', 'Virat Kohli'): 'dhoni-kohli',
    ('Marvel', 'Spider-Man'): 'spider-man', ('Marvel', 'Miles Morales'): 'spider-man', ('Marvel', 'Avengers'): 'avengers', ('Marvel', 'Iron Man'): 'avengers', ('Marvel', 'Thor'): 'avengers',
}
# The shop has another poster at the address of this one
ADDRESSES = {'IND-A4-352': 'spider-man-upside-down-poster'}


def read_products():
    """One entry for each product of the website, in the order of the list."""
    with LIST.open(encoding='utf-8-sig', newline='') as file:
        rows = list(csv.DictReader(file))
    grouped = defaultdict(list)
    for row in rows:
        single = row['type'] == 'Individual Poster'
        grouped[row['type'], row['product_id'].rsplit('-', 1)[1] if single else row['product_id']].append(row)

    products = []
    for (kind, _), sizes in grouped.items():
        # The A4 row speaks for all sizes of a poster
        main = next((row for row in sizes if row['size'] == 'A4'), sizes[0]) if kind == 'Individual Poster' else sizes[0]
        title, slug = main['title'], main['slug']
        if kind == 'Individual Poster':
            slug = ADDRESSES.get(main['product_id']) or re.sub(r'-a[346]$', '', slug)
            pictures = [(main['main_image_path'], title)]
        else:
            if kind == 'Split Poster':
                title = f"{title} - {main['total_physical_sheets']} Sheet Split Poster ({main['size']})"
            pictures = [(f"{main['folder_path']}/{name}", f'{title}, {what}' if what else title) for name, what in PICTURES[kind]]
        products.append({
            'kind': kind, 'id': main['product_id'], 'title': title, 'slug': slug, 'main': main, 'rows': sizes,
            'sizes': sorted({row['size'] for row in sizes}), 'pictures': pictures,
        })
    return rows, products


def web_copy(path):
    """At most 1600 px long, in sRGB, all of the picture."""
    with Image.open(path) as source:
        picture = ImageOps.exif_transpose(source)
        profile = picture.info.get('icc_profile')
        if profile:
            picture = ImageCms.profileToProfile(picture, ImageCms.ImageCmsProfile(io.BytesIO(profile)), ImageCms.createProfile('sRGB'), outputMode='RGB')
        picture = picture.convert('RGB')
        picture.thumbnail((LONGEST, LONGEST), Image.Resampling.LANCZOS)
        out = io.BytesIO()
        picture.save(out, 'WEBP', quality=QUALITY, method=4)
        return out.getvalue()


def weigh(path):
    return len(web_copy(path))


def make_copies(job):
    """The web copies of one picture, as files named after the product: COL-MIN-01-2.webp and its two smaller ones."""
    source, name = job
    largest = COPIES / f'{name}.webp'
    largest.write_bytes(web_copy(source))
    with Image.open(largest) as picture:
        for width in WIDTHS:
            small = picture.copy()
            small.thumbnail((width, LONGEST), Image.Resampling.LANCZOS)
            small.save(COPIES / f'{name}-{width}.webp', 'WEBP', quality=QUALITY, method=4)
    return name


def settings():
    """The shop's keys, from the environment or else from .env. They are never printed."""
    found = {}
    file = Path(__file__).resolve().parents[2] / '.env'
    if file.is_file():
        found = dict(line.split('=', 1) for line in file.read_text().splitlines() if '=' in line and not line.startswith('#'))
    values = [os.environ.get(name) or found.get(name, '').strip() for name in ('SUPABASE_URL', 'SUPABASE_SECRET_KEY')]
    if not all(values):
        sys.exit('SUPABASE_URL or SUPABASE_SECRET_KEY is missing in .env')
    return values[0].rstrip('/'), values[1]


class Refused(Exception):
    """Says what failed and how, and never holds a key."""


class Shop:
    def __init__(self):
        self.address, self.key = settings()

    def send(self, path, body, headers):
        request = urllib.request.Request(self.address + path, data=body, method='POST', headers={'apikey': self.key, **headers})
        for attempt in range(1, TRIES + 1):
            try:
                with urllib.request.urlopen(request, timeout=60) as response:
                    return response.read()
            except urllib.error.HTTPError as error:
                problem = f'{error.code} {error.read(300).decode(errors="replace")}'
            except OSError as error:
                problem = str(error)
            if attempt < TRIES:
                time.sleep(2 * attempt)
        raise Refused(problem)

    def call(self, name, args):
        return json.loads(self.send(f'/rest/v1/rpc/{name}', json.dumps(args).encode(), {'Content-Type': 'application/json'}) or b'null')

    def upload(self, file, place):
        self.send(f'/storage/v1/object/{STORE}/{place}', file.read_bytes(), {'Content-Type': 'image/webp', 'Cache-Control': 'max-age=31536000', 'x-upsert': 'true'})
        # Only what visitors really get counts as uploaded
        with urllib.request.urlopen(f'{self.address}/storage/v1/object/public/{STORE}/{place}', timeout=60) as response:
            if len(response.read()) != file.stat().st_size:
                raise Refused(f'{place} arrived incomplete')


def id_of(name):
    return str(uuid.uuid5(IDS, name))


def slug_of(category):
    return re.sub(r'[^a-z0-9]+', '-', category.lower()).strip('-')


def collections_of(main):
    category = main['category']
    star = STARS.get((category, main['subcategory']))
    return ([star] if star else []) + COLLECTIONS.get(category, [slug_of(category)])


def hundredths(centimetres):
    """The shop measures in hundredths of a millimetre, always whole."""
    value = round(float(centimetres) * 1000)
    if value <= 0:
        raise ValueError(f'{centimetres} cm is no length')
    return value


def as_draft(product):
    """The product in the names of add_drafts() in supabase/migrations/20261231100000_bundles.sql. It has no price: a
    single poster follows the usual price of its size, and the owner gives the others theirs."""
    main = product['main']
    draft = {
        'id': id_of(product['id']), 'slug': product['slug'], 'sku': product['id'], 'title': product['title'], 'description': main['description'],
        'searchWords': list(dict.fromkeys(word.strip() for word in main['tags'].split(',') if word.strip())),
    }
    names = [id_of(f"{product['id']}-{number}") for number in range(1, len(product['pictures']) + 1)]
    if product['kind'] == 'Individual Poster':
        return 'designs', draft | {
            'collections': collections_of(main), 'picture': f'{names[0]}.webp', 'wide': main['orientation'] == 'Landscape',
            'sizes': [size.lower() for size in product['sizes']],
        }
    counts = {size: int(main[f'{size}_count']) for size in ('a3', 'a4', 'a6')}
    if sum(counts.values()) != int(main['total_physical_sheets']):
        raise ValueError(f"{product['id']}: the sheets do not add up")
    return 'bundles', draft | counts | {
        'kind': 'split' if product['kind'] == 'Split Poster' else 'collection', 'category': main['category'],
        'tier': main['collection_tier'].lower() or None, 'configuration': main['split_configuration'],
        'width': hundredths(main['overall_width_cm']), 'height': hundredths(main['overall_height_cm']),
        'pictures': [{'picture': f'{name}.webp', 'alt': alt} for name, (_, alt) in zip(names, product['pictures'], strict=True)],
    }


def read_log():
    if not LOG.is_file():
        return {}
    with LOG.open(encoding='utf-8', newline='') as file:
        return {row['product_id']: row for row in csv.DictReader(file)}


def note(product, state, detail=''):
    """One line for each finished try. The last line of a product counts."""
    new = not LOG.is_file()
    with LOG.open('a', encoding='utf-8', newline='') as file:
        writer = csv.writer(file)
        if new:
            writer.writerow(['product_id', 'state', 'id', 'detail', 'at'])
        writer.writerow([product['id'], state, id_of(product['id']), detail, time.strftime('%Y-%m-%d %H:%M:%S')])


def upload_pictures(shop, product, first=1):
    for number in range(first, len(product['pictures']) + 1):
        name = f"{product['id']}-{number}"
        for file, width in [(f'{name}.webp', 1600), *((f'{name}-{width}.webp', width) for width in WIDTHS)]:
            shop.upload(COPIES / file, f'{id_of(name)}/{width}.webp')


def upload_one(shop, product):
    """The pictures first, so that a draft never shows a hole. Answers whether the draft is new."""
    upload_pictures(shop, product)
    table, draft = as_draft(product)
    category = product['main']['category']
    # Only one of its own is new. The shop keeps the names of those it has
    own = slug_of(category)
    collections = [{'slug': own, 'name': category}] if table == 'designs' and own in draft['collections'] else []
    return draft['id'] in shop.call('add_drafts', {'p_drafts': {'collections': collections, table: [draft]}})[table]


def upload(wanted):
    _, products = read_products()
    log = read_log()
    if wanted != ['all']:
        unknown = set(wanted) - {product['id'] for product in products}
        if unknown:
            sys.exit(f"Not in the catalogue: {', '.join(sorted(unknown))}. A single poster goes by its A4 code.")
        products = [product for product in products if product['id'] in wanted]
    waiting = [product for product in products if log.get(product['id'], {}).get('state') != 'uploaded']
    before = len(products) - len(waiting)
    shop = Shop()
    COPIES.mkdir(parents=True, exist_ok=True)
    results = defaultdict(list)
    stopped = None
    with ProcessPoolExecutor() as makers, ThreadPoolExecutor(4) as senders:
        for start in range(0, len(waiting), BATCH):
            batch = waiting[start:start + BATCH]
            if shutil.disk_usage(WORK).free < LEAST_FREE:
                stopped = 'less than 1 GB is free on this disk'
            elif shop.call('storage_used', {}) > MOST_STORED:
                stopped = 'the store of the shop is nearly full'
            if stopped:
                break
            jobs = [(CATALOGUE / path, f"{product['id']}-{number}") for product in batch for number, (path, _) in enumerate(product['pictures'], 1)]
            try:
                list(makers.map(make_copies, jobs))
                for product, sent in [(product, senders.submit(upload_one, shop, product)) for product in batch]:
                    try:
                        state, detail = ('uploaded', f"{len(product['pictures'])} pictures") if sent.result() else ('skipped', 'its address or code is taken in the shop')
                    except (Refused, OSError, ValueError) as error:
                        state, detail = 'failed', str(error)[:300]
                    note(product, state, detail)
                    results[state].append(product['id'])
            finally:
                for file in COPIES.iterdir():
                    file.unlink()
    print(f"Uploaded {len(results['uploaded'])} as drafts, {before} were there already.")
    for state in ('skipped', 'failed'):
        print(f"{state.capitalize()}: {len(results[state])} {' '.join(results[state])}")
    if stopped:
        print(f'Stopped early: {stopped}.')
    return not results['failed'] and not stopped


def pictures_before(line):
    """How many pictures a draft in the log has. The first uploads did not write it down."""
    known = re.match(r'(\d+) pictures', line['detail'])
    return int(known[1]) if known else {'SPL': 2, 'COL': 4}[line['product_id'][:3]]


def add_pictures():
    """Sends what a draft does not have yet, and then tells the shop. Nothing else of it changes."""
    log = read_log()
    waiting = []
    for product in read_products()[1]:
        line = log.get(product['id'])
        if product['kind'] != 'Individual Poster' and line and line['state'] == 'uploaded' and pictures_before(line) < len(product['pictures']):
            waiting.append((product, pictures_before(line) + 1))
    shop = Shop()
    COPIES.mkdir(parents=True, exist_ok=True)
    done, failed = [], []

    def send(product, first):
        upload_pictures(shop, product, first)
        draft = as_draft(product)[1]
        if shop.call('set_bundle_pictures', {'p_bundles': [{'id': draft['id'], 'pictures': draft['pictures']}]}) != [draft['id']]:
            raise Refused('it is no draft any more')

    with ProcessPoolExecutor() as makers, ThreadPoolExecutor(4) as senders:
        for start in range(0, len(waiting), BATCH):
            batch = waiting[start:start + BATCH]
            if shutil.disk_usage(WORK).free < LEAST_FREE:
                sys.exit('Stopped: less than 1 GB is free on this disk')
            try:
                list(makers.map(make_copies, [(CATALOGUE / path, f"{product['id']}-{number}") for product, first in batch for number, (path, _) in enumerate(product['pictures'], 1) if number >= first]))
                for product, sent in [(product, senders.submit(send, product, first)) for product, first in batch]:
                    try:
                        sent.result()
                        note(product, 'uploaded', f"{len(product['pictures'])} pictures")
                        done.append(product['id'])
                    except (Refused, OSError, ValueError) as error:
                        failed.append(f"{product['id']} ({str(error)[:120]})")
            finally:
                for file in COPIES.iterdir():
                    file.unlink()
    print(f'Pictures added to {len(done)} drafts.')
    print(f'Failed: {len(failed)}', *failed[:20])
    return not failed


def facts_of(job):
    """What the print planner has to know of a print file. The file itself goes nowhere."""
    place, path, paper, title, wide = job
    with Image.open(path) as picture:
        width, height = picture.size
    if wide is not None and wide != (width > height):
        raise ValueError(f'{path.name} does not lie as its list says')
    with path.open('rb') as file:
        fingerprint = hashlib.file_digest(file, 'sha256').hexdigest()
    folders = path.relative_to(CATALOGUE).parts
    # The name of the set and what is in it: many sets have a "01-Top.png"
    start = next(at for at, part in enumerate(folders) if (CATALOGUE.joinpath(*folders[:at + 1]) / 'Overview.png').is_file())
    return {'place': place, 'size': paper.lower(), 'title': title[:200], 'name': '/'.join(folders[start:]), 'bytes': path.stat().st_size, 'sha256': fingerprint, 'width': width, 'height': height}


def print_jobs(product):
    main, folder = product['main'], CATALOGUE / product['main']['folder_path']
    if product['kind'] == 'Split Poster':
        # The list gives the direction of the whole picture, so that of a sheet comes from its file
        return [(place, path, main['size'], re.sub(r'^\d+-', '', path.stem).replace('-', ' '), None) for place, path in enumerate(sorted((folder / 'Print-Files').glob('*.png')), 1)]
    with (folder / 'Components.csv').open(encoding='utf-8-sig', newline='') as file:
        return [(int(row['Component ID']), folder / row['Printable Filename'], row['Paper Size'], row['Component Name'], row['Orientation'] == 'Landscape') for row in csv.DictReader(file)]


def add_print_files(wanted):
    products = [product for product in read_products()[1] if not wanted or product['id'] in wanted]
    unknown = set(wanted) - {product['id'] for product in products}
    if unknown:
        sys.exit(f"Not in the catalogue: {', '.join(sorted(unknown))}. A single poster goes by its A4 code.")
    sets = [product for product in products if product['kind'] != 'Individual Poster']
    bundles, wrong = [], []
    with ThreadPoolExecutor(6) as readers:
        for product in sets:
            try:
                files = list(readers.map(facts_of, print_jobs(product)))
            except (OSError, ValueError) as error:
                wrong.append(f"{product['id']}: {error}")
                continue
            wanted = {size: int(product['main'][f'{size}_count']) for size in ('a3', 'a4', 'a6')}
            if {size: sum(file['size'] == size for file in files) for size in wanted} != wanted:
                wrong.append(f"{product['id']}: its print files are not the sheets it should have")
                continue
            bundles.append({'id': id_of(product['id']), 'files': files})
    shop = Shop()
    log = read_log()
    singles = [product for product in products if product['kind'] == 'Individual Poster' and log.get(product['id'], {}).get('state') == 'uploaded']
    done = 0
    with ThreadPoolExecutor(6) as readers:
        for product in singles:
            try:
                shop.call('put_print_files', {'p_product': id_of(product['id']), 'p_files': list(readers.map(file_of_single, product['rows']))})
                done += 1
            except (Refused, OSError, ValueError) as error:
                wrong.append(f"{product['id']}: {str(error)[:200]}")
    print(f'The print files of {done} single posters are known to the planner.')
    known = [one for start in range(0, len(bundles), BATCH) for one in shop.call('set_bundle_files', {'p_bundles': bundles[start:start + BATCH]})]
    print(f"{sum(len(bundle['files']) for bundle in bundles if bundle['id'] in known)} print files of {len(known)} sets are known to the planner. {len(bundles) - len(known)} sets are not in the shop.")
    print(f'Wrong: {len(wrong)}', *wrong[:20], sep='\n  ')
    return not wrong


def file_of_single(row):
    path = CATALOGUE / row['printable_component_paths']
    with Image.open(path) as picture:
        width, height = picture.size
    if (row['orientation'] == 'Landscape') != (width > height):
        raise ValueError(f'{path.name} does not lie as its list says')
    with path.open('rb') as file:
        fingerprint = hashlib.file_digest(file, 'sha256').hexdigest()
    return {'madeFor': row['size'].lower(), 'name': '/'.join(path.relative_to(CATALOGUE).parts[1:])[-200:], 'bytes': path.stat().st_size, 'sha256': fingerprint, 'width': width, 'height': height}


def dry_run():
    rows, products = read_products()
    count = Counter(product['kind'] for product in products)
    print(f'{len(rows)} rows in the list, {len(products)} products')
    for kind, expected in EXPECTED.items():
        print(f"  {'ok  ' if count[kind] == expected else 'WRONG'} {kind}: {count[kind]} (expected {expected})")
    paths = [(product['id'], CATALOGUE / path) for product in products for path, _ in product['pictures']]
    missing = [(which, path.name) for which, path in paths if not path.is_file()]
    print(f"  {'ok  ' if len(paths) - len(missing) == EXPECTED_PICTURES else 'WRONG'} Images found: {len(paths) - len(missing)} (expected {EXPECTED_PICTURES}), missing: {len(missing)}")
    for which, name in missing[:20]:
        print(f'       {which}: {name}')

    print('Sizes of single posters:', dict(Counter('+'.join(p['sizes']) for p in products if p['kind'] == 'Individual Poster')))
    print('Without a size in A4:', sum('A4' not in p['sizes'] for p in products if p['kind'] == 'Individual Poster'))
    slugs = Counter(product['slug'] for product in products)
    print('Addresses used twice:', sum(times > 1 for times in slugs.values()), '| too long or odd:', sum(not re.fullmatch(r'[a-z0-9-]{1,80}', slug) for slug in slugs))
    for product in products:
        as_draft(product)  # Stops at a row that makes no draft
    print('Products with a price in the list:', sum(bool(p['main']['selling_price'].strip()) for p in products))

    by_kind = defaultdict(list)
    for product in products:
        by_kind[product['kind']] += [CATALOGUE / path for path, _ in product['pictures']]
    total = 0
    with ProcessPoolExecutor() as pool:
        for kind, files in by_kind.items():
            sample = [path for path in files[:: max(1, len(files) // 24)] if path.is_file()]
            average = sum(pool.map(weigh, sample)) / len(sample)
            total += average * len(files)
            print(f'  {kind}: about {average / 1024:.0f} KB for a web copy, from {len(sample)} samples')
    print(f'All web copies together: about {total / 1024 / 1024:.0f} MB')
    return count == EXPECTED and not missing and len(paths) == EXPECTED_PICTURES


if __name__ == '__main__':
    asked = sys.argv[1:]
    if asked == ['--pictures']:
        sys.exit(0 if add_pictures() else 1)
    if asked[:1] == ['--print-files']:
        sys.exit(0 if add_print_files(asked[1:]) else 1)
    if asked and (asked[0] != '--upload' or len(asked) == 1):
        sys.exit('Use it without anything to count, with --pictures or --print-files, or with --upload and the codes of products, or "all".')
    sys.exit(0 if (upload(asked[1:]) if asked else dry_run()) else 1)
