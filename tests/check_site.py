from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import sys
root = Path(__file__).resolve().parents[1]
class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids=set()
        self.links=[]
        self.duplicates=[]
        self.home_cta_links=[]
        self.in_home_cta=False
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag == 'div' and 'jd-article-home' in a.get('class', '').split():
            self.in_home_cta=True
        if tag == 'a' and self.in_home_cta:
            self.home_cta_links.append(a.get('href'))
        if 'id' in a:
            if a['id'] in self.ids: self.duplicates.append(a['id'])
            self.ids.add(a['id'])
        for key in ('href','src'):
            if a.get(key): self.links.append(a[key])
    def handle_endtag(self, tag):
        if tag == 'div' and self.in_home_cta:
            self.in_home_cta=False
pages={}
for f in root.rglob('*.html'):
    if '.git' in f.parts: continue
    p=Page()
    p.feed(f.read_text(encoding='utf-8'))
    pages[f.resolve()]=p
errors=[]
for f,p in pages.items():
    if f.parent == root / 'blog' and f.name != 'index.html' and p.home_cta_links != ['../']:
        errors.append(f'{f.relative_to(root)}: expected exactly one article home CTA linking to ../')
    for i in p.duplicates: errors.append(f'{f.relative_to(root)}: duplicate id {i}')
    for link in p.links:
        u=urlsplit(link)
        if u.scheme or u.netloc or link.startswith('//'): continue
        target=(root / unquote(u.path).lstrip('/') if u.path.startswith('/') else f.parent / unquote(u.path)).resolve() if u.path else f
        if target.is_dir(): target=target/'index.html'
        if not target.exists(): errors.append(f'{f.relative_to(root)}: missing {link}')
        elif u.fragment and target in pages and unquote(u.fragment) not in pages[target].ids:
            errors.append(f'{f.relative_to(root)}: missing anchor {link}')
print(f'Checked {len(pages)} HTML pages; {len(errors)} issues')
for e in errors: print(e)
sys.exit(bool(errors))
