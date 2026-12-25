import { pi, tau } from "./scenery";

export function piano(s, x, y, z, angle = 0) {
  const { group, under, soft, box, frame, brass, ball, cyl, shade } = s;
  under(group(x, y, z, angle), () => {
    shade(0, 0, 4.8, 4.2, y ? 0.014 : 0.02);
    for (const [a, b] of [
      [-0.94, 0.63],
      [0.94, 0.63],
      [-0.35, -0.97],
    ]) {
      cyl(0x191520, a, 0.49, b, 0.07, 0.94);
      ball(brass, a, 0.07, b, 0.086);
    }
    soft(0x14121a, 0, 1.07, 0.29, 2.36, 0.41, 1.28);
    ball(0x121017, -0.35, 1.07, -0.48, 0.82, 0.23, 0.84);
    box(brass, 0, 1.27, 0.26, 2.24, 0.045, 1.24);
    for (let i = 0; i < 32; i++) {
      const a = (i - 15.5) * 0.067;
      box(0xfff4da, a, 1.04, 1, 0.064, 0.068, 0.34);
      if (i % 7 !== 2 && i % 7 !== 6)
        box(0x100e13, a + 0.032, 1.102, 0.95, 0.046, 0.08, 0.21);
    }
    soft(frame, -0.08, 1.75, -0.09, 2.37, 0.085, 1.97, 0.0, 0, 0.4);
    cyl(brass, 0.69, 1.76, 0.55, 0.017, 1.03);
    soft(0x31212a, 0, 0.63, 1.68, 1.06, 0.14, 0.53);
    for (const sign of [-1, 1])
      box(frame, sign * 0.4, 0.32, 1.68, 0.08, 0.63, 0.36);
  });
}
export function microphone(s, x, y, z) {
  const { cyl, frame, brass, ball } = s;
  cyl(frame, x, y + 0.034, z, 0.28, 0.07);
  cyl(brass, x, y + 0.86, z, 0.026, 1.7);
  cyl(frame, x, y + 1.7, z, 0.055, 0.33, 1.1);
  ball(0xacaca9, x, y + 1.78, z + 0.16, 0.09);
}
export function guitar(s, x, y, z, angle) {
  const { group, under, ball, box, cyl, brass, ring } = s;
  under(group(x, y, z, angle), () => {
    ball(0xbf692c, 0, 0.44, 0, 0.44, 0.45, 0.14);
    ball(0xc98441, 0, 0.96, 0, 0.32, 0.34, 0.13);
    ball(0x1c1213, 0, 0.87, 0.13, 0.13, 0.13, 0.026);
    ring(brass, 0, 0.87, 0.155, 0.143, 0);
    box(0x3f261e, 0, 1.62, 0, 0.145, 1.26, 0.12);
    box(0x914225, 0, 2.32, 0, 0.21, 0.34, 0.1);
    box(0x392120, 0, 0.5, 0.146, 0.32, 0.068, 0.04);
    for (let i = -2; i <= 2; i++)
      cyl(brass, i * 0.024, 1.37, 0.163, 0.004, 1.74);
    for (let n = 0; n < 13; n++)
      box(brass, 0, 1.15 + n * 0.079, 0.067, 0.15, 0.013, 0.014);
  });
}
export function band(s, y, z, acoustic = false) {
  const { cyl, ball, brass, frame, ring, box } = s;
  if (acoustic) {
    for (const sign of [-1, 1]) guitar(s, sign * 1.68, y, z, sign * -0.29);
  } else {
    piano(s, -3.45, y, z, -0.4);
    // The brass bell and return bend sit on a stand beside the microphone.
    cyl(brass, -0.64, y + 1.03, z, 0.074, 1.15, 0, 0, 0.12);
    ring(brass, -0.48, y + 0.57, z, 0.18, 0);
    cyl(brass, -0.31, y + 0.8, z, 0.1, 0.44);
    s.vessel(-0.31, y + 0.98, z, 0.15, 0.17, brass, 1);
    for (let i = 0; i < 8; i++)
      ball(0xffe9b2, -0.58 - i * 0.01, y + 0.73 + i * 0.1, z + 0.08, 0.03);
  }
  microphone(s, 0, y, z + 0.37);
  for (const x of [-1, 1]) {
    cyl(frame, x, y + 0.77, z - 0.12, 0.4, 0.16);
    for (let i = 0; i < 4; i++)
      cyl(
        brass,
        x + 0.27 * Math.cos((i * pi) / 2),
        y + 0.37,
        z - 0.12 + 0.27 * Math.sin((i * pi) / 2),
        0.027,
        0.74,
      );
  }
  const dx = acoustic ? 0 : 3.2,
    dz = acoustic ? z - 1.25 : z;
  cyl(0x643133, dx, y + 0.59, dz, 0.56, 0.8, pi / 2);
  cyl(0xe9dfca, dx, y + 0.59, dz + 0.41, 0.52, 0.04, pi / 2);
  for (const sign of [-1, 1]) {
    const a = dx + sign * 0.81;
    cyl(brass, a, y + 0.87, dz, 0.02, 1.74);
    cyl(brass, a, y + 1.73, dz, 0.48, 0.043, 0, 0, sign * 0.13);
    cyl(0x862f26, dx + sign * 0.32, y + 1.24, dz, 0.27, 0.37, 0.23);
    cyl(0xe6dbc9, dx + sign * 0.32, y + 1.43, dz, 0.28, 0.03, 0.23);
  }
}
export function orchestra(s, y, z) {
  const { room, box, cyl, frame, brass, ball, shade } = s;
  const R = Math.min(5.1, room.span * 0.28);
  piano(s, -R * 0.46, y, z + 0.3, -0.36);
  for (let j = 0; j < 2; j++) {
    const n = j ? 10 : 7;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1)) * pi,
        x = (R + j * 1.12) * Math.cos(a),
        b = z + 0.6 - (1.95 + j * 1.4) * Math.sin(a);
      if (!j && x < 0.25 && x > -3) continue;
      shade(x, b, 1.86, 1.5, y + 0.02);
      cyl(frame, x, y + 0.35, b, 0.056, 0.7);
      box(frame, x, y + 0.71, b, 0.67, 0.12, 0.58);
      box(frame, x, y + 1.08, b - 0.26, 0.67, 0.76, 0.09);
      cyl(brass, x, y + 0.62, b + 0.62, 0.018, 1.24);
      box(0x332326, x, y + 1.23, b + 0.62, 0.61, 0.43, 0.04, -0.28);
      box(0xe2d4b7, x, y + 1.25, b + 0.65, 0.53, 0.32, 0.02, -0.28);
      if (i % 3 === 1) {
        ball(0x9b4521, x + 0.42, y + 0.55, b, 0.24, 0.35, 0.14);
        ball(0xcb7834, x + 0.42, y + 0.99, b, 0.19, 0.24, 0.11);
        box(frame, x + 0.42, y + 1.4, b, 0.067, 0.94, 0.08);
      }
    }
  }
  cyl(0x2e1920, 0, y + 0.13, z + 2, 0.74, 0.26);
  cyl(brass, 0, y + 0.86, z + 2, 0.034, 1.48);
  box(frame, 0, y + 1.6, z + 2, 0.78, 0.46, 0.057, -0.43);
}
