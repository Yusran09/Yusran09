  /* ---------------------------------------------------------------- the scene: an oil & gas construction site at first light
     Arunika onshore facility / LNG Train C under construction – flare stack, process columns in scaffolding, a steel module
     structure taking its last module from a crawler crane, an LNG tank with a tower crane, pipe rack and spheres, an SPMT
     hauling a pre-assembled module, an excavator opening the pipeline trench, laydown yard, site cabins, floodlights, crews.
     Pure SVG with classes – every colour comes from --sc-* tokens. Motion (all transform / opacity, slow and purposeful):
     the module being lowered, the tower-crane trolley travelling, the excavator digging, the SPMT hauling, flare flicker,
     welding sparks, steam from the operating trains, aviation beacons and drifting clouds. */
  var sid = 0;
  function n1(v) { return Math.round(v * 10) / 10; }
  function scP(cls, d) { return '<path class="' + cls + '" d="' + d + '"/>'; }
  function scR(cls, x, y, w, h, rx) { return '<rect class="' + cls + '" x="' + n1(x) + '" y="' + n1(y) + '" width="' + n1(w) + '" height="' + n1(h) + '"' + (rx ? ' rx="' + rx + '"' : '') + '/>'; }
  function scC(cls, x, y, r, st) { return '<circle class="' + cls + '"' + (st ? ' style="' + st + '"' : '') + ' cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + r + '"/>'; }
  // lattice member between two points: two chords and a zig-zag lacing (crawler-crane boom, tower-crane jib)
  function lattice(x1, y1, x2, y2, w, n, cls) {
    var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy), px = -dy / L * w / 2, py = dx / L * w / 2, i, a, b, s;
    var d = 'M' + n1(x1 + px) + ' ' + n1(y1 + py) + 'L' + n1(x2 + px) + ' ' + n1(y2 + py) + 'M' + n1(x1 - px) + ' ' + n1(y1 - py) + 'L' + n1(x2 - px) + ' ' + n1(y2 - py);
    for (i = 0; i < n; i++) {
      a = i / n; b = (i + 1) / n; s = i % 2 ? 1 : -1;
      d += 'M' + n1(x1 + dx * a + px * s) + ' ' + n1(y1 + dy * a + py * s) + 'L' + n1(x1 + dx * b - px * s) + ' ' + n1(y1 + dy * b - py * s);
    }
    return scP(cls, d);
  }
  // tapered vertical lattice (flare derrick, tower-crane mast)
  function derrick(x, y0, y1, w0, w1, n, cls) {
    var d = 'M' + n1(x - w0 / 2) + ' ' + y0 + 'L' + n1(x - w1 / 2) + ' ' + y1 + 'M' + n1(x + w0 / 2) + ' ' + y0 + 'L' + n1(x + w1 / 2) + ' ' + y1, i, a, b, ya, yb, wa, wb;
    for (i = 0; i < n; i++) {
      a = i / n; b = (i + 1) / n; ya = y0 + (y1 - y0) * a; yb = y0 + (y1 - y0) * b; wa = w0 + (w1 - w0) * a; wb = w0 + (w1 - w0) * b;
      d += 'M' + n1(x - wa / 2) + ' ' + n1(ya) + 'L' + n1(x + wb / 2) + ' ' + n1(yb) + 'M' + n1(x - wb / 2) + ' ' + n1(yb) + 'H' + n1(x + wb / 2);
    }
    return scP(cls, d);
  }
  // scaffold: standards, ledgers and a few boards
  function scaffold(x0, y0, x1, y1, sx, sy) {
    var d = '', b = '', x, y, k = 0;
    for (x = x0; x <= x1 + 0.1; x += sx) d += 'M' + n1(x) + ' ' + y0 + 'V' + y1;
    for (y = y0; y <= y1 + 0.1; y += sy, k++) { d += 'M' + x0 + ' ' + n1(y) + 'H' + x1; if (k % 2) b += 'M' + x0 + ' ' + n1(y - 1.4) + 'H' + x1; }
    return scP('sc-scaf', d) + scP('sc-scaf sc-scaf--board', b);
  }
  // a crew member in PPE: hard hat, hi-vis vest; pose 1 = crouched (welder)
  function worker(x, y, pose) {
    var h = pose === 1 ? 9.5 : 13.5, t = y - h;
    return '<g class="sc-man">' + scP('sc-man__leg', 'M' + n1(x - 1.3) + ' ' + y + 'V' + n1(y - h * 0.4) + 'M' + n1(x + 1.3) + ' ' + y + 'V' + n1(y - h * 0.4)) +
      scR('sc-man__vest', x - 2.6, t + 4, 5.2, h * 0.46, 1.2) + scC('sc-man__head', x, t + 2.5, 1.9) +
      scP('sc-man__hat', 'M' + n1(x - 2.7) + ' ' + n1(t + 1.9) + 'A2.7 2.5 0 0 1 ' + n1(x + 2.7) + ' ' + n1(t + 1.9) + 'Z') + '</g>';
  }
  // flare flame with its glow, base at (x, y)
  function flame(x, y, s, id) {
    return scC('sc-flareglow', x, y - 22 * s, n1(38 * s)).replace('/>', ' fill="url(#' + id + 'f)"/>') +
      '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><g class="sc-flame">' + scP('sc-flame__out', 'M-1 0C-12 -12 -8 -28 3 -44C5 -30 16 -20 9 0Z') +
      '<g class="sc-flame-in">' + scP('sc-flame__in', 'M0 0C-5 -8 -3 -18 3 -26C5 -16 10 -10 6 0Z') + '</g></g></g>';
  }
  function cloud(x, y, s) {
    return scR('sc-cloud', x, y, 150 * s, 18 * s, n1(9 * s)) + scC('sc-cloud', x + 42 * s, y + 2 * s, n1(22 * s)) + scC('sc-cloud', x + 80 * s, y - 4 * s, n1(30 * s)) + scC('sc-cloud', x + 116 * s, y + 4 * s, n1(18 * s));
  }
  function scene(view) {
    var id = 'v2sc' + (++sid), i, x, d;
    var stars = [[120, 120], [210, 190], [330, 110], [460, 160], [560, 90], [640, 200], [720, 130], [860, 110], [980, 170], [1080, 100], [1150, 210], [60, 250], [400, 260], [1010, 280], [760, 60], [250, 40]];
    var s = '<svg class="v2-scene__svg" viewBox="' + view + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs>' +
      '<linearGradient id="' + id + 'k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sc-st-sky1"/><stop offset=".72" class="sc-st-sky2"/><stop offset="1" class="sc-st-sky3"/></linearGradient>' +
      '<linearGradient id="' + id + 'gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sc-st-gr1"/><stop offset="1" class="sc-st-gr2"/></linearGradient>' +
      '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sc-st-beam"/><stop offset="1" class="sc-st-beam0"/></linearGradient>' +
      '<radialGradient id="' + id + 'g"><stop offset="0" class="sc-st-glow"/><stop offset="1" class="sc-st-glow0"/></radialGradient>' +
      '<radialGradient id="' + id + 'f"><stop offset="0" class="sc-st-flare"/><stop offset="1" class="sc-st-flare0"/></radialGradient></defs>';
    // sky, stars, sun (Arunika = first light), slow clouds (two copies 1600 apart for a seamless loop)
    s += '<rect x="-200" y="-200" width="1600" height="760" fill="url(#' + id + 'k)"/>';
    s += '<g>' + stars.map(function (p, k) { return scC('sc-star', p[0], p[1], k % 3 ? 1.2 : 1.8, '--sc-dl:-' + (k * 0.37).toFixed(2) + 's'); }).join('') + '</g>';
    s += scC('sc-sunglow', 800, 498, 250).replace('/>', ' fill="url(#' + id + 'g)"/>') + scC('sc-sun', 800, 498, 56);
    d = '';
    [[60, 236, 1], [420, 196, 0.72], [760, 262, 1.15], [1120, 214, 0.86]].forEach(function (c) { d += cloud(c[0], c[1], c[2]) + cloud(c[0] + 1600, c[1], c[2]); });
    s += '<g class="sc-clouds">' + d + '</g>';
    // hills and the operating trains on the far right (silhouette, steam, night lights)
    s += scP('sc-hill-1', 'M-200 524C-60 498 60 488 200 502S460 474 620 494S880 508 1040 490S1300 474 1400 492V560H-200Z');
    s += '<g class="sc-far">' + scR('', 1118, 526, 282, 4) + scR('', 1150, 468, 10, 70) + scR('', 1166, 488, 7, 50) + scR('', 1186, 510, 64, 28, 6) + scR('', 1272, 450, 3, 88) +
      scR('', 1300, 460, 12, 78) + scR('', 1322, 504, 72, 34, 8) + '</g>';
    s += scC('sc-farflame', 1273.5, 446, 3);
    s += '<g>' + [0, -2.4, -4.8].map(function (dl) { return scC('sc-puff', 1306, 452, 7, '--sc-dl:' + dl + 's'); }).join('') + '</g>';
    s += '<g class="sc-farlit">' + scC('', 1155, 480, 1.4) + scC('', 1155, 500, 1.4) + scC('', 1306, 474, 1.4) + scC('', 1306, 494, 1.4) + scC('', 1218, 516, 1.4) + scC('', 1356, 512, 1.4) + '</g>';
    s += scP('sc-hill-2', 'M-200 544C0 526 160 532 320 538S640 524 820 534S1160 544 1400 528V560H-200Z');
    // ground
    s += '<rect x="-200" y="536" width="1600" height="324" fill="url(#' + id + 'gr)"/>';
    s += scP('sc-groundline', 'M-200 612C100 606 400 614 700 608S1200 616 1400 610M-200 802C200 796 500 806 900 798S1300 806 1400 800');
    // pipe rack linking the units (posts, two tiers, insulated and bare lines)
    d = '';
    for (x = 232; x < 1240; x += 64) d += 'M' + x + ' 620V568';
    s += scP('sc-steel sc-steel--rack', d + 'M220 574H1240M220 596H1240') + scP('sc-pipe sc-pipe--ins', 'M220 566.5H1240') + scP('sc-pipe', 'M220 571H1240M220 592H1240');
    // spheres
    s += '<g class="sc-sphere">' + scP('sc-steel sc-steel--thin', 'M1156 590L1152 620M1196 590L1200 620M1236 592L1233 620M1268 592L1271 620') +
      scC('sc-tank', 1176, 572, 30) + scC('sc-tank', 1252, 578, 25) + scP('sc-tankline', 'M1146 572H1206M1227 578H1277') + '</g>';
    // flare stack: tapered derrick, riser, tip, flame, beacon
    s += derrick(236, 620, 300, 40, 9, 10, 'sc-steel sc-steel--thin') + scP('sc-steel sc-steel--riser', 'M236 620V300') + scR('sc-steel-fill', 230, 293, 12, 8, 1);
    s += flame(236, 293, 0.95, id) + scC('sc-beacon', 244.5, 372, 2.6);
    // process columns: C1 with platforms and ladder, C2 in scaffolding, a drum on saddles
    s += scP('sc-col', 'M318 620V340Q318 324 334 322Q350 324 350 340V620Z') + scP('sc-steel sc-steel--thin', 'M334 322V312H346M354 340V620M312 392H356M312 456H356M312 520H356M312 584H356M312 388H356M312 452H356M312 516H356');
    s += scP('sc-col', 'M374 620V396Q374 382 386 380Q398 382 398 396V620Z') + scaffold(364, 388, 408, 540, 11, 19);
    s += scR('sc-col', 404, 594, 44, 17, 8) + scR('sc-steel-fill', 412, 610, 6, 10) + scR('sc-steel-fill', 434, 610, 6, 10);
    // steel module structure: last bay (top right) still open for the module on the hook
    s += '<g class="sc-struct">' + scP('sc-steel', 'M456 620V476M512 620V476M568 620V476M614 620V524M456 572H614M456 524H614M456 476H568') +
      scP('sc-steel sc-steel--thin', 'M456 620L512 572M512 620L456 572M568 572L614 524M614 572L568 524M512 524L568 476') +
      scR('sc-mod sc-mod--3', 466, 556, 40, 15, 7) + scR('sc-mod sc-mod--2', 520, 511, 40, 12, 5) + scP('sc-pipe', 'M456 549H568M456 501H512M520 600H612') + '</g>';
    s += worker(546, 476, 1) + '<g class="sc-sparks">' + scP('sc-spark', 'M562 472l-5 -4M562 472l-6 1M562 472l-3 5M562 472l2 -6M562 472l5 2') + scC('sc-spark-dot', 562, 472, 1.6) + '</g>';
    s += worker(300, 620) + worker(309, 620);
    // crawler crane lowering the module into the open bay (cable pays out while the load goes down)
    s += lattice(704, 598, 592, 292, 10, 14, 'sc-boom') + scP('sc-pend', 'M594 292L752 562M598 296L752 562') + scC('sc-steel-fill', 592, 292, 3.2);
    s += scP('sc-cable', 'M592 295V404');
    s += '<g class="sc-load">' + scR('sc-steel-fill', 570, 404, 44, 4, 1) + scP('sc-pend', 'M574 408L567 418M610 408L617 418') +
      scR('sc-mod sc-mod--2', 566, 418, 52, 34, 2) + scP('sc-modline', 'M566 430H618M584 418V452M600 418V452M570 444H614') + '</g>';
    s += scP('sc-steel sc-steel--thin', 'M744 600L752 560L760 600');
    s += scR('sc-track', 650, 624, 150, 18, 9) + [662, 686, 710, 734, 758, 782].map(function (wx) { return scC('sc-wheel', wx, 633, 4.6); }).join('') +
      scR('sc-equip', 672, 600, 104, 26, 3) + scP('sc-equip', 'M672 600V582Q672 578 676 578H700L704 600Z') + scP('sc-glass', 'M676 584H698L701 596H676Z') + scR('sc-equip-2', 756, 596, 40, 30, 2) + scC('sc-beacon', 592, 286, 2.4, '--sc-dl:-1.1s');
    // LNG tank with pour joints, roof, scaffold and stair tower
    s += scR('sc-steel-fill', 850, 616, 220, 8, 1) + scR('sc-tank', 860, 468, 200, 152) + scP('sc-tank sc-tank--roof', 'M860 470Q960 430 1060 470Z') +
      scP('sc-tankline', 'M860 470H1060M860 500H1060M860 532H1060M860 564H1060M860 596H1060M900 470V620M960 470V620M1020 470V620') + scaffold(846, 454, 884, 620, 12.7, 20.8);
    s += scP('sc-steel sc-steel--thin', 'M1062 620L1078 600L1062 580L1078 560L1062 540L1078 520L1062 500L1078 480M1062 470V620M1078 470V620');
    // tower crane: mast, slewing unit, jib, counter-jib, ties; trolley travels with a rebar bundle
    s += derrick(1100, 620, 256, 16, 16, 18, 'sc-boom') + scR('sc-equip-2', 1086, 614, 28, 10, 1) + scR('sc-equip', 1090, 244, 24, 13, 2) + scR('sc-glass', 1094, 247, 8, 7, 1);
    s += lattice(860, 243, 1104, 243, 10, 20, 'sc-boom') + lattice(1104, 243, 1222, 243, 10, 8, 'sc-boom') + scR('sc-equip-2', 1196, 236, 26, 24, 1);
    s += scP('sc-pend', 'M1100 206V238M1100 206L880 239M1100 206L1218 239') + scC('sc-beacon', 1100, 203, 2.4, '--sc-dl:-.6s');
    s += '<g class="sc-trolley">' + scR('sc-equip-2', 932, 247, 12, 5, 1) + scP('sc-pend', 'M938 252V330M934 338L924 346M942 338L952 346') + scR('sc-equip-2', 934, 330, 8, 8, 1) +
      scP('sc-rebar', 'M914 346H962M914 349.5H962M914 353H962') + '</g>';
    // floodlight masts (beams show at night)
    s += scP('sc-beamcone', 'M268 542L204 704H356L284 542Z').replace('/>', ' fill="url(#' + id + 'b)"/>') + scP('sc-beamcone', 'M1304 542L1232 704H1392L1320 542Z').replace('/>', ' fill="url(#' + id + 'b)"/>');
    s += scP('sc-steel sc-steel--thin', 'M276 700V542M1312 700V542') + scR('sc-steel-fill', 264, 532, 24, 10, 2) + scR('sc-steel-fill', 1300, 532, 24, 10, 2) +
      [268, 276, 284, 1304, 1312, 1320].map(function (lx) { return scC('sc-lamp', lx, 537, 2.2); }).join('');
    // site cabins and laydown: containers, pipe stack, steel bundle
    s += scR('sc-cabin', -160, 612, 84, 28, 2) + scR('sc-cabin', -160, 640, 84, 28, 2) + scR('sc-cabin', -70, 640, 84, 28, 2) + scP('sc-steel sc-steel--thin', 'M-76 640L-62 612M28 668V598');
    d = '';
    [[-150, 620], [-130, 620], [-110, 620], [-150, 648], [-130, 648], [-110, 648], [-60, 648], [-40, 648], [-20, 648]].forEach(function (w) { d += scR('sc-win', w[0], w[1], 12, 8, 1); });
    s += d + scP('sc-flag', 'M28 600L46 605L28 610Z');
    s += scR('sc-box sc-box--2', 52, 690, 76, 36, 2) + scR('sc-box sc-box--1', 40, 726, 92, 36, 2) + scR('sc-box sc-box--3', 140, 734, 92, 28, 2) +
      scP('sc-boxline', 'M58 694V722M70 694V722M82 694V722M94 694V722M106 694V722M118 694V722M48 730V758M62 730V758M76 730V758M90 730V758M104 730V758M118 730V758M148 738V758M162 738V758M176 738V758M190 738V758M204 738V758M218 738V758');
    d = '';
    [[-60, 784], [-47, 784], [-34, 784], [-21, 784], [-53.5, 773], [-40.5, 773], [-27.5, 773], [-47, 762], [-34, 762]].forEach(function (p) { d += scC('sc-pipeend', p[0], p[1], 6.2) + scC('sc-pipehole', p[0], p[1], 3.4); });
    s += d + scR('sc-steel-fill', -180, 776, 100, 4, 1) + scR('sc-steel-fill', -176, 782, 92, 4, 1) + scR('sc-steel-fill', -184, 788, 104, 4, 1) + worker(190, 734);
    // haul road with cones
    s += scR('sc-road', -200, 690, 1600, 40) + scP('sc-roadline', 'M-200 710H1400');
    s += [520, 600, 680, 1000, 1080].map(function (cx) { return scP('sc-cone', 'M' + cx + ' 691l4.5 -11l4.5 11Z'); }).join('');
    // SPMT on the haul road with a pre-assembled module (frame, vessel, pipework); the banksman walks ahead with his flag
    s += '<g class="sc-spmt">' + scR('sc-mod sc-mod--1', 316, 646, 136, 66, 2) + scR('sc-mod sc-mod--3', 372, 652, 20, 56, 6) +
      scP('sc-steel sc-steel--thin', 'M316 646V712M360 646V712M406 646V712M452 646V712M316 680H452') + scP('sc-pipe', 'M320 664H368M396 664H448M320 696H368M396 696H448') +
      scR('sc-track', 300, 712, 168, 8, 2) + [312, 332, 352, 372, 392, 412, 432, 452].map(function (wx) { return scC('sc-wheel', wx, 724.5, 5); }).join('') +
      scR('sc-equip', 468, 698, 22, 22, 2) + scR('sc-glass', 472, 702, 8, 6, 1) + worker(512, 729) + scP('sc-flag', 'M514 715L524 718L514 721Z') + '</g>';
    // pipeline: spoil heap, open trench, pipe string on skids, excavator digging
    s += scP('sc-spoil', 'M880 744Q900 728 930 736T990 734T1060 738T1130 732T1200 737T1280 733T1400 736V748H880Z') + scR('sc-earth', 884, 744, 516, 16) + scP('sc-earthline', 'M890 752H1400');
    d = '';
    for (x = 976; x < 1400; x += 70) d += scR('sc-steel-fill', x, 775, 10, 6, 1);
    s += d + scP('sc-pipeline', 'M960 772H1400') + scP('sc-weld', 'M1016 768V776M1072 768V776M1128 768V776M1184 768V776M1240 768V776M1296 768V776M1352 768V776');
    s += '<g class="sc-arm">' + scC('sc-bb', 836, 740, 112) + scP('sc-armline', 'M836 740L888 690') + scP('sc-armline sc-armline--stick', 'M888 690L912 742') +
      scP('sc-steel sc-steel--thin', 'M826 732L868 702') + scP('sc-equip-2', 'M905 738Q910 757 925 752L920 736Z') + '</g>';
    s += scR('sc-track', 760, 762, 104, 16, 8) + [772, 792, 812, 832, 852].map(function (wx) { return scC('sc-wheel', wx, 770, 4.4); }).join('') +
      scR('sc-equip', 770, 738, 80, 24, 3) + scR('sc-equip-2', 752, 742, 22, 18, 2) + scP('sc-equip', 'M790 738V714Q790 710 794 710H812L818 738Z') + scP('sc-glass', 'M794 716H810L814 732H794Z') + worker(950, 770);
    // site pick-up with light bar
    s += scR('sc-cabin', 600, 782, 64, 16, 3) + scP('sc-cabin', 'M612 782L620 770H642L650 782Z') + scP('sc-glass', 'M622 772H640L646 781H617Z') + scR('sc-cone', 624, 767, 14, 3, 1) +
      scC('sc-wheel', 614, 798, 6) + scC('sc-wheel', 650, 798, 6);
    return s + '</svg>';
  }

