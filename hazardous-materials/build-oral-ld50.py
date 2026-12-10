#!/usr/bin/env python3
"""Rebuilds oral-ld50.json. Run offline; the app itself never fetches anything.
Inputs: the existing oral-ld50.json (CATMoS measured values, key "mgkg") and a folder holding these
US EPA ToxValDB v9.7.0 xlsx files (Zenodo record 17088058, "Data Excel Files/"):
  ChemIDplus, ECHA IUCLID, HPVIS, EFSA (EPA OPP and NIOSH hold no rat oral LD50 rows).
Usage: python3 build-oral-ld50.py <folder-with-toxval-xlsx>
Rules: rat, oral, LD50, mg/kg, valid CAS. CATMoS values are never changed (a lone low ToxValDB study would otherwise flip chemicals such as 2-butoxyethanol). ToxValDB fills only chemicals CATMoS lacks: exact ("=" or "~") values, lowest reported kept.
Bounds (">" or ">=") go in "over" only for a CAS with no exact value; the highest bound is kept. "<" values are dropped."""
import glob, json, re, sys
import pandas as pd
folder = sys.argv[1]
path = 'oral-ld50.json'
doc = json.load(open(path))
cat = doc['mgkg']
cols = ['CASRN', 'TOXVAL_TYPE', 'QUALIFIER', 'TOXVAL_NUMERIC', 'TOXVAL_UNITS', 'SPECIES_COMMON', 'EXPOSURE_ROUTE']
frames = []
for key in ['ChemIDplus', 'ECHA IUCLID', 'HPVIS', 'EFSA']:
    f = glob.glob(f'{folder}/*_{key}.xlsx')[0]
    d = pd.read_excel(f, sheet_name='toxval', usecols=cols)
    frames.append(d[(d.TOXVAL_TYPE == 'LD50') & (d.EXPOSURE_ROUTE == 'oral') & (d.SPECIES_COMMON.astype(str).str.lower() == 'rat')])
df = pd.concat(frames)
df = df[(df.TOXVAL_UNITS == 'mg/kg') & df.CASRN.astype(str).str.match(r'^\d{2,7}-\d{2}-\d$') & (df.TOXVAL_NUMERIC > 0)]
exact = df[df.QUALIFIER.isin(['=', '~'])].groupby('CASRN').TOXVAL_NUMERIC.min()
bound = df[df.QUALIFIER.isin(['>', '>='])].groupby('CASRN').TOXVAL_NUMERIC.max()
tv = {}
base = {k: v for k, v in cat.items() if not doc.get('toxval_added', {}).get(k)}  # CATMoS values only, so a rebuild is repeatable
merged = dict(base)
for cas, v in exact.items():
    v = round(float(v), 4); v = int(v) if v == int(v) else v
    if cas not in merged: tv[cas] = 1; merged[cas] = v
over = {}
for cas, v in bound.items():
    if cas not in merged:
        v = round(float(v), 4); over[cas] = int(v) if v == int(v) else v
doc['mgkg'] = dict(sorted(merged.items()))
doc['over'] = dict(sorted(over.items()))
doc['toxval_added'] = dict(sorted(tv.items()))
doc['source'] = ('Rat acute oral LD50 inventory, measured values only: NICEATM/US EPA (CATMoS) from NIEHS OPERA_Data.zip, '
                 'plus US EPA ToxValDB v9.7.0 (ChemIDplus, ECHA IUCLID, HPVIS, EFSA). "over" holds a lower bound (more than) for chemicals with no measured value.')
doc['credit'] = ('https://github.com/NIEHS/OPERA (MIT License, Copyright (c) 2016 kmansouri); US EPA ToxValDB, https://zenodo.org/records/17088058 (public domain US government data). '
                 'Lowest reported value kept where studies differ. Extracted by Fire Toolshed.')
doc['version'] = '20261210'
def block(k, m): return '"%s":{\n' % k + ',\n'.join('"%s":%s' % (c, json.dumps(v)) for c, v in m.items()) + '\n}'
text = '{\n' + ',\n'.join('%s:%s' % (json.dumps(k), json.dumps(doc[k], ensure_ascii=False)) for k in ['source', 'credit', 'version']) + ',\n' + \
       block('mgkg', doc['mgkg']) + ',\n' + block('over', doc['over']) + ',\n' + block('toxval_added', doc['toxval_added']) + '\n}\n'
json.loads(text)
open(path, 'w').write(text)
print(len(merged), 'measured,', len(tv), 'new from ToxValDB,', len(over), 'bounds only')
