"""The set of the HTTP server preview: a blue graph-paper table with a small
server, its network cable, the threads and the request tags.

1 unit is about 100px of the 1280x800 picture. x goes right, y goes up the
picture, and z comes out of the table towards the camera.
"""

import math

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

# The site's colours (src/app/globals.css), and two that sit well with them.
BLUE, ORANGE, WHITE, INK = "#0099FF", "#FF5A1F", "#FFFFFF", "#0E1015"
NAVY, PALE, REFUSED = "#0B2545", "#A9DCFF", "#DB3B00"

# The server's middle on the table, and its size.
X, Y, WIDTH, HEIGHT, DEPTH = 3.95, 4.0, 3.7, 2.5, 0.86

# Where things wait when they are not in the picture: below the server, under the
# table. Hiding them instead can make Blender swap their materials when they come
# back in the middle of a render.
AWAY = (X, Y, -5.0)


def linear(color):
    """'#rrggbb' in the linear light Blender works in."""
    channels = [int(color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels)


# ---- Materials ------------------------------------------------------------
def surface(material):
    return material.node_tree.nodes["Principled BSDF"].inputs


def plain(name, color, rough=0.5, shine=0.5, coat=0.0):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    s = surface(material)
    s["Base Color"].default_value = (*linear(color), 1)
    s["Roughness"].default_value = rough
    s["Specular IOR Level"].default_value = shine
    s["Coat Weight"].default_value = coat
    s["Coat Roughness"].default_value = 0.12
    return material


def picture(material, path):
    node = material.node_tree.nodes.new("ShaderNodeTexImage")
    node.name = "picture"
    node.image = bpy.data.images.load(path)
    node.extension, node.interpolation = "EXTEND", "Cubic"
    return node


def printed(name, path, color, rough, shine):
    """A colour with a picture printed on it, which can fade in ("words")."""
    material = plain(name, color, rough, shine)
    tree = material.node_tree
    mix = tree.nodes.new("ShaderNodeMix")
    mix.name, mix.data_type = "words", "RGBA"
    mix.inputs["A"].default_value = (*linear(color), 1)
    tree.links.new(picture(material, path).outputs["Color"], mix.inputs["B"])
    tree.links.new(mix.outputs["Result"], surface(material)["Base Color"])
    return material


def lit(name, path):
    """Dark glass with a picture shining through it."""
    material = plain(name, "#040508", rough=0.16, shine=0.22)
    tree = material.node_tree
    tree.links.new(picture(material, path).outputs["Color"], surface(material)["Emission Color"])
    surface(material)["Emission Strength"].default_value = 1
    return material


# ---- Shapes ---------------------------------------------------------------
def add(name, data, parent=None, at=(0, 0, 0)):
    thing = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(thing)
    thing.parent, thing.location = parent, at
    return thing


def slab(name, width, height, depth, corner, materials, edge=0.0, z=0.0, steps=12, soft=4, **place):
    """A rounded rectangle lying flat, `depth` thick from z up. The materials are
    [top, bottom, side]; the bottom reads the right way up once the slab has
    been turned over around its long side."""
    outline = []
    for cx, cy, turn in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(steps + 1):
            a = math.radians(turn + 90 * i / steps)
            outline.append((cx * (width / 2 - corner) + corner * math.cos(a), cy * (height / 2 - corner) + corner * math.sin(a)))
    mesh = bmesh.new()
    lower = [mesh.verts.new((x, y, z)) for x, y in outline]
    upper = [mesh.verts.new((x, y, z + depth)) for x, y in outline]
    top, bottom = mesh.faces.new(upper), mesh.faces.new(list(reversed(lower)))
    top.material_index, bottom.material_index = 0, 1
    for i in range(len(outline)):
        j = (i + 1) % len(outline)
        side = mesh.faces.new((lower[i], lower[j], upper[j], upper[i]))
        side.material_index, side.smooth = 2, True
    uv = mesh.loops.layers.uv.new("UVMap")
    for face, up in ((top, 1), (bottom, -1)):
        for loop in face.loops:
            x, y, _ = loop.vert.co
            loop[uv].uv = (x / width + 0.5, up * y / height + 0.5)
    data = bpy.data.meshes.new(name)
    mesh.to_mesh(data)
    mesh.free()
    for material in materials:
        data.materials.append(material)
    thing = add(name, data, **place)
    if edge:
        bevel = thing.modifiers.new("edge", "BEVEL")
        bevel.width, bevel.segments, bevel.material = edge, soft, 2
        bevel.limit_method, bevel.angle_limit = "ANGLE", math.radians(50)
        bevel.harden_normals = True
    return thing


def turned(name, profile, material, steps=48, **place):
    """A part turned on a lathe along x, from its profile [(x, radius), ...]."""
    mesh = bmesh.new()
    angles = [2 * math.pi * i / steps for i in range(steps)]
    rings = [[mesh.verts.new((x, r * math.cos(a), r * math.sin(a))) for a in angles] for x, r in profile]
    for one, two in zip(rings, rings[1:]):
        for i in range(steps):
            j = (i + 1) % steps
            mesh.faces.new((one[i], one[j], two[j], two[i])).smooth = True
    mesh.faces.new(list(reversed(rings[0])))
    mesh.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(mesh, faces=mesh.faces)
    data = bpy.data.meshes.new(name)
    mesh.to_mesh(data)
    mesh.free()
    data.materials.append(material)
    thing = add(name, data, **place)
    thing.modifiers.new("ridges", "EDGE_SPLIT").split_angle = math.radians(35)
    return thing


class Strands:
    """Round strands, one per colour, all with the same number of points: the
    cable, the threads and the pulses."""

    material = None  # the same one for all of them

    def __init__(self, name, colors, points):
        if Strands.material is None:
            Strands.material = plain("strand", WHITE, rough=0.42)
            tree = Strands.material.node_tree
            tint = tree.nodes.new("ShaderNodeAttribute")
            tint.attribute_name = "tint"
            tree.links.new(tint.outputs["Color"], surface(Strands.material)["Base Color"])
        self.data = bpy.data.hair_curves.new(name)
        self.data.add_curves([points] * len(colors))
        self.data.materials.append(Strands.material)
        # Every set needs its tint: if one has none, Cycles draws them all black.
        tint = self.data.attributes.new("tint", "FLOAT_COLOR", "CURVE")
        tint.data.foreach_set("color", np.array([(*linear(c), 1) for c in colors], np.float32).ravel())
        self.data.attributes.new("radius", "FLOAT", "POINT")
        self.thing = add(name, self.data)

    def set(self, places, radius):
        self.data.position_data.foreach_set("vector", np.asarray(places, np.float32).ravel())
        self.data.attributes["radius"].data.foreach_set("value", np.asarray(radius, np.float32).ravel())
        self.data.update_tag()

    def put_away(self):
        points = len(self.data.position_data)
        self.set(np.tile(AWAY, (points, 1)), np.zeros(points))


class Tag:
    """A tile strung on a thread, with the request on its front and the answer on
    its back. It travels as a bead and opens into a pill."""

    HEIGHT = 1.12

    def __init__(self, name, width, words, refused):
        self.width, self.drawn = width, width
        faces = [
            printed(f"{name} front", f"{words}/{name}-front.png", WHITE, 0.55, 0.5),
            printed(f"{name} back", f"{words}/{name}-back.png", REFUSED if refused else INK, 0.5, 0.12),
        ]
        self.words = [face.node_tree.nodes["words"].inputs["Factor"] for face in faces]
        self.thing = slab(name, width, self.HEIGHT, 0.2, self.HEIGHT / 2 - 0.001, [*faces, plain(f"{name} side", "#EEF0F4")], edge=0.035, z=-0.1, steps=20)
        data = self.thing.data
        self.points = np.array([vertex.co for vertex in data.vertices], np.float32)
        self.corners = np.array([loop.vertex_index for loop in data.loops])
        self.uv = np.array([corner.uv for corner in data.uv_layers["UVMap"].data], np.float32)

    def set(self, place, turn, opened, size, words):
        """opened: 0 is round, 1 is the full pill. size: of the whole tile."""
        width = self.HEIGHT + (self.width - self.HEIGHT) * opened
        if width != self.drawn:  # the two halves move apart; the words stay as they are
            self.drawn = width
            data, points, uv = self.thing.data, self.points.copy(), self.uv.copy()
            points[:, 0] += np.sign(points[:, 0]) * (width - self.width) / 2
            uv[:, 0] = points[self.corners, 0] / self.width + 0.5
            data.vertices.foreach_set("co", points.ravel())
            data.uv_layers["UVMap"].data.foreach_set("uv", uv.ravel())
            data.update()
        self.thing.location, self.thing.rotation_euler, self.thing.scale = place, (-turn, 0, 0), (size, size, 1)
        for factor in self.words:
            factor.default_value = words

    def put_away(self):
        self.thing.location = AWAY


# ---- The set --------------------------------------------------------------
def table():
    """Blue graph paper, like the site's hero."""
    paper = plain("paper", BLUE, rough=0.9, shine=0.04)
    nodes, links = paper.node_tree.nodes, paper.node_tree.links

    def maths(operation, a, b):
        node = nodes.new("ShaderNodeMath")
        node.operation = operation
        for socket, value in zip(node.inputs, (a, b)):
            if isinstance(value, float):
                socket.default_value = value
            else:
                links.new(value, socket)
        return node.outputs[0]

    axes = nodes.new("ShaderNodeSeparateXYZ")
    links.new(nodes.new("ShaderNodeNewGeometry").outputs["Position"], axes.inputs["Vector"])
    # A line where the distance to the nearest multiple of 1.28 is tiny.
    across, along = (maths("LESS_THAN", maths("PINGPONG", maths("ADD", axes.outputs[axis], start), 0.64), 0.013) for axis, start in (("X", 64.0), ("Y", 64.16)))
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value = (*linear(BLUE), 1)
    mix.inputs["B"].default_value = (1, 1, 1, 1)
    links.new(maths("MULTIPLY", maths("MAXIMUM", across, along), 0.2), mix.inputs["Factor"])
    links.new(mix.outputs["Result"], surface(paper)["Base Color"])
    bpy.ops.mesh.primitive_plane_add(size=120, location=(6, 4, 0))
    bpy.context.object.data.materials.append(paper)


def server(first_display):
    """The box, with its display, its port and two lights. Returns the box, the
    display's picture and the strength of each light (link, busy)."""
    ink, dark = plain("ink", "#12141B", rough=0.36, shine=0.42), plain("dark", "#050609", rough=0.6)
    box = add("server", None, at=(X, Y, 0))
    slab("body", WIDTH, HEIGHT, DEPTH, 0.42, [ink] * 3, edge=0.09, z=0.05, steps=16, soft=6, parent=box)
    slab("foot", WIDTH - 0.3, HEIGHT - 0.3, 0.06, 0.3, [dark] * 3, parent=box)
    glass = lit("glass", first_display)
    slab("display", WIDTH - 0.36, HEIGHT - 0.36, 0.012, 0.27, [glass, dark, dark], z=DEPTH + 0.05, parent=box)
    slab("port", 0.62, 1.5, 0.72, 0.13, [ink] * 3, edge=0.05, z=0.06, parent=box, at=(-WIDTH / 2 - 0.14, 0, 0))
    lights = []
    for name, color, y in (("link", BLUE, 0.52), ("busy", ORANGE, -0.52)):
        material = plain(name, color, rough=0.3)
        surface(material)["Emission Color"].default_value = (*linear(color), 1)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.085, location=(0, 0, 0))
        bpy.ops.object.shade_smooth()
        light = bpy.context.object
        light.data.materials.append(material)
        light.parent, light.location, light.scale = box, (-WIDTH / 2 - 0.23, y, 0.785), (1, 1, 0.55)
        lights.append(surface(material)["Emission Strength"])
    for i in range(13):
        slab(f"vent{i}", 0.085, 0.06, 0.4, 0.028, [dark] * 3, z=0.27, steps=5, parent=box, at=(-1.2 + i * 0.2, -HEIGHT / 2, 0))
    return box, glass.node_tree.nodes["picture"].image, lights


def plug(at):
    """The network plug, in the port up to `at`, so that only its back shows.
    Returns its boot, the soft part around the cable."""
    whole = add("plug", None, at=at)
    slab("plug body", 1.72, 0.98, 0.66, 0.08, [plain("plug", "#F3F5F8", rough=0.28, coat=0.4)] * 3, edge=0.04, z=-0.33, steps=8, parent=whole, at=(0.62, 0, 0))
    profile = [(-1.02, 0.262), (-1.0, 0.285), (-0.86, 0.3)]
    for x in (-0.8, -0.67, -0.54, -0.41):
        profile += [(x, 0.298), (x + 0.012, 0.322), (x + 0.066, 0.322), (x + 0.078, 0.298)]
    profile += [(-0.28, 0.305), (-0.245, 0.3)]
    return turned("boot", profile, plain("boot", ORANGE), parent=whole)


def lamp(name, at, towards, size, power):
    data = bpy.data.lights.new(name, "AREA")
    data.shape, data.size, data.energy = "DISK", size, power
    light = add(name, data, at=at)
    light.rotation_euler = (Vector(towards) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    return light


def studio():
    """The lights, and the camera."""
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("world")
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes["Background"].inputs
    sky["Color"].default_value, sky["Strength"].default_value = (0.92, 0.96, 1, 1), 0.52
    lamp("key", (-9.5, 22.5, 24), (6, 3.6, 0), 8, 6900)
    lamp("fill", (20, 2, 16), (8, 3, 0), 10, 620)
    # Seen only as a soft sheen that slides over the glass when the camera moves.
    sheen = lamp("sheen", (1.2, 15.5, 27), (4.4, 4, 0), 1, 400)
    sheen.data.shape, sheen.data.size, sheen.data.size_y = "RECTANGLE", 3.2, 16
    sheen.rotation_euler.rotate_axis("Z", math.radians(-32))
    sheen.visible_diffuse = False
    lens = bpy.data.cameras.new("camera")
    lens.sensor_width, lens.lens = 36, 85
    scene.camera = add("camera", lens)
    return scene.camera


def aim(camera, x, y, width, tilt, turn):
    """Looks at (x, y) on the table so that `width` units fill the picture, tilted
    away from straight down and turned, both in degrees."""
    distance = width * camera.data.lens / camera.data.sensor_width
    tilted, turned_ = Matrix.Rotation(math.radians(tilt), 4, "X"), Matrix.Rotation(math.radians(turn), 4, "Z")
    camera.location = Vector((x, y, 0)) + turned_ @ tilted @ Vector((0, 0, distance))
    camera.rotation_euler = (turned_ @ tilted).to_euler()


def renderer(width, height, samples):
    """Cycles on the graphics card if there is one, with a little motion blur."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    cycles = scene.cycles
    preferences = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            preferences.compute_device_type = kind
        except TypeError:  # not on this system
            continue
        preferences.get_devices()
        cards = [device for device in preferences.devices if device.type == kind]
        for device in preferences.devices:
            device.use = device in cards
        if cards:
            cycles.device = "GPU"
            break
    cycles.samples, cycles.seed = samples, 7
    cycles.use_adaptive_sampling, cycles.adaptive_threshold = True, 0.012
    cycles.use_denoising, cycles.denoiser, cycles.denoising_use_gpu = True, "OPENIMAGEDENOISE", cycles.device == "GPU"
    cycles.max_bounces, cycles.diffuse_bounces, cycles.glossy_bounces = 5, 3, 3
    cycles.caustics_reflective = cycles.caustics_refractive = False
    scene.cycles_curves.shape, scene.cycles_curves.subdivisions = "THICK", 3
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.use_persistent_data = True
    scene.render.use_motion_blur, scene.render.motion_blur_shutter = True, 0.5
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"
