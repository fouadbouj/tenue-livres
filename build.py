"""Construit la version site web à partir du logiciel (index.html de l'application Claude).
Usage : python3 build.py chemin/vers/index.html"""
import re, sys, pathlib, json, hashlib
src = pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')
# le code de l'application est rangé en modules dans src/js (01-base.js, 02-plan.js, …) : ils sont assemblés ici, dans l'ordre,
# dans un seul bloc (même portée qu'avant : aucun changement de comportement)
MARQ = '/*@modules src/js : assemblés par build.py, dans l’ordre des numéros */'
if MARQ in src:
  mods = sorted((pathlib.Path(sys.argv[1]).parent / 'js').glob('[0-9][0-9]-*.js'))
  src = src.replace(MARQ, ''.join(m.read_text(encoding='utf-8') for m in mods).rstrip('\n'), 1)
src = src.replace('<head>', '<head>\n<link rel="icon" href="favicon.svg" type="image/svg+xml">', 1)
scripts = list(re.finditer(r'<script>\n\{\n(.*?)\n\}\n</script>', src, re.S))
main = scripts[-1]
app = '{\n' + main.group(1) + '\n}\n'
# version du logiciel : change à chaque modification, pour que le navigateur charge toujours la dernière version de app.js
VERSION = hashlib.sha1(app.encode('utf-8')).hexdigest()[:10]
html = src[:main.start()] + (
  f'<script>window.APP_VERSION={json.dumps(VERSION)}</script>\n'
  '<script src="config.js"></script>\n'
  '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"></script>\n'
  '<script src="assistant.js"></script>\n<script src="deux-facteurs.js"></script>\n<script src="dates-fr.js"></script>\n<script src="souvenir.js"></script>\n<script src="cloud.js"></script>\n<script src="guide.js"></script>\n') + src[main.end():]
out = pathlib.Path(__file__).parent / 'public'
(out / 'app.js').write_text(app, encoding='utf-8')
(out / 'index.html').write_text(html, encoding='utf-8')
print('ok', len(app), 'car. dans app.js')
