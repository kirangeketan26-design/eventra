import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
export const pi = Math.PI,
  tau = 2 * pi;
export function texture(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function surface(kind, base) {
  return texture(1024, 1024, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    let seed = 5612;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    if (kind === "wood" || kind === "brick") {
      const plank = kind === "wood",
        dy = plank ? 48 : 32,
        dx = plank ? 360 : 88;
      for (let y = 0; y < h; y += dy)
        for (
          let x = -dx * (plank ? rand() : ((y / dy) % 2) / 2);
          x < w;
          x += dx
        ) {
          c.fillStyle = "rgba(0,0,0," + (0.03 + rand() * 0.24) + ")";
          c.fillRect(x, y, dx, dy);
          c.fillStyle = plank ? "#160d094d" : "#ffe8cf33";
          c.fillRect(x, y, dx, 2);
          c.fillRect(x, y, 2, dy);
          if (plank)
            for (let a = 0; a < 48; a++) {
              c.fillStyle = rand() < 0.5 ? "#ffdeab14" : "#30160419";
              c.fillRect(x + rand() * 100, y + rand() * dy, rand() * 240, 0.9);
            }
        }
    } else if (kind === "stone") {
      for (let y = 0; y < h; y += 128)
        for (let x = 0; x < w; x += 128) {
          c.fillStyle = (x + y) % 256 === 0 ? "#ffffff18" : "#00000018";
          c.fillRect(x, y, 126, 126);
          c.strokeStyle = "#754c3e66";
          c.strokeRect(x + 6, y + 6, 114, 114);
          for (let j = 0; j < 4; j++) {
            c.save();
            c.translate(x + 64, y + 64);
            c.rotate((j * pi) / 4);
            c.fillStyle = "#732a1c66";
            c.fillRect(-13, -36, 26, 72);
            c.restore();
          }
        }
    }
    for (let i = 0; i < 45000; i++) {
      c.fillStyle = i % 2 ? "#ffeade12" : "#170f111c";
      c.fillRect(rand() * w, rand() * h, 1.8, 1.5);
    }
    const shade = c.createRadialGradient(512, 512, 90, 512, 512, 670);
    shade.addColorStop(0, "#fff3be0c");
    shade.addColorStop(0.6, "#27181022");
    shade.addColorStop(1, "#0b050997");
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
  });
}
// Repeated pieces share geometry and draw calls, including thousands of small details.
export function studio(scene, room, kit) {
  const { brass, glow, shadow, lightPool, frame, wood, led } = kit;
  const boxGeo = new T.BoxGeometry(),
    ballGeo = new T.SphereGeometry(1, 16, 10),
    cylGeo = new T.CylinderGeometry(1, 1, 1, 32),
    roundGeo = new RoundedBoxGeometry(1, 1, 1, 1, 0.14),
    planeGeo = new T.PlaneGeometry(),
    hoopGeo = new T.TorusGeometry(1, 0.026, 6, 48);
  const matte = new T.MeshStandardMaterial({ roughness: 0.79 }),
    lit = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const groups = new Map(),
    motions = [],
    walls = [],
    above = new T.Group();
  scene.add(above);
  let parent = scene;
  function under(node, fn) {
    const old = parent;
    parent = node;
    fn();
    parent = old;
  }
  function group(x, y, z, turn = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    g.rotation.y = turn;
    parent.add(g);
    return g;
  }
  function place(geom, mat, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const shade = typeof mat === "number" ? mat : 0xffffff;
    const material = typeof mat === "number" ? matte : mat;
    const key = parent.id + "-" + geom.id + "-" + material.id;
    if (!groups.has(key))
      groups.set(key, { node: parent, geom, material, pieces: [] });
    const matrix = new T.Matrix4().compose(
      new T.Vector3(x, y, z),
      new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, "YXZ")),
      new T.Vector3(w, h, d),
    );
    groups.get(key).pieces.push([matrix, shade]);
  }
  const box = (...a) => place(boxGeo, ...a),
    soft = (...a) => place(roundGeo, ...a);
  const ball = (m, x, y, z, a, b = a, c = a, ...rot) =>
    place(ballGeo, m, x, y, z, a, b, c, ...rot);
  const cyl = (m, x, y, z, r, h, ...rot) =>
    place(cylGeo, m, x, y, z, r, h, r, ...rot);
  const ring = (m, x, y, z, r, rx = pi / 2, ry = 0) =>
    place(hoopGeo, m, x, y, z, r, r, r, rx, ry);
  function art(map, x, y, z, w, h, rx = 0, ry = 0, lit = false) {
    const mat = lit
      ? new T.MeshBasicMaterial({ map })
      : new T.MeshStandardMaterial({ map, roughness: 0.72 });
    place(planeGeo, mat, x, y, z, w, h, 1, rx, ry);
    return mat;
  }
  function shade(x, z, w, d, y = 0.012) {
    place(planeGeo, shadow, x, y, z, w, d, 1, -pi / 2);
  }
  function pool(x, z, w, d, y = 0.013) {
    place(planeGeo, lightPool, x, y, z, w, d, 1, -pi / 2);
  }
  function neon(color) {
    return new T.MeshBasicMaterial({ color, side: T.DoubleSide });
  }
  function shine(x, y, z, size, color = 0xffb552) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        color,
        map: glow,
        opacity: 0.67,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    sprite.scale.setScalar(size);
    sprite.position.set(x, y, z);
    parent.add(sprite);
    return sprite;
  }
  function sign(
    text,
    x,
    y,
    z,
    w,
    h,
    color = "#ffe7b3",
    background = "#24191a",
  ) {
    const map = texture(1024, 256, (c, W, H) => {
      c.fillStyle = background;
      c.fillRect(0, 0, W, H);
      c.fillStyle = color;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "500 112px Georgia";
      c.shadowBlur = 24;
      c.shadowColor = color;
      c.fillText(text, W / 2, H / 2, W * 0.91);
    });
    return art(map, x, y, z, w, h, 0, 0, true);
  }
  function spot(x, y, z, hue, power, range) {
    const lamp = new T.PointLight(hue, power, range, 1.7);
    lamp.position.set(x, y, z);
    parent.add(lamp);
    return lamp;
  }
  function vessel(x, y, z, r, h, material, shape = 0) {
    const profile = [
      [0.36, 0],
      [0.39, 0.06],
      [0.47, 0.18],
      [0.51, 0.42],
      [0.44, 0.68],
      [0.27, 0.87],
      [0.27, 0.96],
      [0.31, 1],
      [0.22, 0.98],
      [0.22, 0.88],
      [0.33, 0.61],
      [0.31, 0.17],
      [0, 0.12],
    ];
    const geo = (potShapes[shape] ??= new T.LatheGeometry(
      profile.map(([a, b]) => new T.Vector2(a * (shape ? 1 + b * 0.7 : 1), b)),
      32,
    ));
    place(geo, material, x, y, z, r * 2, h, r * 2);
  }
  const potShapes = [];
  function plant(x, z, s = 1, y = 0) {
    shade(x, z, 1.8 * s, 1.5 * s, y + 0.014);
    vessel(x, y, z, 0.36 * s, 0.64 * s, 0xad6140);
    cyl(0x342917, x, y + 0.58 * s, z, 0.19 * s, 0.06 * s);
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4,
        d = (0.13 + (0.29 * (i % 5)) / 5) * s;
      ball(
        [0x375833, 0x618341, 0x284931][i % 3],
        x + Math.sin(a) * d,
        y + (1.06 + 0.21 * Math.cos(i * 1.2)) * s,
        z + Math.cos(a) * d,
        0.135 * s,
        0.63 * s,
        0.055 * s,
        0.24 + 0.16 * (i % 5),
        a,
      );
    }
  }
  function candle(x, y, z, s = 1) {
    cyl(brass, x, y + 0.035 * s, z, 0.12 * s, 0.07 * s);
    cyl(0xffe3b6, x, y + 0.16 * s, z, 0.07 * s, 0.26 * s);
    ball(led, x, y + 0.36 * s, z, 0.038 * s, 0.095 * s, 0.038 * s);
    const flame = shine(x, y + 0.36 * s, z, 1.3 * s);
    motions.push(
      (t) =>
        (flame.material.opacity =
          0.62 + 0.13 * Math.sin(t * 5 + x) * Math.sin(t * 6 + z)),
    );
  }
  function chandelier(x, y, z, r) {
    const g = group(x, y, z);
    under(g, () => {
      cyl(brass, 0, 1, 0, 0.035, 2);
      for (const [radius, level, n] of [
        [r, 0, 18],
        [r * 0.64, -0.36, 12],
        [r * 0.31, -0.69, 8],
      ]) {
        ring(brass, 0, level, 0, radius);
        ring(led, 0, level + 0.065, 0, radius);
        for (let i = 0; i < n; i++) {
          const a = (i * tau) / n,
            dx = radius * Math.cos(a),
            dz = radius * Math.sin(a);
          cyl(brass, dx, level + 0.18, dz, 0.024, 0.4);
          ball(led, dx, level + 0.37, dz, 0.062, 0.113, 0.062);
          ball(0xffe8b2, dx, level - 0.18, dz, 0.05, 0.195, 0.05);
        }
      }
      const glint = shine(0, 0, 0, r * 5);
      motions.push(
        (t) => (glint.material.opacity = 0.4 + 0.09 * Math.sin(t * 1.8 + x)),
      );
    });
  }
  function floor(style, base, w, d, z = 0) {
    box(0x302128, 0, -0.19, z, w, 0.36, d);
    art(surface(style, base), 0, 0, z, w, d, -pi / 2);
  }
  function windowPane(x, y, z, w, h, night = false) {
    box(night ? nightGlass : dayGlass, x, y, z, w, h, 0.06);
    for (let j = -2; j <= 2; j++)
      box(wood, x + (w * j) / 4, y, z + 0.05, 0.064, h + 0.12, 0.09);
    for (const j of [-1, 0, 1])
      box(wood, x, y + (j * h) / 2, z + 0.05, w + 0.13, 0.09, 0.11);
    box(0xa3744d, x, y - h / 2 - 0.08, z + 0.14, w + 0.32, 0.15, 0.34);
  }
  const dayGlass = neon(0xffedc3),
    nightGlass = neon(0x435379);
  function wall(x, z, turn, width, height, material, decorate) {
    const node = group(x, 0, z, turn);
    walls.push(node);
    under(node, () => {
      box(material, 0, height / 2, -0.11, width, 0.0 + height, 0.22);
      for (const y of [0.18, height - 0.3])
        box(wood, 0, y, 0, width, 0.29, 0.16);
      for (const y of [0.36, height - 0.51, height - 0.17])
        box(brass, 0, y, 0.087, width, 0.038, 0.045);
      decorate?.(width, height);
    });
  }
  function finish() {
    for (const { node, geom, material, pieces } of groups.values()) {
      const mesh = new T.InstancedMesh(geom, material, pieces.length);
      pieces.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        if (material === matte) mesh.setColorAt(i, new T.Color(color));
      });
      node.add(mesh);
    }
    groups.clear();
  }
  function visibility(camera, inside) {
    for (const wall of walls) {
      const delta = camera.position.clone().sub(wall.position);
      wall.visible =
        inside ||
        delta.dot(new T.Vector3(0, 0, 1).applyQuaternion(wall.quaternion)) >
          0.1;
    }
    above.visible = inside;
  }
  return {
    scene,
    room,
    brass,
    led,
    wood,
    frame,
    glow,
    lightPool,
    box,
    soft,
    ball,
    cyl,
    ring,
    place,
    art,
    shade,
    pool,
    neon,
    shine,
    sign,
    spot,
    vessel,
    plant,
    candle,
    chandelier,
    floor,
    windowPane,
    wall,
    finish,
    visibility,
    motions,
    under,
    group,
    above,
  };
}
