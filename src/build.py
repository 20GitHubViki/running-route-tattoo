"""python3 build.py [osobni demo.json]  ->  web/index.html (EN), web/cs/index.html (CZ), sitemap.xml, robots.txt; s demem i ../navrhy.html (osobní data, NEZVEŘEJŇOVAT)"""
import json,os,sys,html
from strings import CS,EN
H=os.path.dirname(os.path.abspath(__file__));W=H+'/..';rd=lambda f:open(f,encoding='utf8').read();URL=os.environ.get('SITE','https://20githubviki.github.io/running-route-tattoo/');GSC=os.environ.get('GSC','')
tok=rd(H+'/design/tokens.css');ENG=H+'/../../engine.js';eng,body,app,tpl,smp=rd(ENG if os.path.exists(ENG) else H+'/engine.js'),rd(H+'/body.js'),rd(H+'/app.js'),rd(H+'/page.html'),rd(H+'/sample.json');e=html.escape
CSP="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'"
def page(L,base,demo,public=True):
    p=tpl.replace('/*TOKENS*/',tok);me=URL+('cs/' if L['lang']=='cs' else '');v=dict(L)
    ld={'@context':'https://schema.org','@type':'WebApplication','name':L['name'],'url':me,'description':L['description'],'inLanguage':L['lang'],'applicationCategory':'DesignApplication','operatingSystem':'Any','offers':{'@type':'Offer','price':'0','priceCurrency':'USD'}}
    v['head']=f'<meta http-equiv="Content-Security-Policy" content="{CSP}"><link rel="canonical" href="{me}"><link rel="alternate" hreflang="en" href="{URL}"><link rel="alternate" hreflang="cs" href="{URL}cs/"><link rel="alternate" hreflang="x-default" href="{URL}"><meta property="og:type" content="website"><meta property="og:title" content="{e(L["title"])}"><meta property="og:description" content="{e(L["description"])}"><meta property="og:url" content="{me}"><meta property="og:image" content="{URL}og-{L["lang"]}.jpg"><meta name="twitter:card" content="summary_large_image">'+(f'<meta name="google-site-verification" content="{e(GSC)}">' if GSC else '')+f'<script type="application/ld+json">{json.dumps(ld,ensure_ascii=False)}</script>' if public else '<meta name="robots" content="noindex">'
    v['steps']=''.join(f'<li><h4>{a}</h4><p>{b}</p></li>' for a,b in L['steps']);v['artistFile'],v['artistTalk']=['<ul>'*1+''.join(f'<li>{x}</li>' for x in b)+'</ul>' if i==0 else f'<h3>{a}</h3><ul>'+''.join(f'<li>{x}</li>' for x in b)+'</ul>' for i,(a,b) in enumerate(L['artistCols'])];v['story']=''.join(f'<p{" class=strong" if x[0]=="!" else ""}>{x.lstrip("!")}</p>' for x in L['story']);v['asset']=base[:-5];v['faq']=''.join(f'<details{" id=safe" if isinstance(b,list) else ""}><summary>{a}</summary>'+(''.join('<ol>'+''.join(f'<li>{x}</li>' for x in q)+'</ol>' if isinstance(q,tuple) else f'<p>{q}</p>' for q in b) if isinstance(b,list) else f'<p>{b}</p>')+'</details>' for a,b in L['faq'])
    for k,x in v.items():
        if isinstance(x,str):p=p.replace('{{'+k+'}}',x)
    assert '{{' not in p,p[p.index('{{'):][:60]
    return p.replace('/*ENGINE*/',eng).replace('/*BODY*/',body).replace('/*S*/',json.dumps(L['S'],ensure_ascii=False)).replace('/*BASE*/',json.dumps(base)).replace('/*DEMO*/','const DEMO='+demo+';').replace('/*APP*/',app)
def wr(f,t):os.makedirs(os.path.dirname(f),exist_ok=True);open(f,'w',encoding='utf8').write(t)
assert CS.keys()==EN.keys() and CS['S'].keys()==EN['S'].keys()
wr(W+'/index.html',page(EN,'telo/',smp));wr(W+'/cs/index.html',page(CS,'../telo/',smp))
wr(H+'/engine.js',eng);wr(W+'/robots.txt',f'User-agent: *\nAllow: /\nSitemap: {URL}sitemap.xml\n')
alt=''.join(f'<xhtml:link rel="alternate" hreflang="{l}" href="{URL}{x}"/>' for l,x in(('en',''),('cs','cs/')))
wr(W+'/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'+''.join(f'<url><loc>{URL}{x}</loc>{alt}</url>' for x in('','cs/'))+'</urlset>\n')
if len(sys.argv)>1:
    d=json.load(open(sys.argv[1]));d['own']=1;t=page({**CS,'sampleNote':'Tohle jsou tvoje skutečné trasy 2024 až 2026. Další roky jsou modelové.','otherHref':'web/index.html'},'web/telo/',json.dumps(d,ensure_ascii=False),False);wr(W+'/../navrhy.html',t)
