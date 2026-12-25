import * as T from "three";
import { texture, pi, tau } from "./scenery";
import { band, microphone } from "./instruments";

// A wall is built in its own local frame so only the wall facing the camera is cut away.
function enclosure(s, paint, detail) {
  const {
    wall,
    room: { span, depth },
    above,
    under,
    box,
    frame,
    led,
  } = s;
  for (const [i, [x, z, yaw, w]] of [
    [0, -depth / 2, 0, span],
    [span / 2, 0, -pi / 2, depth],
    [0, depth / 2, pi, span],
    [-span / 2, 0, pi / 2, depth],
  ].entries()) {
    wall(x, z, yaw, w, 5.4, paint, () => detail(i, w));
  }
  if (s.room.type !== "courtyard")
    under(above, () => {
      box(frame, 0, 5.53, 0, span, 0.22, depth);
      for (let i = -2; i <= 2; i++) {
        box(0x664031, (i * span) / 5, 5.26, 0, 0.23, 0.28, depth);
        box(led, (i * span) / 5, 5.11, 0, 0.032, 0.015, depth * 0.8);
      }
    });
}
function rug(s, x, z, r, hue) {
  const { cyl, ring, brass } = s;
  cyl(hue, x, 0.015, z, r, 0.025);
  for (const a of [0.71, 0.89, 0.95]) ring(brass, x, 0.03, z, a * r);
}
function shelving(s, w, bar) {
  const { box, wood, brass, led, cyl, vessel } = s;
  for (let k = -2; k <= 2; k++) box(wood, k * w * 0.19, 2, 0.24, 0.12, 4, 0.45);
  for (let j = 0; j < 4; j++) {
    const h = 0.59 + j * 0.96;
    box(wood, 0, h, 0.27, w * 0.78, 0.08, 0.5);
    box(led, 0, h + 0.045, 0.5, w * 0.76, 0.018, 0.023);
    for (let i = -8; i <= 8; i++) {
      const x = i * w * 0.043;
      const color = (
        bar
          ? [0x273b25, 0x843928, 0x9c5934, 0x253845]
          : [0x8e4126, 0xe6cab1, 0x43695e, 0xc67545]
      )[(i + j + 8) % 4];
      const scale = 0.35 + 0.21 * (1 + Math.cos(i * 12.34 + j));
      if (bar) {
        cyl(color, x, h + 0.3, 0.29, 0.115, 0.51);
        cyl(color, x, h + 0.63, 0.29, 0.05, 0.23);
        cyl(brass, x, h + 0.74, 0.29, 0.06, 0.05);
        cyl(0xe4c697, x, h + 0.27, 0.29, 0.116, 0.18);
      } else
        vessel(
          x,
          h + 0.05,
          0.27,
          0.16 + scale * 0.11,
          scale,
          color,
          i % 3 === 0 ? 1 : 0,
        );
    }
  }
}
export function pottery(s) {
  const {
    box,
    wood,
    brass,
    cyl,
    ring,
    soft,
    room,
    plant,
    vessel,
    shade,
    group,
    under,
    motions,
  } = s;
  s.floor("wood", "#ca9765", room.span, room.depth);
  enclosure(s, 0xddbb95, (i, w) => {
    if (i % 2 === 1) shelving(s, w, false);
    else {
      for (const x of [-4.7, 0, 4.7]) s.windowPane(x, 2.9, 0.06, 3.55, 3.48);
      if (i === 0) s.sign("STUDIO   EARTH", 0, 4.53, 0.2, 4.2, 0.74);
    }
  });
  for (const a of [-1, 1])
    for (const b of [-1, 1]) plant(6.36 * a, 5.87 * b, 1.52);
  rug(s, 0, 0, 2.15, 0x9f492d);
  for (const chair of room.chairs) {
    const x = chair.x - Math.sin(chair.turn) * 0.94,
      z = chair.z - Math.cos(chair.turn) * 0.94;
    shade(x, z, 2, 1.95);
    cyl(0x506357, x, 0.37, z, 0.43, 0.7);
    cyl(0xc9bfa4, x, 0.71, z, 0.51, 0.16);
    ring(brass, x, 0.8, z, 0.45);
    cyl(0x95968d, x, 0.83, z, 0.34, 0.13);
    vessel(x, 0.91, z, 0.195, 0.28, 0xbc653e, 1);
    const dx = Math.cos(chair.turn) * 0.66,
      dz = -Math.sin(chair.turn) * 0.66;
    soft(wood, x + dx, 0.73, z + dz, 0.38, 0.085, 0.66, 0, chair.turn);
    vessel(x + dx, 0.775, z + dz, 0.107, 0.196, 0xe9cca2);
    for (const a of [-0.19, 0.06, 0.31])
      cyl(0x713719, x + dx, 0.99, z + dz, 0.014, 0.34, 0, chair.turn, a);
  }
  // A spiral on the wheel makes the spin visible even on the symmetrical pot.
  cyl(wood, 0, 0.41, 0, 1.23, 0.8);
  cyl(0xc18256, 0, 0.84, 0, 1.4, 0.14);
  ring(brass, 0, 0.91, 0, 1.31);
  const wheel = group(0, 0.93, 0);
  under(wheel, () => {
    cyl(0x47463f, 0, 0.05, 0, 1, 0.13);
    for (let i = 0; i < 5; i++) ring(brass, 0, 0.127, 0, 0.78 + i * 0.04);
    for (let i = 0; i < 8; i++)
      box(
        0xe3b881,
        0.87 * Math.sin((i * pi) / 4),
        0.144,
        0.87 * Math.cos((i * pi) / 4),
        0.034,
        0.01,
        0.2,
        0,
        (i * pi) / 4,
      );
  });
  const profile = Array.from({ length: 43 }, (_, i) => {
    const f = i / 42;
    return new T.Vector2(
      0.46 +
        0.25 * Math.sin(f * pi * 1.2) +
        0.15 * Math.pow(f, 9) +
        0.008 * Math.sin(i * 2.2),
      1.22 * f,
    );
  });
  profile.push(
    new T.Vector2(0.4, 1.225),
    new T.Vector2(0.38, 1.1),
    new T.Vector2(0.54, 0.5),
    new T.Vector2(0, 0.12),
  );
  const pot = new T.Mesh(
    new T.LatheGeometry(profile, 64),
    new T.MeshStandardMaterial({
      color: 0xc26b42,
      roughness: 0.68,
      side: T.DoubleSide,
    }),
  );
  pot.position.y = 0.14;
  wheel.add(pot);
  motions.push((t) => {
    wheel.rotation.y = t * 0.83;
    pot.scale.y = 1 + 0.07 * Math.sin(t * 0.86);
    pot.scale.x = pot.scale.z = 1 - 0.035 * Math.sin(t * 0.86);
  });
  s.spot(1, 4, 1, 0xffd59a, 12, 9);
  s.pool(0, 0, 6, 6, 0.04);
}
export function courtyard(s) {
  const {
    room,
    brass,
    ball,
    cyl,
    box,
    ring,
    shade,
    led,
    shine,
    plant,
    under,
    above,
    motions,
  } = s;
  s.floor("stone", "#dcab85", room.span, room.depth);
  s.scene.background = new T.Color(0x30213d);
  enclosure(s, 0xa45337, (i, w) => {
    const n = 5;
    for (let j = 0; j < n; j++) {
      const x = w * ((j + 0.5) / n - 0.5),
        r = (w / n) * 0.395;
      box(0x41202a, x, 1.35, 0.06, r * 2, 2.7, 0.06);
      cyl(0x41202a, x, 2.68, 0.06, r, 0.08, pi / 2);
      for (const sign of [-1, 1]) {
        const dx = x + sign * r;
        cyl(0xe6ad76, dx, 1.36, 0.22, 0.14, 2.72);
        for (const y of [0.25, 2.58]) cyl(brass, dx, y, 0.22, 0.24, 0.22);
      }
      for (let k = 0; k <= 20; k++) {
        const a = (k * pi) / 20;
        box(
          0xf1b780,
          x + r * Math.cos(a),
          2.68 + r * Math.sin(a),
          0.22,
          0.28,
          0.28,
          0.32,
          0,
          0,
          a,
        );
      }
      for (const y of [1.1, 2.2])
        box(0x8d493a, x, y, 0.14, r * 1.72, 0.06, 0.065);
      for (const dx of [-0.5, 0, 0.5])
        box(0x8d493a, x + dx * r, 1.94, 0.14, 0.045, 3.1, 0.07);
      cyl(brass, x, 3.16, 0.48, 0.02, 1.56);
      ball(led, x, 2.41, 0.48, 0.14, 0.25, 0.14);
      shine(x, 2.4, 0.55, 2.2);
    }
  });
  for (const a of [-1, 1]) for (const b of [-1, 1]) plant(8 * a, 7 * b, 1.85);
  for (const table of room.tables) banquet(s, table, true);
  const water = s.neon(0x408e93);
  cyl(0xe5ad79, 0, 0.28, 0, 2.06, 0.54);
  cyl(water, 0, 0.56, 0, 1.9, 0.05);
  ring(brass, 0, 0.62, 0, 1.97);
  for (const [y, r] of [
    [0.6, 0.38],
    [1.5, 1.03],
    [2.13, 0.57],
  ]) {
    cyl(0xe5b882, 0, y + 0.28, 0, r * 0.36, 0.67);
    ball(0xe6b67d, 0, y, 0, r, 0.25, r);
    ring(brass, 0, y + 0.05, 0, r);
  }
  const drops = groupDrops(s, water);
  motions.push((t) => {
    water.color.setHSL(0.505 + 0.025 * Math.sin(t), 0.48, 0.42);
    drops(t);
  });
  for (let i = -2; i <= 2; i++)
    under(above, () => {
      for (let k = 0; k <= 30; k++) {
        const t = k / 30,
          x = 19 * (t - 0.5),
          y = 5.33 - 1.3 * Math.sin(pi * t);
        ball(led, x, y, i * 3.6, 0.054);
        box(
          0x3a211a,
          x,
          y + 0.06,
          i * 3.6,
          0.66,
          0.021,
          0.02,
          0,
          0,
          -0.21 * Math.cos(pi * t),
        );
      }
    });
  s.spot(0, 3.4, 1, 0xffcb81, 23, 11);
}
function groupDrops(s, water) {
  const drops = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16;
    const g = s.group(Math.sin(a) * 1.03, 0, Math.cos(a) * 1.03);
    s.under(g, () => {
      s.cyl(water, 0, 1.08, 0, 0.018, 0.89);
      s.ball(s.led, 0, 0.65, 0, 0.031, 0.065, 0.031);
    });
    drops.push(g);
  }
  return (t) =>
    drops.forEach(
      (drop, i) => (drop.scale.y = 1 + 0.049 * Math.sin(t * 5 + i)),
    );
}
function banquet(s, { x, z, radius: r }, dining) {
  const { shade, cyl, ball, ring, brass, box, wood, room, candle } = s;
  shade(x, z, 4 * r, 3.6 * r);
  cyl(brass, x, 0.07, z, r * 0.51, 0.12);
  cyl(wood, x, 0.44, z, 0.14, 0.84);
  cyl(dining ? 0xe5c79e : 0x5b3024, x, 0.85, z, r, 0.12);
  ring(brass, x, 0.885, z, r);
  candle(x, 0.91, z, 1.36);
  for (const c of room.chairs.filter(
    (c) => c.table?.x === x && c.table.z === z,
  )) {
    const a = c.turn;
    const dx = x + Math.sin(a) * (r - 0.36),
      dz = z + Math.cos(a) * (r - 0.36);
    if (dining) {
      cyl(brass, dx, 0.93, dz, 0.288, 0.029);
      cyl(0xf9eed8, dx, 0.955, dz, 0.245, 0.034);
      ring(0x933931, dx, 0.977, dz, 0.203);
      for (const k of [-1, 1])
        box(
          brass,
          dx + k * 0.315 * Math.cos(a),
          0.93,
          dz - k * 0.315 * Math.sin(a),
          0.032,
          0.02,
          0.37,
          0,
          a,
        );
      box(0x8d3a2d, dx, 0.99, dz, 0.18, 0.04, 0.39, 0, a + 0.25);
    }
    const gx = dx + 0.25 * Math.cos(a) - 0.27 * Math.sin(a),
      gz = dz - 0.25 * Math.sin(a) - 0.27 * Math.cos(a);
    cyl(brass, gx, 1.04, gz, 0.014, 0.22);
    ball(0xb66a42, gx, 1.18, gz, 0.089, 0.11, 0.089);
  }
}
export function club(s) {
  const {
    room,
    box,
    wood,
    plant,
    frame,
    led,
    brass,
    soft,
    under,
    above,
    motions,
  } = s;
  const comedy = room.type === "comedy",
    acoustic = room.type === "acoustic",
    z = room.stage[2];
  s.floor("wood", acoustic ? "#ab784e" : "#81452c", room.span, room.depth);
  enclosure(s, acoustic ? 0xb79975 : comedy ? 0x71382d : 0x252133, (i, w) => {
    if (i === 2 && !acoustic) {
      shelving(s, w, true);
      box(wood, 0, 0.65, 1.16, w * 0.78, 1.3, 0.7);
      box(brass, 0, 1.32, 1.16, w * 0.8, 0.08, 0.92);
    } else if (acoustic) {
      for (let k = -1; k <= 1; k++)
        s.windowPane(k * w * 0.3, 2.86, 0.08, w * 0.245, 3.72);
    } else if (!i && comedy) {
      for (let row = 0; row < 19; row++)
        for (let j = 0; j < 23; j++)
          box(
            [0x873e32, 0x602e2b, 0x6e332c][(j + row) % 3],
            (j - 11 + (row % 2) * 0.5) * 0.88,
            0.37 + row * 0.254,
            0.05,
            0.862,
            0.239,
            0.08,
          );
    } else {
      for (let k = -2; k <= 2; k++) {
        const dx = (k * w) / 5;
        for (let j = -4; j <= 4; j++)
          box(wood, dx + j * 0.19, 2.6, 0.13, 0.087, 4.09, 0.12);
        box(brass, dx, 2.5, 0.2, 0.33, 1.36, 0.15);
        box(led, dx, 2.5, 0.31, 0.09, 1.17, 0.08);
        s.shine(dx, 2.5, 0.37, 2.8);
      }
    }
  });
  if (acoustic) {
    rug(s, 0, z, 3.19, 0x854330);
    band(s, 0.05, z, true);
    for (const sign of [-1, 1])
      for (let i = -1; i <= 1; i++) plant(sign * 8.1, 5.7 * i, 1.6);
    under(above, () => {
      for (const x of [-4, 0, 4]) s.chandelier(x, 3.87, -3, 0.82);
    });
  } else {
    room.tables.forEach((table) => banquet(s, table, false));
    const w = comedy ? 7.6 : 11.6;
    soft(wood, 0, 0.24, z, w, 0.49, 3.7);
    box(brass, 0, 0.42, z + 1.84, w - 0.2, 0.08, 0.07);
    const title = s.sign(
      comedy ? "THE   COMEDY   EDIT" : "THE   BLUE   ROOM",
      0,
      3.14,
      -room.depth / 2 + 0.42,
      comedy ? 6.1 : 7.4,
      1.5,
      comedy ? "#ff6278" : "#89d6ff",
      "#1e1421",
    );
    motions.push((t) => title.color.setScalar(0.91 + 0.09 * Math.sin(t * 2.8)));
    if (comedy) {
      microphone(s, 0, 0.5, z + 0.62);
      s.cyl(wood, 1.24, 1.27, z, 0.39, 0.16);
      for (let i = 0; i < 3; i++)
        s.cyl(
          frame,
          1.24 + 0.28 * Math.sin((i * tau) / 3),
          0.86,
          z + 0.28 * Math.cos((i * tau) / 3),
          0.029,
          0.74,
        );
      s.cyl(s.neon(0xfab97a), 0, 0.504, z + 0.5, 1.08, 0.014);
    } else band(s, 0.5, z);
    for (const sign of [-1, 1]) {
      box(frame, sign * w * 0.48, 1.27, z, 0.76, 1.54, 0.74);
      for (const y of [1.04, 1.65])
        s.cyl(0x423742, sign * w * 0.48, y, z + 0.38, 0.26, 0.08, pi / 2);
      plant(sign * (room.span * 0.5 - 1), z, 1.62);
    }
  }
  const light = s.spot(
    0,
    3,
    z + 1,
    acoustic ? 0xffedb9 : comedy ? 0xff9471 : 0x96c3ff,
    26,
    10,
  );
  motions.push((t) => (light.intensity = 27 + 4 * Math.sin(t * 1.1)));
}
export function exhibition(s) {
  const { room, box, art, brass, led, soft, ball, shade, spot, motions } = s;
  s.floor("plaster", "#c9bdb0", 19, 16);
  enclosure(s, 0xe0d8c8, (i, w) => {
    for (let k = -1; k <= 1; k++) {
      const x = k * w * 0.325;
      box(brass, x, 2.35, 0.08, 3.81, 3.28, 0.1);
      const j = i * 3 + k + 1;
      const map = texture(512, 464, (c, W, H) => {
        c.fillStyle = ["#e4c59c", "#3c4657", "#c3936b", "#295d61"][j % 4];
        c.fillRect(0, 0, W, H);
        for (let n = 0; n < 7; n++) {
          c.fillStyle = ["#df6944", "#f9d7a4", "#181c25", "#a44139", "#dc9952"][
            (n + j) % 5
          ];
          c.beginPath();
          c.ellipse(
            218 + 162 * Math.sin(j + n),
            220 + 142 * Math.cos(j * 2 + n),
            56 + 14 * n,
            116,
            n * 0.87,
            0,
            pi * 1.52,
          );
          c.fill();
        }
      });
      art(map, x, 2.35, 0.15, 3.59, 3.07);
      box(0x382e2b, x + 1.64, 0.61, 0.1, 0.39, 0.16, 0.055);
      box(led, x, 4.36, 0.42, 2.56, 0.08, 0.18);
      s.pool(x, 1, 4, 2);
    }
  });
  for (const [x, z, k] of [
    [0, 0, 0],
    [-5, -4.15, 1],
    [5, -4.15, 2],
  ]) {
    shade(x, z, 5, 5);
    box(0xece4d6, x, 0.41, z, 2.3, 0.81, 2.3);
    const sculpture = new T.Mesh(
      new T.TorusKnotGeometry(
        k ? 0.89 : 1.39,
        k ? 0.21 : 0.36,
        150,
        14,
        2 + k,
        3 + k,
      ),
      new T.MeshStandardMaterial({
        color: [0xb87934, 0x39616a, 0x8d3e28][k],
        metalness: 0.58,
        roughness: 0.28,
      }),
    );
    sculpture.position.set(x, k ? 2.1 : 2.97, z);
    s.scene.add(sculpture);
    motions.push((t) => (sculpture.rotation.y = t * 0.095 + k));
  }
  for (const x of [-5.5, 5.5]) {
    soft(0x7b503b, x, 0.52, 5.7, 3.6, 0.2, 0.95);
    for (const dx of [-1.45, 1.45])
      box(0x302b29, x + dx, 0.23, 5.7, 0.12, 0.47, 0.8);
  }
  const light = spot(1, 4.1, -1, 0xffdfad, 14, 8);
  motions.push((t) =>
    light.color.setHSL(0.087 + 0.04 * Math.sin(t * 0.58), 0.78, 0.68),
  );
}
