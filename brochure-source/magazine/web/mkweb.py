import re
src = open('/tmp/claude-0/s/912675457187/scratchpad/mag/mag2.html').read()

css = src[src.index('<style>') + 7: src.index('</style>')]
body = src[src.index('<body>') + 6: src.index('</body>')]

def fix(t):
    t = t.replace('/home/user/Vincitore/', '')
    t = re.sub(r'url\(u-([a-z]+)\.jpg\)', r'url(images/magazine/\1.jpg)', t)
    return t

css = fix(css)
css = css.replace('url(montserrat-latin.woff2)', 'url(assets/fonts/montserrat-latin.woff2)')
css = css.replace('url(cormorant-latin.woff2)', 'url(assets/fonts/cormorant-latin.woff2)')
css = css.replace('url(cormorant-italic-latin.woff2)', 'url(assets/fonts/cormorant-italic-latin.woff2)')
# print-only rules are not needed on the web
css = re.sub(r'@page\{[^}]*\}', '', css)
css = re.sub(r'html\.print[^\n]*\n', '', css)
css = re.sub(r'html\.art[^\n]*\n', '', css)
css = css.replace('html,body{background:#ccc}', '')
css = css.replace('page-break-after:always;', '').replace('.pg:last-child{page-break-after:auto}', '')

body = fix(body)
# the clouds on the palazzo page drift
body = body.replace('<div class="abs" style="left:-20mm;right:-20mm;bottom:104mm', '<div class="abs drift" style="left:-20mm;right:-20mm;bottom:104mm')
# big numbers count up
body = re.sub(r'(<div class="abs" style="left:12mm;top:\d+mm;font-family:Montserrat;font-weight:200;font-size:74pt[^"]*")>(\d+)<',
              r'\1 data-n="\2">\2<', body)
body = re.sub(r'(<div class="num" style="font-size:24pt;color:#FFFFFF")>(\d+)<', r'\1 data-n="\2">\2<', body)
body = body.replace('<section class="pg', '<section aria-roledescription="page" class="pg')
body = body.replace('<div style="display:inline-block;margin-top:7mm;background:var(--gold);', '<a href="index.html#contatti" style="position:relative;z-index:70;text-decoration:none;display:inline-block;margin-top:7mm;background:var(--gold);')
body = body.replace('Arrange a private viewing</div>', 'Arrange a private viewing</a>')

open('/tmp/claude-0/s/912675457187/scratchpad/mag/web-parts.txt', 'w').write('')

shell = open('/tmp/claude-0/s/912675457187/scratchpad/mag/shell.html').read()
out = shell.replace('/*MAGCSS*/', css).replace('<!--PAGES-->', body)
open('/home/user/Vincitore/magazine.html', 'w').write(out)
print(len(out))
