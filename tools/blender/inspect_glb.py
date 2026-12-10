import json, struct, sys
for p in sys.argv[1:]:
    b = open(p, "rb").read()
    jl = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20:20 + jl])
    print("==", p, len(b), "bytes")
    print(" materials:", [m["name"] for m in j["materials"]])
    print(" meshes:", len(j["meshes"]), " nodes:", [n["name"] for n in j["nodes"]][:60])
    attrs = set()
    for m in j["meshes"]:
        for pr in m["primitives"]:
            attrs |= set(pr["attributes"].keys())
    print(" attributes:", sorted(attrs))
    print(" animations:", [(a["name"], len(a["channels"])) for a in j.get("animations", [])])
    print(" extensions:", j.get("extensionsUsed"))
    for m in j["meshes"]:
        if m["name"] == "Screen":
            print(" Screen prim attrs:", m["primitives"][0]["attributes"])
