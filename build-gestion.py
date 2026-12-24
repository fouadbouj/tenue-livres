#!/usr/bin/env python3
"""Construit public/centre.js (Gestion du cabinet) à partir des modules de src/gestion/.

Les modules sont concaténés dans l'ordre de leur numéro, à l'intérieur d'une seule fonction
(()=>{ ... })(); : ils partagent donc les mêmes variables (CLI, sb, $, esc, notify...).
L'ordre compte : une constante doit être déclarée avant d'être utilisée au chargement.

Usage :  python3 build-gestion.py          (construit public/centre.js)
         python3 build-gestion.py --verif  (vérifie que public/centre.js est à jour, sans l'écrire)
"""
import pathlib, sys
ICI = pathlib.Path(__file__).parent
MODULES = sorted((ICI / 'src' / 'gestion').glob('[0-9][0-9]-*.js'))
SORTIE = ICI / 'public' / 'centre.js'
ENTETE = ("/* Centre clients — intranet : rappels TPS/TVQ, documents reçus, soumissions du portail client */\n"
          "/* FICHIER CONSTRUIT : ne pas modifier ici. Modifier src/gestion/*.js puis lancer « python3 build-gestion.py ». */\n"
          "(()=>{\n")
def construire():
    return ENTETE + ''.join(m.read_text(encoding='utf-8') for m in MODULES) + "})();\n"
if __name__ == '__main__':
    js = construire()
    if '--verif' in sys.argv:
        ok = SORTIE.read_text(encoding='utf-8') == js
        print('public/centre.js est à jour' if ok else 'public/centre.js n’est PAS à jour : lancer python3 build-gestion.py')
        sys.exit(0 if ok else 1)
    SORTIE.write_text(js, encoding='utf-8')
    print(f'public/centre.js construit : {len(MODULES)} modules, {js.count(chr(10))} lignes')
