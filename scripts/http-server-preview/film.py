"""The HTTP server preview: 14 seconds that loop. Film.pose(t) puts everything
where it is t seconds in. build.mjs runs this, after drawing the words:

  blender -b --factory-startup -P film.py -- WORK 1280x800 64 [0,34,450]

The last part renders only those frames. What happens, from the still image on:

   0.0  Four threads, each with a request. The answers come in (200 OK).
   1.1  The same four threads get new requests: keep-alive connections.
   2.2  One asks for /../../etc/passwd. The answer is 403, and it is cut off.
   4.7  The load test: threads on every side, 20,101 requests a second, which
        is what wrk measured (see the server's README).
   9.6  It ends. New connections come in through the cable: 1, 2, 3, 4 threads.

In timeline.json, times are in seconds; one past the end belongs to the next
time round. The camera's keys are [time, x, y, width, tilt, turn], see
scene.aim().
"""

import json
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True  # no __pycache__ left behind in the repo
import scene  # noqa: E402

with open(os.path.join(HERE, "timeline.json")) as file:
    TIME = json.load(file)
LENGTH, FPS, LOAD = TIME["length"], TIME["fps"], TIME["load"]

LANES = [7.0, 5.0, 3.0, 1.0]  # how far up the picture each of the four threads runs
RIGHT = scene.X + scene.WIDTH / 2  # the side of the server they leave from
PORT = scene.X - scene.WIDTH / 2 - 0.45  # where the plug goes in, on the other side
FAR = 17.0  # where they end, well out of the picture
THICK, THIN = 0.075, 0.041  # the radius of one of the four, and of one of the crowd
PULSE = 9.0  # how fast a pulse runs along the cable, in units a second


# ---- Easing ---------------------------------------------------------------
def clamp(x):
    return min(1.0, max(0.0, x))


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * x * (x * (6 * x - 15) + 10)


def ease_in(x, power):
    return clamp(x) ** power


def ease_out(x, power):
    return 1 - (1 - clamp(x)) ** power


def spring(x):
    """0 to 1, a little past it, and back; about settled at x = 1."""
    if x <= 0:
        return 0.0
    return 1 - math.exp(-6.232 * x) * (math.cos(7.22 * x) + 0.738 * math.sin(7.22 * x))


def since(t, start):
    """Seconds since `start`, in a film that loops."""
    return (t - start) % LENGTH


def through(keys):
    """A smooth loop through [time, value, ...] keys that never overshoots them."""
    keys = np.array([*keys, [keys[0][0] + LENGTH, *keys[0][1:]]], float)
    times, values = keys[:, 0], keys[:, 1:]
    step = np.diff(times)[:, None]
    slope = np.diff(values, axis=0) / step
    speed = np.zeros_like(values)
    for i in range(len(slope)):
        a, b, before, after = slope[i - 1], slope[i], step[i - 1], step[i]
        same = a * b > 0  # stand still where the direction changes
        w1, w2 = 2 * after + before, after + 2 * before
        speed[i] = np.where(same, (w1 + w2) / (w1 / np.where(same, a, 1) + w2 / np.where(same, b, 1)), 0)
    speed[-1] = speed[0]

    def at(t):
        t = (t - times[0]) % LENGTH + times[0]
        i = min(int(np.searchsorted(times, t, "right")) - 1, len(slope) - 1)
        return hermite((t - times[i]) / step[i, 0], values[i], values[i + 1], speed[i] * step[i], speed[i + 1] * step[i])

    return at


def hermite(u, start, end, leave, arrive):
    return (2 * u**3 - 3 * u**2 + 1) * start + (u**3 - 2 * u**2 + u) * leave + (3 * u**2 - 2 * u**3) * end + (u**3 - u**2) * arrive


# ---- The four threads -----------------------------------------------------
def lane(i, x):
    """The way of thread i: out of the server's side, then straight across."""
    x = np.asarray(x, float)
    out = scene.Y + (1.5 - i) * 0.5
    k = smooth((x - RIGHT) / (2.35 if i in (0, 3) else 1.6))
    return np.stack([x, out + (LANES[i] - out) * k, 0.45 - 0.13 * k], -1)


class Thread:
    POINTS = 96
    AWAY = np.tile(scene.AWAY, (POINTS, 1)), np.zeros(POINTS)

    def __init__(self, i, crowd):
        self.i, self.born = i, TIME["threads"][i]
        self.refused = i == TIME["refusal"]["lane"]
        self.life = since(TIME["refusal"]["cut"] if self.refused else LOAD["to"], self.born)
        # Under load it becomes one of the crowd: the one that leaves nearest to it.
        starts = crowd[:, 0]
        nearest = np.argmin(np.abs(starts[:, 1] - lane(i, RIGHT)[1]) + 9 * np.abs(starts[:, 0] - starts[:, 0].max()))
        self.crowd = crowd[nearest] + (0, 0, 0.03)

    def pose(self, t, lifted):
        """Its points and their radius. lifted: the tags that pull it up."""
        age = since(t, self.born)
        over = age - self.life
        start, end = RIGHT - 0.2, FAR
        way = end - start
        wave = 0.0
        if age < 0.7:  # shoots out, with a ripple that dies down
            end = start + way * ease_out(age / 0.42, 2.4)
            wave, phase = 0.34 * math.exp(-age / 0.13), age * 26
        elif over > 0 and not self.refused:  # pulled back into the server
            end = start + way * (1 - ease_in(over / 0.45, 2.2))
        elif over > 0:  # cut off: it whips away
            start += way * ease_in(over / 0.78, 2) + 0.5 * ease_out(over / 0.1, 3)
            wave, phase = 0.42 * ease_out(over / 0.2, 3), over * 21
        if over > 0.9 or end - start < 0.02:
            return self.AWAY
        x = np.linspace(start, end, self.POINTS)
        places = lane(self.i, x)
        if wave > 0.002:
            loose = 1 - (x - start) / 4.5 if over > 0 else (x - start) / 3.5
            places[:, 1] += wave * np.sin(x * 2.4 - phase) * np.clip(loose, 0, 1)
        for middle, half, lift in lifted:
            places[:, 2] += lift * np.exp(-((np.maximum(np.abs(x - middle) - half, 0) / 0.95) ** 2))
        joined = smooth((t - LOAD["from"]) / 0.62) if LOAD["from"] < t < LOAD["to"] + 1 else 0.0
        if joined:
            along = np.linspace(0, (end - start) / way, self.POINTS)
            crowd = np.stack([np.interp(along, np.linspace(0, 1, len(self.crowd)), axis) for axis in self.crowd.T], 1)
            places = places * (1 - joined) + crowd * joined
        radius = np.full(self.POINTS, THICK * (1 - joined) + THIN * joined)
        radius[-1] = 0.03
        if over > 0 and self.refused:
            radius[0] = 0.03
        return places, radius


# ---- The requests ---------------------------------------------------------
class Request:
    def __init__(self, i, spec, words):
        self.lane, self.x, self.born = spec["lane"], spec["x"], spec["in"]
        self.answered, self.out = since(spec["answered"], self.born), since(spec["out"], self.born)
        self.half = spec["width"] / 2
        self.tag = scene.Tag(f"tag{i}", spec["width"], words, refused=".." in spec["path"])

    def pose(self, t):
        """Moves the tag. Returns (where, half its width, how high) it lifts its thread."""
        age = since(t, self.born)
        if age > self.out + 0.75:
            self.tag.put_away()
            return None
        # Out of the server as a bead, then it opens, and drifts on slowly.
        start = RIGHT - 0.35
        x = start + (self.x - start) * ease_out(age / 0.5, 2.2) + 0.16 * (age - 1.2) * smooth((age - 0.3) / 0.6)
        x += (FAR - self.x + self.half) * ease_in((age - self.out) / 0.62, 2.3)
        opened = spring((age - 0.2) / 0.62)
        size = 0.36 + 0.64 * min(opened * 1.35, 1 + (opened - 1) * 0.4 if opened > 0.74 else 1)
        # The answer: it hops and turns over, a little too far, and back.
        turn = clamp((age - self.answered) / 0.52)
        lift = 0.5 * math.sin(math.pi * smooth(turn)) ** 0.8 if 0 < turn < 1 else 0.0
        angle = math.pi * (smooth(turn) + 0.05 * math.sin(math.pi * clamp((turn - 0.55) / 0.45)))
        place = lane(self.lane, x) + (0, 0, lift)
        self.tag.set(place, angle, max(0.0, opened), size, smooth((age - 0.24) / 0.16))
        return x, self.half * clamp(opened), lift


# ---- The load test --------------------------------------------------------
class Crowd:
    """Threads out of every side of the server, combed so that none cross, each
    with a pulse of traffic that keeps running out along it. (More pulses look
    no busier, but make the video files much larger.)"""

    COUNT, POINTS = 236, 34
    # A pulse, from its tail to its round head: where, and how thick.
    SHAPE = 0.12 * np.array([-1, -0.8, -0.6, -0.4, -0.2, -0.07, 0, 0.022, 0.036, 0.046, 0.052])
    BODY = THIN * np.array([0.05, 0.5, 0.85, 1.1, 1.3, 1.45, 1.5, 1.36, 1.05, 0.65, 0.05])

    def __init__(self):
        random, n = np.random.default_rng(11), self.COUNT
        # They leave evenly spaced along the server's outline, square to it...
        start, out = self.outline((np.arange(n) + 0.5) / n, scene.WIDTH - 0.3, scene.HEIGHT - 0.3, 0.32)
        # ...and end evenly spread around it, with a slight swirl.
        angle = math.atan2(start[0, 1], start[0, 0]) - np.arange(n) / n * 2 * math.pi
        end, arrive = (np.stack([np.cos(angle + swirl), np.sin(angle + swirl)], 1) for swirl in (0.2, 0.32))
        u = np.linspace(0, 1, 80)[:, None, None]
        flat = hermite(u, start, 10.5 * end, 6.5 * out, 9.45 * arrive)
        level = np.array([0.06, 0.15, 0.24])[np.arange(n) % 3] + random.uniform(-0.012, 0.012, n)
        fall = np.clip(u[..., 0] / 0.16, 0, 1)
        height = 0.5 + (level - 0.5) * fall * fall * (3 - 2 * fall)
        self.ways = np.concatenate([flat + (scene.X, scene.Y), height[..., None]], -1).transpose(1, 0, 2)

        colors = [[scene.WHITE, scene.PALE, scene.ORANGE][c] for c in random.choice(3, n, p=[0.56, 0.37, 0.07])]
        self.threads = scene.Strands("crowd", colors, self.POINTS)
        # First beside the four threads, then round both ways to the cable.
        around = np.abs((angle + math.pi) % (2 * math.pi) - math.pi) / math.pi
        self.wait = 0.42 * around + random.uniform(0, 0.16, n)
        self.linger = random.uniform(0, 0.2, n)

        self.pulses = scene.Strands("pulses", [scene.WHITE if c == scene.ORANGE else scene.ORANGE for c in colors], len(self.SHAPE))
        self.offset, self.speed = random.uniform(0, 1, n), random.uniform(0.42, 0.62, n)
        self.away = False

    @staticmethod
    def outline(fractions, width, height, corner):
        """Points along a rounded rectangle, clockwise from its top left, and which
        way is out at each."""
        w, h, bend = width - 2 * corner, height - 2 * corner, math.pi * corner / 2
        ends = np.cumsum([0, w, bend, h, bend, w, bend, h, bend])
        corners = [(w / 2, h / 2), (w / 2, -h / 2), (-w / 2, -h / 2), (-w / 2, h / 2)]
        starts = [(-w / 2, height / 2), (width / 2, h / 2), (w / 2, -height / 2), (-width / 2, -h / 2)]
        places, normals = [], []
        for d in fractions * ends[-1]:
            part = min(int(np.searchsorted(ends, d, "right")) - 1, 7)
            side, d = part // 2, d - ends[part]
            if part % 2:
                a = math.pi / 2 * (1 - side) - d / corner
                normal = np.array([math.cos(a), math.sin(a)])
                places.append(corners[side] + corner * normal)
            else:
                a = math.pi / 2 * (1 - side)
                normal = np.round([math.cos(a), math.sin(a)])
                places.append(starts[side] + d * np.array([normal[1], -normal[0]]))
            normals.append(normal)
        return np.array(places), np.array(normals)

    def along(self, u):
        """Points on every thread, at the fractions u of its way."""
        last = self.ways.shape[1] - 1
        f = np.clip(u, 0, 1) * last
        i = np.minimum(f.astype(int), last - 1)
        f, each = (f - i)[..., None], np.arange(self.COUNT)[:, None]
        return self.ways[each, i] * (1 - f) + self.ways[each, i + 1] * f

    def pose(self, t):
        age, over = t - LOAD["from"], t - LOAD["to"]
        if age < 0 or over > 0.8:
            if not self.away:
                self.away = True
                self.threads.put_away()
                self.pulses.put_away()
            return
        self.away = False
        grown = 1 - (1 - np.clip((age - self.wait) / 0.95, 0, 1)) ** 3
        grown *= 1 - np.clip((over - self.linger) / 0.42, 0, 1) ** 2
        radius = np.full((self.COUNT, self.POINTS), THIN) * (grown > 0.004)[:, None]
        radius[:, -1] *= 0.3
        self.threads.set(self.along(grown[:, None] * np.linspace(0, 1, self.POINTS)), radius)

        at = (self.offset + self.speed * age) % 1.0
        visible = clamp((age - 0.75) / 0.6) * (at < grown - 0.02) * np.clip((at - 0.03) / 0.05, 0, 1)
        self.pulses.set(self.along(at[:, None] + self.SHAPE) + (0, 0, 0.02), self.BODY * visible[:, None])


# ---- Everything together --------------------------------------------------
class Film:
    def __init__(self, words):
        with open(os.path.join(words, "displays.json")) as file:
            self.displays = json.load(file)
        self.words = words
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene.table()
        self.server, self.display, (self.link, self.busy) = scene.server(os.path.join(words, self.displays[0]))
        self.boot = scene.plug(at=(PORT, scene.Y, 0.44))
        self.camera = scene.studio()
        self.cable = scene.Strands("cable", [scene.ORANGE], 90)
        self.strands = scene.Strands("threads", [scene.WHITE, scene.ORANGE, scene.NAVY, scene.PALE], Thread.POINTS)
        self.requests = [Request(i, spec, words) for i, spec in enumerate(TIME["requests"])]
        self.crowd = Crowd()
        self.threads = [Thread(i, self.crowd.ways) for i in range(len(LANES))]
        self.view = through(TIME["camera"])
        # A pulse reaches the port just before what it brings: a new thread (its
        # first request comes with it), another request, or the load.
        brought = TIME["threads"] + [r["in"] for r in TIME["requests"] if all(abs(r["in"] - born) > 0.5 for born in TIME["threads"])]
        load = np.arange(LOAD["from"] - 0.15, LOAD["to"] - 0.4, 1 / 7)
        self.arrivals = [t - 0.12 for t in brought] + list(load)

    def pose(self, t):
        lifted = [[] for _ in LANES]
        for request in self.requests:
            lift = request.pose(t)
            if lift:
                lifted[request.lane].append(lift)
        places, radius = zip(*(thread.pose(t, lifted[thread.i]) for thread in self.threads))
        self.strands.set(places, radius)
        self.crowd.pose(t)
        self.pose_cable(t)
        shake = t - TIME["refusal"]["shake"]
        self.server.rotation_euler[2] = math.radians(2.1) * math.sin(shake * 34) * math.exp(-shake * 6) if 0 < shake < 0.9 else 0.0
        scene.aim(self.camera, *self.view(t))

    def pose_cable(self, t):
        back = np.linspace(1, 0, 90)  # 1 at the far end, 0 at the plug
        x = PORT - 0.95 - back * 6
        y = scene.Y + 1.152 * back**2 + 0.1 * math.sin(2 * math.pi * t / LENGTH) * back
        z = 0.44 - 0.16 * np.sin(np.pi / 2 * np.clip(back * 2, 0, 1))
        swell, boot, gulp, busy = np.zeros(90), 0.0, 0.0, 0.0
        for arrival in self.arrivals:
            late = (t - arrival + LENGTH / 2) % LENGTH - LENGTH / 2
            if -0.9 < late < 0.3:
                at = PORT + late * PULSE
                swell += 0.105 * np.exp(-(((x - at) / 0.3) ** 2))
                boot = max(boot, math.exp(-(((PORT - 0.6 - at) / 0.42) ** 2)))
            if 0 <= late < 0.4:  # the server swallows it
                gulp += math.sin(math.pi * clamp(late / 0.34) ** 0.6) * (1 - late / 0.4)
                busy = max(busy, 1 - late / 0.3)
        self.cable.set(np.stack([x, y, z], 1), 0.27 + 0.13 * np.tanh(swell / 0.13))
        self.boot.scale = (1, 1 + 0.26 * boot, 1 + 0.26 * boot)
        gulp = min(gulp, 1.0)
        self.server.scale = (1 + 0.012 * gulp, 1 + 0.028 * gulp, 1 + 0.05 * gulp)
        self.link.default_value, self.busy.default_value = 2.6, 0.25 + 3.2 * busy

    def render(self, frames, out):
        now = bpy.context.scene
        now.render.fps = FPS
        self.pose(0)  # a mistake in here stops the script; in the handler it would not
        # Called for the moments between frames too, for the motion blur.
        bpy.app.handlers.frame_change_pre.append(lambda *_: self.pose(now.frame_current_final / FPS % LENGTH))
        for frame in frames:
            picture = os.path.join(self.words, self.displays[frame])
            if self.display.filepath != picture:
                self.display.filepath = picture
                self.display.reload()
            now.frame_set(frame)
            now.render.filepath = os.path.join(out, f"{frame:04d}.png")
            bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    work, size, samples, *only = sys.argv[sys.argv.index("--") + 1 :]
    film = Film(os.path.join(work, "words"))
    scene.renderer(*map(int, size.split("x")), int(samples))
    frames = map(int, only[0].split(",")) if only else range(LENGTH * FPS)
    film.render(frames, os.path.join(work, "frames"))
