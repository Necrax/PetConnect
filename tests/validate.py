"""Validación estática sin librerías externas de PetConnect."""
import json
from pathlib import Path
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parents[1]
PAGES = ['index', 'login', 'registration', 'profile', 'detail', 'messages']
DATA = {key: json.loads((ROOT / 'data' / f'{key}.json').read_text(encoding='utf-8'))
        for key in ('animals', 'people', 'centers', 'users')}

class Parser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.local_refs = []
        self.body_pages = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            assert attrs['id'] not in self.ids, f'ID HTML duplicado: {attrs["id"]}'
            self.ids.add(attrs['id'])
        if tag == 'body': self.body_pages.append(attrs.get('data-page'))
        for attribute in ('href', 'src'):
            value = attrs.get(attribute, '')
            if value and not value.startswith(('https://','http://','#','mailto:','data:','javascript:')):
                self.local_refs.append(value.split('?')[0])

for key, records in DATA.items():
    assert isinstance(records, list) and records, f'{key}.json debe ser lista no vacía'
    if key != 'users':
        ids = [row['id'] for row in records]
        assert len(ids) == len(set(ids)), f'IDs duplicados en {key}'
for a in DATA['animals']:
    assert (ROOT/a['image']).is_file(), f'Imagen ausente: {a["image"]}'
    assert a['centerId'] in {c['id'] for c in DATA['centers']}
for p in DATA['people']:
    assert (ROOT/p['image']).is_file(), f'Imagen ausente: {p["image"]}'
for page in PAGES:
    path = ROOT / (page+'.html')
    assert path.is_file(), f'HTML ausente: {page}'
    parser = Parser()
    parser.feed(path.read_text(encoding='utf-8'))
    assert parser.body_pages == [page], f'Data-page incorrecto en {page}'
    for link in parser.local_refs:
        assert (ROOT/link).is_file(), f'Enlace o recurso ausente en {page}: {link}'
assert (ROOT / '.nojekyll').is_file(), 'Falta .nojekyll'
print('OK: 6 páginas, IDs HTML, rutas de recursos, 4 JSON, imágenes y relaciones entre datos.')
