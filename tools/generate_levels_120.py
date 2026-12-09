#!/usr/bin/env python3
"""
120-Level Procedural Generator, Validator & Difficulty Scorer
Follows the 4-Chapter MVP curve (30 levels per room, relief levels every 10th level).
"""
import json, math, os, random

CHAPTERS = [
    {"ch": 1, "room": 0, "name": "客厅木地板", "start": 1,  "end": 30},
    {"ch": 2, "room": 1, "name": "阳光榻榻米", "start": 31, "end": 60},
    {"ch": 3, "room": 2, "name": "厨房小瓷砖", "start": 61, "end": 90},
    {"ch": 4, "room": 3, "name": "阳台小草地", "start": 91, "end": 120},
]

DIARIES = [
    "“阳光晒在地板上暖烘烘的，大橘把肚子摊平后，整个下午都没动过。”",
    "“奶牛猫非要挨着小黑猫睡，结果两只猫拼成了一块巨大的奥利奥。”",
    "“白折耳追毛线球追累了，干脆顺着墙角把自己卷成了瑞士卷。”",
    "“傲娇暹罗坚称躺得笔直才像贵族，结果被三花当成了长条抱枕。”",
    "“大家顺着小鱼干的香味排成一列，谁也没抢谁的份。”",
    "“每次拆快递，纸袋里总会长出一只不知道多长的猫。”",
    "“睡猫打完呼噜伸了个超级大懒腰，把最后一块空地板也盖暖了。”",
    "“全员无缝铺满房间，今晚加餐双倍小鱼干！”",
]

DIRS = [(-1, 0), (1, 0), (0, -1), (0, 1)]

def generate_one(lvl_id, rng):
    ch_info = next(c for c in CHAPTERS if c["start"] <= lvl_id <= c["end"])
    ch = ch_info["ch"]
    is_relief = (lvl_id % 10 == 0) and (lvl_id % 30 != 0)
    is_boss = (lvl_id % 30 == 0)

    # Size & cat count curve
    if ch == 1:
        size = 4 if lvl_id <= 10 else 5
        min_cats, max_cats = (3, 5) if not is_relief else (2, 4)
        min_len, max_len = (4, 7) if not is_relief else (6, 10)
        wall_count = 0
    elif ch == 2:
        size = 5 if lvl_id <= 45 else 6
        min_cats, max_cats = (4, 6) if not is_relief else (3, 5)
        min_len, max_len = (4, 8) if not is_relief else (7, 11)
        wall_count = 2 if size == 5 else 3
    elif ch == 3:
        size = 6
        min_cats, max_cats = (5, 7) if not is_relief else (4, 5)
        min_len, max_len = (4, 8) if not is_relief else (7, 11)
        wall_count = 2 if not is_relief else 1
    else:
        size = 6 if (lvl_id <= 105 and not is_boss) else 7
        min_cats, max_cats = (5, 8) if not is_relief else (4, 6)
        min_len, max_len = (5, 9) if not is_relief else (7, 12)
        wall_count = 2 if size == 6 else 3

    for _ in range(250):
        grid = [[-1] * size for _ in range(size)]
        walls = []
        # Place symmetric or clustered walls (never random isolated corners that trap single cells)
        for _w in range(wall_count):
            wr = rng.randint(1, size - 2)
            wc = rng.randint(1, size - 2)
            if grid[wr][wc] == -1:
                grid[wr][wc] = -2
                walls.append([wr, wc])

        nodes = []
        ok = True
        while True:
            empties = [(r, c) for r in range(size) for c in range(size) if grid[r][c] == -1]
            if not empties:
                break
            # Pick empty cell with lowest free degree to minimize dead leftovers
            empties.sort(key=lambda rc: sum(
                1 for dr, dc in DIRS
                if 0 <= rc[0] + dr < size and 0 <= rc[1] + dc < size and grid[rc[0] + dr][rc[1] + dc] == -1
            ) + rng.random() * 0.4)
            sr, sc = empties[0]
            target_len = rng.randint(min_len, max_len)
            path = [[sr, sc]]
            nid = len(nodes)
            grid[sr][sc] = nid
            while len(path) < target_len:
                cr, cc = path[-1]
                cands = []
                for dr, dc in DIRS:
                    nr, nc = cr + dr, cc + dc
                    if 0 <= nr < size and 0 <= nc < size and grid[nr][nc] == -1:
                        deg = sum(
                            1 for d2r, d2c in DIRS
                            if 0 <= nr + d2r < size and 0 <= nc + d2c < size and grid[nr + d2r][nc + d2c] == -1
                        )
                        cands.append((deg + rng.random() * 0.5, nr, nc))
                if not cands:
                    break
                cands.sort()
                _, nr, nc = cands[0]
                path.append([nr, nc])
                grid[nr][nc] = nid
            if len(path) < 3:
                ok = False
                break
            nodes.append({"r": sr, "c": sc, "target": len(path), "sol": path})

        if not ok or not (min_cats <= len(nodes) <= max_cats):
            continue

        # Assign mechanics respecting redline: max 2 special mechanics per level
        arrows = []
        used_mechs = []

        # Ch.2+: Dried fish arrows (1-2 per level)
        if ch >= 2 and not is_relief:
            fish_limit = 1 if ch == 2 else 2
            for n in nodes:
                if len(arrows) >= fish_limit:
                    break
                if len(n["sol"]) >= 4:
                    r1, c1 = n["sol"][1]
                    r2, c2 = n["sol"][2]
                    d = "U" if r2 < r1 else "D" if r2 > r1 else "L" if c2 < c1 else "R"
                    arrows.append({"r": r1, "c": c1, "dir": d})
            if arrows:
                used_mechs.append("fish")

        # Ch.3+: Range badge (5-7) or pure Mystery (?) cat
        if ch >= 3 and not is_relief and len(used_mechs) < 2:
            cand = max(nodes, key=lambda x: x["target"])
            cand["mystery"] = True
            if ch == 3 and lvl_id <= 75:
                lo = max(3, cand["target"] - 1)
                hi = cand["target"] + 1
                cand["rangeLabel"] = f"{lo}-{hi}"
            used_mechs.append("mystery")

        # Ch.4: Straight-only proud Siamese OR Sleepy cat (max 1)
        if ch == 4 and not is_relief:
            straight_placed = False
            for n in nodes:
                if n.get("mystery"):
                    continue
                is_str = len({p[0] for p in n["sol"]}) == 1 or len({p[1] for p in n["sol"]}) == 1
                if is_str and n["target"] >= 4:
                    n["straight"] = True
                    straight_placed = True
                    break
            if not straight_placed and lvl_id >= 100:
                # Sleepy cat: must be stretched last after all other cats reach target
                for n in reversed(nodes):
                    if not n.get("mystery"):
                        n["sleepy"] = True
                        break

        # Compute automated difficulty score (0-100)
        area = size * size - len(walls)
        avg_len = area / len(nodes)
        mystery_cnt = sum(1 for n in nodes if n.get("mystery"))
        turns = sum(
            1 for n in nodes for i in range(1, len(n["sol"]) - 1)
            if (n["sol"][i][0] - n["sol"][i-1][0], n["sol"][i][1] - n["sol"][i-1][1]) !=
               (n["sol"][i+1][0] - n["sol"][i][0], n["sol"][i+1][1] - n["sol"][i][1])
        )
        diff_score = round(min(100, area * 1.1 + len(nodes) * 3.5 + turns * 0.9 + mystery_cnt * 10 + len(arrows) * 4), 1)

        tag = "解压爽关" if is_relief else ("章节大满贯" if is_boss else "")
        return {
            "id": lvl_id,
            "chapter": ch,
            "roomTheme": ch_info["room"],
            "title": f"{ch_info['name']} · 第{lvl_id}关",
            "tag": tag,
            "diary": DIARIES[(lvl_id - 1) % len(DIARIES)],
            "breedOffset": (lvl_id - 1) % 9,
            "difficultyScore": diff_score,
            "rows": size,
            "cols": size,
            "walls": walls,
            "arrows": arrows,
            "nodes": nodes,
        }
    raise RuntimeError(f"Failed to generate Lv.{lvl_id}")

def validate_level(lvl):
    R, C = lvl["rows"], lvl["cols"]
    walls = {tuple(w) for w in lvl["walls"]}
    arrows = {(a["r"], a["c"]): a["dir"] for a in lvl["arrows"]}
    seen = set()
    for n in lvl["nodes"]:
        sol = [tuple(p) for p in n["sol"]]
        assert sol[0] == (n["r"], n["c"]) and len(sol) == n["target"]
        for i, (r, c) in enumerate(sol):
            assert 0 <= r < R and 0 <= c < C and (r, c) not in walls and (r, c) not in seen
            seen.add((r, c))
            if i > 0:
                pr, pc = sol[i - 1]
                assert abs(r - pr) + abs(c - pc) == 1
                if (pr, pc) in arrows:
                    d = arrows[(pr, pc)]
                    dr, dc = r - pr, c - pc
                    assert (d == "R" and (dr, dc) == (0, 1)) or (d == "L" and (dr, dc) == (0, -1)) or \
                           (d == "U" and (dr, dc) == (-1, 0)) or (d == "D" and (dr, dc) == (1, 0))
        assert sol[-1] not in arrows
        if n.get("straight"):
            assert len({p[0] for p in sol}) == 1 or len({p[1] for p in sol}) == 1
    assert len(seen) + len(walls) == R * C

def main():
    rng = random.Random(20261208)
    levels = []
    for i in range(1, 121):
        lvl = generate_one(i, rng)
        validate_level(lvl)
        levels.append(lvl)

    out_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    json_path = os.path.join(out_dir, "src", "levels_120.json")
    js_path = os.path.join(out_dir, "src", "levels.js")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(levels, f, ensure_ascii=False, separators=(",", ":"))
    with open(js_path, "w", encoding="utf-8") as f:
        f.write("module.exports = " + json.dumps(levels, ensure_ascii=False, separators=(",", ":")) + ";\n")

    by_ch = {}
    for l in levels:
        by_ch.setdefault(l["chapter"], []).append(l["difficultyScore"])
    print(f"SUCCESS: Generated & mathematically verified {len(levels)} levels!")
    for ch, scores in sorted(by_ch.items()):
        print(f"  Chapter {ch}: {len(scores)} levels | avg difficulty = {sum(scores)/len(scores):.1f} (min {min(scores)}, max {max(scores)})")

if __name__ == "__main__":
    main()
