/* Original sound recipes, no recordings. See docs/patch.md for units. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.GroveBank = factory(root.Timbre);
})(globalThis, T => {
  'use strict';

  const groups = [
    ['Nature', '自然'], ['Mechanical', '机械'], ['Atmospheres', '环境'], ['Signals', '反馈']
  ];
  const presets = [];

  function voice(title, source, from, to, gain, pan, motion, timing) {
    const [name, nameZh] = title.split('|');
    const [rate, depth] = motion;
    const [delay, attack, decay, sustain, hold, release] = timing;
    return {name, nameZh, voice: source, start: from, end: to, gain, pan, rate, depth,
      delay, attack, decay, sustain, hold, release, mute: false, solo: false};
  }
  function patch(id, title, seed, ...layers) {
    const [name, nameZh] = title.split('|');
    const scene = presets.length;
    layers.forEach((layer, i) => { layer.id = i + 1; });
    const data = T.validate({format: T.FORMAT, scene, name, nameZh, seed, layers});
    presets.push({id, group: Math.floor(scene / 6), data});
  }
  function blankLayer(id) {
    const layer = voice('Layer ' + id + '|声部 ' + id, 'sine', 440, 660, 45, 0,
      [0, 0], [0, 15, 150, 58, 200, 350]);
    return {...layer, id};
  }

  // Nature • a clearing, a rainstorm, a bird, a wave, a step and a drop.
  patch('firefly-hollow', 'Firefly Hollow|萤火幽谷', 41621,
    voice('Night air|夜风', 'wind', 480, 1120, 23, -12, [1.2, 78], [0, 390, 460, 74, 1660, 690]),
    voice('Chirps|虫鸣', 'chirp', 2520, 3300, 52, 36, [4.6, 42], [80, 235, 327, 84, 1680, 730]),
    voice('Fireflies|流萤', 'bell', 1130, 870, 65, -42, [2.8, 68], [218, 6, 610, 90, 1730, 602]));
  patch('pebble-rain', 'Pebble Rain|雨落石滩', 73018,
    voice('Veil|雨幕', 'wind', 2800, 1700, 28, 6, [0.6, 28], [0, 270, 670, 91, 1890, 570]),
    voice('Gutter|檐水', 'drop', 420, 790, 54, -54, [5.2, 93], [92, 60, 370, 84, 2140, 663]),
    voice('Shingle|碎石', 'grain', 4800, 3300, 48, 46, [31, 98], [0, 86, 620, 80, 2020, 570]));
  patch('reed-warbler', 'Reed Warbler|苇间莺啼', 38117,
    voice('Greeting|招呼', 'sine', 1470, 2830, 61, -18, [12.4, 70], [0, 23, 81, 78, 32, 39]),
    voice('Trill|颤啼', 'chirp', 2500, 2070, 68, -21, [8.6, 19], [196, 5, 85, 85, 293, 155]),
    voice('Reply|应答', 'chirp', 1730, 2600, 47, 59, [6.1, 12], [735, 4, 105, 80, 260, 125]));
  patch('coastal-foam', 'Coastal Foam|岸边白沫', 88064,
    voice('Swell|涌浪', 'wind', 115, 290, 55, -25, [0.6, 25], [0, 1250, 486, 40, 420, 1844]),
    voice('Break|浪花', 'wind', 3280, 570, 47, 24, [1.4, 37], [830, 312, 722, 60, 280, 1710]),
    voice('Bubbles|气泡', 'drop', 790, 265, 26, 45, [17, 100], [760, 470, 839, 40, 240, 900]));
  patch('pine-footstep', 'Pine Footstep|踏过松针', 40772,
    voice('Heel|后跟', 'wind', 221, 63, 80, -7, [0, 0], [0, 4, 81, 25, 9, 92]),
    voice('Needles|松针', 'grain', 3190, 2100, 83, 12, [38, 89], [14, 2, 53, 68, 75, 87]),
    voice('Scuff|擦地', 'noise', 3100, 550, 38, 30, [21, 46], [39, 44, 37, 24, 18, 106]));
  patch('frost-drip', 'Frost Drip|初融', 84155,
    voice('Drop|水珠', 'drop', 460, 460, 87, -8, [0, 0], [0, 1, 28, 90, 50, 100]),
    voice('Crystal|冰晶', 'glass', 1895, 1888, 32, 34, [5.7, 31], [8, 3, 201, 29, 71, 683]),
    voice('Echo|回声', 'drop', 355, 360, 33, -58, [0, 0], [285, 1, 71, 54, 55, 202]));

  // Mechanical • transients aligned to physical points of contact.
  patch('latching-relay', 'Latching Relay|继电器闭合', 13614,
    voice('Coil|线圈', 'saw', 184, 97, 34, 0, [39, 80], [0, 6, 38, 32, 51, 13]),
    voice('Contact|触点', 'noise', 4600, 1150, 79, -17, [0, 0], [14, 1, 34, 9, 8, 68]),
    voice('Clack|卡扣', 'triangle', 937, 201, 83, 10, [0, 0], [90, 1, 29, 14, 6, 64]),
    voice('Spring|弹簧', 'glass', 1970, 1950, 31, 23, [16.4, 57], [93, 2, 61, 14, 13, 139]));
  patch('servo-carriage', 'Servo Carriage|滑轨伺服', 21934,
    voice('Armature|转子', 'saw', 554, 1740, 39, -20, [30, 48], [0, 58, 170, 73, 370, 55]),
    voice('Rail|导轨', 'noise', 710, 2750, 34, 17, [28, 62], [0, 31, 130, 84, 420, 80]),
    voice('End stop|限位', 'wind', 890, 83, 97, 25, [0, 0], [602, 2, 84, 47, 6, 150]));
  patch('tape-stop', 'Tape Stop|磁带停转', 9142,
    voice('Head|磁头', 'triangle', 650, 45, 66, -5, [8.4, 35], [0, 7, 135, 81, 218, 143]),
    voice('Oxide|磁粉', 'wind', 6300, 158, 33, 18, [10, 34], [0, 19, 115, 90, 200, 147]),
    voice('Brake|制动', 'pulse', 183, 41, 44, -12, [29, 56], [393, 3, 63, 29, 8, 71]));
  patch('brass-winder', 'Brass Winder|黄铜发条', 81748,
    voice('Ratchet|棘轮', 'grain', 3940, 1720, 85, 6, [15.2, 16], [0, 1, 42, 84, 679, 44]),
    voice('Hinge|转轴', 'triangle', 765, 1570, 29, -27, [15.2, 96], [3, 39, 161, 61, 411, 154]),
    voice('Tension|绷紧', 'glass', 969, 936, 43, 22, [8, 26], [719, 1, 76, 23, 20, 398]));
  patch('airlock', 'Airlock|气密舱门', 52273,
    voice('Latch|门闩', 'noise', 2770, 280, 86, -30, [0, 0], [0, 2, 83, 19, 13, 115]),
    voice('Valve|气阀', 'wind', 6800, 820, 61, 34, [3, 22], [85, 17, 298, 68, 82, 590]),
    voice('Piston|活塞', 'saw', 120, 39, 42, -7, [28, 46], [210, 49, 142, 71, 300, 206]),
    voice('Lock|落锁', 'sine', 176, 36, 82, -8, [0, 0], [819, 4, 136, 25, 9, 286]));
  patch('quartz-shutter', 'Quartz Shutter|石英快门', 66204,
    voice('Blade|叶片', 'noise', 4560, 1380, 92, -16, [0, 0], [0, 2, 39, 12, 10, 61]),
    voice('Mirror|反光镜', 'wind', 194, 380, 84, 20, [0, 0], [42, 4, 50, 28, 41, 43]),
    voice('Reset|复位', 'glass', 1275, 900, 50, 11, [0, 0], [132, 2, 45, 10, 8, 86]));

  // Atmospheres • longer, slow-moving, deliberately non-loop-perfect textures.
  patch('aurora-shelf', 'Aurora Shelf|极光冰架', 69830,
    voice('Ice|冰原', 'wind', 244, 641, 34, -42, [0.4, 67], [0, 1140, 1130, 64, 1540, 1510]),
    voice('Curtain|光幕', 'glass', 220, 225, 46, 10, [1.5, 61], [150, 952, 1190, 68, 900, 2040]),
    voice('Halo|光晕', 'sine', 332, 336, 34, 50, [0.8, 71], [380, 1830, 460, 60, 490, 2000]));
  patch('tunnel-wake', 'Tunnel Wake|隧道尾流', 26517,
    voice('Wake|尾流', 'wind', 136, 1800, 57, -43, [1, 31], [0, 1100, 354, 58, 240, 1150]),
    voice('Rush|疾驰', 'noise', 3200, 120, 53, 44, [1.3, 41], [672, 410, 372, 44, 388, 1640]),
    voice('Rail|轨道', 'pulse', 91, 49, 34, 0, [20.3, 86], [231, 651, 426, 39, 340, 879]));
  patch('sonar-vault', 'Sonar Vault|深海穹顶', 30277,
    voice('Hull|船体', 'sine', 69, 67, 49, 0, [0.5, 49], [0, 840, 420, 78, 1660, 1060]),
    voice('Ping|声呐', 'sine', 1070, 1010, 52, -27, [2.1, 21], [312, 18, 340, 24, 130, 1590]),
    voice('Return|反射', 'sine', 1065, 973, 24, 67, [2.4, 36], [820, 65, 315, 25, 160, 2100]));
  patch('kiln-embers', 'Kiln Embers|炉火余烬', 14991,
    voice('Heat|热浪', 'wind', 215, 108, 62, 4, [1.7, 55], [0, 510, 628, 86, 2790, 770]),
    voice('Ash|烟灰', 'grain', 3190, 4550, 55, -60, [7.6, 92], [107, 135, 360, 89, 3160, 870]),
    voice('Splinters|火星', 'grain', 780, 1370, 84, 43, [3.2, 83], [389, 19, 491, 97, 2530, 1120]));
  patch('signal-fog', 'Signal Fog|雾港', 86266,
    voice('Fog|雾气', 'wind', 916, 283, 33, 50, [0.5, 60], [0, 693, 752, 65, 1800, 1510]),
    voice('Horn|雾笛', 'triangle', 141, 134, 57, -34, [4.2, 21], [664, 290, 870, 70, 501, 1530]),
    voice('Overtone|泛音', 'sine', 213, 201, 34, -10, [3.9, 42], [840, 261, 620, 57, 310, 1570]));
  patch('solar-dust', 'Solar Dust|日冕微尘', 41686,
    voice('Atmosphere|气层', 'noise', 338, 3400, 44, 40, [1.7, 57], [0, 1920, 530, 84, 220, 1390]),
    voice('Sparkles|星闪', 'bell', 746, 2660, 56, -48, [5.4, 94], [222, 820, 424, 96, 1100, 1490]),
    voice('Core|地核', 'sine', 82, 165, 39, 18, [2.6, 80], [311, 940, 743, 53, 1150, 870]));

  // Signals • short feedback sounds with tuned intervals.
  patch('seed-found', 'Seed Found|拾取种子', 91271,
    voice('Pick|拾起', 'triangle', 659, 662, 66, -16, [0, 0], [0, 3, 88, 29, 19, 104]),
    voice('Lift|升起', 'sine', 988, 988, 72, 17, [0, 0], [78, 5, 130, 32, 27, 208]),
    voice('Spark|闪光', 'glass', 1318, 1323, 40, 33, [5.4, 19], [153, 5, 167, 20, 47, 336]));
  patch('soft-toggle', 'Soft Toggle|轻触开关', 15256,
    voice('Click|轻点', 'noise', 4280, 1320, 43, -15, [0, 0], [0, 1, 11, 11, 0, 21]),
    voice('Bubble|气泡', 'sine', 325, 765, 78, 8, [0, 0], [3, 4, 63, 39, 8, 66]));
  patch('access-denied', 'Access Denied|禁止通行', 28093,
    voice('Alert|警示', 'pulse', 245, 205, 52, 0, [0, 0], [0, 6, 42, 71, 55, 37]),
    voice('Reject|拒绝', 'saw', 207, 137, 68, -5, [20, 35], [164, 6, 91, 67, 47, 110]),
    voice('Bass|低音', 'sine', 103, 69, 57, 4, [0, 0], [163, 10, 94, 59, 35, 129]));
  patch('checkpoint', 'Checkpoint|存档点', 22162,
    voice('Root|根音', 'sine', 392, 392, 69, -16, [0, 0], [0, 9, 179, 37, 102, 424]),
    voice('Third|三度', 'triangle', 494, 494, 56, 26, [0, 0], [117, 6, 148, 28, 98, 469]),
    voice('Fifth|五度', 'sine', 587, 587, 61, -27, [0, 0], [235, 6, 183, 26, 139, 539]),
    voice('Octave|八度', 'glass', 784, 784, 55, 28, [3, 27], [350, 8, 273, 31, 115, 686]));
  patch('phase-jump', 'Phase Jump|相位跃迁', 70012,
    voice('Charge|蓄力', 'saw', 125, 1590, 48, -28, [24, 68], [0, 43, 148, 82, 121, 45]),
    voice('Flare|耀斑', 'wind', 730, 5600, 47, 26, [11, 40], [24, 184, 115, 60, 29, 147]),
    voice('Exit|跃出', 'sine', 341, 45, 81, 0, [0, 0], [316, 7, 131, 49, 38, 282]));
  patch('pocket-mail', 'Pocket Mail|口袋来信', 10377,
    voice('Tap|轻敲', 'sine', 698, 701, 63, -27, [0, 0], [0, 7, 116, 32, 25, 117]),
    voice('Reply|回响', 'glass', 932, 934, 67, 11, [0, 0], [143, 6, 226, 28, 41, 379]),
    voice('Shine|亮色', 'sine', 1397, 1395, 23, 49, [5.2, 44], [148, 18, 167, 11, 27, 509]));

  return {groups, presets, blankLayer};
});
