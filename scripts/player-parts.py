"""Pack the CC0 MakeHuman base mesh's head and left hand for scene/anatomy.js."""

from collections import defaultdict
from math import sqrt
from pathlib import Path
import struct
import sys


vertices = []
groups = defaultdict(list)
with Path(sys.argv[1]).open() as source:
    for line in source:
        fields = line.split()
        if not fields:
            continue
        if fields[0] == "v":
            vertices.append(tuple(map(float, fields[1:4])))
        elif fields[0] == "g":
            group = fields[1]
        elif fields[0] == "f":
            groups[group].append([int(token.split("/")[0]) - 1 for token in fields[1:]])


def joint(name):
    ids = sorted({i for face in groups["joint-" + name] for i in face})
    return tuple(round(sum(axis) / len(ids), 4) for axis in zip(*(vertices[i] for i in ids)))


def subtract(a, b):
    return tuple(x - y for x, y in zip(a, b))


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def cross(a, b):
    return tuple(a[i-2]*b[i-1] - a[i-1]*b[i-2] for i in range(3))


def unit(a):
    return tuple(x / sqrt(dot(a, a)) for x in a)


def surface(select, local):
    faces = [f for f in groups["body"] if all(select(*vertices[i]) for i in f)]
    ids = sorted({i for f in faces for i in f})
    index = {i: j for j, i in enumerate(ids)}
    triangles = [index[i] for f in faces for j in range(1, len(f)-1) for i in (f[0], f[j], f[j+1])]
    data = bytearray(struct.pack("<HH", len(ids), len(triangles)))
    for i in ids:
        data.extend(struct.pack("<hhh", *(round(a * 50000) for a in local(*vertices[i]))))
    data.extend(struct.pack(f"<{len(triangles)}H", *triangles))
    return data


# A wrist-local basis lets the forearm swing from the elbow. The renderer
# mirrors this one hand and reverses triangle winding for the other arm.
wrist = joint("l-hand")
up = unit(subtract(wrist, joint("l-finger-3-4")))
across = unit(cross(up, subtract(joint("l-finger-1-4"), wrist)))
front = cross(across, up)


def hand(x, y, z):
    delta = subtract((x, y, z), wrist)
    u, h, d = [dot(delta, axis) * .096 for axis in (across, up, front)]
    return u - h*h*.86, h - .238, d


head_mesh = surface(
    lambda x, y, z: y > 5.86 and abs(x) < 1.28,
    lambda x, y, z: (x*.122, (y-7.16)*.116, (z-.52)*.12),
)
hand_mesh = surface(lambda x, y, z: x > 3.43 and y < 3 and z > 1.3, hand)
Path(sys.argv[2]).write_bytes(head_mesh + hand_mesh)
