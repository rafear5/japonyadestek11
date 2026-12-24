from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import sys
import re
import json
import xml.etree.ElementTree as ET
root = Path(__file__).resolve().parents[1]
class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids=set()
        self.canonicals=[]
        self.links=[]
        self.duplicates=[]
        self.home_cta_links=[]
        self.in_home_cta=False
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag == 'link' and 'canonical' in a.get('rel','').lower().split(): self.canonicals.append(a.get('href'))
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
# Keep every article discoverable through the index and sitemap.
article_paths={p.name for p in pages if p.parent == root / 'blog' and p.name != 'index.html'}
index_text=(root / 'blog/index.html').read_text(encoding='utf-8')
index_paths=re.findall(r'<article data-category="[^"]+"><a href="([^"]+\.html)"', index_text)
if set(index_paths)!=article_paths or len(index_paths)!=len(article_paths):
    errors.append('Blog index must list each article exactly once')
ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
locations=[el.text for el in ET.parse(root/'sitemap.xml').findall('.//s:loc',ns)]
blog_locations=[loc.rsplit('/',1)[-1] for loc in locations if loc.startswith('https://www.japonyadestek.com/blog/') and not loc.endswith('/index.html')]
if set(blog_locations)!=article_paths or len(blog_locations)!=len(article_paths):
    errors.append('Sitemap must include each article exactly once')
if len(locations)!=len(set(locations)):
    errors.append('Duplicate sitemap URLs')
if f'{len(article_paths)} REHBER' not in index_text or f'{len(article_paths)} pratik rehber' not in (root/'index.html').read_text(encoding='utf-8'):
    errors.append('Article count text does not match archive')
new_titles=set()
new_descriptions=set()
for name in article_paths:
    html=(root/'blog'/name).read_text(encoding='utf-8')
    if '../assets/article-content.css' not in html: continue
    canonical=f'https://www.japonyadestek.com/blog/{name}'
    if f'<link rel="canonical" href="{canonical}">' not in html:
        errors.append(f'{name}: wrong canonical')
    title=re.search(r'<title>(.*?)</title>',html)
    desc=re.search(r'<meta name="description" content="([^"]+)">',html)
    schema=re.search(r'<script type="application/ld\+json">(.*?)</script>',html,re.S)
    if not title or not desc or not schema:
        errors.append(f'{name}: missing article metadata'); continue
    if title[1] in new_titles or desc[1] in new_descriptions:
        errors.append(f'{name}: duplicate metadata')
    new_titles.add(title[1]); new_descriptions.add(desc[1])
    data=json.loads(schema[1])
    if data.get('mainEntityOfPage',{}).get('@id') != canonical:
        errors.append(f'{name}: structured-data URL mismatch')
    if len(re.findall(r'<h1>',html))!=1 or len(re.findall(r'<details>',html))<2:
        errors.append(f'{name}: missing article heading or FAQ')
    sources=re.search(r'<section class="blog-sources">.*?</section>',html,re.S)
    related=re.search(r'<section class="blog-related">.*?</section>',html,re.S)
    if not sources or len(re.findall(r'href="https://',sources[0]))<2:
        errors.append(f'{name}: insufficient external sources')
    if not related or len(re.findall(r'href="[^"]+\.html"',related[0]))<2:
        errors.append(f'{name}: insufficient related links')
# Sitemap locations must agree with each page's declared canonical URL.
for loc in locations:
    path=urlsplit(loc).path.lstrip('/')
    f=root/path
    if f.is_dir(): f=f/'index.html'
    if not f.is_file():
        errors.append(f'Sitemap target missing: {loc}'); continue
    if pages[f.resolve()].canonicals != [loc]:
        errors.append(f'Canonical does not match sitemap: {loc}')
print(f'Checked {len(pages)} HTML pages; {len(errors)} issues')
for e in errors: print(e)
sys.exit(bool(errors))
