import * as T from "./vendor/three.module.js?v=fcb92434efdecefc";
export const yaw = Math.PI / 8;
export function worldDirection(x, z) {
  return {
    x: x * Math.cos(yaw) + z * Math.sin(yaw),
    z: z * Math.cos(yaw) - x * Math.sin(yaw),
  };
}
export function coastline(v) {
  const stage = v.game.coastStage || 0;
  if (v.fleet && !v.reducedMotion)
    for (const [i, boat] of v.fleet.entries()) {
      const phase = v.game.time * 1.35 + i * 2;
      boat.position.y = Math.sin(phase) * 0.07;
      boat.rotation.z = Math.sin(phase + 0.6) * 0.045;
    }
  if (v.game.state.floor || v.coastStage === stage) return;
  v.coastStage = stage;
  if (v.shore) v.disposeGroup(v.shore);
  v.fleet = [];
  const group = (v.shore = new T.Group());
  v.scene.add(group);
  const white = 0xfff6cf,
    red = 0xff594b,
    blue = 0x008eaa,
    gold = 0xffbc24;
  const box = (w, h, d, c, x, y, z) => v.box(w, h, d, c, x, y, z, group);
  const pole = (x, z, h) =>
    v.cyl(0.06, 0.08, h, white, x, h / 2 - 0.45, z, group);
  for (let i = 0; i < stage; i++) {
    const z = 12 - i * 4;
    pole(-12.4, z, 3.8);
    for (let j = 0; j < 4; j++)
      box(
        0.026,
        0.62 - j * 0.13,
        0.28,
        [red, blue, gold][i % 3],
        -12.4,
        3 - j * 0.04,
        z + 0.14 + j * 0.28,
      );
  }
  if (stage >= 1)
    for (const z of [6, 9, 14]) {
      pole(-15.4, z, 2.4);
      for (let j = 0; j < 8; j++) {
        const m = v.mesh(
          new T.ConeGeometry(
            1.2,
            0.64,
            1,
            1,
            true,
            (j * Math.PI) / 4,
            Math.PI / 4,
          ),
          j % 2 ? white : z === 9 ? blue : red,
          -15.4,
          1.9,
          z,
          group,
        );
        m.material.side = T.DoubleSide;
      }
      v.sphere(0.12, gold, -15.4, 2.26, z, group);
      v.round(0.72, 0.18, 2, white, -16.3, -0.17, z, group, 0.14);
    }
  if (stage >= 2)
    for (const z of [-6, -3, 3, 7, 13]) {
      v.round(0.86, 0.64, 2.25, blue, -12.86, 0, z, group, 0.18);
      for (let i = -1; i <= 1; i++) {
        v.sphere(0.45, 0x22a970, -12.86, 0.4, z + i * 0.61, group);
        v.sphere(0.21, i ? red : gold, -12.77, 0.8, z + i * 0.61, group);
      }
    }
  if (stage >= 3) {
    for (let i = 0; i < 18; i++)
      box(0.5, 0.2, 2.5, i % 2 ? 0xb87943 : 0xd59957, -15 - i * 0.52, -0.17, 1);
    for (const x of [-17, -20, -23])
      for (const z of [-0.25, 2.25])
        v.cyl(0.13, 0.16, 1.9, 0x8e573d, x, -0.3, z, group);
  }
  if (stage >= 4)
    for (const z of [-3, 5]) {
      const x = -20;
      const boat = new T.Group();
      boat.position.set(x, 0, z);
      group.add(boat);
      v.fleet.push(boat);
      v.round(1.5, 0.55, 3.3, white, 0, -0.81, 0, boat, 0.6);
      v.cyl(0.06, 0.08, 3.6, white, 0, 1.02, 0, boat);
      const sail = v.mesh(
        new T.ConeGeometry(1.1, 2.7, 3),
        z < 0 ? red : gold,
        0,
        1.26,
        0,
        boat,
      );
      sail.scale.x = 0.18;
    }
  if (stage >= 5) {
    for (let j = 0; j < 13; j++)
      box(2.4, 0.22, 0.52, 0xc28350, -23, -0.17, -0.55 - j * 0.54);
    for (const z of [-2, -5])
      v.round(1.4, 0.68, 2.7, blue, -25, -0.78, z, group, 0.5);
  }
  if (stage >= 6) {
    v.cyl(2.4, 2.9, 1.4, 0x64888c, -23, -0.65, -9, group);
    for (let j = 0; j < 5; j++)
      v.cyl(
        1.25 - (j + 1) * 0.12,
        1.25 - j * 0.12,
        1.1,
        j % 2 ? red : white,
        -23,
        0.58 + j * 1.1,
        -9,
        group,
      );
    v.cyl(1, 1, 0.3, blue, -23, 5.6, -9, group);
    v.cyl(0.65, 0.65, 1.2, gold, -23, 6.3, -9, group);
    v.cyl(0.08, 1.04, 0.9, red, -23, 7.3, -9, group);
  }
}
