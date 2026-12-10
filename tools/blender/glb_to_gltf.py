"""glb -> self-contained .gltf (buffer embedded as a base64 data URI). Text-only twin of a .glb.
usage: python3 glb_to_gltf.py in.glb out.gltf   (GLTFLoader loads both identically)"""
import json, struct, sys, base64
b = open(sys.argv[1], "rb").read()
jl = struct.unpack("<I", b[12:16])[0]
j = json.loads(b[20:20 + jl])
off = 20 + jl
bl = struct.unpack("<I", b[off:off + 4])[0]
bin_ = b[off + 8: off + 8 + bl]
j["buffers"][0]["uri"] = "data:application/octet-stream;base64," + base64.b64encode(bin_).decode()
json.dump(j, open(sys.argv[2], "w"), separators=(",", ":"))
