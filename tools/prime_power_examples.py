"""Count A-side limb tuples for the example residue in the FP4 prime-power details."""
import itertools
import json
from collections import Counter
from math import gcd, lcm, prod
from pathlib import Path

from verify.modular_forms import S

ROOT = Path(__file__).resolve().parents[1]
MODULI = {343, 512, 729, 4096}
RESIDUE = 12


def count_example(row):
    m = row['modulus']
    weights, planes = row['weights']['A'], row['planes']['A']
    sets = row.get('limb_sets', {}).get('A', ['2xE2M1'] * len(weights))
    if row.get('denominator') != 1 or len(set(sets)) != 1 or sets[0] not in ('Z_m', 'residues', '2xE2M1'):
        return None
    folds = row.get('plane_moduli', {}).get('A')
    modular_limbs = sets[0] in ('Z_m', 'residues')
    if modular_limbs and not folds:
        return None
    # A folded plane can be replaced by its stored representative in every product.
    if folds and any(t['numerator'] is None or t['numerator'] * folds[t['a']] % m for t in row['products']):
        return None
    allowed = [{s % f for s in S} for f in folds] if folds else [set(S)] * len(planes)
    domains = []
    copies = 1
    for i, w in enumerate(weights):
        if modular_limbs:
            # Every lift by this period preserves the input residue and all plane residues.
            period = lcm(m // gcd(w, m), *(f // gcd(p[i], f) for p, f in zip(planes, folds)))
            if m % period:
                return None
            copies *= m // period
            domain = range(period)
        else:
            domain = S
        for k, p in enumerate(planes):
            if p[i] and sum(a != 0 for a in p) == 1:
                domain = [v for v in domain if (p[i]*v % folds[k] if folds else p[i]*v) in allowed[k]]
        domains.append(list(domain))

    # Fix all but one coordinate. For the last one only visit values that give the target residue.
    buckets = [Counter(w*v % m for v in dom) for w, dom in zip(weights, domains)]
    costs = [max(b.values(), default=0) * prod(len(d) for j, d in enumerate(domains) if j != i)
             for i, b in enumerate(buckets)]
    last = min(range(len(weights)), key=costs.__getitem__)
    if costs[last] > 2_000_000:
        return None
    others = [j for j in range(len(weights)) if j != last]
    tails = {}
    for v in domains[last]:
        tails.setdefault(weights[last]*v % m, []).append(v)
    total = 0
    plane_tuples = set()
    for prefix in itertools.product(*(domains[j] for j in others)):
        needed = (RESIDUE - sum(weights[j]*v for j, v in zip(others, prefix))) % m
        for v in tails.get(needed, []):
            limbs = list(prefix)
            limbs.insert(last, v)
            values = []
            for k, plane in enumerate(planes):
                x = sum(a*b for a, b in zip(plane, limbs))
                value = x % folds[k] if folds else x
                if value not in allowed[k]:
                    break
                values.append(value)
            else:
                total += copies
                plane_tuples.add(tuple(values))
    return {'count': total, 'planeTuples': len(plane_tuples), 'residueLimbs': modular_limbs}


def main():
    data = ROOT / 'data'
    modular = data / 'modular'
    saved = json.loads((data / 'visualization/modsets.json').read_bytes())
    rows = {s['id']: s for w in saved['widths'] for r in w['rows'] for s in r['mods']}
    files = ['catalog.json', 'powers.json', 'fp32.json', 'fp32-history.json']
    index = json.loads((modular / 'forms-index.json').read_bytes())
    files += [c['path'] for c in index['chunks'] if any(c['modulus_min'] <= m <= c['modulus_max'] for m in MODULI)]
    for name in files:
        for s in json.loads((modular / name).read_bytes())['solutions']:
            rows[s['id']] = s
    examples = {}
    for key, s in sorted(rows.items()):
        if s['modulus'] in MODULI and all(v == '2xE2M1' for side in s.get('plane_sets', {}).values() for v in side):
            example = count_example(s)
            if example is not None:
                examples[key] = example
    target = ROOT / 'site/src/primePowerExamples.json'
    target.write_text(json.dumps(examples, separators=(',', ':')).replace('},"', '},\n"') + '\n')


if __name__ == '__main__':
    main()
