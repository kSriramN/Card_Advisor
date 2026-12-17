"""Read public pages only. Unverified promotions never become payment instructions."""
import concurrent.futures, datetime as dt, html, json, re, sys, pathlib, urllib.request, gzip
now = dt.datetime.now(dt.timezone(dt.timedelta(hours=5, minutes=30)))
sources = json.load(open('sources.json'))
def clean(s):
    return ' '.join(html.unescape(re.sub('<[^>]+>', ' ',s)).split())
def offers(name,s):
    if name=='BHIM':
        for item in json.loads(s)['data']:
            try: end=dt.datetime.strptime(item['expiry'],'%d-%m-%Y').date()
            except ValueError: continue
            if end>now.date():
                yield {'title':clean(item['OfferName'])[:90], 'until':end.isoformat(),
                       'detail':clean(item['OfferDetails'])[:150]}
        return
    if name=='CRED' and 'RuPay Credit Card on CRED UPI Offers' in s and 'selected randomly' in s:
        yield {'title':'RuPay on CRED UPI','detail':'Prize draw terms published. Check availability and eligibility in CRED.'}
        return
    if name=='Axis':
        for line in re.findall('class="section-desc">(.*?)</p>',s,re.S):
            yield {'title':clean(line)[:120],'detail':''}
        return
    if name=='ICICI':
        for group in s.split('class="tooltip-button-holder"')[1:]:
            label=re.search('data-linkname="([^"]+)"',group)
            desc=re.search('class="offer-slides-heading">(.*?)</h4>',group,re.S)
            if label and desc: yield {'title':clean(label[1])[:55],'detail':clean(desc[1])[:95]}
        return
    if name=='Kotak':
        for a,b in re.findall('class="card-heading">(.*?)</h4>.{0,300}?class="card-desc">(.*?)</div>',s,re.S):
            yield {'title':clean(a)[:55],'detail':clean(b)[:100]}
        return
    s=re.sub(r'<(script|style).*?</\1>', '',s,flags=re.I|re.S)
    for content in re.findall(r'<p[^>]*>(.*?)</p>',s,re.I|re.S):
        line=clean(content)
        if len(line)>170 or not re.search('cashback|discount|% off|savings',line,re.I): continue
        if not re.search('₹|[0-9]%|INR',line) or re.search('forex|international|debit card only',line,re.I): continue
        yield {'title':line[:120],'detail':''}
def check(pair):
    name,url=pair
    result=dict(name=name,url='https://www.bhimupi.org.in/offers.html' if name=='BHIM' else url,items=[])
    try:
        if '--snapshot' in sys.argv:
            body=pathlib.Path('/tmp/raw'+name).read_bytes()
        else:
            with urllib.request.urlopen(url,timeout=18) as response:
                body=response.read(4000000)
        if body.startswith(b'\x1f\x8b'): body=gzip.decompress(body)
        page=body.decode('utf-8-sig','replace')
        if re.search('access denied|robot check|captcha challenge',page,re.I): raise ValueError()
        for item in offers(name,page):
            if '{' in str(item['title']) or '-->' in item['title'] or re.search(r'20(1[0-9]|2[0-5])\b',str(item)): continue
            if item not in result['items']: result['items'].append(item)
            if len(result['items'])>=40: break
        result['status']='Review terms' if result['items'] else ('No current entries' if name=='BHIM' else 'Check directly')
    except Exception as error:
        print(name,type(error).__name__)
        result.update(status='Unavailable',items=[])
    return result
with concurrent.futures.ThreadPoolExecutor(4) as pool:
    checks=list(pool.map(check,sources.items()))
if all(x['status']=='Unavailable' for x in checks): raise SystemExit('All sources failed')
pathlib.Path('offers.json').write_text(json.dumps(dict(checked=now.isoformat(timespec='seconds'),sources=checks),ensure_ascii=False,indent=2)+'\n')
