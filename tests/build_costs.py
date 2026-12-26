"""Adds outputPriceUsd (USD per 1M output tokens, base price, shortest context) to each capability in data/evidence.json.
The numbers come from the price sentences already stored in the official-source records of the catalog; nothing is estimated.
A variant without a clear published output price is left without the field, and the recommender then treats its cost as unknown."""
import json, re
from pathlib import Path
root = Path(__file__).resolve().parent.parent
ev = json.loads((root/'data/evidence.json').read_text(encoding='utf-8'))
PATTERNS = [r'US\$ ?([\d]+(?:,\d+)?) sa[i\u00ed]da', r'Pre\u00e7os / Sa[i\u00ed]da: US\$ ?([\d]+(?:,\d+)?) por 1 milh', r'Sa[i\u00ed]da: US\$ ?([\d]+(?:,\d+)?) por 1 milh', r'US\$ ?[\d,]+ entrada / US\$ ?([\d]+(?:,\d+)?) sa[i\u00ed]da', r'sa[i\u00ed]da no pico US\$ ?([\d]+(?:,\d+)?)', r'US\$ ?[\d,]+ / US\$ ?([\d]+(?:,\d+)?) / US\$ ?[\d,]+ \(']
# Variants whose text has more than one price for the same model (modes, contexts). The base standard price is the first one listed.
SKIP = {'Gemini 3.8 Flash', 'gemini-decision-2', 'Gemini Titanium', 'Muse Wonder Full', 'Amazon Ergo'}
n = 0
for c in ev['capabilities']:
    c.pop('outputPriceUsd', None)
    if c['variant'] in SKIP or not c.get('constraints'): continue
    for p in PATTERNS:
        m = re.search(p, c['constraints'])
        if m: c['outputPriceUsd'] = float(m.group(1).replace(',', '.')); n += 1; break
(root/'data/evidence.json').write_text(json.dumps(ev, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print(n, 'variantes com pre\u00e7o de sa\u00edda')
