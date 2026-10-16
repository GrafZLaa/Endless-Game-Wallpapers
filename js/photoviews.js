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
