#!/usr/bin/env python3
"""
Superposed / QuantumNFT — metadata and AI image prompt generator.
Requires only Python 3.8+ standard library (zero external dependencies).

Commands (in order):

  1) python3 generate.py plan
       Assigns unique trait combinations for each NFT from collection.json
       rarity weights and outputs AI prompts.
       Outputs:  out/plan.csv   out/prompts.txt   out/rarity.md

  2) (Generate images: save line N's prompt output as N.png inside images/:
      images/1.png ... images/512.png)

  3) python3 generate.py provenance --images-dir images
       Computes the combined SHA-256 fingerprint of all images. Publish this hash
       before minting starts to prove images are never swapped afterward.

  4) python3 generate.py hidden --image-cid <HIDDEN_IMAGE_CID>
       Generates the single pre-reveal JSON metadata file: out/hidden.json

  5) After minting concludes (reveal / "collapse"):
     python3 generate.py metadata --image-cid <IMAGES_FOLDER_CID> --seed <BLOCK_HASH>
       Generates metadata files for every token: out/metadata/1 ... out/metadata/512
       (Extensionless! Contract resolves ipfs://CID/7.)
       When --seed is provided, token -> image mapping is fairly shuffled with
       a pre-announced Starknet block hash.
"""

import argparse
import csv
import hashlib
import json
import os
import random
import sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")


def load_config(path):
    with open(path, encoding="utf-8") as f:
        cfg = json.load(f)
    if int(cfg["supply"]) <= 0:
        sys.exit("supply must be greater than 0")
    for trait in cfg["traits"]:
        if not trait["values"]:
            sys.exit(f"Trait '{trait['type']}' has no values defined")
        for v in trait["values"]:
            if v["weight"] <= 0:
                sys.exit(f"Weight for '{trait['type']}' / '{v['name']}' must be greater than 0")
    return cfg


def exact_counts(values, supply):
    """Converts weights to exact integer counts via largest remainder method,
    guaranteeing deterministic counts such as 'exactly 5 Q-Day tokens'."""
    total = sum(v["weight"] for v in values)
    raw = [v["weight"] * supply / total for v in values]
    counts = [int(x) for x in raw]
    remainder = supply - sum(counts)
    order = sorted(range(len(values)), key=lambda i: raw[i] - counts[i], reverse=True)
    for i in order[:remainder]:
        counts[i] += 1
    # Ensure every value appears at least once even on tiny test supplies
    for i, c in enumerate(counts):
        if c == 0:
            j = counts.index(max(counts))
            counts[j] -= 1
            counts[i] = 1
    return counts


def build_plan(cfg):
    supply = int(cfg["supply"])
    rng = random.Random(int(cfg.get("seed", 1)))
    columns = []
    for trait in cfg["traits"]:
        counts = exact_counts(trait["values"], supply)
        col = []
        for v, c in zip(trait["values"], counts):
            col.extend([v] * c)
        rng.shuffle(col)
        columns.append(col)

    rows = [tuple(col[i] for col in columns) for i in range(supply)]

    def key(row):
        return tuple(v["name"] for v in row)

    # Ensure every combination is unique by swapping a colliding trait with another row.
    for _ in range(10000):
        seen = {}
        dup = None
        for i, r in enumerate(rows):
            k = key(r)
            if k in seen:
                dup = i
                break
            seen[k] = i
        if dup is None:
            break
        t = rng.randrange(len(columns))
        j = rng.randrange(supply)
        a, b = list(rows[dup]), list(rows[j])
        a[t], b[t] = b[t], a[t]
        rows[dup], rows[j] = tuple(a), tuple(b)
    else:
        sys.exit("Could not find unique combinations: add more traits or values.")
    return rows


def make_prompt(cfg, row):
    parts = {"style": cfg["style"]}
    for trait, v in zip(cfg["traits"], row):
        if trait["type"] == "Quantum State":
            parts["state_cue"] = v["cue"]
        else:
            parts[trait["type"].lower()] = v["prompt"]
    return cfg["prompt_template"].format(**parts)


def cmd_plan(cfg, args):
    os.makedirs(OUT, exist_ok=True)
    rows = build_plan(cfg)
    types = [t["type"] for t in cfg["traits"]]

    with open(os.path.join(OUT, "plan.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["image_number"] + types + ["prompt"])
        for n, row in enumerate(rows, start=1):
            w.writerow([n] + [v["name"] for v in row] + [make_prompt(cfg, row)])

    with open(os.path.join(OUT, "prompts.txt"), "w", encoding="utf-8") as f:
        f.write(f"# Negative prompt (use in tools that support it): {cfg['negative_prompt']}\n")
        f.write("# Save each line's artwork using its line number: 1.png, 2.png, ...\n\n")
        for n, row in enumerate(rows, start=1):
            f.write(f"{n}: {make_prompt(cfg, row)}\n")

    with open(os.path.join(OUT, "rarity.md"), "w", encoding="utf-8") as f:
        supply = len(rows)
        f.write(f"# {cfg['name']} — Rarity Table ({supply} items)\n\n")
        for idx, trait in enumerate(cfg["traits"]):
            c = Counter(row[idx]["name"] for row in rows)
            f.write(f"## {trait['type']}\n\n| Value | Count | Share |\n|---|---:|---:|\n")
            for v in trait["values"]:
                n = c[v["name"]]
                label = v["name"].replace("|", "\\|")  # escape pipes for markdown tables
                f.write(f"| {label} | {n} | {100 * n / supply:.1f}% |\n")
            f.write("\n")

    print(f"Planned {len(rows)} NFTs -> out/plan.csv, out/prompts.txt, out/rarity.md")


def read_plan():
    path = os.path.join(OUT, "plan.csv")
    if not os.path.exists(path):
        sys.exit("Run 'python3 generate.py plan' first.")
    with open(path, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def check_images(images_dir, count, ext):
    missing = [n for n in range(1, count + 1)
               if not os.path.exists(os.path.join(images_dir, f"{n}.{ext}"))]
    if missing:
        sys.exit(f"Missing image(s): {missing[:20]}{' ...' if len(missing) > 20 else ''}")


def cmd_provenance(cfg, args):
    plan = read_plan()
    check_images(args.images_dir, len(plan), args.ext)
    digests = []
    for n in range(1, len(plan) + 1):
        with open(os.path.join(args.images_dir, f"{n}.{args.ext}"), "rb") as f:
            digests.append(hashlib.sha256(f.read()).hexdigest())
    combined = hashlib.sha256("".join(digests).encode()).hexdigest()
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "provenance.txt"), "w", encoding="utf-8") as f:
        f.write(f"PROVENANCE (combined SHA-256 of all images): {combined}\n\n")
        for n, d in enumerate(digests, start=1):
            f.write(f"{n}.{args.ext} {d}\n")
    print("Provenance hash (publish BEFORE mint opens):")
    print(combined)


def validate_cid(cid):
    cid = cid.strip()
    if cid.startswith("ipfs://"):
        cid = cid[len("ipfs://"):]
    cid = cid.strip("/")
    if not cid or "/" in cid or " " in cid:
        sys.exit("Provide only the bare CID (e.g. bafybei...); do not include ipfs:// or folder paths.")
    return cid


def cmd_hidden(cfg, args):
    cid = validate_cid(args.image_cid)
    os.makedirs(OUT, exist_ok=True)
    data = {
        "name": cfg["hidden"]["name"],
        "description": cfg["hidden"]["description"],
        "image": f"ipfs://{cid}",
        "attributes": [{"trait_type": "Quantum State", "value": "Unobserved"}],
    }
    if cfg.get("external_url"):
        data["external_url"] = cfg["external_url"]
    with open(os.path.join(OUT, "hidden.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print("out/hidden.json is ready. Upload it to IPFS as a SINGLE file;")
    print("pass ipfs://<hidden.json CID> as unrevealed_uri to the contract.")


def shuffled_mapping(count, seed_text):
    """token_id -> image_number. Without a seed, maps 1:1 (1->1, 2->2 ...)."""
    numbers = list(range(1, count + 1))
    if seed_text:
        s = seed_text.strip().lower()
        seed = int(s, 16) if s.startswith("0x") else int(hashlib.sha256(s.encode()).hexdigest(), 16)
        random.Random(seed).shuffle(numbers)
    return {token_id: numbers[token_id - 1] for token_id in range(1, count + 1)}


def cmd_metadata(cfg, args):
    plan = read_plan()
    cid = validate_cid(args.image_cid)
    if args.images_dir:
        check_images(args.images_dir, len(plan), args.ext)
    types = [t["type"] for t in cfg["traits"]]
    mapping = shuffled_mapping(len(plan), args.seed)

    meta_dir = os.path.join(OUT, "metadata")
    os.makedirs(meta_dir, exist_ok=True)
    for old in os.listdir(meta_dir):
        os.remove(os.path.join(meta_dir, old))

    # 512 = 2^9: each token maps to a 9-qubit register basis state, e.g. #1 -> |000000000⟩
    bits = max(1, (len(plan) - 1).bit_length())
    with open(os.path.join(OUT, "reveal_map.csv"), "w", newline="", encoding="utf-8") as mf:
        w = csv.writer(mf)
        w.writerow(["token_id", "image_number"])
        for token_id in range(1, len(plan) + 1):
            image_number = mapping[token_id]
            row = plan[image_number - 1]
            attributes = [{"trait_type": t, "value": row[t]} for t in types]
            attributes.append({"trait_type": "Basis State", "value": "|" + format(token_id - 1, f"0{bits}b") + "⟩"})
            data = {
                "name": f"{cfg['name']} #{token_id}",
                "description": cfg["description"],
                "image": f"ipfs://{cid}/{image_number}.{args.ext}",
                "attributes": attributes,
            }
            if cfg.get("external_url"):
                data["external_url"] = cfg["external_url"]
            # Extensionless filename: the contract resolves ipfs://<CID>/<token_id>.
            with open(os.path.join(meta_dir, str(token_id)), "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
            w.writerow([token_id, image_number])

    print(f"{len(plan)} metadata files -> out/metadata/  (extensionless: 1, 2, 3 ...)")
    print("Upload this FOLDER to IPFS, then call on contract: reveal(\"ipfs://<METADATA_CID>/\")")
    if args.seed:
        print(f"Shuffle seed: {args.seed}  -> mapping written to out/reveal_map.csv")


def main():
    p = argparse.ArgumentParser(description="Superposed metadata & prompt generator")
    p.add_argument("--config", default=os.path.join(HERE, "collection.json"))
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("plan", help="generate trait combinations and AI prompts")

    pv = sub.add_parser("provenance", help="compute combined SHA-256 provenance hash")
    pv.add_argument("--images-dir", required=True)
    pv.add_argument("--ext", default="png")

    ph = sub.add_parser("hidden", help="generate pre-reveal hidden.json")
    ph.add_argument("--image-cid", required=True)

    pm = sub.add_parser("metadata", help="generate final reveal metadata folder")
    pm.add_argument("--image-cid", required=True)
    pm.add_argument("--seed", default="", help="pre-announced Starknet block hash (0x...)")
    pm.add_argument("--images-dir", default="", help="if set, verifies all image files exist")
    pm.add_argument("--ext", default="png")

    args = p.parse_args()
    cfg = load_config(args.config)
    {"plan": cmd_plan, "provenance": cmd_provenance,
     "hidden": cmd_hidden, "metadata": cmd_metadata}[args.cmd](cfg, args)


if __name__ == "__main__":
    main()
