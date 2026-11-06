// The sinking itself, played on from the held moment of a final scene. Bismarck, 27 May 1941:
//   10:30  about 15° to port (Statz, who jumped from the amidships 15 cm turret); the scene's 10:36 is 20°
//   10:35  "a large list to port" (Dorsetshire); the port 15 cm turrets almost under, water on the upper deck
//   10:36  Dorsetshire's last torpedo into the port side amidships, fired from some 2,400 m (2,600 yd) on the port
//          side after she had come round the bow from the starboard side, where her two of 10:20 had gone in
//          (KBismarck; the INRO chart ends her track at about 10:15 to the east, before she came round). The play
//          begins at the approximate launch time 10:36: the converted 21-inch Mk VII makes 35 kn, about two minutes
//          over that range, its track of bubbles some 30 m behind it.
//   10:39  she "rolled completely over" to port (DiGiulian; INRO "Bismarck", Garzke, Dulin, Jurens): the four
//          38 cm gunhouses, held in their barbettes by their own weight, fell out as she went over; the funnel
//          is missing on the wreck. The exact time the funnel and stern detached is unknown.
//   10:40  floating keel up for a short while, she went down by the stern in this selected later chronology.
//          Other primary reports give earlier times; no original Dorsetshire log is reproduced here.
// Accounts describe hundreds of men in the water; the exact 10:36 count and distribution are unknown.
// The rate of each phase between these times, the angles at which the turrets dropped and the plunge's attitude
// are reconstructions; under water she righted herself on the way down (she lies upright, Ballard 1989).
import * as T from 'three';
import { prepareTear, releaseTear, updateTear, disposeTear } from './blast-tear.js';
import { splitWreckPlane } from './wreck-cut.js';

import { SCHARNHORST_SINKING } from './scharnhorst-data.js';
const D = Math.PI / 180;

export const SINKINGS = {
  // The endpoint and stern-first sinking are documented in Takao's TROM. The motion
  // before 18:38 is INFERRED. No evidence for capsize or magazine detonation is claimed.
  takao:{clock:[18,30,0],date:'29 октября 1946',reset:'⟲ С 18:30',start:0,approximateClock:true,
    hint:'29 октября 1946: открыты кингстоны, HMS Newfoundland обстреливает крейсер. По TROM Combined Fleet «Такао» ушёл кормой в 18:38 в точке 03°05′05″ с. ш. 100°41′ в. д. Начало показа в 18:30, промежуточные углы и осадка, курс, погода и места снарядных пробоин условны. Точная конфигурация корпуса и вооружения в 1946 году не восстановлена. Останки на дне не моделируются без данных обследования.',
    keys:[[0,null,null,null],[120,2,1.5,2],[240,3,3,3.8],[330,4,6,6.5],[390,5,10,12],[435,6,16,25],[465,6,21,48],[480,6,24,110],[500,6,24,180]],
    turrets:{},gone:480,end:500,
    phases:[[0,'Кингстоны открыты · экипаж снят · около 18:30 — условное начало'],[240,'Корма оседает · темп затопления и крен условны'],[390,'Погружается кормой · промежуточная поза условна'],[480,'18:38 по TROM · затонул кормой · Малаккский пролив']],
  },
  scharnhorst:SCHARNHORST_SINKING,
  // HYPOTHESES: the unbuilt designs (env.js satsumaLast, hannoverLast). Their own ends, reasoned from their size and
  // armour and the weapons that met them; no ship's record behind any figure.
  // A-150, 8 April 1945, from 02:40 JST: nine torpedoes of TF 54's destroyers, seven to starboard, two of them forward:
  // down by the bow, the list to starboard growing as the flooding outruns the counterflooding; she rolls over to
  // starboard and goes down bow first. Her 46 cm belt and armoured deck keep the shells out of the magazines: no
  // explosion. Rate of the roll and the plunge: a reconstruction.
  satsuma: {
    clock: [2, 40, 0], date: '8 апреля 1945', reset: '⟲ С 02:40', start: 0,
    hint: 'Гипотеза: A-150 никогда не строился. Ночной бой северо-западнее Окинавы: снаряды линкоров Дейо не пробили 46-см пояс, но разбили надстройки; девять торпед эсминцев, семь в правый борт. С 02:40 крен на правый борт растёт, нос оседает; около 02:51 корабль опрокидывается на правый борт и уходит носом. Погреба не взрываются. Время и углы — реконструкция.',
    // [s after 02:40:00, list (deg, + to port: here negative, to starboard), trim by the stern (deg: negative, down by the bow), immersion (m)]
    keys: [
      [0, null, null, null], [150, -18, -1.8, 2.9], [300, -24, -2.4, 3.4], [420, -32, -3.2, 4.1], [500, -44, -4.2, 5],
      [550, -62, -5.5, 6.2], [585, -90, -7, 7.4], [610, -122, -9.5, 8.8], [635, -150, -13, 11.5], [660, -166, -19, 18],
      [690, -171, -27, 38], [720, -172, -35, 85], [760, -170, -40, 210], [830, -167, -41, 480],
    ],
    turrets: {},
    gone: 720, end: 800,
    phases: [
      [0, 'Без хода · крен на правый борт ~14° · нос осел · вспышки орудий Дейо за горизонтом, осветительные снаряды над кораблём'],
      [300, 'Около 02:45 · крен около 24° · вода у правого борта бака'],
      [500, 'Крен быстро растёт · люди уходят к высокому левому борту'],
      [585, 'Около 02:50 · опрокидывается на правый борт'],
      [660, 'Вверх килем · уходит носом, корма поднимается'],
      [720, 'Около 02:52 · скрылся под водой · северо-западнее Окинавы, ~1 600 м'],
    ],
  },
  // H-44, 12 April 1945, from 06:40 (UTC+2): eight torpedoes into the port side, three aft. Listing to port and down by
  // the stern; at 104 m of water the 345 m hull cannot sink level: her stern strikes the bottom while her bow still
  // stands out of the sea (as Britannic's bow struck at 120 m), she hangs so for a minute, the hull girder fails abaft
  // the after superstructure, and she rolls over to port and goes down. No magazine explosion. A reconstruction.
  hannover: {
    clock: [6, 40, 0], date: '12 апреля 1945', reset: '⟲ С 06:40', start: 0,
    hint: 'Гипотеза: H-44 никогда не был построен. Гданьский залив у Хеля: ночью — торпеды подлодки в корму, на рассвете — торпедоносцы A-20 и штурмовики Ил-2; все торпеды в левый борт. С 06:40 крен на левый борт и дифферент на корму растут. Глубина здесь 104 м, а корпус длиной 345 м: корма ударяется о дно, пока нос ещё над водой, корпус ломается за кормовой надстройкой, корабль переворачивается на левый борт и уходит. Время и углы — реконструкция.',
    // [s after 06:40:00, list (deg, + to port), trim by the stern (deg), immersion (m)]
    keys: [
      [0, null, null, null], [180, 16, 1.6, 3.2], [360, 21, 2.4, 4.2], [480, 28, 3.6, 5.8], [560, 35, 6, 8.5],
      [620, 41, 10, 14], [660, 46, 16, 24], [700, 50, 21, 38], [760, 54, 22, 41], [800, 70, 21, 45],
      [830, 105, 17, 52], [855, 140, 12, 62], [880, 166, 7, 76], [920, 176, 3, 96],
    ],
    turrets: {},
    gone: 900, end: 940,
    phases: [
      [0, 'Без хода · крен на левый борт ~12° · дифферент на корму · пожары на зенитных площадках · Prinz Eugen у берега'],
      [360, 'Около 06:46 · крен около 21° · корма оседает'],
      [560, 'Корма быстро уходит под воду'],
      [700, 'Около 06:52 · корма ударилась о дно на 104 м; нос стоит над водой'],
      [800, 'Корпус ломается за кормовой надстройкой · корабль валится на левый борт'],
      [880, 'Вверх килем · нос уходит'],
      [900, 'Около 06:55 · скрылся под водой · Гданьский залив'],
    ],
  },
  // Taihō, 19 June 1944 (JST): dead in the water since the 14:32 vapour explosion, burning from the island forward,
  // listing to port and settling. 16:28 a second explosion "tore" her (WarHistory) / "broke her hull" (Naval
  // Encyclopedia) and she went down: "stern first" (Wikipedia, WarHistory), "upright leaning to port" (Pacific
  // Wrecks), levelling "on a semi-even keel" by Japanese records and survivors (Naval Encyclopedia). Hence a near
  // level plunge, the stern a little first (up to ~8 deg), leaning to port. Where the second explosion was and how
  // fast she went are not recorded: aft and some two minutes are reconstructions. Some 1,650 of 2,150 lost by
  // Wikipedia; 28 officers and 632 men by Japanese records (Naval Encyclopedia); Pacific Wrecks about a third.
  // Shinano, 29 November 1944 (combinedfleet TROM; Wikipedia after Enright & Ryan; Hamakaze's report): 10:25 a list
  // of 35 degrees to starboard; "1057 SHINANO, with many officers and men still aboard scrambling to escape, rolled
  // over to starboard completely bottom up. After a few minutes of the huge upturned hull see-sawing in the sea, the
  // bow rose and SHINANO 'rushed under' stern first" ("At 1057 she assumed a terrific list, turned over and sank").
  // The water poured in through the open No.2 lift well and an exhaust vent as she went over, drawing men in.
  // The list is negative here: to starboard. Its growth from ~40 deg at 10:50, the speed of the roll and the plunge
  // are reconstructions between those statements.
  // Roma, 9 September 1943, from 16:04 (UTC+2): two minutes after the second Fritz X, No.2 turret gone over the side,
  // burning forward; "the battleship began to go down by the bow while listing more and more to starboard. The ship
  // quickly capsized and broke in two" (Wikipedia, after Bagnasco & de Toro), ~16:12 as usually given. The rate of the
  // roll, the attitude of the plunge and the moment of the break are a reconstruction; the break is drawn without a
  // new blast (silent).
  roma: {
    clock: [16, 4, 0], date: '9 сентября 1943', reset: '⟲ С 16:04', start: 0,
    hint: 'С 16:04 «Рома» теряет ход: около 16:02 вторая управляемая бомба Fritz X попала в носовую часть, через секунды башню № 2 выбросило за борт, носовая надстройка разрушена, нос горит. Оседая носом и кренясь всё больше на правый борт, корабль быстро опрокидывается, переламывается и около 16:12 тонет. Погибли 1 393 человека из 2 021 (по пересчёту Маттезини), среди них адмирал Бергамини. По Wikipedia (Bagnasco & de Toro); темп крена — реконструкция.',
    // [s after 16:04:00, list (deg, + to port: here negative, to starboard), trim by the stern (deg: negative, down by the bow), immersion (m)]
    keys: [
      [0, null, null, null], [90, -11, -1.4, 3], [180, -16, -2, 3.4], [270, -24, -2.8, 4.1], [340, -37, -3.6, 5.1],
      [385, -60, -4.4, 6.4], [412, -92, -5.4, 7.7], [432, -124, -7, 9.2], [448, -148, -9.5, 11.4], [462, -162, -15, 22],
      [476, -168, -23, 48], [500, -170, -30, 120], [560, -168, -33, 360],
    ],
    turrets: {},
    explosions: [{ t: 444, at: [0, -2, 30], scale: .2, break: true, silent: true }],
    break: { z: 37, gone: 22 },
    gone: 480, end: 560,
    phases: [
      [0, 'Ход потерян · нос горит, башни № 2 нет · крен на правый борт ~7°, нос оседает'],
      [180, 'Около 16:07 · крен около 16° · вода у правого борта бака'],
      [340, 'Крен быстро растёт · корабль ложится на правый борт'],
      [412, 'Опрокидывается'],
      [444, 'Корпус переломился в носовой части'],
      [480, 'Около 16:12 · скрылся под водой · глубина около 1 000 м'],
    ],
  },
  // Zara, 29 March 1941, from 02:27 (UTC+2): stopped and burning since the battleships' gunfire of ~22:30. "The
  // demolition charges exploded in the magazines at 02:30, and within ten minutes, the ship capsized and sank"
  // (Wikipedia). Which magazines, the side she went over to and the rate of the roll are a reconstruction.
  zara: {
    clock: [2, 27, 0], date: '29 марта 1941', reset: '⟲ С 02:27', start: 0,
    hint: 'С 02:27 «Зара» горит без хода: около 22:30 линкоры «Уорспайт» и «Вэлиант», найдя её радаром, осветили её прожекторами и расстреляли с 3–4 км. Около 02:00 командир приказал затопить корабль; «Джервис» выпустил по нему три торпеды. В 02:30 взрываются подрывные заряды в погребах; через десять минут крейсер опрокидывается и тонет. Погибли около 783 человек из 841, среди них адмирал Каттанео. По Wikipedia; какие погреба и на какой борт он лёг — реконструкция.',
    // [s after 02:27:00, list (deg, + to port: here negative, to starboard), trim by the stern (deg: negative, down by the bow), immersion (m)]
    keys: [
      [0, null, null, null], [150, -8, -.4, 2.5], [240, -13, -1.1, 3.2], [420, -27, -2.1, 4.3], [560, -52, -2.9, 5.9],
      [640, -92, -3.8, 7.8], [690, -132, -5.5, 10.2], [730, -158, -11, 19], [760, -167, -19, 44], [780, -170, -25, 78],
      [840, -168, -30, 250],
    ],
    turrets: {},
    explosions: [{ t: 180, at: [0, -1, 34], scale: .55 }],
    gone: 780, end: 840,
    phases: [
      [0, 'Горит без хода после расстрела в 22:30 · экипаж оставляет корабль'],
      [180, '02:30 · взрываются подрывные заряды в погребах'],
      [420, 'Крен на правый борт быстро растёт'],
      [640, 'Опрокидывается'],
      [780, 'Около 02:40 · скрылся под водой'],
    ],
  },
  // Pola, 29 March 1941, from 03:59 (UTC+2): abandoned, her seacocks open; Nubian's torpedo, her magazines explode, she
  // sinks at 04:03 (Wikipedia). The moment of the hit, which magazines and how she went down are a reconstruction.
  pola: {
    clock: [3, 59, 0], date: '29 марта 1941', reset: '⟲ С 03:59', start: 0,
    hint: 'С 03:59 «Пола» стоит без хода: торпеда «Суордфиша» с «Формидебла» остановила её ещё вечером, командир приказал открыть кингстоны, «Джервис» снял 22 офицера и 236 матросов. Теперь «Нубиэн» торпедирует её, пока «Джервис» освещает крейсер; погреба взрываются, и в 04:03 он тонет. С кораблём погибли 328 человек. По Wikipedia; как именно он затонул — реконструкция.',
    keys: [
      [0, null, null, null], [60, -4.5, -.2, 3.3], [100, -10, -1, 4.5], [140, -24, -2, 6.4], [180, -52, -3.8, 8.8],
      [210, -92, -6.5, 12.5], [230, -128, -11, 21], [243, -148, -17, 40], [260, -158, -24, 90], [320, -160, -30, 250],
    ],
    turrets: {},
    explosions: [{ t: 62, at: [0, -1, 34], scale: .7 }],
    gone: 243, end: 320,
    phases: [
      [0, 'Без хода, кингстоны открыты · экипаж снят · «Джервис» освещает крейсер'],
      [60, 'Торпеда «Нубиэна» · взрываются погреба'],
      [140, 'Крен на правый борт быстро растёт'],
      [210, 'Опрокидывается'],
      [243, '04:03 · скрылся под водой'],
    ],
  },
  // Admiral Graf Spee, 17 December 1939, from 20:52: scuttled in 11 m of water. At 20:55 her charges and her own
  // munitions blow up (Wikipedia); she settles on the bottom on an even keel, her upper works above the water, and
  // burns. Which compartments went first and how far she settled are a reconstruction.
  grafspee: {
    clock: [20, 52, 0], date: '17 декабря 1939', reset: '⟲ С 20:52', start: 0,
    hint: 'С 20:52 «Адмирал граф Шпее» стоит на внешнем рейде Монтевидео: экипаж снят аргентинским буксиром, заряды заложены, с берега смотрят около 20 000 человек. В 20:55 заряды и боеприпасы взрываются, выбрасывая столбы пламени; корабль садится на грунт на глубине около 11 м и горит ещё двое суток. Погибших не было; через три дня командир Лангсдорф застрелился в Буэнос-Айресе. По Wikipedia; порядок взрывов — реконструкция.',
    keys: [
      [0, null, null, null], [180, 0, 0, 0], [200, .8, -.2, 1.2], [260, 1.6, -.5, 2.6], [360, 2.2, -.8, 3.4],
      [480, 2.6, -1, 3.8], [900, 2.8, -1, 3.9],
    ],
    turrets: {},
    explosions: [{ t: 180, at: [0, 0, -40], scale: .7 }, { t: 183, at: [0, 0, 44], scale: .55 }, { t: 189, at: [0, 2, -6], scale: .4 }],
    gone: 1e9, end: 900,
    phases: [
      [0, 'Экипаж снят · корабль стоит на рейде · с берега смотрят около 20 000 человек'],
      [180, '20:55 · взрываются заряды и боеприпасы'],
      [260, 'Садится на грунт на ровном киле · горит'],
      [480, 'Надстройки над водой · пожар продлится двое суток'],
    ],
  },
  // Shokaku, 19 June 1944, from 12:05 JST: burning since Cavalla's torpedoes of 11:22. 12:10, a bomb in the hangar
  // ignites the fuel vapour; she sinks quickly, bow first (Wikipedia). Rate of the plunge: a reconstruction.
  shokaku: {
    clock: [12, 5, 0], date: '19 июня 1944', reset: '⟲ С 12:05', start: 0,
    hint: 'С 12:05 «Сёкаку» горит без хода: в 11:22, во время заправки и вооружения самолётов, в него попали три (возможно, четыре) торпеды подлодки «Кавалла». Пары бензина из пробитых цистерн расходятся по кораблю. В 12:10 взрывается авиабомба и поджигает пары; принимая воду носом, авианосец быстро уходит носом вперёд. Погибли 1 272 человека; «Яхаги», «Ураказэ», «Вакацуки» и «Хацудзуки» спасли капитана Мацубару и 570 человек. По Wikipedia; темп погружения — реконструкция.',
    keys: [
      [0, null, null, null], [150, -6, -1.2, 2.9], [300, -7, -1.6, 3.3], [330, -9, -4, 4.8], [370, -12, -9, 7.6],
      [410, -15, -18, 13], [440, -17, -30, 24], [465, -18, -42, 44], [480, -18, -50, 70], [540, -16, -55, 220],
    ],
    turrets: {},
    explosions: [{ t: 300, at: [0, 8, 30], scale: .8 }],
    gone: 480, end: 560,
    phases: [
      [0, 'Без хода · пожар в ангарах после торпед «Кавалла» · пары бензина'],
      [300, '12:10 · взрыв авиабомбы поджигает пары бензина'],
      [370, 'Нос быстро уходит под воду'],
      [480, 'Скрылся под водой носом вперёд · 11°40′ с. ш. 137°40′ в. д.'],
    ],
  },
  // Hiryu, 5 June 1942, from 09:02 (Midway time): abandoned, burnt out forward, torpedoed by Makigumo near the bow at
  // 05:10; she sank at ~09:12 (Wikipedia). How she went down is not recorded: drawn by the bow, where the torpedo hit.
  hiryu: {
    clock: [9, 2, 0], date: '5 июня 1942', reset: '⟲ С 09:02', start: 0,
    hint: 'С 09:02 «Хирю» дрейфует, выгоревший с вечера 4 июня: четыре бомбы пикировщиков — три в носовую часть полётной палубы, одна в передний подъёмник, который выбросило к острову. Ночью — пожары и взрывы, в 03:15 приказ оставить корабль, в 05:10 эсминец «Макигумо» торпедировал его. Около 09:00 запертые внизу механики уходят на катере (до него добрались 39 человек), около 09:12 корабль тонет. Погибли 389 человек, с кораблём остались адмирал Ямагути и капитан Каку. По Wikipedia и Parshall & Tully; как он тонул, неизвестно — реконструкция.',
    keys: [
      [0, null, null, null], [200, 1.5, -1.1, 2.8], [400, 2.5, -2.2, 4.3], [500, 3.5, -4, 6.2], [560, 4.5, -9, 10.5],
      [590, 5, -18, 21], [610, 5, -26, 38], [670, 5, -32, 160],
    ],
    turrets: {},
    gone: 610, end: 680,
    phases: [
      [0, 'Дрейфует, выгоревший · торпеда «Макигумо» у носа в 05:10'],
      [200, 'Механики отходят на катере'],
      [500, 'Нос быстро оседает'],
      [610, 'Около 09:12 · скрылся под водой'],
    ],
  },
  // Fuso, 25 October 1944, from 03:38: flooding since the destroyers' torpedoes of 03:09, listing to starboard; she
  // capsizes "within forty minutes" of the hit (Tully 2009, after the survivors) and goes down; Petrel found her upside
  // down. The rate of the roll is a reconstruction; the old account (blown in two at 03:38) is not drawn.
  fuso: {
    clock: [3, 38, 0], date: '25 октября 1944', reset: '⟲ С 03:38', start: 0,
    hint: 'С 03:38 «Фусо» вне строя: в 03:09 одна или две торпеды, вероятно эсминца «Мелвин», попали в правый борт в средней части. Корабль кренится на правый борт, вокруг горит вытекшая нефть; «Ямаширо» уходит на север, к линии Олдендорфа. По старой версии взрыв погребов в 03:38 разломил его надвое; по выжившим и Э. Талли (2009) он опрокинулся примерно через сорок минут затопления — так и показано. Из примерно 1 620 человек в Японию вернулись десять. Найден в 2017 г. вверх днищем на 185 м. По Wikipedia; темп крена — реконструкция.',
    keys: [
      [0, null, null, null], [200, -24, -.6, 4.2], [400, -34, -.9, 5.1], [520, -52, -1.4, 6.4], [600, -90, -2.2, 8.4],
      [650, -132, -3.5, 11.5], [690, -162, -7, 19], [720, -172, -13, 42], [780, -172, -18, 180],
    ],
    turrets: {},
    gone: 720, end: 800,
    phases: [
      [0, 'Вне строя после торпед 03:09 · крен на правый борт ~18° · вокруг горит нефть'],
      [400, 'Крен растёт · вода у правого борта палубы'],
      [600, 'Опрокидывается'],
      [720, 'Около 03:50 · скрылся под водой'],
    ],
  },
  // Kongo, 21 November 1944, from 05:18 JST: power lost, listing heavily to port; 05:24 the forward magazine explodes
  // and the broken ship sinks quickly (Wikipedia). Where she broke and the attitude of the plunge are a reconstruction.
  kongo: {
    clock: [5, 18, 0], date: '21 ноября 1944', reset: '⟲ С 05:18', start: 0,
    hint: 'С 05:18 «Конго» без хода: около 02:46 две торпеды подлодки «Силайон II» попали в левый борт, затопив два котельных отделения; корабль ещё шёл 16, потом 11 уз с «Хамакадзэ» и «Исокадзэ», но крен рос до 45°. В 05:18 он обесточен, отдан приказ оставить корабль. В 05:24 взрывается носовой погреб главного калибра, разломанный корабль быстро тонет. Погибли более 1 200 человек; останки не найдены. По Wikipedia; где он разломился и как тонул — реконструкция.',
    keys: [
      [0, null, null, null], [120, 44, -.6, 3.9], [240, 50, -1, 4.8], [330, 57, -1.5, 6], [380, 66, -3, 7.8],
      [420, 84, -6, 10.6], [460, 108, -10, 15.5], [500, 128, -16, 29], [540, 138, -22, 68], [620, 140, -25, 250],
    ],
    turrets: {},
    explosions: [{ t: 360, at: [0, -1, 52], scale: 1, break: true }],
    break: { z: 38, gone: 30 },
    gone: 540, end: 620,
    phases: [
      [0, '05:18 · обесточен, крен на левый борт ~40° · приказ оставить корабль'],
      [240, 'Крен ~50° · люди уходят по высокому правому борту'],
      [360, '05:24 · взрыв носового погреба главного калибра · корпус разломился'],
      [460, 'Опрокидывается'],
      [540, 'Скрылся под водой · 26°09′ с. ш. 121°23′ в. д.'],
    ],
  },
  // Shimakaze, 11 November 1944: burning and adrift for hours, she blows up and sinks (Wikipedia). The blast, the break
  // amidships and the speed of the end are a reconstruction.
  shimakaze: {
    clock: [16, 30, 0], date: '11 ноября 1944', reset: '⟲ С 16:30 (условно)', start: 0,
    hint: '«Симакадзэ», флагман 2-й эскадры эсминцев при конвое TA № 3, был выведен из строя обстрелом и близкими разрывами в самом начале налёта самолётов TF 38 на бухту Ормок. Несколько часов он дрейфует и горит, затем взрывается и тонет; погиб контр-адмирал Хаякава. Время по источникам не установлено — сцена отнесена к концу дня; взрыв и излом — реконструкция. Останки найдены в 2017 г. на глубине 218 м.',
    keys: [
      [0, null, null, null], [150, 7, .5, 1.4], [240, 8, .5, 1.6], [262, 14, -2, 3], [290, 26, -6, 6], [320, 40, -14, 14],
      [345, 50, -22, 40], [400, 55, -28, 200],
    ],
    turrets: {},
    explosions: [{ t: 240, at: [0, 0, 2], scale: .7, break: true }],
    break: { z: 8, gone: -2 },
    gone: 345, end: 400,
    phases: [
      [0, 'Дрейфует и горит после налёта · крен на левый борт'],
      [240, 'Взрыв · корпус разломился в средней части'],
      [345, 'Скрылся под водой · 10°50′ с. ш. 124°35′ в. д.'],
    ],
  },
  // Akizuki, 25 October 1944: a torpedo (an aircraft's, or Halibut's) and the explosion that followed; she broke and sank
  // at once (the photograph of the explosion). The place of the hit and the break are a reconstruction.
  akizuki44: {
    clock: [8, 45, 0], date: '25 октября 1944', reset: '⟲ С 08:45 (условно)', start: 0,
    hint: '«Акидзуки» прикрывает авианосцы Одзавы, которые должны были увести флот Хэлси на север. В первом ударе самолётов TF 38 (по другим данным — торпедой подлодки «Халибат») в него попадает торпеда; следует взрыв, корабль разламывается и почти сразу тонет — взрыв попал на снимок. 20°29′ с. ш. 126°30′ в. д. Точное время по источникам не установлено — сцена отнесена к 08:45; место попадания и излом — реконструкция.',
    keys: [
      [0, null, null, null], [60, 0, 0, 0], [64, 6, -2, 1.5], [80, 14, -8, 4], [100, 22, -16, 9], [125, 30, -26, 22],
      [140, 34, -32, 45], [200, 36, -36, 200],
    ],
    turrets: {},
    explosions: [{ t: 60, at: [0, -1, 6], scale: .8, break: true }],
    break: { z: 12, gone: 2 },
    gone: 140, end: 200,
    phases: [
      [0, 'Первый удар TF 38 · эсминец ведёт заградительный огонь'],
      [60, 'Торпеда и взрыв · корпус разломился'],
      [140, 'Скрылся под водой'],
    ],
  },
  shinano: {
    clock: [10, 50, 0], date: '29 ноября 1944', reset: '⟲ С 10:50', start: 0,
    hint: 'С 10:50 «Синано» без хода, крен на правый борт около 37° и растёт; у высокого левого борта «Юкикадзэ» снимает людей, «Хамакадзэ» и «Исокадзэ» подбирают людей из воды. В 10:57 корабль опрокидывается на правый борт вверх килем, несколько минут качается перевёрнутым, затем нос поднимается и он уходит под воду кормой (combinedfleet по японским документам; донесение «Хамакадзэ»). Погибли 1 435 из 2 515, спасены 1 080. Скорость крена между 10:25 и 10:57 и угол погружения — реконструкция.',
    // [s after 10:50:00, list (deg, + to port: here negative, to starboard), trim by the stern (deg), immersion (m)]
    keys: [
      [0, null, null, null], [120, -38.5, 1.4, 2.8], [240, -41, 1.5, 3.1], [330, -48, 1.6, 3.6], [380, -62, 1.7, 4.3],
      [405, -82, 1.8, 5.2], [420, -110, 2.0, 6.2], [432, -146, 2.2, 7.2], [442, -170, 2.4, 8.0], [455, -178, 2.5, 8.6],
      // keel up, see-sawing in the swell for a few minutes
      [540, -179, 2.6, 9.0], [600, -179, 3.5, 10.3], [630, -179, 7, 14],
      // the bow rises; stern first
      [650, -178, 18, 26], [665, -177, 32, 48], [690, -175, 40, 110], [740, -170, 42, 260], [820, -160, 38, 600],
    ],
    turrets: {},
    gone: 690, end: 760,
    phases: [
      [0, 'Без хода · крен на правый борт ~37° · «Юкикадзэ» у левого борта снимает людей'],
      [330, 'Крен быстро растёт · люди срываются с полётной палубы'],
      [420, 'Около 10:57 · опрокидывается на правый борт · вода через шахту подъёмника № 2'],
      [455, 'Вверх килем · перевёрнутый корпус качается на зыби · люди на днище'],
      [630, 'Нос поднимается · уходит кормой'],
      [690, 'Около 11:01 · скрылся под водой · 33°07′ с. ш. 137°04′ в. д.'],
    ],
  },
  taiho: {
    clock: [16, 25, 0], date: '19 июня 1944', reset: '⟲ С 16:25', start: 0,
    hint: 'С 16:25 «Тайхо» без хода, горит от острова к носу, оседает с небольшим креном на левый борт; эсминец «Исокадзэ» у кормы снимает людей. Около 16:28 второй взрыв: корабль резко валится на левый борт, ложится на борт и уходит под воду почти на ровном киле, корма чуть раньше (combinedfleet по японским документам: «на ровном киле»; Wikipedia, DANFS: «кормой вперёд»). Спасено больше тысячи человек. Место второго взрыва и сорванные им листы — реконструкция.',
    // [s after 16:25:00, list to port (deg), trim by the stern (deg), immersion (m)]; the first row is the scene's.
    // 15:30-16:20 she "settled faster, with a modest list" to port; at 16:28 "after another strong detonation,
    // she lurched sharply to port, turned onto her beam ends" and sank "horizontally", "bodily" on a semi-even
    // keel (Hackett & Kingsepp, combinedfleet TROM, from the Japanese records); "stern first" (Wikipedia after
    // DANFS, Ahlberg & Lengerer). Both: on her side, nearly level, the stern a little ahead. Rates between are
    // reconstructed.
    keys: [
      [0, null, null, null], [60, 8.5, .4, 2.7], [150, 9.5, .5, 2.9], [180, 10, .6, 3.1], [184, 15, .9, 3.6],
      [188, 24, 1.3, 4.4], [192, 36, 1.8, 5.6], [197, 50, 2.3, 7.2], [203, 64, 2.8, 9.6], [210, 77, 3.3, 12.8],
      [218, 86, 3.7, 17], [226, 90, 4, 22.5], [236, 92, 4.4, 30], [246, 93, 4.8, 40], [258, 93, 5.2, 54],
      [275, 93, 5.5, 80], [300, 92, 5.5, 130], [360, 90, 5, 330], [420, 88, 4, 620],
    ],
    turrets: {},
    // The second detonation: its place is not recorded. Put in the hangar abreast the island, a little to port,
    // in the burning part of the ship (fire "forward from the island"): blowing out the port hangar side there is
    // what would lay her on her port side at once. A fuel-vapour (and ammunition) blast inside the hull above the
    // waterline: a fraction of Yamato's magazines (effects.js, scale 1), no column of sea. It tears off sheets of
    // the port hangar side and of the flight deck over it, and some of the starboard side under the island
    // (blast-tear.js; which sheets, illustrative).
    // Each tear is a rupture (blast-tear.js): a ragged opening (radius along its two axes; rough: how ragged),
    // its plating thrown (lost: the part simply gone), a ring of petals (petal: their size) bent back by bend
    // degrees about their own outer edges, a few torn away (petalFly). The port side most, where the blast is: the
    // light hangar wall and shell plating blown out ("blew out the light hangar walls and part of the ship's side
    // hull plating" at 14:32, armouredcarriers.com); the armoured deck over it split and heaved in heavy plates
    // ("the flight deck armour was split"); the starboard hangar side under the island a little.
    // The fireball as large as the painting of her end shows it (research/user-refs/Taiho.jpg: orange flame
    // rolling over the whole forward deck): vapour and fuel burning, far more flame than charge; the smoke column
    // to about 2 km (no height is recorded; Yamato's magazines threw theirs to 6 km).
    explosions: [{ t: 180, at: [3, 7, 18], scale: .36, fireball: 1.1, column: 2000, water: false, tear: [
      { box: [[13.4, 3, -6], [17.4, 12, 42]], centre: [15.2, 7.6, 18], radius: [3.4, 13], rough: .28, petal: 2.6, bend: [45, 120], petalFly: .25, lost: .3, edge: .35, speed: [18, 48] },
      // the 95 mm armoured deck: split and heaved up in heavy plates tilted 10-40 deg, not peeled back like foil
      { box: [[-8, 12.1, 4], [12, 13.6, 32]], centre: [3, 12.47, 18], radius: [5.5, 8], rough: .3, petal: 3.6, bend: [10, 40], petalFly: .06, lost: .1, edge: .35, speed: [6, 16] },
      { box: [[-18, 4, 8], [-14.6, 11.5, 24]], centre: [-16, 7.6, 16], radius: [2.4, 6], rough: .3, petal: 2, bend: [30, 80], petalFly: .15, lost: .2, edge: .35, speed: [8, 20] },
    ] }],
    gone: 250, end: 310,
    phases: [
      [0, 'Без хода · горит от острова к носу · «Исокадзэ» у кормы снимает людей'],
      [180, 'Около 16:28 · второй взрыв · сорваны листы борта ангара и полётной палубы'],
      [184, 'Резко валится на левый борт, ложится на борт'],
      [218, 'Лёжа на борту, уходит под воду почти горизонтально, корма чуть раньше'],
      [250, 'Около 16:29 · скрылся под водой · 12°05′ с. ш. 138°12′ в. д.'],
    ],
  },
  // Kaga, 4 June 1942 (Midway time, UTC-12; combinedfleet TROM): dead in the water from 13:00, abandoned by 17:15,
  // sunset 18:56; at 19:25 "destroyer HAGIKAZE fires two torpedoes into her starboard side amidships aft", and she
  // "begins to settle by the stern, yet remains on an even keel until she slides from sight" (30°23.3'N 179°17.2'W;
  // 814 lost). The TROM gives 19:25 for the sinking too: the torpedoes finished a hull long flooded and burnt. Type
  // 93, 48 kn setting, from ~1.4 km; their places along the starboard side apart from "amidships aft" illustrative,
  // and so the rate of settling and the trim she slid under at.
  kaga: {
    clock: [19, 20, 0], date: '4 июня 1942', reset: '⟲ С 19:20', start: 0,
    torpedoes: [
      { from: 'Hagikaze', fireAt: 300, hit: 357, knots: 48, depth: 4, at: [0, -4, -18], wake: .25 },
      { from: 'Hagikaze', fireAt: 304, hit: 361, knots: 48, depth: 4, at: [0, -4, -42], wake: .25 },
    ],
    hint: 'Около 19:20 по времени Мидуэя, через полчаса после заката: «Кага» горит девятый час, без хода с 13:00, людей сняли к 17:15. «Хагикадзэ» и «Майкадзэ» стоят рядом. Около 19:25 «Хагикадзэ» выпускает две торпеды в правый борт, в середину корпуса ближе к корме. Кислородная Type 93 почти не оставляла следа. Корабль оседает кормой, оставаясь на ровном киле, и уходит под воду (combinedfleet по японским документам). Погибли 814 человек. Точки попадания вдоль борта, скорость погружения и дифферент в последние секунды — реконструкция.',
    // [s after 19:20:00, list (+ to port), trim by the stern (deg), immersion (m)]; the first row is the scene's
    keys: [
      [0, null, null, null], [300, 0, .6, 1.7], [357, 0, .7, 1.8], [380, -.4, 1.2, 2.4], [420, -.5, 2.5, 4],
      [460, -.3, 4.5, 6.5], [490, 0, 7, 10], [515, 0, 10, 16], [540, 0, 13, 28], [570, 0, 15, 60],
      [620, 0, 14, 140], [700, 0, 10, 300],
    ],
    turrets: {},
    gone: 545, end: 620,
    phases: [
      [0, 'Около 19:20 · горит девятый час · без хода · людей сняли · «Хагикадзэ» и «Майкадзэ» рядом'],
      [300, 'Около 19:25 · «Хагикадзэ» выпускает две торпеды · следа почти не видно'],
      [357, 'Две торпеды в правый борт, в середину ближе к корме'],
      [380, 'Оседает кормой, на ровном киле'],
      [490, 'Корма под водой · нос поднимается'],
      [545, 'Скрылся под водой · 30°23′ с. ш. 179°17′ з. д. · погибли 814'],
    ],
  },
  // Akagi, 5 June 1942 (Midway time; combinedfleet TROM): she burned "through the evening and next night, but
  // remains afloat"; 04:50 "directed to be scuttled by direct order of CinC-Combined Fleet"; Arashi, Hagikaze,
  // Maikaze and Nowaki one torpedo each, "two or three torpedo hits out of four fired into her starboard side"; at
  // 05:20 she "lay over to starboard and sank tail first", her bow the last to go (TROM note 3; Wikipedia has bow
  // first), 30°30'N 178°40'W; 263 lost. The order of firing and which one missed are not recorded: here the third,
  // Hagikaze's, runs past her stern. Times of firing, the places of the hits and the growth of the list are
  // reconstructions between 04:50 and 05:20.
  akagi: {
    clock: [5, 0, 0], date: '5 июня 1942', reset: '⟲ С 05:00', start: 0,
    torpedoes: [
      { from: 'Arashi', fireAt: 60, hit: 113, knots: 48, depth: 4, at: [0, -4, -20], wake: .25 },
      { from: 'Nowaki', fireAt: 150, hit: 220, knots: 48, depth: 4, at: [0, -4, 30], wake: .25 },
      { from: 'Hagikaze', fireAt: 240, hit: 320, knots: 48, depth: 4, at: [0, -4, -160], wake: .25, miss: true },
      { from: 'Maikaze', fireAt: 330, hit: 425, knots: 48, depth: 4, at: [0, -4, -55], wake: .25 },
    ],
    hint: 'Около 05:00 по времени Мидуэя, восход: «Акаги» горит с 10:26 предыдущего дня, без хода с 13:50, людей сняли вечером. В 04:50 Ямамото приказал его затопить. «Араси», «Новаки», «Хагикадзэ» и «Майкадзэ» выпускают по одной торпеде в правый борт, попадают две или три из четырёх. Кислородная Type 93 почти не оставляла следа. Корабль ложится на правый борт и около 05:20 уходит кормой, нос последним (combinedfleet по японским документам). Погибли 263 человека. Порядок пусков, какая торпеда прошла мимо, точки попаданий и рост крена — реконструкция.',
    // [s after 05:00:00, list (+ to port: negative, to starboard), trim by the stern (deg), immersion (m)]
    keys: [
      [0, null, null, null], [100, -2.4, .3, 1.6], [140, -4, .4, 1.9], [230, -5.5, .5, 2.2], [330, -7.5, .7, 2.7],
      [440, -10, .9, 3.1], [520, -12.5, 1.2, 3.6], [660, -16, 1.6, 4.3], [800, -20, 2.2, 5.2], [920, -25, 3, 6.4],
      [1020, -31, 4.5, 8], [1090, -38, 7, 10.5], [1140, -45, 10, 14], [1175, -50, 14, 22], [1200, -52, 17, 34],
      [1230, -50, 20, 70], [1280, -40, 18, 150], [1360, -25, 12, 320],
    ],
    turrets: {},
    gone: 1205, end: 1290,
    phases: [
      [0, 'Около 05:00 · восход · горит вторые сутки · приказ Ямамото затопить'],
      [60, '«Араси» выпускает торпеду · следа почти не видно'],
      [113, 'Попадание в правый борт'],
      [150, '«Новаки» выпускает торпеду'],
      [220, 'Второе попадание в правый борт'],
      [240, 'Торпеда «Хагикадзэ» проходит за кормой (какая из четырёх промахнулась, неизвестно)'],
      [330, '«Майкадзэ» выпускает торпеду'],
      [425, 'Третье попадание · крен на правый борт растёт'],
      [920, 'Ложится на правый борт · корма уходит'],
      [1140, 'Около 05:20 · уходит кормой, нос последним'],
      [1205, 'Скрылся под водой · 30°30′ с. ш. 178°40′ з. д. · погибли 263'],
    ],
  },
  bismarck: {
    clock: [10, 36, 0], date: '27 мая 1941', reset: '⟲ С 10:36', start: 0,
    // The local amidships point below is an aiming hint. Collision is computed
    // on the rolled hull at the torpedo's world-space depth, not at this local Y.
    approximateClock: true,
    torpedo: { from: 'Dorsetshire', hit: 132, knots: 35, depth: 16*.3048, at: [1, -4, -25] },
    hint: 'Около 10:36: финальный пуск Dorsetshire с левого борта. В модели Mk VII идёт 35 узлами на установленной глубине 16 футов; время хода рассчитано по дистанции. Торпеда приходит около 10:38 при крене около 30°, и за минуту Бисмарк переворачивается («последний удар… быстро повалился на левый борт» — по Dorsetshire; Мирнс: перевернулся вместе с её ударом). Вверх килем около 10:39, погружение около 10:40 — выбранная хронология; донесение Тови указывает 10:37. Промежуточные углы, точка попадания и точный пеленг крейсера неизвестны. Движение корпуса — иллюстрация последовательности, не расчёт затопления отсеков. Спаслось 115 человек.',
    // [s after 10:36:00, list to port (deg), trim by the stern (deg), immersion (m)]; the first row is the scene's
    keys: [
      // Event order and minute anchors: 10:30 ~15 deg (Statz), 10:35 "a large list to port" with the sea at the
      // upper deck, the last torpedo arriving ~10:38 (fired 10:36 from 2,600 yd, 35 kn), she "heeled over quickly
      // to port" after it, "the final blow" (uboat.net, from the Dorsetshire account), and "rolled over ... in
      // conjunction with the impact of Dorsetshire's last torpedo" (Mearns 2001); keel up about 10:39, gone 10:40.
      // So the list creeps on from 20 deg (about a degree a minute, as from 10:30) until the hit at ~132 s, ~29 deg,
      // and she goes over within the next minute. No roll-rate record survives; the shape between is reconstructed.
      [0, null, null, null], [30, 21.5, 3.5, 3.4], [65, 23.5, 3.8, 3.7], [95, 25.5, 4.1, 4.0], [120, 27.5, 4.4, 4.3],
      [132, 29, 4.6, 4.5], [140, 34, 4.8, 4.8], [148, 47, 5.0, 5.2], [156, 70, 5.2, 5.7], [164, 104, 5.5, 6.2],
      [172, 145, 5.8, 6.8], [180, 172, 6, 7.4], [186, 177, 6.3, 7.6], [195, 177, 6.6, 7.8], [205, 177, 7, 8.6],
      [216, 177, 8, 13], [228, 177, 16, 30], [237, 176, 26, 70], [246, 172, 32, 130], [275, 150, 33, 340],
      [320, 100, 25, 780], [380, 40, 15, 1380], [440, 8, 8, 1980],
    ],
    // the list at which each main turret drops out of its barbette (Anton, Bruno, Caesar, Dora)
    turrets: { MT1: 104, MT2: 112, MT3: 108, MT4: 99 },
    gone: 244,   // illustrative curve reaches complete immersion around 10:40
    end: 300,    // past this she is below 400 m and nothing more can be seen from the surface
    phases: [
      [0, 'Dorsetshire по левому борту · финальный пуск около 10:36'],
      [5, 'Торпеда идёт к цели · за ней пузырьковый след · крен растёт'],
      [132, 'Около 10:38 · торпеда попадает в левый борт · «последний удар»: корабль быстро валится на левый борт'],
      [160, 'Башни выпадают при опрокидывании · точные углы неизвестны'],
      [180, 'Вверх килем · по свидетельствам люди остаются на корпусе'],
      [216, 'Уходит под воду кормой'],
      [244, 'Около 10:40 · погружение завершено · координаты военных донесений неточны'],
    ],
  },
  // Yamato, 7 April 1945. 14:12 a list of 6° to port; 14:15 the red temperature lamps of all the magazines lit;
  // 14:17 another torpedo, the list growing fast (20°, 30°, 50°); 14:20 20° and no hope of righting her (her
  // battle report; the scene's 14:20). She rolled over to port "like a bowl turned over"; past the vertical her
  // main turrets fell out of their barbettes (all three lie upside down apart from the hull); at about 120° of
  // roll, 14:23, the magazines of Nos.1 and 2 turrets and the forward 15.5 cm guns exploded, and moments later the
  // after 15.5 cm magazine, which tore a hole some 32 m across in the port side of the after part (1999 Asahi TV /
  // Ocean Voyager expedition; Garzke & Dulin). The column of smoke rose some 6 km and was seen 100 miles off;
  // 3,055 of 3,332 were lost, 269 saved (NHHC H-Gram 044-3). On the bottom: ~90 m of the fore part, from the bow to
  // No.1 barbette, listed ~45° to starboard; ~160-170 m of the rest upside down; the length round No.2 barbette is
  // gone. Rates between the recorded moments, and the turrets' angles of fall, are reconstructions; H-Gram puts
  // the explosion at 14:30, the 2nd Destroyer Squadron's report the sinking at 14:17.
  yamato: {
    clock: [14, 20, 0], date: '7 апреля 1945', reset: '⟲ С 14:20',
    hint: 'С 14:20 крен на левый борт быстро растёт; Ямато опрокидывается «как перевёрнутая чаша», и за вертикалью башни главного калибра выпадают из барбетов. Около 14:23, при крене около 120°, взрываются погреба башен № 1 и № 2 и носовых 15,5-см орудий, через несколько секунд — погреб кормовых 15,5-см (пробоина около 32 м в левом борту кормовой части). Столб дыма около 6 км был виден за 100 миль. Носовая часть (~90 м) отделилась. Погибли 3 055 из 3 332; спасено 269. По донесению Ямато, экспедиции 1999 года, Garzke & Dulin и H-Gram 044; темп между моментами — реконструкция.',
    // [s after 14:20:00, list to port (deg), trim (deg), immersion (m)]; the first row is the scene's own
    keys: [
      // (three minutes from 20 degrees to over and the blast, as reported; the roll gathering pace evenly from the
      // start rather than creeping and then falling over)
      [0, null, null, null], [30, 28, -.3, 2.1], [62, 39, -.6, 2.8], [92, 54, -.9, 3.6], [118, 72, -1.1, 4.3],
      [140, 92, -1.3, 5.0], [160, 107, -1.5, 5.6], [180, 120, -1.7, 6.3], [188, 140, -2.2, 7.5], [196, 160, -2.8, 10],
      [204, 170, -3.5, 15], [212, 174, -6, 32], [224, 176, -10, 85], [241, 176, -14, 170], [271, 176, -16, 345],
    ],
    // past the vertical: the gunhouses are held down only by their weight
    turrets: { main0: 104, main3: 108, main4: 100 },
    // the forward magazines (Nos.1 and 2 turrets, forward 15.5 cm), 14:23:00; the after 15.5 cm magazine after it
    explosions: [{ t: 180, at: [0, -2, 42], scale: 1, break: true }, { t: 184, at: [0, -3, -50], scale: .5 }],
    // the fore part from just aft of No.1 barbette; the part around No.2 barbette blown away
    break: { z: 41.7, gone: 31.6 },
    gone: 212, end: 270,
    phases: [
      [0, 'Крен на левый борт быстро растёт · вода у кромки верхней палубы'],
      [120, 'Ложится на борт'],
      [145, 'За вертикалью башни главного калибра выпадают из барбетов'],
      [180, 'Крен около 120° · взрыв погребов башен № 1 и № 2 · корпус разломился'],
      [184, 'Второй взрыв — погреб кормовых 15,5-см орудий'],
      [192, 'Перевёрнутая кормовая часть уходит под воду · носовая тонет отдельно'],
      [212, 'Скрылся под водой · 30°22′ с. ш. 128°04′ в. д. · глубина 345 м'],
    ],
  },
};

// monotone (Fritsch-Carlson) interpolation through the keys, one column at a time
function curve(keys, col) {
  const xs = keys.map((k) => k[0]), ys = keys.map((k) => k[col]), n = xs.length;
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
    if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

export class Sinking {
  constructor(app, ship, plan) {
    this.app = app; this.ship = ship; this.plan = plan;
    const pose = ship.battlePose ?? {};
    const keys = plan.keys.map((k) => k.slice());
    keys[0] = [0, pose.listDegrees ?? 0, Math.atan(-(pose.trimMetres ?? 0) / ship.length) / D, pose.immersionMetres ?? 0];
    this.list = curve(keys, 1); this.trim = curve(keys, 2); this.sink = curve(keys, 3);
    this.t = plan.start ?? 0; this.rate = 0; this.started = false;
    this.falling = [];
    // the main turrets, with where they sat, to put them back for a replay
    this.turrets = (ship.turrets?.mounts ?? []).filter((m) => plan.turrets[m.id] !== undefined).map((m) => ({
      m, node: m.node, parent: m.node.parent, at: m.node.position.clone(), q: m.node.quaternion.clone(), drop: plan.turrets[m.id], out: false }));
    this.boil = 0;
    // (the flash light made now, while the scene loads: a light added at the moment of the blast recompiles all)
    if (plan.explosions) app.effects.prepareBlast?.();
  }

  get active() { return this.started; }
  // time of day shown: 10:36:00 plus the time played
  clock() {
    const [h, m, s] = this.plan.clock, x = Math.floor(h * 3600 + m * 60 + s + this.t);
    if(this.plan.approximateClock)return `≈ ${String(Math.floor(x/3600)).padStart(2,'0')}:${String(Math.floor(x/60)%60).padStart(2,'0')}`;
    return `${String(Math.floor(x / 3600)).padStart(2, '0')}:${String(Math.floor(x / 60) % 60).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
  }
  phase() { let p = ''; for (const [t, text] of this.plan.phases) if (this.t >= t) p = text; return p; }

  play(rate) { this.rate = rate; if (rate > 0) { this.started = true; this.prepareBreak(); this.prepareTears(); } }
  // plating to be torn off by an explosion (blast-tear.js), cut beforehand like the break
  prepareTears() {
    const list = this.plan.explosions ?? [];
    if (this.tears || !list.some((e) => e.tear)) return;
    this.keep ??= { geometry: new Map(), fractureEdges: false };
    let a = 0x9e3779b9 ^ list.length;
    const rng = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    this.tears = list.map((e) => e.tear ? prepareTear(this.ship, e.at, e.tear, rng, this.keep.geometry) : null);
  }
  reset() {
    this.t = this.plan.start ?? 0; this.rate = 0; this.started = false; this.boil = 0; this.exploded = 0; this.torp = null; this.torps = null;
    this.lastList = this.lastSink = this.nextGroan = undefined; this.underwaterEventsDone=0; this.boiled = false;
    // the hull put back together: its own geometry, the fore part's pieces dropped
    if (this.keep) for (const [o, g] of this.keep.geometry) if (o.geometry !== g) { o.geometry.dispose(); o.geometry = g; }
    this.dropBreak();
    for (const tear of this.tears ?? []) if (tear) disposeTear(tear);
    this.tears = null;
    if (this.fore) { this.fore.removeFromParent(); this.fore.traverse((o) => o.geometry?.dispose()); this.fore = null; }
    this.app.effects.clearBlasts?.();
    for (const f of this.falling) f.node.removeFromParent();
    this.falling = [];
    for (const x of this.turrets) { x.parent.add(x.node); x.node.position.copy(x.at); x.node.quaternion.copy(x.q); x.node.scale.setScalar(1); x.node.visible = true; x.out = false; }
    this.apply(0);
    this.ship.root.visible = true;
    this.ship.crew?.sinkUpdate?.(null);
  }

  // The break worked out beforehand, when the sinking is started: a split of the whole hull is a few tenths of a
  // second of work, a visible jolt at the moment of the explosion. The broken geometry waits aside; the hull keeps
  // its own until then. The gunhouses (they fall out before) are left out of it.
  prepareBreak() {
    if (!this.plan.break || this.split || this.fore) return;
    const s = this.ship, b = this.plan.break, mounts = new Set(this.turrets.map((x) => x.node));
    this.keep ??= { geometry: new Map(), fractureEdges: false };
    s.model.traverse((o) => { if (o.isMesh && !this.keep.geometry.has(o)) this.keep.geometry.set(o, o.geometry); });
    const inMount = (o) => { for (let a = o; a; a = a.parent) if (mounts.has(a)) return true; return false; };
    const skip = (o) => o.isInstancedMesh || /crew|fallen|torn_limb|blood|^wreck-/i.test(o.name) || inMount(o);
    const fore = splitWreckPlane(s, 'z', b.z, () => true, skip, this.keep, true);
    for (const p of splitWreckPlane(s, 'z', b.gone, () => true, skip, this.keep, true)) p.geometry.dispose();
    const broken = new Map();
    for (const [o, g] of this.keep.geometry) if (o.geometry !== g) { broken.set(o, o.geometry); o.geometry = g; }
    this.split = { fore, broken };
  }
  dropBreak() {
    if (!this.split) return;
    for (const g of this.split.broken.values()) g.dispose();
    for (const p of this.split.fore) p.geometry.dispose();
    this.split = null;
  }
  // the hull broken at the magazines: the fore part becomes a body of its own, the blown-out length is gone
  breakHull(at) {
    this.prepareBreak();
    const s = this.ship, { fore, broken } = this.split; this.split = null;
    for (const [o, g] of broken) o.geometry = g;
    const g = new T.Group(); g.name = 'sinking-fore-part';
    for (const p of fore) g.add(p);
    s.model.add(g); s.model.updateMatrixWorld(true); this.app.scene.attach(g);
    const away = new T.Vector3(Math.sin(s.heading), 0, Math.cos(s.heading));
    g.userData.v = away.clone().multiplyScalar(6).add(new T.Vector3(0, 3, 0));
    g.userData.axis = new T.Vector3(Math.cos(s.heading), 0, -Math.sin(s.heading)); g.userData.spin = .12;
    this.fore = g;
  }

  // the pose of the moment onto the ship (list, trim, depth) and how much of the sea's motion she still takes
  apply(dt) {
    const s = this.ship, t = this.t, list = this.list(t), sink = this.sink(t);
    // No invented 1.1° rigid-body kick from the torpedo. Flooding already made
    // her unstable; the surviving accounts cannot isolate its contribution.
    s.damageList = -list * D;
    s.damageTrim = -this.trim(t) * D;
    s.damageImmersion = sink;
    // keel up she still rides the swell, a little; going under, not at all
    // (a ship rolling to starboard - Shinano - has her keys' list negative: from here on the angle is how far
    // over she is, the side apart: sinkingSide +1 to port, -1 to starboard)
    const over = Math.abs(list);
    s.waveScale = (1 - .65 * T.MathUtils.smoothstep(over, 25, 95)) * (1 - T.MathUtils.smoothstep(sink, 12, 40));
    s.sinkingList = over; s.sinkingSide = list < 0 ? -1 : 1;
    s.sinkDrop = Math.max(0, sink - this.sink(0));
    return { list: over, sink };
  }

  // A submerged run, from the facing tube bank to the predicted moving hull.
  // The reported 16 ft is a depth setting, NOT a hole 4.88 m below the ship's
  // design waterline after she has rolled. Wake lag/lifetime are visual estimates.
  // (plan.torpedoes: several runs, each from its own ship - the four destroyers' at Akagi; plan.torpedo: one)
  torpedo() {
    const list = this.plan.torpedoes ?? (this.plan.torpedo ? [this.plan.torpedo] : []);
    if (!list.length) return;
    this.torps ??= list.map(() => null);
    list.forEach((tp, i) => { this.torps[i] ??= this.aimTorpedo(tp); this.runTorpedo(this.torps[i]); });
    this.torp = this.torps[0];
  }
  aimTorpedo(tp) {
    const app = this.app, s = this.ship;
    const from = app.fleet.find((o) => o.callsign === tp.from); if (!from) return null;   // (not yet loaded: tried again)
    from.root.updateMatrixWorld(true); s.root.updateMatrixWorld(true);
    const tubes = from.model.getObjectByName('snapshot-torpedo-bank');
    const a = (tubes ?? from.root).getWorldPosition(new T.Vector3());a.y=-(tp.depth??4.8768);
    const saved={p:s.root.position.clone(),q:s.root.quaternion.clone()},meshes=[];
    s.model.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o.material?.transparent)return;for(let p=o;p;p=p.parent)if(!p.visible||/crew|flag|interior:/i.test(p.name))return;meshes.push(o);});
    // (fireAt: seconds into the play when the shot is fired - Hagikaze's at Kaga is not the scene's first second)
    const v=tp.knots*1852/3600,ray=new T.Raycaster(),fire=tp.fireAt??0;let hit=null,localHit=null,flight=tp.hit-fire,aim=null;
    // Refine flight time against the target's predicted roll, twice. No
    // surface-waterline shortcut: the ray must actually strike the model.
    for(let i=0;i<3;i++){
      s.root.position.copy(saved.p).setY(-this.sink(fire+flight));
      s.root.quaternion.setFromEuler(new T.Euler(-this.trim(fire+flight)*D,s.heading,-this.list(fire+flight)*D,'YXZ'));
      s.root.updateMatrixWorld(true);
      aim=s.model.localToWorld(new T.Vector3(0,0,tp.at[2]));aim.y=a.y;
      ray.set(a,aim.clone().sub(a).normalize());ray.far=a.distanceTo(aim)+60;
      hit=tp.miss?null:ray.intersectObjects(meshes,false)[0]?.point.clone()??null;
      if(!hit)break;
      localHit=s.model.worldToLocal(hit.clone());flight=a.distanceTo(hit)/v;
    }
    s.root.position.copy(saved.p);s.root.quaternion.copy(saved.q);s.root.updateMatrixWorld(true);
    const o=new T.Vector3(s.root.position.x,0,s.root.position.z);
    // a miss (tp.miss: aimed past her bow or stern) runs on out of sight, some 3 km, and nothing strikes
    if(!hit){if(!tp.miss)return{miss:true,gone:true,fired:0};const dir=aim.clone().sub(a).normalize(),end=a.clone().addScaledVector(dir,3000);
      return{a:a.sub(o),hit:end.sub(o),depth:tp.depth,hitAt:Infinity,dir,v,fired:fire,miss:true,launched:false,struck:true,wake:tp.wake??1};}
    const dir=hit.clone().sub(a).normalize();
    return { a:a.sub(o),hit:hit.sub(o),localHit,depth:tp.depth,hitAt:fire+flight,dir,v,fired:fire,out:dir.clone().negate(),launched:false,struck:false,wake:tp.wake??1 };
  }
  runTorpedo(q) {
    const app = this.app, s = this.ship, o = new T.Vector3(s.root.position.x,0,s.root.position.z);
    if(!q||q.gone)return;
    if (!q.launched && this.t >= q.fired) { q.launched = true; app.effects.burst?.(q.a.clone().add(o).setY(.3), { n: 70, up: 5, spread: 3, size: 2 }); }
    if (!q.struck && this.t >= q.hitAt) { q.struck = true; app.effects.torpedoHit?.(q.hit.clone().add(o).setY(.5), q.out, new T.Vector3(Math.sin(s.heading), 0, Math.cos(s.heading))); app.audio?.event?.('torpedo', q.hit.clone().add(o).setY(-2)); }
  }
  // the tracks for the sea (main.js): how many are to be seen (up to four), 0 when there is none
  // (wake: how much of a track there is - a Type 93 burned oxygen, its exhaust dissolved: a faint one)
  torpedoTrack(oU) {
    if (!this.torps || !this.started) return 0;
    let n = 0;
    for (const q of this.torps) {
      if (!q || q.gone || this.t < q.fired || n >= oU.uTorp.value.length) continue;
      const o = this.ship.root.position, run = q.hit.distanceTo(q.a), ran = Math.min(run, (this.t - q.fired) * q.v);
      const head = Math.max(0, ran - 30), tail = Math.max(0, (this.t - q.fired - 90) * q.v);
      if (tail >= head) continue;
      const A = q.a.clone().addScaledVector(q.dir, tail).add(o), B = q.a.clone().addScaledVector(q.dir, head).add(o);
      oU.uTorp.value[n].set(A.x, A.z, B.x, B.z); if (oU.uTorpK) oU.uTorpK.value.setComponent(n, q.wake);
      n++;
    }
    return n;
  }

  update(dt) {
    if (!this.started || this.app.deep) return;
    if (!this.split && !this.fore) this.prepareBreak();
    this.t += dt * this.rate;
    this.torpedo();
    const { list, sink } = this.apply(dt), app = this.app, s = this.ship;
    if (this.t > this.plan.end && sink > 400) s.root.visible = false;
    s.root.updateMatrixWorld(true);
    // the gunhouses drop out of the barbettes as she goes over: free bodies from then on
    for (const x of this.turrets) {
      if (x.out || list < x.drop) continue;
      x.out = true; app.scene.attach(x.node);
      // (some 1,000 t of gunhouse tearing out of its barbette and roller path: ambience.js)
      app.audio?.event?.('crash', x.node.getWorldPosition(new T.Vector3()), 1.8);
      const spin = new T.Vector3((Math.random() - .5) * .3, (Math.random() - .5) * .2, (Math.random() - .5) * .5);
      this.falling.push({ node: x.node, v: new T.Vector3(0, -1.5, 0), spin, wet: x.node.position.y < 0 });
    }
    const step = dt * this.rate;
    for (const f of this.falling) {
      const p = f.node.position;
      if (!f.wet && p.y < 0.5) { f.wet = true; app.effects.burst?.(p.clone().setY(0.3), { n: 220, up: 16, spread: 8, size: 3 }); app.wake?.addFoam(p.x, p.z, 16, 1.6); app.audio?.event?.('splash', p.clone().setY(0), 2); }
      // in air under gravity; in water at the terminal speed of some 1,000 t of armour (~8 m/s)
      if (f.wet) { f.v.y += (-8 - f.v.y) * (1 - Math.exp(-step * 1.5)); f.v.x *= Math.exp(-step); f.v.z *= Math.exp(-step); }
      else f.v.y -= 9.81 * step;
      p.addScaledVector(f.v, step);
      f.node.rotateX(f.spin.x * step); f.node.rotateY(f.spin.y * step); f.node.rotateZ(f.spin.z * step);
      if (p.y < -200) f.node.visible = false;
    }
    // North Cape: a blast HEARD underwater, with no witnessed surface magazine fireball.
    this.underwaterEventsDone??=0;
    const wetEvents=this.plan.underwaterEvents??[];
    while(this.underwaterEventsDone<wetEvents.length&&this.t>=wetEvents[this.underwaterEventsDone].t){
      const e=wetEvents[this.underwaterEventsDone++],at=s.model.localToWorld(new T.Vector3(0,-2,e.along??0));
      at.y=Math.min(-6,at.y);app.audio?.event?.('explosion',at,.8);
      const surface=at.clone().setY(.15);
      app.effects.burst?.(surface,{n:100,up:7,spread:10,size:2.5});app.wake?.addFoam(at.x,at.z,35,1.3);
    }
    // the magazines go up as she rolls over and goes under, and the hull breaks in two (Yamato)
    this.exploded ??= 0;
    const blasts = this.plan.explosions ?? [];
    while (this.exploded < blasts.length && this.t >= blasts[this.exploded].t) {
      const e = blasts[this.exploded++], at = s.model.localToWorld(new T.Vector3(...e.at)); at.y = Math.max(at.y, 2);
      // (silent: the hull giving way where it was already gutted, no new blast - Roma: plan.break with no explosion)
      if (!e.silent) app.effects.explode?.(at, e.scale ?? 1, e);
      const tear = this.tears?.[this.exploded - 1]; if (tear) releaseTear(tear, s, app.scene);
      app.audio?.event?.(e.silent ? 'crash' : 'explosion', at, e.scale ?? 1);
      // (the men on the hull over the magazine thrown off, and off the fore part as it breaks away: crew-sinking.js)
      s.crew?.leaving?.blast?.(e.at[2], e.break ? this.plan.break : null);
      if (e.break && this.plan.break) { this.breakHull(at); this.brokeAt = this.t; }
    }
    for (const tear of this.tears ?? []) if (tear) updateTear(tear, step, app.effects);
    if (this.fore) {
      // the fore part on its own: thrown a little clear, then going down faster, bow first
      const f = this.fore, age = this.t - this.brokeAt;
      f.userData.v.y += (-14 - f.userData.v.y) * (1 - Math.exp(-step * .6));
      f.position.addScaledVector(f.userData.v, step);
      f.rotateOnWorldAxis(f.userData.axis, f.userData.spin * step * Math.exp(-age / 12));
      if (f.position.y < -300) f.visible = false;
    }
    // the men: the living let go and jump or slide off, the dead roll off; those in the water drift away
    s.crew?.sinkUpdate?.(list, step);
    // What she sounds like going over (ambience.js event): the hull groaning and working as the roll quickens,
    // everything loose inside crashing to the low side; the rush of her air when she goes under. Rarer at x4 and
    // x12, so that the minute does not become a din.
    if (step > 0) {
      const rate = Math.abs(list - (this.lastList ?? list)) / step; this.lastList = list;
      this.nextGroan ??= this.t;
      if (rate > .6 && list < 178 && this.t >= this.nextGroan) {
        const along = s.zMin + Math.random() * (s.zMax - s.zMin), at = s.model.localToWorld(new T.Vector3(0, -2, along));
        app.audio?.event?.(Math.random() < .3 ? 'crash' : 'groan', at, Math.min(1.6, .5 + rate / 6));
        this.nextGroan = this.t + (1.2 + 2.5 * Math.random()) / Math.min(3, 1 + rate / 8) * Math.max(1, this.rate);
      }
      if (!this.boiled && this.t >= this.plan.gone - 6) { this.boiled = true; app.audio?.event?.('boil', s.root.position.clone().setY(0), 1.3); }
    }
    // the sea closing over the hull as it goes: white water along her length while she is awash, as much as she is
    // going down (Shinano lay keel up and awash for a minute and more, settling a few centimetres a second: the white
    // water of a hull going under at a metre a second, piled up there, whitened the sea all round her)
    const fall = step > 0 ? (sink - (this.lastSink ?? sink)) / step : 0; if (step > 0) this.lastSink = sink;
    if (sink > 9 && sink < 120 && app.wake) {
      // (the stamps whiten the sea to their strength, however many fall on it)
      const white = Math.min(1, Math.max(.15, fall / .4));
      this.foam = (this.foam ?? 0) + step * 3;
      while (this.foam > 1) { this.foam -= 1; const h = s.heading, along = s.zMin + Math.random() * (s.zMax - s.zMin);
        app.wake.addFoam(s.root.position.x + Math.sin(h) * along, s.root.position.z + Math.cos(h) * along, 14 + 10 * Math.random(), 1.2 * white); }
    }
    // where she went down: air and oil boiling up for a minute or two, in bursts over the length of the hull
    if (this.t > this.plan.gone - 15 && this.t < this.plan.gone + 150 && app.effects.burst) {
      const k = Math.max(0, 1 - Math.abs(this.t - this.plan.gone - 10) / 120);
      this.boil += step * 10 * k;
      while (this.boil > 1) {
        this.boil -= 1;
        const h = s.heading, a = Math.random() * Math.PI * 2, r = Math.random() ** .5 * 40, along = (Math.random() - .5) * 180;
        const at = new T.Vector3(s.root.position.x + Math.sin(h) * along + Math.cos(a) * r, .2, s.root.position.z + Math.cos(h) * along + Math.sin(a) * r);
        const big = Math.random() < .15;
        app.effects.burst(at, { n: big ? 140 : 50, up: big ? 9 + 6 * Math.random() : 3 + 4 * Math.random(), spread: big ? 9 : 4, size: big ? 3.2 : 2 });
        app.wake?.addFoam(at.x, at.z, big ? 30 : 16, big ? 1.6 : 1);
      }
    }
  }
}
