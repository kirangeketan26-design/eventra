import * as T from "three";
import { pi, tau, texture } from "./scenery";
import { orchestra } from "./instruments";

// A procedural landscape gives the ballet and the open-air stage a horizon beyond the set.
function backdrop(kind) {
  return texture(1536, 768, (c, w, h) => {
    const sea = kind === "sea",
      winter = kind === "snow";
    const sky = c.createLinearGradient(0, 0, 0, h);
    const stops = sea
      ? ["#363474", "#dc5b78", "#ffb56d", "#382962"]
      : winter
        ? ["#283659", "#7887ad", "#dfdfe9", "#6c80a2"]
        : ["#0d1434", "#264485", "#8bbeea", "#162755"];
    [0, 0.39, 0.57, 1].forEach((t, i) => sky.addColorStop(t, stops[i]));
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    const x = sea ? 1010 : 766,
      y = sea ? 391 : 199;
    c.fillStyle = sea ? "#fff3c8" : "#ebf7ff";
    c.shadowBlur = 80;
    c.shadowColor = c.fillStyle;
    c.beginPath();
    c.arc(x, y, sea ? 80 : 93, 0, tau);
    c.fill();
    c.shadowBlur = 0;
    for (let i = 0; i < 570; i++) {
      c.fillStyle = "#ffffff85";
      c.fillRect((i * 157.7) % w, (i * i * 1.47) % 411, 2, 2);
    }
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      c.moveTo(0, 460);
      for (let i = 0; i <= w; i += 7) {
        const slope =
          0.58 +
          0.37 * Math.sin(i * 0.006 + k * 1.5) +
          0.07 * Math.cos(i * 0.034 + k);
        c.lineTo(
          i,
          450 -
            (sea ? 46 : 187) * slope * (1 - k * 0.22) -
            Math.sin(i * 87) * 9,
        );
      }
      c.lineTo(w, 468);
      c.lineTo(0, 468);
      c.fillStyle = sea
        ? ["#994967", "#74385b", "#452a52"][k]
        : ["#405581", "#273b67", "#14294e"][k];
      c.fill();
    }
    if (!sea)
      for (let i = 0; i < 240; i++) {
        const a = (i * 163) % w;
        const height =
          (0.12 + Math.abs(a - w / 2) / 800) *
          (0.3 + 0.6 * Math.cos(i) ** 2) *
          330;
        c.fillStyle = winter ? "#34425d" : "#111d39";
        for (let j = 0; j < 4; j++) {
          const y = 473 - height + j * height * 0.19;
          c.beginPath();
          c.moveTo(a, y);
          c.lineTo(a - height * 0.13, y + height * 0.44);
          c.lineTo(a + height * 0.13, y + height * 0.44);
          c.fill();
        }
      }
    for (let i = 0; i < 2600; i++) {
      const a = (i * 213.382) % w,
        b = 470 + ((i * i * 0.138) % 298);
      c.fillStyle =
        Math.abs(a - x) < 0.12 * (b - 430) + 47 ? "#ffeec28a" : "#c0f0ff33";
      c.fillRect(a, b, (i % 8) * 5 + 4, 1 + (i % 2));
    }
  });
}
function beams(s, count, W, H, z, colors) {
  const cones = new T.CylinderGeometry(0.055, 1.3, H, 22, 1, true);
  for (let i = 0; i < count; i++) {
    const x = ((i - (count - 1) / 2) * W) / count;
    const beam = new T.Mesh(
      cones,
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0.072,
        blending: T.AdditiveBlending,
        depthWrite: false,
        color: colors[i % colors.length],
      }),
    );
    beam.position.set(x, H / 2, z);
    s.scene.add(beam);
    s.box(s.frame, x, H, z, 0.52, 0.48, 0.6);
    s.shine(x, H - 0.3, z, 1.74, colors[i % colors.length]);
    s.motions.push((t) => {
      const a = 0.21 * Math.sin(t * 0.64 + 2 * i);
      beam.rotation.z = a;
      beam.position.x = x + (Math.sin(a) * H) / 2;
    });
  }
}
export function festival(s) {
  const {
    room: { span, depth },
    box,
    wood,
    led,
    scene,
    art,
    neon,
    brass,
    motions,
  } = s;
  const sky = backdrop("sea");
  scene.background = new T.Color(0x20203f);
  const skyline = s.group(0, 0, -6);
  s.under(skyline, () => {
    art(sky, 0, 7, -2, span * 2.8, 31, 0, 0, true);
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const x = sign * (span * 0.57 + j * 2.36);
        box(0x222036, x, 2, -0.5, 1.8, 4 + ((j * 7) % 5), 1.5);
        for (let k = 0; k < 4; k++)
          box(led, x, 1 + k * 0.7, 0.29, 1.25, 0.18, 0.06);
      }
    }
  });
  const original = s.visibility;
  s.visibility = (camera, inside) => {
    original(camera, inside);
    skyline.visible = inside || camera.position.z > -4;
  };
  for (const sign of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = sign * (span / 2 + 6.4),
        z = 4 + 8 * i;
      box(wood, x, 1, z, 3.7, 1.94, 4);
      for (const k of [-1, 1]) box(brass, x, 2.7, z + k * 1.85, 0.1, 1.6, 0.1);
      for (let k = 0; k < 10; k++)
        box(
          k % 2 === 0 ? 0xe65a59 : 0xffce86,
          x,
          3.47,
          z + (k - 4.5) * 0.46,
          4,
          0.18,
          0.46,
          0,
          0,
          sign * 0.18,
        );
      box(led, x, 3.26, z, 3.8, 0.09, 4.3);
    }
  const stripe = neon(0xed487c);
  for (const sign of [-1, 1])
    for (let i = 0; i < 5; i++)
      box(stripe, sign * (9.2 + i * 0.96), 5.25, -2.14, 0.08, 7 + i * 0.5, 0.2);
  motions.push((t) =>
    stripe.color.setHSL(0.86 + 0.12 * Math.sin(t * 0.9), 0.96, 0.61),
  );
  beams(s, 6, span * 0.82, 10, -1.33, [0x63ddff, 0xff438a, 0xf2bdff]);
}
export function dance(s) {
  const {
    room: { span, depth },
    wall,
    box,
    brass,
    soft,
    led,
    frame,
  } = s;
  s.floor("wood", "#382729", span, depth);
  for (const [x, z, yaw, w] of [
    [0, -depth / 2, 0, span],
    [span / 2, 0, -pi / 2, depth],
    [0, depth / 2, pi, span],
    [-span / 2, 0, pi / 2, depth],
  ]) {
    wall(x, z, yaw, w, 6, 0x161421, () => {
      for (let i = -8; i <= 8; i++)
        box(0x282338, (i * w) / 18, 3, 0.04, 0.36, 5.72, 0.21);
      for (const i of [-1, 1])
        box(s.neon(0xdb6153), i * w * 0.4, 2.6, 0.16, 0.052, 4.3, 0.025);
    });
  }
  box(0x907269, 0, 0.045, -0.56, 12.45, 0.084, 11.9);
  box(0x513e46, 0, 0.092, -0.56, 12.22, 0.022, 11.69);
  for (let i = 0; i < 4; i++) s.pool((i - 1.5) * 2.86, -1, 6, 7, 0.12);
  for (const c of s.room.chairs)
    if (c.y) box(frame, c.x, 0.164, c.z, 1.18, 0.32, 1.31, 0, c.turn);
  beams(s, 6, 14, 5.7, -4.2, [0xf06987, 0xc692ff, 0xfcd197]);
}
function conference(s, y) {
  const { box, soft, room, brass, frame, led, sign, plant } = s;
  const w = room.span * 0.54,
    h = w * 0.4;
  const panel = sign(
    "D E S I G N     /     A S S E M B L Y",
    0,
    2.4 + h * 0.5,
    -5.55,
    w,
    h,
    "#e8f6f1",
    "#11383c",
  );
  s.motions.push((t) => panel.color.setScalar(0.9 + 0.1 * Math.sin(t * 0.8)));
  for (const k of [-1, 1]) {
    soft(0x88969e, k * 1.46, y + 0.45, -2.6, 2.58, 0.49, 1.21);
    soft(0x596872, k * 1.46, y + 1, -3.1, 2.58, 1.27, 0.27);
    for (const side of [-1, 1])
      soft(0x596872, k * 1.46 + side * 1.23, y + 0.72, -2.62, 0.24, 0.65, 1.22);
    plant(k * (w * 0.5 + 1.22), -3, 1.45, y);
  }
  box(brass, -w * 0.34, y + 0.8, -0.72, 1.05, 1.6, 0.65);
  box(frame, -w * 0.34, y + 1.62, -0.72, 1.4, 0.12, 0.86, -0.17);
  for (let i = 0; i < 13; i++) {
    const h = 0.36 + 1.27 * Math.sin(i * 12.9) ** 2;
    box(
      0xf4ead3,
      w * 0.32 + (i % 5) * 0.31,
      y + h / 2,
      -0.8 - Math.floor(i / 5) * 0.42,
      0.27,
      h,
      0.33,
    );
  }
  const strip = s.neon(0x8cfbea);
  for (let j = 0; j < 9; j++)
    box(strip, ((j - 4) * w) / 9, 1.82, -5.3, w / 10, 0.06, 0.03);
  s.motions.push((t) =>
    strip.color.setHSL(0.49 + 0.044 * Math.sin(t), 0.77, 0.66),
  );
}
function ballet(s, H) {
  const { box, room, art, brass, led, frame } = s;
  const w = room.span * 0.76;
  art(backdrop("lake"), 0, H * 0.48, -5.67, w, H * 0.86, 0, 0, true);
  const water = s.neon(0x5486bb);
  for (let i = 0; i < 92; i++) {
    const x = ((i * 5.63) % w) - w * 0.5;
    box(
      i % 6 === 1 ? led : water,
      x,
      1.4 + ((i * 0.092) % 1.38),
      -5.55,
      0.16 + (i % 9) * 0.095,
      0.014,
      0.02,
    );
  }
  s.motions.push((t) =>
    water.color.setHSL(
      0.56 + 0.025 * Math.sin(t),
      0.6,
      0.59 + 0.17 * Math.sin(t * 1.8),
    ),
  );
  for (const k of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = k * (w * 0.34 + i * 0.31),
        z = -4.9 + i * 0.61;
      s.cyl(0x90aec3, x, 3.2, z, 0.073, 5.1, 0, 0, k * 0.08);
      for (let j = 0; j < 7; j++)
        s.cyl(
          0xc7d3e7,
          x + 0.28 * Math.sin(j),
          3.37 + j * 0.33,
          z,
          0.029,
          1.97,
          0,
          0,
          Math.sin(j) * 1.1,
        );
    }
  }
  box(frame, 0, 0.12, 1.4, w, 0.27, 1.2);
  for (let i = -5; i <= 5; i++) {
    box(brass, i * 0.91, 0.43, 1.4, 0.045, 0.7, 0.04);
    box(0xf6ddaf, i * 0.91, 0.74, 1.4, 0.51, 0.32, 0.06, -0.47);
  }
  const light = s.spot(0, 4.8, -1.3, 0x77a7ff, 47, 13);
  s.motions.push((t) => (light.position.x = 2.8 * Math.sin(0.45 * t)));
}
export function hall(s) {
  const {
    room,
    wall,
    box,
    soft,
    brass,
    led,
    wood,
    frame,
    under,
    above,
    spot,
    shine,
  } = s;
  const { span, depth, type, chairs, pitch, spacing, rise, rows, side } = room;
  const winter = type === "winter",
    summit = type === "conference",
    opera = type === "opera";
  const H = Math.max(8.2, rows * rise + 4.6, span * 0.39),
    back = depth + 4.4,
    L = back + 6,
    mid = (back - 6) / 2;
  const panel = winter
    ? 0x39486a
    : summit
      ? 0x374446
      : opera
        ? 0x652737
        : 0x303453;
  const trim = winter ? 0xe6ddce : summit ? 0x967351 : 0xc0864c;
  s.floor(
    "wood",
    winter ? "#bcb0a3" : summit ? "#936743" : "#6c3926",
    span,
    L,
    mid,
  );
  for (const [x, z, a, w] of [
    [0, -6, 0, span],
    [span / 2, mid, -pi / 2, L],
    [0, back, pi, span],
    [-span / 2, mid, pi / 2, L],
  ]) {
    wall(x, z, a, w, H, panel, () => {
      const n = Math.ceil(w / 3.8),
        size = w / n;
      for (let i = 0; i < n; i++) {
        const dx = (i + 0.5) * size - w / 2;
        for (const sign of [-1, 1]) {
          box(
            trim,
            dx + sign * size * 0.46,
            H * 0.5,
            0.13,
            0.1,
            H - 0.52,
            0.23,
          );
          if (opera)
            box(
              brass,
              dx + sign * size * 0.42,
              H * 0.52,
              0.13,
              0.05,
              H * 0.7,
              0.17,
            );
        }
        if (winter && a !== 0)
          s.windowPane(dx, H * 0.62, 0.21, size * 0.76, H * 0.56, true);
        else {
          for (let k = -2; k <= 2; k++)
            box(wood, dx + k * 0.21, H * 0.56, 0.16, 0.09, H * 0.69, 0.16);
          box(brass, dx, H * 0.62, 0.27, 0.38, 1.75, 0.14);
          box(led, dx, H * 0.62, 0.39, 0.095, 1.49, 0.086);
          shine(dx, H * 0.62, 0.46, 3.9);
        }
        if (opera && a !== 0) {
          const h = H * 0.67;
          for (const y of [h, h + 1.08])
            box(brass, dx, y, 0.69, size, 0.12, 1.35);
          box(0x862039, dx, h + 0.36, 0.87, size - 0.11, 0.69, 1);
          for (let j = -4; j <= 4; j++)
            s.cyl(trim, dx + j * size * 0.1, h + 0.76, 1.29, 0.041, 0.63);
          s.ring(brass, dx, h + 0.38, 1.42, 0.24, 0);
        }
      }
    });
  }
  under(above, () => {
    box(panel, 0, H + 0.15, mid, span, 0.25, L);
    for (let i = -2; i <= 2; i++)
      box(led, i * span * 0.176, H - 0.04, mid, 0.045, 0.075, L - 0.3);
  });
  const carpet = summit ? 0x404446 : winter ? 0x36476a : 0x492433;
  for (const chair of chairs) {
    box(
      carpet,
      chair.x,
      chair.y * 0.5 - 0.03,
      chair.z,
      spacing + 0.012,
      chair.y + 0.06,
      pitch + 0.014,
    );
    box(
      trim,
      chair.x,
      chair.y - 0.02,
      chair.z - pitch / 2,
      spacing,
      0.04,
      0.04,
    );
  }
  if (side)
    for (const sign of [-1, 1])
      for (let j = 0; j < rows; j++) {
        const x = sign * ((room.width * 0.5 - side) * spacing + 0.675),
          z = 3.2 + j * pitch - ((x * x) / span) * (summit ? 0.29 : 0.15);
        box(
          carpet,
          x,
          (j * rise) / 2 - 0.035,
          z,
          1.38,
          j * rise + 0.07,
          pitch + 0.05,
        );
        box(led, x, j * rise + 0.015, z - 0.64, 1.22, 0.023, 0.042);
      }
  const y = 0.78;
  box(wood, 0, 0.37, -2.66, span - 0.6, 0.75, 6.44);
  box(led, 0, 0.66, 0.59, span - 0.74, 0.043, 0.032);
  box(
    winter ? 0x9a7b68 : summit ? 0x343c41 : 0x9b5b39,
    0,
    0.76,
    -2.66,
    span - 0.6,
    0.04,
    6.57,
  );
  if (!summit) {
    const velvet = winter ? 0x263e68 : opera ? 0x891632 : 0x343669;
    for (const k of [-1, 1]) {
      const g = s.group(k * (span * 0.5 - 1.4), 0, -3.89);
      s.under(g, () => {
        for (let i = 0; i < 17; i++)
          s.cyl(
            velvet,
            (i - 8) * 0.188,
            H / 2,
            0.11 * Math.cos(i * pi),
            0.19,
            H,
          );
        box(brass, 0, 1.12, 0.35, 3.33, 0.069, 0.07);
      });
      s.motions.push((t) => (g.rotation.y = 0.045 * Math.sin(0.71 * t) * k));
      s.chandelier(k * span * 0.304, H - 1.41, -0.93, 1.06);
    }
  }
  if (opera || winter) {
    orchestra(s, y, -2.25);
    s.chandelier(0, H - 1.31, -3.7, 1.36);
    if (winter) {
      const snow = new T.BufferGeometry(),
        positions = new Float32Array(600 * 3);
      for (let i = 0; i < 600; i++) {
        positions[3 * i] = Math.sin(i * 72) * span * 0.49;
        positions[3 * i + 1] = (i * 0.117) % H;
        positions[3 * i + 2] = -5.6 + Math.sin(i * 0.35) * 0.21;
      }
      snow.setAttribute("position", new T.BufferAttribute(positions, 3));
      s.scene.add(
        new T.Points(
          snow,
          new T.PointsMaterial({ size: 0.052, color: 0xfff6e4 }),
        ),
      );
      s.motions.push((t) => {
        for (let i = 0; i < 600; i++)
          positions[i * 3 + 1] =
            H - ((i * 0.117 + t * (0.37 + (i % 7) * 0.09)) % H);
        snow.attributes.position.needsUpdate = true;
      });
      for (let i = -4; i <= 4; i++) s.candle(i * 1.54, y, 0.27, 0.9);
    }
  } else if (summit) conference(s, y);
  else ballet(s, H);
  for (let i = -3; i <= 3; i++) s.pool(i * span * 0.122, -0.86, 5, 4, 0.793);
  spot(0, 5, -1, winter ? 0xb3ceff : 0xffd1a0, 30, 16);
}
