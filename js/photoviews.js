// Viewpoints that reproduce surviving photographs of each historical scene, so the reconstruction can be
// compared with the record. Views are free-camera views in the focus ship's heading frame (+X port, +Z bow);
// `rel` places the pivot relative to another ship of the formation where the photographer stood elsewhere.
export const PHOTO_VIEWS = {
  may24: [
    { id: 'nh69722', name: 'NH 69722 · с кормы Prinz Eugen', photo: 'assets/reference/h69722.jpg',
      note: 'Снимок с Prinz Eugen: Bismarck примерно в 2,5 км за кормой открывает огонь. Небо затянуто, у горизонта светлее.',
      // camera on Prinz Eugen's quarterdeck ~12 m above the sea, looking aft and ~7 deg down onto her own
      // wake, Bismarck on the horizon line as in the print
      // from the starboard side of the quarterdeck (clear of the ensign staff), wake to the left
      view: (focus) => ({ pivot: [3, 0, (focus === 'eugen' ? 0 : 2500) - 220], yaw: Math.atan2(-10, 118), pitch: 0.101, dist: 119, fov: 36 }) },
    { id: 'nh69723', name: 'NH 69723 · всплески у Prinz Eugen', photo: 'assets/reference/h69723.jpg',
      note: 'Всплески 15-дюймовых снарядов Hood у Prinz Eugen в начале боя. Видны отдельные барашки — верх силы 3.',
      // from Prinz Eugen's upper deck towards the British on the port bow (they closed from the south-east)
      view: (focus) => ({ pivot: [900, 6, (focus === 'eugen' ? 0 : 2500) + 300], yaw: Math.atan2(-900, -300), pitch: 0.0074, dist: 949, fov: 40 }) },
  ],
  may27: [
    { id: 'dorsetshire', name: 'С Dorsetshire · KBismarck Photo 045', photo: 'assets/reference/photo045.jpg',
      note: 'Снимок с тяжёлого крейсера Dorsetshire: Bismarck на большой дистанции, море сплошь в барашках, кучевые облака с просветами.',
      view: () => ({ pivot: [0, 8, 0], yaw: -1.25, pitch: 0.0016, dist: 9000, fov: 7 }) },
  ],
  // The print from Dorsetshire captioned 10:36-10:38 (KBismarck photo 044): down by the stern, the bow lifted,
  // listing heavily. Its sharpest outline is the bow: lifted, the near deck edge running down into the sea some
  // 55 m abaft the stem. With her list to port that can only be her low (port) side - from starboard the near
  // edge is the high one, metres clear of the water - so the print is mirrored (the bow at the right). Port is
  // where Dorsetshire was at 10:36, firing her last torpedo from some 2,200-2,400 m (KBismarck). Set on the
  // cruiser's own station of the scene (bearing 250 deg, 2,380 m; the eye at her side, 8 m up), the model matches
  // the mirrored print in length (the hull and her smoke ~26% of the width: a ~23 deg lens), place and outline at
  // ~10:38 (list ~28 deg, down by the stern): the photograph is of the last minute before the roll.
  bismarckLast: [
    { id: 'dorsetshireSinking', name: 'С Dorsetshire · Bismarck оседает кормой', photo: 'assets/reference/dorsetshire-sinking.webp', mirrored: true,
      note: 'Снимок с Dorsetshire (KBismarck: 10:36–10:38), показан зеркально: на отпечатке нос справа. Острее всего на нём нос — приподнят, ближний край палубы уходит в воду в ~55 м от форштевня. При крене на левый борт так виден только левый, низкий борт; там Dorsetshire и был в 10:36, в 2,2–2,4 км. С этой точки модель совпадает с отпечатком по длине, месту в кадре и силуэту около 10:38 (крен ~28°, корма села, нос задран): вид ставит затопление на этот момент, «⟲» возвращает к 10:36. Тёмная масса за носом — корабль в дыму, дым стелется над водой.',
      at: 125,
      view: () => ({ pivot: [0, -32, 113], yaw: 1.571, pitch: 0.0186, dist: 2368, fov: 12.9 }) },
  ],
  yamato45: [
    { id: 'nh62581', name: 'NH 62581 · с самолёта Yorktown', photo: 'assets/reference/h62581.jpg',
      note: 'Снимок с самолёта авианосца Yorktown: Yamato маневрирует, длинный след держится на спокойной воде. Пожар на снимке — после первых попаданий, в сцене 12:20 его нет.',
      view: () => ({ pivot: [0, 0, -300], yaw: 2.6, pitch: 1.05, dist: 2600, fov: 32 }) },
    { id: 'nh62580', name: 'NH 62580 · вид сбоку с самолёта', photo: 'assets/reference/h62580.jpg',
      note: 'Yamato на ходу, вид с атакующего самолёта: гладкое море, дымка у горизонта. Крен на снимке — позднее, после торпед.',
      view: () => ({ pivot: [0, 0, 0], yaw: 2.2, pitch: 0.42, dist: 3200, fov: 30 }) },
  ],
};

export function photoViewsFor(scenario) { return PHOTO_VIEWS[scenario] ?? []; }
