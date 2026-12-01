#!/usr/bin/env python3
"""Writes a publishable summary of a day's input: one row per distinct id with how often it occurs.

Every id is replaced by a random number with the same number of digits, the same id always by the same
number, and the mapping is never saved. The order of the input is not kept. Used for visualizations
that need the shape of the real input without publishing it.

Usage: scripts/obfuscate-counts.py <input file> <output json>
"""
import json, random, sys
from collections import Counter

source, target = sys.argv[1], sys.argv[2]
counts = Counter(line.strip() for line in open(source) if line.strip())
rng = random.SystemRandom()
used, rows = set(), []
for real, count in counts.items():
    while True:
        fake = str(rng.randint(10 ** (len(real) - 1) if len(real) > 1 else 0, 10 ** len(real) - 1))
        if fake not in used and fake != real:
            break
    used.add(fake)
    rows.append({"id": fake, "antal": count})
rng.shuffle(rows)
json.dump(rows, open(target, "w"), ensure_ascii=False, indent=0)
print(f"{len(rows)} id:n, {sum(counts.values())} behållare -> {target}")
