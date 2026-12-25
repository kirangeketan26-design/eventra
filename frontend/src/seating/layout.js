// Physical numbers stay stable across capacity edits. The venue controls the printed label.
export const venues = {
  stadium: ["Wankhede Stadium", "Centre stage", 0x179c9b, 500],
  opera: ["Grand opera house", "Orchestra", 0xb22649],
  jazz: ["Late-night jazz club", "Quartet", 0x258986, 56, 4],
  ballet: ["Lakeside ballet theatre", "Ballet stage", 0x5266a5],
  festival: ["Waterfront festival", "Main stage", 0x168b87],
  courtyard: ["Haveli courtyard", "Fountain", 0xb54c35, 18, 6],
  gallery: ["Sculpture gallery", "Exhibition", 0xb58246],
  pottery: ["Ceramics studio", "Demonstration wheel", 0xad5032, 12],
  comedy: ["Comedy club", "Microphone", 0x9f3358, 48, 4],
  conference: ["Design forum", "Panel", 0x3a627f],
  winter: ["Winter concert hall", "Conductor", 0x35598f],
  dance: ["Black box studio", "Dance floor", 0x914467, 66],
  acoustic: ["Acoustic lounge", "Acoustic set", 0x2c8065, 32],
};
export function rowName(index) {
  let label = "";
  for (let n = index + 1; n; n = Math.floor((n - 1) / 26))
    label = String.fromCharCode(65 + ((n - 1) % 26)) + label;
  return label;
}
export function seatName(number, width) {
  return (
    rowName(Math.floor((number - 1) / width)) + (((number - 1) % width) + 1)
  );
}
export function placeName(n, width, type) {
  if (type === "stadium")
    return (
      blockName(Math.ceil(n / 500)) + " · " + seatName(((n - 1) % 500) + 1, 25)
    );
  const size = venues[type]?.[4];
  if (size)
    return (
      "Table " +
      (1 + Math.floor((n - 1) / size)) +
      " · " +
      (1 + ((n - 1) % size))
    );
  if (type === "pottery") return "Wheel " + n;
  if (type === "dance")
    return (
      ["West", "Centre", "East"][Math.floor(((n - 1) % 66) / 22)] +
      " " +
      (1 + ((n - 1) % 22)) +
      (n > 66 ? " · " + (1 + Math.floor((n - 1) / 66)) : "")
    );
  if (type === "acoustic") return "Lounge " + n;
  return seatName(n, width);
}
export function ticketSeats(order) {
  if (!order.seats?.length)
    return order.event.venue_template === "gallery" ? "General admission" : "—";
  return order.seats
    .map((n) => placeName(n, order.event.row_width, order.event.venue_template))
    .join(", ");
}
export function previewMap(type, capacity, width) {
  const count = Math.min(
    2147483647,
    Math.max(0, Math.trunc(Number(capacity) || 0)),
  );
  width =
    type === "stadium"
      ? 25
      : width ||
        [4, 6, 8, 12, 15, 20, 25][
          [12, 24, 64, 120, 180, 320, Infinity].findIndex((n) => count <= n)
        ];
  const size =
    type === "gallery" ? Math.max(1, count) : venues[type][3] || 20 * width;
  return {
    venue_template: type,
    width,
    first: 1,
    last: Math.min(size, count),
    capacity: count,
    booked: [],
    held: [],
    seats: [],
    section: 1,
    sections: Math.max(1, Math.ceil(count / size)),
  };
}

export function roomFor(event, map) {
  const type = map.venue_template || event.venue_template || "opera";
  const [title, landmark, accent, custom, tableSize] = venues[type];
  const width = map.width,
    count = Math.max(0, map.last - map.first + 1);
  const rows = Math.ceil(count / width),
    arena = type === "festival",
    gallery = type === "gallery";
  const side = width >= 12 ? Math.floor(width / 4) : 0,
    spacing = 1.08,
    pitch = 1.48;
  const rise =
    custom || gallery ? 0 : arena ? 0.45 : type === "conference" ? 0.2 : 0.3;
  const tables = [],
    chairs = [],
    views = [];
  let span = Math.max(12, width * spacing + (side ? 3 : 0) + 4.8),
    depth = pitch * rows,
    center = 1.5 + depth * 0.5;
  let stage = [0, 1.85, -2.6];
  const circular = (i, total, r, offset = 0) => [
    Math.sin(offset + (i * 2 * Math.PI) / total) * r,
    Math.cos(offset + (i * 2 * Math.PI) / total) * r,
  ];
  if ((custom && type !== "stadium") || gallery) {
    center = 0;
    [span, depth] = {
      pottery: [15, 14],
      jazz: [22, 20],
      comedy: [21, 17],
      courtyard: [20, 18],
      gallery: [19, 16],
      dance: [21, 19],
      acoustic: [18, 15],
    }[type];
    stage = [
      0,
      type === "dance" ? 0.95 : 1.38,
      { jazz: -7.6, comedy: -6.25, acoustic: -3.75 }[type] || 0,
    ];
  }
  if (type === "stadium") {
    const block = Math.floor((map.first - 1) / 500);
    const tier = block < 24 ? 1 : 0;
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / 25),
        col = i % 25;
      chairs.push({
        ...stadiumSeat(block, row, col),
        row,
        col,
        number: map.first + i,
        aim: [0, 5, 0],
      });
    }
    return {
      type,
      stadium: true,
      title,
      landmark,
      accent,
      stage: [0, 5, 0],
      width: 25,
      rows,
      chairs,
      block,
      tier,
      span: 350,
      depth: 304,
      center: 0,
      pitch: 1.43,
      rise: 0,
      side: 0,
      tables,
      views,
      custom: false,
    };
  }
  if (gallery) {
    for (const [name, x, z, aim] of [
      ["Entrance", 0, 6.3, [0, 1.7, 0]],
      ["Sculpture", -3, 2.6, [0, 2, 0]],
      ["West collection", -5, -1, [-9, 2.2, -2]],
      ["Light study", 0, -3.3, [0, 2.4, -7]],
      ["East collection", 5, 1, [9, 2.2, 0]],
      ["Curator lounge", 4, 4, [6, 1, 6]],
    ])
      views.push({ name, x, z, aim, y: 0 });
  }
  if (tableSize) {
    const pattern =
      type === "courtyard" ? [3] : type === "jazz" ? [4, 3, 4, 3] : [4, 4, 4];
    for (const [r, num] of pattern.entries())
      for (let col = 0; col < num; col++) {
        const [x, z] =
          type === "courtyard"
            ? circular(col, 3, 5.3, Math.PI)
            : [
                (col - (num - 1) / 2) * 4.35,
                (type === "jazz" ? -3.3 : -2.85) + r * 3.65,
              ];
        if (tables.length * tableSize < count)
          tables.push({ x, z, radius: type === "courtyard" ? 1.36 : 0.85 });
      }
  }
  for (let i = 0; i < count && !gallery; i++) {
    const col = i % width,
      row = Math.floor(i / width),
      number = i + map.first;
    const wing = col < side ? -1 : col >= width - side ? 1 : 0;
    let x = (col - (width - 1) * 0.5) * spacing + wing * 1.35;
    let z =
      3.2 +
      row * pitch -
      ((x * x) / span) * (arena ? 0.38 : type === "conference" ? 0.29 : 0.15);
    let y = row * rise,
      aim = stage,
      turn = Math.atan2(x, span * 0.95 + row * pitch),
      table;
    if (tableSize) {
      table = tables[Math.floor(i / tableSize)];
      const [dx, dz] = circular(
        i % tableSize,
        tableSize,
        table.radius + 0.59,
        Math.PI / tableSize,
      );
      x = table.x + dx;
      z = table.z + dz;
      turn = Math.atan2(dx, dz);
      if (type === "courtyard") aim = [table.x, 1.04, table.z];
    } else if (type === "pottery") {
      [x, z] = circular(i, 12, 4.85, Math.PI);
      turn = Math.atan2(x, z);
    } else if (type === "dance") {
      const bank = Math.floor(i / 22),
        level = Math.floor((i % 22) / 11),
        n = ((i % 11) - 5) * 1.18;
      x = bank === 1 ? n : (bank === 0 ? -1 : 1) * (7.1 + 1.35 * level);
      z = bank === 1 ? 6.7 + 1.35 * level : n - 0.6;
      y = 0.34 * level;
      turn = [-Math.PI / 2, 0, Math.PI / 2][bank];
    } else if (type === "acoustic") {
      const r = Math.floor(i / 16),
        a = ((i % 16) - 7.5) * 0.179;
      x = Math.sin(a) * (5.95 + 2.2 * r);
      z = -2.45 + Math.cos(a) * (6.15 + 2.2 * r);
      turn = a;
    }
    chairs.push({
      number,
      row,
      col,
      x,
      y,
      z,
      turn,
      aim,
      table,
      aisle: !!side && (col === side || col === width - side),
    });
  }
  return {
    type,
    title,
    landmark,
    custom: !!custom || gallery,
    tableSize,
    tables,
    views,
    gallery,
    stage,
    center,
    width,
    rows,
    chairs,
    span,
    depth,
    rise,
    pitch,
    side,
    spacing,
    arena,
    lounge: !!custom,
    accent,
  };
}

export function blockName(section) {
  return (
    (section <= 24 ? "Upper " : "Lower ") +
    String(1 + ((section - 1) % 24)).padStart(2, "0")
  );
}
// Walk the perimeter at a constant speed so the corner blocks have the same seat count.
export function perimeter(fraction, offset = 0) {
  const x = 62,
    z = 40,
    r = 45 + offset,
    arc = (Math.PI * r) / 2;
  const quarter = x + z + arc;
  let u = (((fraction % 1) + 1) % 1) * 4;
  const q = Math.floor(u);
  u = (u - q) * quarter;
  const a = q % 2 ? z : x,
    b = q % 2 ? x : z;
  let along = u,
    out = -(r + b),
    angle = 0;
  if (u > a) {
    angle = Math.min(Math.PI / 2, (u - a) / r);
    along = a + r * Math.sin(angle);
    out = -b - r * Math.cos(angle) + Math.max(0, u - a - arc);
  }
  const rot = (Math.PI * q) / 2;
  return {
    x: along * Math.cos(rot) - out * Math.sin(rot),
    z: along * Math.sin(rot) + out * Math.cos(rot),
    turn: Math.PI - angle - rot,
  };
}
export function tierHeight(upper, row) {
  return upper ? 21 + row * 0.93 : 1.9 + row * 0.625;
}
export function stadiumSeat(block, row, col) {
  const upper = block < 24;
  const f = (block + (col - 12) / 27) / 24;
  const offset = (upper ? 31 : 0) + row * 1.43;
  return {
    ...perimeter(f, offset),
    y: tierHeight(upper, row),
    scale: (408 + Math.PI * 2 * (45 + offset)) / 648,
  };
}

// Both the camera and the inspector measure from the same seated eye position.
export function eyePoint(chair) {
  const turn = chair.turn || 0;
  return [
    chair.x - 0.1 * Math.sin(turn),
    chair.y + 1.5,
    chair.z - 0.1 * Math.cos(turn),
  ];
}

export function sightline(room, number) {
  const chair = room.chairs[number - room.chairs[0]?.number];
  if (!chair || chair.number !== number) return null;
  const eye = eyePoint(chair);
  const [dx, dy, dz] = (chair.aim || room.stage).map((v, i) => v - eye[i]);
  const distance = Math.hypot(dx, dy, dz);
  const angle = (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI;
  return {
    distance,
    angle,
    target: room.type === "courtyard" ? "Table centre" : room.landmark,
  };
}

export function seatStatus(map, n) {
  if (map.booked.includes(n)) return "Booked";
  if (map.held.includes(n)) return "Held";
  if (map.seats.includes(n)) return "Selected";
  return "Available";
}
