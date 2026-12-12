/* QW 3D kitchen studio: scene, interaction and estimate UI.
   Catalog data (cabinets, options, prices, copy) lives in js/catalog.js.
   All cabinet geometry below is written in inches and converted to meters when built. */
(function () {
  'use strict';

  const Q = window.QW, THREE = window.THREE;
  const IN = 0.0254, TOE = 4.5, TOE_D = 3, T = .75, FT = .8, GAP = .125, CT = 1.25, BASE_H = 34.5, STAG = .22;
  const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const TOUCH = !!(window.matchMedia && matchMedia('(hover: none)').matches);
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const byId = (list, id) => list.find(o => o.id === id);
  const inch = v => v * IN;
  function rng(seed) { let s = (seed | 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }

  /* ================================================================== state and pricing */

  const state = {
    lang: 'en', style: 'shaker', finish: 'sage', hardware: 'brass', counter: 'quartz',
    extras: { organizers: true, rollouts: true, led: false, crown: true, glass: false },
    removed: new Set(), selected: null, mode: 'orbit', openAll: false
  };

  const L = o => (o && (o[state.lang] || o.en)) || '';
  function tr(key, vars) {
    let s = (Q.text[state.lang] && Q.text[state.lang][key]) || Q.text.en[key] || key;
    if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
    return s;
  }
  const money = n => new Intl.NumberFormat(Q.locales[state.lang], { style: 'currency', currency: Q.currency, maximumFractionDigits: 0 }).format(n);
  const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + money(Math.abs(n));
  function inchText(v) { const w = Math.floor(v), f = v - w; return (w || '') + (f >= .74 ? '¾' : f >= .49 ? '½' : f >= .24 ? '¼' : '') + '″'; }

  function estimate(over) {
    const s = over ? Object.assign({}, state, over) : state;
    const ex = over && over.extras ? Object.assign({}, state.extras, over.extras) : state.extras;
    const style = byId(Q.styles, s.style), fin = byId(Q.finishes, s.finish), hw = byId(Q.hardware, s.hardware), ct = byId(Q.counters, s.counter);
    const here = Q.cabinets.filter(c => !s.removed.has(c.id));
    const price = {};
    Q.cabinets.forEach(c => { price[c.id] = Math.round(c.price * style.mult * fin.mult / 5) * 5; });
    const sum = k => here.reduce((a, c) => a + (c[k] || 0), 0);
    const cabs = here.reduce((a, c) => a + price[c.id], 0);
    const handles = sum('handles');
    const sqft = Math.round((sum('top') + (Q.fixedTop || 0)) * 10) / 10;
    const feet = here.reduce((a, c) => a + (c.crown ? c.dim[0] : 0), 0) / 12;
    const avail = {
      organizers: sum('org'), rollouts: sum('roll'),
      led: here.filter(c => c.led).length * Q.rates.led,
      crown: Math.round(feet * Q.rates.crown),
      glass: here.some(c => c.glassable) ? Q.rates.glass : 0
    };
    let extras = 0;
    for (const k in avail) if (ex[k]) extras += avail[k];
    const hardware = handles * hw.price, counter = Math.round(sqft * ct.price);
    return { price, cabs, handles, sqft, feet, avail, extras, hardware, counter, count: here.length, total: cabs + hardware + counter + extras };
  }

  /* ================================================================== 3D scene */

  function createScene(canvas, stage, els, ui) {
    if (!THREE) return null;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (err) { return null; }
    const V3 = THREE.Vector3;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .9;
    const aniso = renderer.capabilities.getMaxAnisotropy();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1.5, .05, 60);

    /* ---------- textures (drawn on canvases, sized in meters) */
    function tex(w, h, mw, mh, draw) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
      t.repeat.set(1 / mw, 1 / mh);
      return t;
    }
    function grain(g, w, h, r, n, a) {
      for (let i = 0; i < n; i++) {
        const x0 = r() * w, amp = 2 + r() * 9, k = 1 + Math.floor(r() * 3), ph = r() * 6.283, al = a * (.25 + r());
        g.lineWidth = .5 + r() * r() * 4.5;
        g.strokeStyle = r() < .78 ? 'rgba(74,50,30,' + al + ')' : 'rgba(255,255,255,' + al * 1.3 + ')';
        for (let dx = -w; dx <= w; dx += w) {
          g.beginPath();
          for (let y = 0; y <= h; y += 16) { const x = x0 + dx + amp * Math.sin(ph + k * 6.283 * y / h); if (y) g.lineTo(x, y); else g.moveTo(x, y); }
          g.stroke();
        }
      }
    }
    function blobs(g, w, h, r, n, rgb, a) {
      for (let i = 0; i < n; i++) {
        const x = r() * w, y = r() * h, R = 60 + r() * 160, gr = g.createRadialGradient(x, y, 0, x, y, R);
        gr.addColorStop(0, 'rgba(' + rgb + ',' + (a * (.5 + r())) + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
        g.fillStyle = gr; g.fillRect(x - R, y - R, 2 * R, 2 * R);
      }
    }
    function veins(g, w, h, r, n, rgb, a) {
      g.lineCap = 'round'; g.shadowColor = 'rgba(' + rgb + ',.5)';
      for (let i = 0; i < n; i++) {
        let x = r() * w, y = r() * h, ang = r() * 6.283;
        g.shadowBlur = 4 + r() * 8; g.strokeStyle = 'rgba(' + rgb + ',' + (a * (.4 + r())) + ')'; g.lineWidth = .7 + r() * 2;
        g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 26; s++) { ang += (r() - .5) * .7; x += Math.cos(ang) * 34; y += Math.sin(ang) * 34; g.lineTo(x, y); }
        g.stroke();
      }
      g.shadowBlur = 0;
    }
    const tWood = tex(512, 1024, .55, 1.1, (g, w, h) => { g.fillStyle = '#EDEDED'; g.fillRect(0, 0, w, h); grain(g, w, h, rng(11), 520, .11); });
    const tWoodSoft = tex(512, 1024, .55, 1.1, (g, w, h) => { g.fillStyle = '#F4F4F4'; g.fillRect(0, 0, w, h); grain(g, w, h, rng(13), 380, .05); });
    const tFloor = tex(1024, 1024, 1.44, 2.6, (g, w, h) => {
      const r = rng(5), cols = 8, cw = w / cols;
      for (let c = 0; c < cols; c++) {
        const joints = []; let y = r() * h * .5;
        while (y < h) { joints.push(y); y += h * (.3 + r() * .35); }
        joints.forEach((y0, i) => {
          const y1 = i + 1 < joints.length ? joints[i + 1] : joints[0] + h;
          g.fillStyle = 'hsl(' + (31 + r() * 5) + ',' + (22 + r() * 8) + '%,' + (63 + r() * 9) + '%)';
          g.fillRect(c * cw, y0, cw, y1 - y0); if (y1 > h) g.fillRect(c * cw, y0 - h, cw, y1 - y0);
          g.fillStyle = 'rgba(58,40,24,.4)'; g.fillRect(c * cw, y0, cw, 2);
        });
        g.fillStyle = 'rgba(58,40,24,.34)'; g.fillRect(c * cw, 0, 1.6, h);
      }
      grain(g, w, h, r, 700, .06);
    });
    const tQuartz = tex(1024, 1024, 2.3, 2.3, (g, w, h) => {
      const r = rng(21); g.fillStyle = '#F2F1ED'; g.fillRect(0, 0, w, h);
      blobs(g, w, h, r, 70, '196,198,198', .08); veins(g, w, h, r, 10, '128,132,136', .3);
    });
    const tSoap = tex(1024, 1024, 2.3, 2.3, (g, w, h) => {
      const r = rng(41); g.fillStyle = '#33383A'; g.fillRect(0, 0, w, h);
      blobs(g, w, h, r, 80, '96,104,106', .1); veins(g, w, h, r, 9, '196,204,202', .2);
    });
    const tButcher = tex(512, 1024, 12 * IN, 1.2, (g, w, h) => {
      const r = rng(31), n = 8, sw = w / n;
      for (let i = 0; i < n; i++) {
        let y = -r() * h * .4;
        while (y < h) {
          const len = h * (.25 + r() * .3);
          g.fillStyle = 'hsl(' + (33 + r() * 5) + ',' + (42 + r() * 10) + '%,' + (63 + r() * 10) + '%)'; g.fillRect(i * sw, y, sw, len);
          g.fillStyle = 'rgba(90,60,30,.22)'; g.fillRect(i * sw, y, sw, 1.5); y += len;
        }
        g.fillStyle = 'rgba(90,60,30,.25)'; g.fillRect(i * sw, 0, 1.2, h);
      }
      grain(g, w, h, r, 260, .07);
    });
    function drawTile(g, w, h, bump) {
      const r = rng(51), tw = w / 2, th = h / 4, gp = 4;
      g.fillStyle = bump ? '#444' : '#D2D1CA'; g.fillRect(0, 0, w, h);
      for (let row = 0; row < 4; row++) for (let col = -1; col < 2; col++) {
        g.fillStyle = bump ? '#fff' : 'hsl(70,10%,' + (92 + r() * 3) + '%)';
        g.fillRect(col * tw + (row % 2 ? tw / 2 : 0) + gp / 2, row * th + gp / 2, tw - gp, th - gp);
      }
    }
    const tTile = tex(512, 512, 12 * IN, 12 * IN, (g, w, h) => drawTile(g, w, h, false));
    const tTileB = tex(512, 512, 12 * IN, 12 * IN, (g, w, h) => drawTile(g, w, h, true)); tTileB.colorSpace = THREE.NoColorSpace;
    const tSky = tex(64, 256, 36 * IN, 40 * IN, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#D9EAF6'); gr.addColorStop(.6, '#F7FBFC'); gr.addColorStop(1, '#E2EBD6');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const counterTex = { quartz: tQuartz, butcher: tButcher, soap: tSoap };

    /* ---------- materials */
    const std = o => new THREE.MeshStandardMaterial(o);
    const M = {
      finish: std({ color: '#8A9A83', roughness: .52 }),
      interior: std({ color: '#E6D6B8', roughness: .75, map: tWoodSoft }),
      box: std({ color: '#EDDFC4', roughness: .7, map: tWoodSoft }),
      counter: std({ color: '#FFFFFF', roughness: .22, map: tQuartz }),
      steel: std({ color: '#C9CCCE', roughness: .3, metalness: 1 }),
      dark: std({ color: '#2B2D30', roughness: .4, metalness: .7 }),
      black: std({ color: '#0E0F10', roughness: .12, metalness: .1 }),
      burner: std({ color: '#3A3C3F', roughness: .6 }),
      hw: std({ color: '#B08D4C', roughness: .32, metalness: 1 }),
      wall: std({ color: '#EFF0EC', roughness: .95 }),
      cut: std({ color: '#C6CCC6', roughness: .95 }),
      trim: std({ color: '#F4F4F0', roughness: .6 }),
      floor: std({ color: '#FFFFFF', roughness: .62, map: tFloor }),
      plinth: std({ color: '#D5DAD4', roughness: .9 }),
      tile: std({ color: '#FFFFFF', roughness: .25, map: tTile, bumpMap: tTileB, bumpScale: 1.2 }),
      sky: new THREE.MeshBasicMaterial({ map: tSky, toneMapped: false }),
      ceramic: std({ color: '#F4F1E9', roughness: .28 }),
      stone: std({ color: '#A9B4AE', roughness: .45 }),
      beech: std({ color: '#D8B98C', roughness: .7 }),
      glass: std({ color: '#DCEBEA', roughness: .05, transparent: true, opacity: .2, depthWrite: false }),
      led: new THREE.MeshBasicMaterial({ color: '#6E6E69' }),
      lid: std({ color: '#26282A', roughness: .5 }),
      bin: std({ color: '#5D6367', roughness: .6 }),
      bin2: std({ color: '#7E9079', roughness: .6 }),
      pot: std({ color: '#35383B', roughness: .45, metalness: .5 }),
      red: std({ color: '#B5573F', roughness: .6 }),
      mustard: std({ color: '#C99B33', roughness: .6 }),
      green: std({ color: '#607F5B', roughness: .6 }),
      navy: std({ color: '#34495E', roughness: .6 }),
      kraft: std({ color: '#B8946B', roughness: .8 }),
      cream: std({ color: '#ECE5D4', roughness: .7 }),
      amber: std({ color: '#8A5A22', roughness: .2 }),
      olive: std({ color: '#4E5A2E', roughness: .2 }),
      lemon: std({ color: '#E2C044', roughness: .55 })
    };
    [M.wall, M.cut, M.tile, M.sky, M.led, M.glass].forEach(m => { m.userData.noCast = true; });
    const GV = { grain: 'v' }, GH = { grain: 'h' };
    const jars = [M.red, M.mustard, M.green, M.kraft, M.cream, M.navy];

    /* ---------- geometry helpers: boxes with UVs in meters, merged per material */
    const uvr = rng(7);
    function boxGeo(w, h, d, o) {
      const g = new THREE.BoxGeometry(w, h, d);
      const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
      const off = o && o.off, jx = off ? 0 : uvr() * 3, jy = off ? 0 : uvr() * 3, horiz = o && o.grain === 'h';
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) + (off ? off[0] : 0), y = p.getY(i), z = p.getZ(i) + (off ? off[2] : 0);
        let u, v;
        if (Math.abs(n.getX(i)) > .5) { u = z; v = y; } else if (Math.abs(n.getY(i)) > .5) { u = x; v = z; } else { u = x; v = y; }
        if (horiz) { const t = u; u = v; v = t; }
        uv.setXY(i, u + jx, v + jy);
      }
      return g;
    }
    function merge(list) {
      let vc = 0, ic = 0;
      list.forEach(g => { vc += g.attributes.position.count; ic += g.index ? g.index.count : g.attributes.position.count; });
      const P = new Float32Array(vc * 3), N = new Float32Array(vc * 3), U = new Float32Array(vc * 2);
      const I = vc > 65535 ? new Uint32Array(ic) : new Uint16Array(ic);
      let vo = 0, io = 0;
      list.forEach(g => {
        const p = g.attributes.position;
        P.set(p.array, vo * 3); N.set(g.attributes.normal.array, vo * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, vo * 2);
        if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) I[io + i] = a[i] + vo; io += a.length; }
        else { for (let i = 0; i < p.count; i++) I[io + i] = vo + i; io += p.count; }
        vo += p.count; g.dispose();
      });
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.BufferAttribute(P, 3));
      out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      out.setIndex(new THREE.BufferAttribute(I, 1));
      return out;
    }
    class Parts {
      constructor() { this.m = new Map(); }
      geo(mat, g) { let a = this.m.get(mat); if (!a) this.m.set(mat, a = []); a.push(g); return this; }
      /* box from its min corner (x, y, z) and size, in inches */
      box(mat, x, y, z, w, h, d, o) {
        if (w <= 0 || h <= 0 || d <= 0) return this;
        if (o && o.cont != null) o = { grain: o.grain, off: [(x + w / 2) * IN + o.cont, 0, (z + d / 2) * IN] };
        const g = boxGeo(w * IN, h * IN, d * IN, o);
        g.translate((x + w / 2) * IN, (y + h / 2) * IN, (z + d / 2) * IN);
        return this.geo(mat, g);
      }
      /* box by center with a rotation */
      boxR(mat, cx, cy, cz, w, h, d, rx, ry, rz, o) {
        const g = boxGeo(w * IN, h * IN, d * IN, o);
        g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)));
        g.translate(cx * IN, cy * IN, cz * IN);
        return this.geo(mat, g);
      }
      /* cylinder by center; r = bottom radius, r2 = top radius */
      cyl(mat, x, y, z, r, len, axis, seg, r2) {
        const g = new THREE.CylinderGeometry((r2 == null ? r : r2) * IN, r * IN, len * IN, seg || 14);
        if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
        g.translate(x * IN, y * IN, z * IN);
        return this.geo(mat, g);
      }
      /* four-sided tapered prism (bins, hood canopy), flat shaded */
      prism(mat, cx, y, cz, w, d, h, taper) {
        let g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2 * taper, h * IN, 4);
        g.rotateY(Math.PI / 4); g = g.toNonIndexed(); g.scale(w * IN, 1, d * IN); g.computeVertexNormals();
        g.translate(cx * IN, (y + h / 2) * IN, cz * IN);
        return this.geo(mat, g);
      }
      /* single-sided rectangle: origin, two edge vectors (inches); normal = u x v */
      quad(mat, o, u, v, uv0) {
        const O = new V3(o[0], o[1], o[2]).multiplyScalar(IN), A = new V3(u[0], u[1], u[2]).multiplyScalar(IN), B = new V3(v[0], v[1], v[2]).multiplyScalar(IN);
        const n = new V3().crossVectors(A, B).normalize(), lu = A.length(), lv = B.length(), a = uv0 ? uv0[0] : 0, b = uv0 ? uv0[1] : 0;
        const pts = [O, O.clone().add(A), O.clone().add(A).add(B), O.clone().add(B)], pos = [], nor = [];
        pts.forEach(q => { pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute([a, b, a + lu, b, a + lu, b + lv, a, b + lv], 2));
        g.setIndex([0, 1, 2, 0, 2, 3]);
        return this.geo(mat, g);
      }
      build(parent) {
        const out = [];
        this.m.forEach((list, mat) => {
          const mesh = new THREE.Mesh(merge(list), mat);
          mesh.castShadow = !mat.userData.noCast; mesh.receiveShadow = !mat.isMeshBasicMaterial;
          parent.add(mesh); out.push(mesh);
        });
        this.m.clear();
        return out;
      }
    }

    /* ---------- props that fill drawers and shelves */
    function plates(P, x, y, z, R, n) { for (let i = 0; i < n; i++) P.cyl(M.ceramic, x, y + .22 + i * .42, z, R * .6, .38, 'y', 20, R); }
    function bowls(P, x, y, z, R, n) { for (let i = 0; i < n; i++) P.cyl(M.stone, x, y + .9 + i * .75, z, R * .45, 1.8, 'y', 18, R); }
    function jar(P, mat, x, y, z, R, h) { P.cyl(mat, x, y + h / 2, z, R, h, 'y', 14); P.cyl(M.lid, x, y + h + .25, z, R * 1.03, .5, 'y', 14); }
    function lyingJar(P, mat, x, y, z, R, len, tilt) {
      const g = new THREE.CylinderGeometry(R * IN, R * IN, len * IN, 12); g.rotateX(Math.PI / 2 - tilt); g.translate(x * IN, y * IN, z * IN); P.geo(mat, g);
      const c = new THREE.CylinderGeometry(R * 1.05 * IN, R * 1.05 * IN, .7 * IN, 12); c.translate(0, (len / 2 + .35) * IN, 0); c.rotateX(Math.PI / 2 - tilt); c.translate(x * IN, y * IN, z * IN); P.geo(M.lid, c);
    }
    function pot(P, x, y, z, R, h) {
      P.cyl(M.pot, x, y + h / 2, z, R * .94, h, 'y', 22, R); P.cyl(M.steel, x, y + h + .18, z, R * 1.02, .35, 'y', 22); P.cyl(M.lid, x, y + h + .75, z, .6, .8, 'y', 10);
      P.box(M.pot, x - R - 1.5, y + h * .7, z - .5, 1.7, .5, 1); P.box(M.pot, x + R - .2, y + h * .7, z - .5, 1.7, .5, 1);
    }
    function cCutlery(P, iw, id) {
      const r = rng(71), lanes = Math.max(3, Math.round(iw / 4)), lw = iw / lanes, zc = id * .3;
      P.box(M.beech, 0, 0, 0, iw, .2, id, GH);
      for (let i = 1; i < lanes; i++) P.box(M.beech, i * lw - .12, .2, zc, .24, 1.6, id - zc, GH);
      P.box(M.beech, 0, .2, zc - .12, iw, 1.6, .24, GH);
      for (let i = 0; i < lanes; i++) {
        const cx = i * lw + lw / 2, len = Math.min(8, id - zc - 1.6);
        if (i === lanes - 1 && lanes > 4) { for (let k = 0; k < 2; k++) P.cyl(M.beech, cx - .7 + k * 1.3, .65, zc + (id - zc) / 2, .32, id - zc - 2, 'z', 8); continue; }
        for (let j = 0; j < 4; j++) {
          const z0 = zc + .7 + r() * .5, y = .22 + j * .1, dx = (r() - .5) * .25;
          P.box(M.steel, cx - .22 + dx, y, z0, .44, .07, len);
          if (i % 3 !== 1) P.box(M.steel, cx - .6 + dx, y, z0 + len - 2, 1.2, .07, 2);
        }
      }
      for (let k = 0; k < 3; k++) P.cyl(M.beech, iw / 2 + (r() - .5) * 2, .6, 1.2 + k * 1.5, .3, iw * .72, 'x', 8);
    }
    function cSpices(P, iw, id) {
      const r = rng(73), n = Math.floor((iw - .6) / 2.35), x0 = (iw - n * 2.35) / 2 + 1.17, step = id / 3;
      P.box(M.beech, 0, 0, 0, iw, .25, id, GH);
      for (let row = 0; row < 3; row++) {
        const z = 2.9 + row * step;
        P.box(M.beech, 0, .25, z + 1, iw, .75, .4, GH);
        for (let i = 0; i < n; i++) lyingJar(P, jars[Math.floor(r() * jars.length)], x0 + i * 2.35, 1.72, z, .95, 3.7, .3);
      }
    }
    function cPegs(P, iw, id) {
      const zc = id / 2;
      P.box(M.beech, 0, 0, 0, iw, .35, id, GH);
      const stack = (x, z, R, fn, n) => {
        fn(P, x, .35, z, R, n);
        for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; P.cyl(M.beech, x + Math.cos(a) * (R + .55), 2.65, z + Math.sin(a) * (R + .55), .36, 4.6, 'y', 10); }
      };
      stack(6.6, zc, 5.2, plates, 8); stack(17.2, zc, 4.3, plates, 6);
      if (iw > 27) { stack(iw - 4.6, zc - 4.3, 3.1, bowls, 3); stack(iw - 4.6, zc + 4.3, 3.1, bowls, 3); }
    }
    function cPots(P, iw, id) {
      const zc = id / 2;
      pot(P, 6.2, 0, zc, 4.8, 5.2); pot(P, 17, 0, zc - 2, 3.9, 4.2);
      if (iw > 26) { P.cyl(M.pot, iw - 6, 1, zc + 2, 4.5, 1.8, 'y', 22, 5.2); P.box(M.lid, iw - 6.55, 1.2, zc - 9, 1.1, .5, 6.2); }
    }
    function cPans(P, iw, id) {
      const zc = id / 2;
      pot(P, 5.6, 0, zc + 1, 4.3, 3.4); P.cyl(M.pot, 16.5, 1, zc, 4.6, 1.8, 'y', 22, 5.3); P.box(M.lid, 16, 1.2, zc - 10.5, 1.1, .5, 6);
      if (iw > 26) pot(P, iw - 6, 0, zc - 1, 4.4, 6);
    }
    function goods(P, x0, y, z0, w, d, seed) {
      const r = rng(seed), boxes = [M.kraft, M.cream, M.navy, M.red, M.green];
      let x = x0;
      while (x < x0 + w - 2.4) {
        const k = r();
        if (k < .34) {
          const bw = 2 + r() * 1.6, bh = 6 + r() * 4, bd = Math.min(d, 6 + r() * 2);
          if (x + bw > x0 + w) break;
          P.box(boxes[Math.floor(r() * boxes.length)], x, y, z0 + (d - bd) * r(), bw, bh, bd); x += bw + .35;
        } else if (k < .7) {
          const R = 1.5 + r() * .5, h = 4.5 + r() * 3; if (x + 2 * R > x0 + w) break;
          for (let z = z0 + R + .3; z + R < z0 + d; z += 2 * R + .5) jar(P, jars[Math.floor(r() * jars.length)], x + R, y, z, R, h);
          x += 2 * R + .4;
        } else {
          const R = 1.45; if (x + 2 * R > x0 + w) break;
          for (let z = z0 + R + .3; z + R < z0 + d; z += 2 * R + .4) {
            const m = [M.steel, M.red, M.mustard, M.green][Math.floor(r() * 4)];
            P.cyl(m, x + R, y + 2.1, z, R, 4.2, 'y', 14); if (r() < .45) P.cyl(m, x + R, y + 6.35, z, R, 4.2, 'y', 14);
          }
          x += 2 * R + .4;
        }
      }
    }
    function wallStuff(P, cab) {
      const r = rng(cab.def.at * 7 + 3), zc = 5.8;
      [T, 12 + T, 24 + T].forEach(y => {
        let x = 1.6;
        while (x < cab.w - 5) {
          const k = Math.floor(r() * 4), room = cab.w - 1.6 - x;
          if (k === 0 && room > 9.6) { plates(P, x + 4.6, y, zc, 4.4, 4 + Math.floor(r() * 5)); x += 9.8; }
          else if (k === 1 && room > 6.6) { bowls(P, x + 3.2, y, zc, 3, 2 + Math.floor(r() * 2)); x += 7; }
          else if (k === 2 && room > 6) { for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) P.cyl(M.glass, x + 1.5 + a * 3, y + 2.4, zc - 1.7 + b * 3.4, 1.1, 4.8, 'y', 12, 1.3); x += 6.6; }
          else if (room > 3.6) { const m = [M.cream, M.green, M.navy, M.mustard][Math.floor(r() * 4)]; P.cyl(m, x + 1.6, y + 1.7, zc - 1.6, 1.45, 3.4, 'y', 14); P.cyl(m, x + 1.6, y + 1.7, zc + 2, 1.45, 3.4, 'y', 14); x += 4; }
          else break;
        }
      });
    }

    /* ---------- fronts, handles, moving parts */
    let cur = { style: state.style, hw: byId(Q.hardware, state.hardware) };
    function frontParts(P, s) {
      const w = s.w, h = s.h, F = M.finish, main = s.type === 'drawer' && w > h ? GH : GV;
      let st = s.glass ? 'glass' : cur.style;
      if (st !== 'glass' && (st === 'slab' || h < 7.5 || w < 7)) { P.box(F, 0, 0, 0, w, h, FT, main); return; }
      const fw = cur.style === 'slim' ? .85 : cur.style === 'slab' ? 1.5 : 2.25;
      P.box(F, 0, 0, 0, fw, h, FT, GV); P.box(F, w - fw, 0, 0, fw, h, FT, GV);
      P.box(F, fw, 0, 0, w - 2 * fw, fw, FT, GH); P.box(F, fw, h - fw, 0, w - 2 * fw, fw, FT, GH);
      if (st === 'glass') { P.box(M.glass, fw, fw, .3, w - 2 * fw, h - 2 * fw, .12); return; }
      const pz = st === 'slim' ? .5 : .38;
      P.box(F, fw - .2, fw - .2, .05, w - 2 * fw + .4, h - 2 * fw + .4, pz - .05, main);
      if (st === 'raised') {
        P.box(F, fw + .55, fw + .55, pz, w - 2 * (fw + .55), h - 2 * (fw + .55), .14, main);
        P.box(F, fw + 1.25, fw + 1.25, pz + .14, w - 2 * (fw + 1.25), h - 2 * (fw + 1.25), .16, main);
      }
    }
    function handleParts(P, s) {
      const k = s.handle; if (!k) return;
      const H = M.hw, knob = cur.hw.kind === 'knob' && s.type === 'door';
      const len = s.type === 'drawer' ? clamp(s.w * .34, 4, 9) : 6, so = 1.15;
      const y = k.y != null ? k.y : k.edge === 'top' ? s.h - 2.5 - (knob ? .25 : len / 2) : 2.5 + (knob ? .25 : len / 2);
      if (knob) { P.cyl(H, k.x, y, FT + .3, .2, .8, 'z', 10); P.cyl(H, k.x, y, FT + .82, .62, .34, 'z', 18, .5); return; }
      if (k.ori === 'v') { P.cyl(H, k.x, y, FT + so, .2, len, 'y', 10); [-1, 1].forEach(q => P.cyl(H, k.x, y + q * (len / 2 - .8), FT + so / 2 - .2, .16, so + .4, 'z', 8)); }
      else { P.cyl(H, k.x, y, FT + so, .2, len, 'x', 10); [-1, 1].forEach(q => P.cyl(H, k.x + q * (len / 2 - .8), y, FT + so / 2 - .2, .16, so + .4, 'z', 8)); }
    }
    function fillSlot(s) {
      s.holder.children.slice().forEach(m => { m.geometry.dispose(); s.holder.remove(m); });
      const P = new Parts(); frontParts(P, s); handleParts(P, s); P.build(s.holder);
    }
    function addFront(cab, parent, x, y, z, w, h, type, handle, more) {
      const holder = new THREE.Group(); holder.position.set(inch(x), inch(y), inch(z)); parent.add(holder);
      const s = Object.assign({ holder, w, h, type, handle }, more); cab.slots.push(s); return s;
    }
    function addDoor(cab, x, y, w, h, hinge, o) {
      o = o || {};
      const pivot = new THREE.Group(); pivot.position.set(inch(hinge === 'L' ? x : x + w), inch(y), inch(cab.d)); cab.body.add(pivot);
      const g = GAP / 2, fw = w - GAP;
      addFront(cab, pivot, hinge === 'L' ? g : -w + g, g, 0, fw, h - GAP, 'door', { x: hinge === 'L' ? fw - 1.3 : 1.3, edge: o.edge || 'top', ori: 'v' }, { glassable: !!o.glassable });
      cab.movers.push({ obj: pivot, swing: (hinge === 'L' ? -1 : 1) * (o.angle || 105) * Math.PI / 180, order: 0 });
    }
    function addDrawer(cab, x, y, w, h, o) {
      const d = cab.d, grp = new THREE.Group(), g = GAP / 2; cab.body.add(grp);
      addFront(cab, grp, x + g, y + g, d, w - GAP, h - GAP, 'drawer', { x: (w - GAP) / 2, y: (h - GAP) / 2, ori: 'h' });
      const bw = w - 3.6, bd = d - 3.5, bh = o.boxH || Math.max(3, Math.min(h - 2.2, 9)), bx = x + (w - bw) / 2, by = y + 1.1, bz = d - bd, B = M.box, P = new Parts();
      P.box(B, bx, by, bz, .5, bh, bd, GH); P.box(B, bx + bw - .5, by, bz, .5, bh, bd, GH);
      P.box(B, bx + .5, by, bz, bw - 1, bh, .5, GH); P.box(B, bx + .5, by, d - .5, bw - 1, bh, .5, GH);
      P.box(B, bx + .5, by + .4, bz + .5, bw - 1, .25, bd - 1, GV);
      P.build(grp);
      if (o.content) {
        const cg = new THREE.Group(); cg.position.set(inch(bx + .5), inch(by + .65), inch(bz + .5)); grp.add(cg);
        const C = new Parts(); o.content(C, bw - 1, bd - 1); C.build(cg);
        if (o.org) cab.orgs.push(cg);
      }
      cab.movers.push({ obj: grp, slide: inch((bd - 1.5) * (o.ext || 1)), order: o.order || 0 });
    }
    const rollOn = () => state.extras.rollouts, orgOn = () => state.extras.organizers;
    function addRollout(cab, x, y, w, depth, order, seed) {
      const g = new THREE.Group(), P = new Parts(), z0 = cab.d - T - depth - .3; cab.body.add(g);
      P.box(M.box, x, y, z0, w, .5, depth, GH); goods(P, x + .7, y + .5, z0 + .7, w - 1.4, depth - 1.4, seed); P.build(g);
      const sg = new THREE.Group(), S = new Parts(); g.add(sg);
      S.box(M.box, x, y + .5, z0, .5, 2.6, depth, GH); S.box(M.box, x + w - .5, y + .5, z0, .5, 2.6, depth, GH);
      S.box(M.box, x + .5, y + .5, z0, w - 1, 2.6, .5, GH); S.box(M.box, x + .5, y + .5, z0 + depth - .5, w - 1, 2.6, .5, GH);
      S.build(sg); cab.rollSides.push(sg);
      cab.movers.push({ obj: g, slide: inch(depth - 2), order, cond: rollOn });
    }
    function carcass(P, cab, o) {
      o = o || {};
      const x0 = o.x0 || 0, w = o.w || cab.w, d = cab.d, toe = o.toe !== false, yb = toe ? TOE : (o.yb || 0), yt = o.yt || cab.h, hh = yt - yb, bd = d - T;
      const I = M.interior, F = M.finish, sk = o.skin ? .15 : 0;
      if (toe) P.box(F, x0, 0, 0, w, TOE, d - TOE_D);
      P.box(F, x0, yb, 0, .2, hh, d, GV); P.box(F, x0 + w - .2, yb, 0, .2, hh, d, GV);
      P.box(I, x0 + .2, yb, 0, T - .2, hh, bd, GV); P.box(I, x0 + w - T, yb, 0, T - .2, hh, bd, GV);
      P.box(I, x0 + T, yb + sk, .25, w - 2 * T, T - sk, bd - .25, GH);
      P.box(I, x0 + T, yb, 0, w - 2 * T, hh, .25, GV);
      if (o.top !== false) P.box(I, x0 + T, yt - T, .25, w - 2 * T, T - sk, bd - .25, GH);
      if (sk) { P.box(F, x0, yb, 0, w, sk, d, GH); P.box(F, x0, yt - sk, 0, w, sk, d, GH); }
      (o.shelves || []).forEach(sy => P.box(I, x0 + T, sy, .25, w - 2 * T, T, bd - 1.5, GH));
      P.box(F, x0 + .2, yb, bd, 1.3, hh, T, GV); P.box(F, x0 + w - 1.5, yb, bd, 1.3, hh, T, GV);
      P.box(F, x0 + 1.5, yb, bd, w - 3, 1.5, T, GH); P.box(F, x0 + 1.5, yt - 1.5, bd, w - 3, 1.5, T, GH);
    }
    const ctop = (P, cab, x, z, w, d) => P.box(M.counter, x, BASE_H, z, w, CT, d, { grain: 'h', cont: cab.uo });
    function addCrown(cab, x0, w) {
      const g = new THREE.Group(), P = new Parts(); cab.body.add(g);
      P.box(M.finish, x0, cab.h, 0, w, 1.4, cab.d + FT + .5, GH); P.box(M.finish, x0, cab.h + 1.4, 0, w, 1.6, cab.d + FT + 1.5, GH);
      P.build(g); cab.crowns.push(g);
    }
    function addLed(cab) {
      const P = new Parts(); P.box(M.led, 1.5, -.35, cab.d - 3.4, cab.w - 3, .35, 1.2); P.build(cab.body);
      const light = new THREE.PointLight('#FFE0B4', 0, 1.7, 2); light.position.set(inch(cab.w / 2), inch(-3.5), inch(cab.d * .55)); cab.body.add(light);
      cab.light = light;
    }

    /* ---------- one builder per cabinet kind */
    const KIND = {
      drawers(cab) {
        const P = new Parts(), w = cab.w, y = BASE_H + CT;
        carcass(P, cab); ctop(P, cab, 0, 0, w, 25);
        P.boxR(M.beech, w - 9, y + 6.9, 2.2, 10, 14, .8, -.16, 0, 0, GV);              // cutting board against the backsplash
        P.cyl(M.ceramic, 6.5, y + 3.2, 5.5, 2.5, 6.4, 'y', 20, 2.8);                    // utensil crock
        [[-.5, .25], [.6, -.2], [.1, .35]].forEach((a, i) => P.boxR(M.beech, 6.5 + a[0] * 2, y + 8.5, 5.5 + a[1] * 2, .5, 7, .3, a[1], 0, a[0] * .3, GV));
        P.build(cab.body);
        addDrawer(cab, 0, 28, w, 6.5, { ext: .52, order: 0, content: cCutlery, org: true });
        addDrawer(cab, 0, 16.5, w, 11.5, { ext: .76, order: 1, content: cSpices, org: true, boxH: 5 });
        addDrawer(cab, 0, TOE, w, 12, { ext: 1, order: 2, content: cPegs, org: true, boxH: 6 });
      },
      spice(cab) {
        const P = new Parts(), w = cab.w, d = cab.d;
        carcass(P, cab); ctop(P, cab, 0, 0, w, 25); P.build(cab.body);
        const g = new THREE.Group(), R = new Parts(), x0 = 2, rw = w - 4, z0 = 2.5, rd = d - 3, r = rng(91); cab.body.add(g);
        addFront(cab, g, GAP / 2, TOE + GAP / 2, d, w - GAP, 30 - GAP, 'pull', { x: (w - GAP) / 2, edge: 'top', ori: 'v' });
        R.box(M.box, x0, 5.6, z0, rw, 27, .5, GV);
        [5.6, 15, 24.4].forEach((y, row) => {
          R.box(M.box, x0, y, z0, rw, .5, rd, GH);
          R.box(M.steel, x0, y + 2.6, z0, .2, .2, rd); R.box(M.steel, x0 + rw - .2, y + 2.6, z0, .2, .2, rd);
          for (let z = z0 + 2.2; z < d - 2; z += 3.2) {
            if (row === 0) { const m = r() < .5 ? M.amber : M.olive; R.cyl(m, w / 2, y + 4, z, 1.25, 7, 'y', 14); R.cyl(m, w / 2, y + 8.1, z, .5, 1.4, 'y', 10); R.cyl(M.lid, w / 2, y + 9, z, .56, .5, 'y', 10); }
            else jar(R, jars[Math.floor(r() * jars.length)], w / 2, y + .5, z, 1.25, 3.6 + r() * 1.6);
          }
        });
        R.build(g);
        cab.movers.push({ obj: g, slide: inch(d - 4.5), order: 0 });
      },
      waste(cab) {
        const P = new Parts(), w = cab.w, d = cab.d;
        carcass(P, cab); ctop(P, cab, 0, 0, w, 25); P.build(cab.body);
        const g = new THREE.Group(), R = new Parts(); cab.body.add(g);
        addFront(cab, g, GAP / 2, TOE + GAP / 2, d, w - GAP, 30 - GAP, 'pull', { x: (w - GAP) / 2, y: 30 - GAP - 3.2, ori: 'h' });
        R.box(M.box, 2.3, 5.6, 2, w - 4.6, .6, d - 2.2, GH);
        R.box(M.steel, 2.3, 22.5, 2, .25, .25, d - 2.2); R.box(M.steel, w - 2.55, 22.5, 2, .25, .25, d - 2.2);
        [[M.bin, 7.2], [M.bin2, 17.4]].forEach(b => { R.prism(b[0], w / 2, 6.2, b[1], 11.4, 9.4, 17.5, .84); R.box(M.lid, w / 2 - 5.3, 23.2, b[1] - 4.3, 10.6, .3, 8.6); });
        R.build(g);
        cab.movers.push({ obj: g, slide: inch(d - 4), order: 0 });
      },
      sink(cab) {
        const P = new Parts(), w = cab.w, S = M.steel;
        carcass(P, cab, { top: false });
        ctop(P, cab, 0, 0, w, 3.5); ctop(P, cab, 0, 20.5, w, 4.5); ctop(P, cab, 0, 3.5, 3, 17); ctop(P, cab, w - 3, 3.5, 3, 17);
        P.box(S, 3, 26.5, 3.5, w - 6, .3, 17); P.box(S, 3, 26.5, 3.5, .3, 8.2, 17); P.box(S, w - 3.3, 26.5, 3.5, .3, 8.2, 17);
        P.box(S, 3, 26.5, 3.5, w - 6, 8.2, .3); P.box(S, 3, 26.5, 20.2, w - 6, 8.2, .3); P.cyl(M.dark, w / 2, 26.86, 12, 1.6, .12, 'y', 18);
        const fy = BASE_H + CT;
        P.cyl(S, w / 2, fy + .6, 1.9, .95, 1.2, 'y', 16); P.cyl(S, w / 2, fy + 6.6, 1.9, .42, 11, 'y', 12);
        const arc = new THREE.TorusGeometry(3.2 * IN, .42 * IN, 8, 20, Math.PI); arc.rotateY(-Math.PI / 2); arc.translate(inch(w / 2), inch(fy + 12.1), inch(5.1)); P.geo(S, arc);
        P.cyl(S, w / 2, fy + 10.9, 8.3, .42, 2.4, 'y', 12); P.box(S, w / 2 + 1, fy + .9, 1.6, 2.4, .35, .6);
        P.build(cab.body);
        addFront(cab, cab.body, GAP / 2, 28 + GAP / 2, cab.d, w - GAP, 6.5 - GAP, 'drawer', null);
        addDoor(cab, 0, TOE, w / 2, 23.5, 'L'); addDoor(cab, w / 2, TOE, w / 2, 23.5, 'R');
        const g = new THREE.Group(), R = new Parts(), r = rng(57); cab.body.add(g);
        R.box(M.box, 9, 5.6, 4, 18, .5, 16, GH);
        R.box(S, 9, 8.6, 4, .25, .25, 16); R.box(S, 26.75, 8.6, 4, .25, .25, 16); R.box(S, 9, 8.6, 19.75, 18, .25, .25);
        for (let i = 0; i < 4; i++) { const m = [M.navy, M.mustard, M.cream, M.green][i], x = 11.6 + i * 4.3, z = 9 + (i % 2) * 6; R.cyl(m, x, 10.1, z, 1.5, 8, 'y', 14); R.cyl(M.lid, x, 14.6, z, .7, 1.2, 'y', 10); R.box(M.lid, x - .5, 15.2, z - .5, 1, .8, 2.4); }
        R.build(g); cab.orgs.push(g);
        cab.movers.push({ obj: g, slide: inch(13), order: 3, cond: orgOn });
      },
      blind(cab) {
        const P = new Parts(), F = M.finish, d = cab.d;
        P.box(F, 0, 0, 0, 24, TOE, d - TOE_D); P.box(F, 0, TOE, 0, 24, 30, d, GV);        // the half that hides in the corner
        P.box(F, 0, 0, 24, 24.8 - TOE_D, TOE, 3); P.box(F, 0, TOE, 24, 24.8, 30, 3, GV);    // corner filler, so the next run's pull-out clears this door
        carcass(P, cab, { x0: 24, w: 18 });
        P.box(F, 24, TOE, d - T, 3, 30, T + FT - .1, GV);                                  // filler
        ctop(P, cab, 0, 0, 42, 24); ctop(P, cab, 25, 24, 17, 1); ctop(P, cab, 0, 24, 25, 3);
        P.build(cab.body);
        addDoor(cab, 27, TOE, 15, 30, 'L', { angle: 92 });
        const g = new THREE.Group(), R = new Parts(), S = M.steel; cab.body.add(g);
        [6.2, 19].forEach((y, i) => {
          const x = 27.9, w = 12.2, z = 3.2, dd = 17.5;
          R.box(S, x, y, z, w, .25, dd);
          [[x, z], [x + w - .25, z], [x, z + dd - .25], [x + w - .25, z + dd - .25]].forEach(c => R.box(S, c[0], y, c[1], .25, 3.4, .25));
          R.box(S, x, y + 3.2, z, .25, .25, dd); R.box(S, x + w - .25, y + 3.2, z, .25, .25, dd); R.box(S, x, y + 3.2, z, w, .25, .25); R.box(S, x, y + 3.2, z + dd - .25, w, .25, .25);
          if (i) { pot(R, x + w / 2, y + .25, z + 5.2, 4, 4.4); R.cyl(M.pot, x + w / 2, y + 1.2, z + 13, 3.9, 1.8, 'y', 20, 4.5); }
          else { pot(R, x + w / 2, y + .25, z + 12, 4.4, 6); R.cyl(M.steel, x + w / 2, y + 1.6, z + 4.6, 3.2, 2.8, 'y', 20, 3.8); }
        });
        R.build(g); cab.orgs.push(g);
        cab.movers.push({ obj: g, slide: inch(15), order: 3, cond: orgOn });
      },
      wall(cab) {
        const P = new Parts(), w = cab.w, h = cab.h;
        carcass(P, cab, { toe: false, skin: true, shelves: [12, 24] }); wallStuff(P, cab); P.build(cab.body);
        if (cab.def.doors === 1) addDoor(cab, 0, 0, w, h, 'L', { angle: 85, edge: 'bottom', glassable: cab.def.glassable });
        else { addDoor(cab, 0, 0, w / 2, h, 'L', { edge: 'bottom', glassable: cab.def.glassable }); addDoor(cab, w / 2, 0, w / 2, h, 'R', { edge: 'bottom', glassable: cab.def.glassable }); }
        addCrown(cab, 0, w); addLed(cab);
      },
      pantry(cab) {
        const P = new Parts(), w = cab.w;
        carcass(P, cab, { skin: true, shelves: [33.75, 62, 75] });
        goods(P, 1.6, 62.75, 2, w - 3.2, 17, 61); goods(P, 1.6, 75.75, 2, w - 3.2, 17, 62);
        P.build(cab.body);
        addDoor(cab, 0, TOE, w, 30, 'R', { angle: 100, edge: 'top' });
        addDoor(cab, 0, 34.5, w, 55.5, 'R', { angle: 100, edge: 'bottom' });
        [6, 19.5, 36.5, 49.5].forEach((y, i) => addRollout(cab, 1.7, y, w - 3.4, 20, 3 + i, 63 + i));
        addCrown(cab, 0, w);
      },
      fridge(cab) {
        const P = new Parts(), F = M.finish, d = cab.d, w = cab.w;
        P.box(F, 0, 0, 0, 1.5, cab.h, d, GV); P.box(F, w - 1.5, 0, 0, 1.5, cab.h, d, GV);
        carcass(P, cab, { x0: 1.5, w: w - 3, toe: false, yb: 72, skin: true });
        P.build(cab.body);
        addDoor(cab, 1.5, 72, (w - 3) / 2, 18, 'L', { edge: 'bottom' }); addDoor(cab, w / 2, 72, (w - 3) / 2, 18, 'R', { edge: 'bottom' });
        addCrown(cab, 0, w);
      },
      island(cab) {
        const P = new Parts(), F = M.finish, y = BASE_H + CT;
        carcass(P, cab, { x0: 0, w: 36 }); carcass(P, cab, { x0: 36, w: 36 });
        P.box(F, 0, 0, -1, 72, BASE_H, 1, GV);
        P.box(M.counter, -1, BASE_H, -13, 74, CT, 38, { grain: 'h', cont: 0 });
        // fruit bowl
        P.cyl(M.ceramic, 50, y + 1.3, 4, 3, 2.6, 'y', 26, 6.2);
        [[-1.8, -.8], [1.6, -1.2], [.2, 1.7], [-.6, .2]].forEach((a, i) => { const s = new THREE.SphereGeometry(1.35 * IN, 14, 10); s.translate(inch(50 + a[0]), inch(y + 2.6 + (i === 3 ? 1.5 : 0)), inch(4 + a[1])); P.geo(M.lemon, s); });
        // stools on the room side
        [14, 36, 58].forEach(x => {
          const z = -19;
          P.cyl(M.beech, x, 25.2, z, 6.4, 1.5, 'y', 26);
          [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]].forEach(a => P.cyl(M.dark, x + a[0], 12.3, z + a[1], .45, 24.6, 'y', 8));
          const ring = new THREE.TorusGeometry(5.9 * IN, .3 * IN, 6, 24); ring.rotateX(Math.PI / 2); ring.translate(inch(x), inch(8.5), inch(z)); P.geo(M.dark, ring);
        });
        P.build(cab.body);
        addDrawer(cab, 0, 28, 36, 6.5, { ext: .52, order: 0, content: cCutlery, org: true });
        addDrawer(cab, 0, 16.5, 36, 11.5, { ext: .76, order: 1, content: cPans, boxH: 6 });
        addDrawer(cab, 0, TOE, 36, 12, { ext: 1, order: 2, content: cPots, boxH: 7 });
        addDoor(cab, 36, TOE, 18, 30, 'L'); addDoor(cab, 54, TOE, 18, 30, 'R');
        addRollout(cab, 37.7, 6.2, 32.6, 20, 3, 81); addRollout(cab, 37.7, 19.5, 32.6, 20, 4, 82);
      }
    };

    /* ---------- cabinets */
    const SIZE = { wall: [36, 12, 54], pantry: [90, 24, 0], fridge: [90, 25, 0] };
    const FOCUS = { wall: [.12, 2.4], pantry: [.2, 3.9], fridge: [.14, 4.1], island: [1.22, 3.0] };
    const cabs = [], cabById = {};
    const cabRoot = new THREE.Group(); scene.add(cabRoot);
    Q.cabinets.forEach(def => {
      const sz = SIZE[def.kind] || [BASE_H, 24, 0];
      const cab = {
        def, w: def.dim[0], h: sz[0], d: sz[1], y: sz[2], slots: [], movers: [], orgs: [], rollSides: [], crowns: [], light: null,
        root: new THREE.Group(), anim: new THREE.Group(), body: new THREE.Group(),
        openT: 0, remT: 0, introT: 1, introWait: 0, pop: 0, popWait: 0, present: true, force: false,
        hasTop: !!def.top
      };
      if (def.run === 'back') { cab.root.position.set(inch(def.at), inch(cab.y), 0); cab.frontYaw = 0; cab.yawOff = .35; cab.dimHi = true; cab.uo = def.at * IN; }
      else if (def.run === 'left') { cab.root.position.set(0, inch(cab.y), inch(def.at + cab.w)); cab.root.rotation.y = Math.PI / 2; cab.frontYaw = Math.PI / 2; cab.yawOff = -.35; cab.dimHi = false; cab.uo = -(def.at + cab.w) * IN; }
      else { cab.root.position.set(inch(138), 0, inch(91)); cab.root.rotation.y = Math.PI; cab.frontYaw = Math.PI; cab.yawOff = .12; cab.dimHi = true; cab.uo = 0; }
      cab.center = new V3(inch(cab.w / 2), inch(cab.h / 2), inch(cab.d / 2));
      cab.anim.position.copy(cab.center); cab.body.position.copy(cab.center).negate();
      cab.root.add(cab.anim); cab.anim.add(cab.body); cab.body.userData.cab = cab;
      KIND[def.kind](cab);
      cab.maxOrder = cab.movers.reduce((a, m) => Math.max(a, m.order), 0);
      cab.slots.forEach(fillSlot);
      if (cab.slots.filter(s => s.handle).length !== def.handles) console.warn('Handle count in catalog differs from model for', def.code);
      // dashed outline that stays behind when the cabinet is removed
      const gb = new THREE.BoxGeometry(inch(cab.w), inch(cab.h), inch(cab.d));
      cab.ghost = new THREE.LineSegments(new THREE.EdgesGeometry(gb), new THREE.LineDashedMaterial({ color: '#56635E', dashSize: .05, gapSize: .04, transparent: true, opacity: 0 }));
      cab.ghost.computeLineDistances(); cab.ghost.position.copy(cab.center); cab.ghost.visible = false;
      cab.ghostPick = new THREE.Mesh(gb, new THREE.MeshBasicMaterial({ visible: false })); cab.ghostPick.position.copy(cab.center); cab.ghostPick.userData.cab = cab;
      cab.root.add(cab.ghost, cab.ghostPick);
      cabRoot.add(cab.root); cabs.push(cab); cabById[def.id] = cab;
    });

    /* ---------- room, appliances, lights */
    const room = new THREE.Group(); room.userData.block = true; scene.add(room);
    (function buildRoom() {
      const P = new Parts(), WH = 100, BW = 168, LW = 135, TH = 5, S = M.steel;
      const plat = new THREE.Mesh(boxGeo(inch(BW + 46), inch(4), inch(LW + 54), { off: [0, 0, 0] }), [M.plinth, M.plinth, M.floor, M.plinth, M.plinth, M.plinth]);
      plat.position.set(inch((BW + 46) / 2 - TH), inch(-2), inch((LW + 54) / 2 - TH)); plat.receiveShadow = true; room.add(plat);
      // walls are single-sided so they vanish when the camera goes behind them
      P.quad(M.wall, [-TH, 0, 0], [BW + TH, 0, 0], [0, WH, 0]);
      P.quad(M.wall, [0, 0, LW], [0, 0, -LW], [0, WH, 0]);
      P.quad(M.cut, [-TH, WH, 0], [BW + TH, 0, 0], [0, 0, -TH]);
      P.quad(M.cut, [-TH, WH, LW], [TH, 0, 0], [0, 0, -LW]);
      P.quad(M.cut, [BW, 0, 0], [0, 0, -TH], [0, WH, 0]);
      P.quad(M.cut, [-TH, 0, LW], [TH, 0, 0], [0, WH, 0]);
      P.box(M.trim, 156, 0, 0, 12, 4, .6); P.box(M.trim, 0, 0, 123, .6, 4, 12);
      // backsplash tile
      const cy = BASE_H + CT;
      P.quad(M.tile, [0, cy, .2], [117, 0, 0], [0, 54 - cy, 0], [0, cy * IN]);
      P.quad(M.tile, [51, 54, .2], [30, 0, 0], [0, 20, 0], [51 * IN, 54 * IN]);
      P.quad(M.tile, [.2, cy, 105], [0, 0, -105], [0, 44 - cy, 0], [0, cy * IN]);
      P.quad(M.tile, [.2, 44, 105], [0, 0, -24], [0, 10, 0], [0, 44 * IN]);
      P.quad(M.tile, [.2, 44, 45], [0, 0, -45], [0, 10, 0], [60 * IN, 44 * IN]);
      // window over the sink
      P.quad(M.sky, [.3, 44, 81], [0, 0, -36], [0, 40, 0]);
      P.box(M.trim, 0, 41, 42, 2.4, 3, 42); P.box(M.trim, 0, 84, 42, 1, 3, 42); P.box(M.trim, 0, 44, 42, 1, 40, 3); P.box(M.trim, 0, 44, 81, 1, 40, 3);
      P.box(M.trim, 0, 63.25, 45, .8, 1.5, 36); P.box(M.trim, 0, 44, 62.25, .8, 40, 1.5);
      // range
      const rx = 51.15, rw = 29.7;
      P.box(S, rx, .8, 0, rw, 35.2, 25.5); P.box(M.dark, rx, 0, 1, rw, .8, 23.5); P.box(M.black, rx, 36, 0, rw, .35, 26.3);
      [[8, 7.5, 3.4], [21.7, 7.5, 2.7], [8, 18.5, 2.7], [21.7, 18.5, 3.4]].forEach(b => { P.cyl(M.burner, rx + b[0], 36.42, b[1], b[2], .12, 'y', 28); P.cyl(M.black, rx + b[0], 36.45, b[1], b[2] - .7, .12, 'y', 28); });
      P.box(S, rx, 30.6, 25.5, rw, 5.4, 1);
      for (let i = 0; i < 5; i++) P.cyl(M.dark, rx + 4.4 + i * 5.2, 33.3, 26.9, .85, 1, 'z', 16);
      P.box(S, rx + .4, 5.6, 25.5, rw - .8, 24.4, 1.2); P.box(M.black, rx + 4, 10.5, 26.72, rw - 8, 13, .06);
      P.cyl(S, rx + rw / 2, 27.4, 28.4, .42, rw - 5, 'x', 12); [-1, 1].forEach(q => P.cyl(S, rx + rw / 2 + q * (rw / 2 - 4), 27.4, 27.5, .3, 1.8, 'z', 8));
      P.box(S, rx + .4, 1, 25.5, rw - .8, 4.2, 1.1);
      // hood
      P.box(S, 51, 65, 0, 30, 1.2, 19.5); P.prism(S, 66, 66.2, 9.75, 12.5, 8.1, 6, 2.4); P.box(S, 60, 72.2, 0, 12, 21.8, 13.5);
      // refrigerator
      const fx = 118.7, fw = 35.6;
      P.box(M.dark, fx, 0, 0, fw, 69.5, 26.5); P.box(M.black, fx + .5, 0, 26.5, fw - 1, 2.4, 1);
      P.box(S, fx, 26.2, 26.5, fw / 2 - .1, 43.3, 2.2); P.box(S, fx + fw / 2 + .1, 26.2, 26.5, fw / 2 - .1, 43.3, 2.2); P.box(S, fx, 2.6, 26.5, fw, 23.2, 2.2);
      [-1, 1].forEach(q => { P.cyl(S, fx + fw / 2 + q * 1.7, 47, 30.4, .4, 30, 'y', 10); [-13, 13].forEach(o => P.cyl(S, fx + fw / 2 + q * 1.7, 47 + o, 29.5, .28, 1.8, 'z', 8)); });
      P.cyl(S, fx + fw / 2, 22.6, 30.4, .4, fw - 8, 'x', 10); [-1, 1].forEach(q => P.cyl(S, fx + fw / 2 + q * (fw / 2 - 6), 22.6, 29.5, .28, 1.8, 'z', 8));
      P.build(room);
      // dishwasher sits on the sink run, so it is built in that run's local frame
      const dw = new THREE.Group(), D = new Parts(); dw.position.set(0, 0, inch(105)); dw.rotation.y = Math.PI / 2; room.add(dw);
      D.box(M.finish, 0, 0, 0, 24, TOE, 21); D.box(M.dark, .2, TOE, 0, 23.6, 30, 23); D.box(S, .3, TOE + .2, 23, 23.4, 29.6, 1.3);
      D.cyl(S, 12, 30.4, 25.6, .4, 19, 'x', 10); [-1, 1].forEach(q => D.cyl(S, 12 + q * 8, 30.4, 24.8, .28, 1.6, 'z', 8));
      D.box(M.counter, 0, BASE_H, 0, 24, CT, 25, { grain: 'h', cont: -105 * IN });
      D.build(dw);
    })();

    scene.add(new THREE.HemisphereLight('#FFFFFF', '#CBC4B6', .3));
    const sun = new THREE.DirectionalLight('#FFF3E0', 2.35);
    sun.position.set(5.6, 7.6, 6.4); sun.target.position.set(1.7, .5, 1.5); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
    Object.assign(sun.shadow.camera, { left: -4.6, right: 4.6, top: 4.6, bottom: -4.6, near: 1, far: 24 });
    scene.add(sun, sun.target);
    const winLight = new THREE.PointLight('#EAF2FF', 2.2, 5, 2); winLight.position.set(.55, 1.65, 1.6); scene.add(winLight);
    (function buildEnv() {
      const s = new THREE.Scene();
      s.add(new THREE.Mesh(new THREE.BoxGeometry(12, 7, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(.16, .17, .16), side: THREE.BackSide })));
      const panel = (w, h, x, y, z, rx, ry, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * .96), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); s.add(m); };
      panel(6, 6, 0, 3.4, 0, Math.PI / 2, 0, .8); panel(4, 3, 5.9, .6, 1, 0, -Math.PI / 2, 3.2); panel(4, 2.5, -1, .4, 5.9, 0, Math.PI, 1.2); panel(3, 2, -5.9, .5, -1, 0, Math.PI / 2, .7);
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(s, .035).texture; pm.dispose();
    })();
    scene.updateMatrixWorld(true);

    /* ---------- dimension lines for the selected cabinet */
    const dimLines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#7A5A1E', depthTest: false, transparent: true }));
    dimLines.renderOrder = 10; dimLines.frustumCulled = false; dimLines.visible = false; scene.add(dimLines);
    const dimMid = [new V3(), new V3(), new V3()], dimEls = [els.dimW, els.dimH, els.dimD];
    function setDims(cab) {
      if (!cab) { dimLines.visible = false; dimEls.forEach(e => { e.hidden = true; }); return; }
      const w = cab.w, h = cab.h, d = cab.d, top = h + (cab.hasTop ? CT : 0) + 3, xs = cab.dimHi ? w + 3 : -3, zf = d + 1.6, t = 1.1, pts = [];
      const seg = (a, b, tk, i) => {
        const A = cab.root.localToWorld(new V3(inch(a[0]), inch(a[1]), inch(a[2]))), B = cab.root.localToWorld(new V3(inch(b[0]), inch(b[1]), inch(b[2])));
        pts.push(A, B); dimMid[i].copy(A).lerp(B, .5);
        [a, b].forEach(p => pts.push(cab.root.localToWorld(new V3(inch(p[0] - tk[0]), inch(p[1] - tk[1]), inch(p[2] - tk[2]))), cab.root.localToWorld(new V3(inch(p[0] + tk[0]), inch(p[1] + tk[1]), inch(p[2] + tk[2])))));
      };
      seg([0, top, zf], [w, top, zf], [0, t, 0], 0);
      seg([xs, 0, zf], [xs, h, zf], [t, 0, 0], 1);
      seg([xs, top, 0], [xs, top, d], [0, t, 0], 2);
      dimLines.geometry.dispose(); dimLines.geometry = new THREE.BufferGeometry().setFromPoints(pts); dimLines.visible = true;
      cab.def.dim.forEach((v, i) => { dimEls[i].textContent = inchText(v); dimEls[i].hidden = false; });
    }

    /* ---------- camera rig: orbit around a target; walking is an orbit of almost zero radius at eye height */
    const KEYS = ['x', 'y', 'z', 'yaw', 'pitch', 'dist', 'fov'];
    const view = { x: 1.95, y: .8, z: 1.45, yaw: .78, pitch: .5, dist: 9, fov: 34 }, want = Object.assign({}, view);
    let fly = null, mode = 'orbit', W = 1, H = 1, dirty = true;
    function homePose() { const fit = clamp(1.5 / (camera.aspect || 1.5), 1, 2.3); return { x: 1.95, y: .8, z: 1.45, yaw: .78, pitch: .5, dist: 8.2 * fit, fov: 34 }; }
    function walkPose() { return { x: 4.3, y: 1.56, z: 3.8, yaw: .8, pitch: .06, dist: .02, fov: 62 }; }
    function focusPose(id) {
      const c = cabById[id], k = c.def.kind, f = FOCUS[k] || [.72, 1.95], isl = k === 'island';
      const t = c.root.localToWorld(new V3(inch(c.w / 2), inch(k === 'fridge' ? 56 : c.h / 2), inch(c.d + (isl ? 10 : 4))));
      return { x: t.x, y: t.y, z: t.z, yaw: c.frontYaw + c.yawOff, pitch: f[0], dist: f[1] + (isl ? 0 : Math.max(0, c.w - 18) * IN * .55), fov: 44 };
    }
    function placeCamera() {
      const cp = Math.cos(view.pitch);
      camera.position.set(view.x + view.dist * Math.sin(view.yaw) * cp, view.y + view.dist * Math.sin(view.pitch), view.z + view.dist * Math.cos(view.yaw) * cp);
      camera.lookAt(view.x, view.y, view.z);
      if (Math.abs(camera.fov - view.fov) > .01) { camera.fov = view.fov; camera.updateProjectionMatrix(); }
    }
    function flyTo(pose, ms) {
      const p = Object.assign({}, want, pose), tau = Math.PI * 2;
      p.yaw = view.yaw + ((((p.yaw - view.yaw) % tau) + tau * 1.5) % tau - Math.PI);
      if (RM || !ms) { Object.assign(view, p); Object.assign(want, p); fly = null; placeCamera(); dirty = true; return; }
      fly = { a: Object.assign({}, view), b: p, t: 0, dur: ms / 1000 };
    }
    function stepCamera(dt) {
      let moving = false;
      if (fly) {
        fly.t = Math.min(1, fly.t + dt / fly.dur); const k = easeIO(fly.t);
        KEYS.forEach(q => { view[q] = lerp(fly.a[q], fly.b[q], k); }); Object.assign(want, fly.b);
        if (fly.t >= 1) fly = null; moving = true;
      } else {
        const k = 1 - Math.exp(-dt * 11);
        KEYS.forEach(q => { const dl = want[q] - view[q]; if (Math.abs(dl) > 1e-4) { view[q] += dl * k; moving = true; } else view[q] = want[q]; });
      }
      if (moving) placeCamera();
      return moving;
    }
    function limits() {
      if (mode === 'walk') { want.pitch = clamp(want.pitch, -.7, .9); want.x = clamp(want.x, .9, 5); want.z = clamp(want.z, .9, 4.4); want.y = 1.56; want.dist = .02; }
      else { want.pitch = clamp(want.pitch, .03, 1.5); want.dist = clamp(want.dist, 1.1, 18); want.x = clamp(want.x, -1, 6); want.z = clamp(want.z, -1, 5.5); want.y = clamp(want.y, 0, 2.6); }
    }
    function rotate(dx, dy) { const s = mode === 'walk' ? -.6 : 1; want.yaw -= dx * .0055 * s; want.pitch += dy * .0045 * s; limits(); }
    function pan(dx, dy) {
      const k = Math.max(view.dist, 1.2) * Math.tan(view.fov * Math.PI / 360) * 2 / H, sy = Math.sin(view.yaw), cy = Math.cos(view.yaw), sp = Math.sin(view.pitch), cp = Math.cos(view.pitch);
      want.x += (-cy * dx - sy * sp * dy) * k; want.z += (sy * dx - cy * sp * dy) * k; want.y += cp * dy * k; limits();
    }
    function forward(m) { want.x -= Math.sin(view.yaw) * m; want.z -= Math.cos(view.yaw) * m; limits(); }
    function strafe(m) { want.x += Math.cos(view.yaw) * m; want.z -= Math.sin(view.yaw) * m; limits(); }
    function zoom(f) { if (mode === 'walk') forward((1 - f) * 2.2); else { want.dist *= f; limits(); } }

    /* ---------- pointer, wheel and keys */
    const ptrs = new Map(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), held = new Set();
    let drag = null, moved = 0, downAt = 0, pinch = null, hoverPt = null, hoverDirty = false, cand = null, candAt = 0, hover = null, selected = null, openAll = false, pickRoots = [];
    function shown(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
    function pickAt(x, y) {
      ndc.set(x, y); ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObjects(pickRoots, true);
      for (let i = 0; i < hits.length; i++) {
        let o = hits[i].object;
        if (o !== o.userData.cab?.ghostPick && !shown(o)) continue;
        for (; o; o = o.parent) { if (o.userData.cab) return o.userData.cab; if (o.userData.block) return null; }
        return null;
      }
      return null;
    }
    function toNdc(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }; }
    function pinchInfo() { const a = Array.from(ptrs.values()); return { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, cx: (a[0].x + a[1].x) / 2, cy: (a[0].y + a[1].y) / 2 }; }
    canvas.addEventListener('pointerdown', e => {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointers have nothing to capture */ }
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); ui.user(); fly = null; Object.assign(want, view);
      if (ptrs.size === 1) { drag = { pan: e.button === 2 || e.button === 1 || e.shiftKey }; moved = 0; downAt = performance.now(); canvas.classList.add('dragging'); }
      else if (ptrs.size === 2) { pinch = pinchInfo(); drag = null; moved = 99; }
    });
    canvas.addEventListener('pointermove', e => {
      const p = ptrs.get(e.pointerId);
      if (p) {
        const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
        if (ptrs.size === 1 && drag) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 5) { if (drag.pan) pan(dx, dy); else rotate(dx, dy); } }
        else if (ptrs.size === 2 && pinch) { const q = pinchInfo(); zoom(pinch.d / q.d); pan(q.cx - pinch.cx, q.cy - pinch.cy); pinch = q; }
      } else if (e.pointerType === 'mouse') { hoverPt = toNdc(e); hoverDirty = true; }
    });
    function release(e) {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size === 0) {
        canvas.classList.remove('dragging');
        if (e.type === 'pointerup' && moved < 6 && performance.now() - downAt < 600) { const q = toNdc(e), c = pickAt(q.x, q.y); ui.pick(c ? c.def.id : null); }
        if (e.pointerType === 'mouse') { hoverPt = toNdc(e); hoverDirty = true; }
        drag = null;
      }
      pinch = null;
    }
    canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', () => { hoverPt = null; hoverDirty = true; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('wheel', e => { e.preventDefault(); ui.user(); fly = null; zoom(Math.exp(clamp(e.deltaY, -240, 240) * .0012)); }, { passive: false });
    const MOVE = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyQ: 'tl', KeyE: 'tr' };
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') { ui.user(); ui.pick(null); return; }
      const a = document.activeElement;
      if (!MOVE[e.code] || e.metaKey || e.ctrlKey || e.altKey || (a && a !== canvas && a !== document.body)) return;
      held.add(MOVE[e.code]); ui.user(); fly = null; e.preventDefault();
    });
    window.addEventListener('keyup', e => { if (MOVE[e.code]) held.delete(MOVE[e.code]); });
    window.addEventListener('blur', () => held.clear());
    function stepKeys(dt) {
      if (!held.size) return false;
      const v = (mode === 'walk' ? 2.1 : Math.max(1.2, view.dist * .45)) * dt;
      if (held.has('f')) forward(v); if (held.has('b')) forward(-v); if (held.has('l')) strafe(-v); if (held.has('r')) strafe(v);
      if (held.has('tl')) { want.yaw += dt * 1.2; } if (held.has('tr')) { want.yaw -= dt * 1.2; }
      return true;
    }
    function stepHover(now) {
      if (hoverDirty) { hoverDirty = false; const c = hoverPt && !ptrs.size ? pickAt(hoverPt.x, hoverPt.y) : null; if (c !== cand) { cand = c; candAt = now; } canvas.classList.toggle('over', !!c); }
      if (cand !== hover) { if (now - candAt > (cand ? 90 : 260)) { hover = cand; ui.hover(hover ? hover.def.id : null); } return true; }
      return false;
    }

    /* ---------- per-cabinet animation */
    function applyMovers(c) {
      const span = 1 + STAG * c.maxOrder;
      c.movers.forEach(m => {
        const p = m.cond && !m.cond() ? 0 : easeIO(clamp(c.openT * span - STAG * m.order, 0, 1));
        if (m.swing != null) m.obj.rotation.y = m.swing * p; else m.obj.position.z = m.slide * p;
      });
    }
    function poseCab(c) {
      const r = easeIO(c.remT), s = (1 - r) * (1 + .03 * Math.sin(Math.PI * c.pop)) * (c.introT > 0 ? 1 : 0);
      c.anim.visible = s > .002; c.anim.scale.setScalar(Math.max(s, .001));
      c.anim.position.y = c.center.y + r * .45 + (1 - easeOut(c.introT)) * .32;
      c.ghost.visible = c.remT > 0; c.ghost.material.opacity = c.remT * .9;
      if (c.light) c.light.intensity = ledLevel * (1 - r) * .55;
    }
    function stepCab(c, dt) {
      let ch = false;
      const tgt = c.present && (c === hover || c === selected || openAll || c.force) ? 1 : 0;
      if (c.openT !== tgt) {
        const rate = RM ? 99 : (tgt ? 1 / .6 : 1 / .45) / (1 + STAG * c.maxOrder);
        c.openT = tgt > c.openT ? Math.min(1, c.openT + dt * rate) : Math.max(0, c.openT - dt * rate); applyMovers(c); ch = true;
      }
      const rt = c.present ? 0 : 1;
      if (c.remT !== rt) { const sp = RM ? 99 : 2; c.remT = rt > c.remT ? Math.min(1, c.remT + dt * sp) : Math.max(0, c.remT - dt * sp); ch = true; }
      if (c.introT < 1) { c.introWait -= dt; if (c.introWait <= 0) c.introT = Math.min(1, c.introT + dt / .55); ch = true; }
      if (c.pop > 0) { c.popWait -= dt; if (c.popWait <= 0) c.pop = Math.max(0, c.pop - dt / .4); ch = true; }
      if (ch) poseCab(c);
      return ch;
    }

    /* ---------- pushing option changes into the scene */
    let finTween = null, ledLevel = 0, ledWant = 0;
    const ledOff = new THREE.Color('#6E6E69'), ledOn = new THREE.Color(3.2, 2.5, 1.7);
    function setFinish(instant) {
      const f = byId(Q.finishes, state.finish), wood = f.kind === 'wood', to = new THREE.Color(f.hex);
      if (!!M.finish.map !== wood) { M.finish.map = wood ? tWood : null; M.finish.needsUpdate = true; }
      M.finish.roughness = wood ? .6 : .52;
      if (instant || RM) { M.finish.color.copy(to); finTween = null; } else finTween = { a: M.finish.color.clone(), b: to, t: 0 };
    }
    function setHardware() { const h = byId(Q.hardware, state.hardware); cur.hw = h; M.hw.color.set(h.color); M.hw.metalness = h.metal; M.hw.roughness = h.rough; }
    function setCounter() { const c = byId(Q.counters, state.counter); M.counter.map = counterTex[c.id]; M.counter.roughness = c.rough; M.counter.needsUpdate = true; }
    function refill(ripple) {
      cur.style = state.style;
      cabs.forEach(c => { c.slots.forEach(fillSlot); if (ripple && !RM && c.present) { c.pop = 1; c.popWait = (c.root.position.x + c.root.position.z) * .09; } });
    }
    function setExtras() {
      const ex = state.extras;
      cabs.forEach(c => {
        c.orgs.forEach(g => { g.visible = ex.organizers; }); c.rollSides.forEach(g => { g.visible = ex.rollouts; }); c.crowns.forEach(g => { g.visible = ex.crown; });
        c.slots.forEach(s => { if (s.glassable && !!s.glass !== !!ex.glass) { s.glass = !!ex.glass; fillSlot(s); } });
        applyMovers(c);
      });
      ledWant = ex.led ? 1 : 0; if (RM) { ledLevel = ledWant; M.led.color.copy(ledOff).lerp(ledOn, ledLevel); cabs.forEach(poseCab); }
    }
    function setPresence() {
      cabs.forEach(c => { c.present = !state.removed.has(c.def.id); });
      pickRoots = cabs.map(c => c.present ? c.body : c.ghostPick).concat([room]);
      if (selected) setDims(selected.present ? selected : null);
    }
    function stepFx(dt) {
      let ch = false;
      if (finTween) { finTween.t = Math.min(1, finTween.t + dt / .5); M.finish.color.copy(finTween.a).lerp(finTween.b, easeIO(finTween.t)); if (finTween.t >= 1) finTween = null; ch = true; }
      if (ledLevel !== ledWant) { ledLevel = ledWant > ledLevel ? Math.min(1, ledLevel + dt * 1.6) : Math.max(0, ledLevel - dt * 2.4); M.led.color.copy(ledOff).lerp(ledOn, ledLevel); cabs.forEach(c => { if (c.light) c.light.intensity = ledLevel * (1 - c.remT) * .55; }); ch = true; }
      return ch;
    }
    function sync(p) {
      const all = !p;
      if (all || 'finish' in p) setFinish(all);
      if (all || 'hardware' in p) setHardware();
      if (all || 'counter' in p) setCounter();
      if (all || 'style' in p || 'hardware' in p) refill(!all && 'style' in p);
      if (all || 'extras' in p) setExtras();
      if (all || 'removed' in p) setPresence();
      dirty = true;
    }

    /* ---------- overlays that follow 3D points */
    const tmp = new V3();
    function pin(el, v) {
      tmp.copy(v).project(camera);
      if (tmp.z > 1 || Math.abs(tmp.x) > 1.2 || Math.abs(tmp.y) > 1.2) { el.style.visibility = 'hidden'; return; }
      el.style.visibility = ''; el.style.transform = 'translate(' + ((tmp.x + 1) / 2 * W).toFixed(1) + 'px,' + ((1 - tmp.y) / 2 * H).toFixed(1) + 'px) translate(-50%,-50%)';
    }
    const tagAt = new V3();
    function placeOverlays() {
      if (hover && hover !== selected) { els.tag.hidden = false; hover.root.localToWorld(tagAt.set(inch(hover.w / 2), inch(hover.h + (hover.hasTop ? 8 : 6)), inch(hover.d / 2))); pin(els.tag, tagAt); }
      else els.tag.hidden = true;
      if (dimLines.visible) dimEls.forEach((e, i) => pin(e, dimMid[i]));
    }

    /* ---------- render loop: draws only while something is moving */
    function resize() {
      const r = stage.getBoundingClientRect(); W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
      renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); dirty = true;
    }
    if (window.ResizeObserver) new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);
    resize();
    let last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      let busy = stepKeys(dt);
      busy = stepCamera(dt) || busy;
      busy = stepHover(now) || busy;
      for (let i = 0; i < cabs.length; i++) busy = stepCab(cabs[i], dt) || busy;
      busy = stepFx(dt) || busy;
      if (!busy && !dirty) return;
      dirty = false;
      renderer.render(scene, camera);
      placeOverlays();
    }

    sync(null);
    cabs.forEach(c => { applyMovers(c); poseCab(c); });
    Object.assign(view, homePose()); Object.assign(want, view); placeCamera();
    requestAnimationFrame(frame);

    return {
      sync, flyTo, homePose, walkPose, focusPose,
      intro() {
        if (RM) return;
        const h = homePose();
        Object.assign(view, h, { yaw: h.yaw + .5, dist: h.dist * 1.28, pitch: h.pitch + .12 }); placeCamera(); flyTo(h, 2400);
        cabs.forEach(c => { c.introT = 0; c.introWait = .25 + (c.root.position.x + c.root.position.z) * .16; poseCab(c); });
      },
      select(id) { selected = id ? cabById[id] : null; setDims(selected && selected.present ? selected : null); dirty = true; },
      setOpenAll(v) { openAll = v; },
      force(id, v) { cabById[id].force = v; },
      setMode(m) { if (m === mode) return; mode = m; flyTo(m === 'walk' ? walkPose() : homePose(), 1500); },
      home() { flyTo(mode === 'walk' ? walkPose() : homePose(), 1200); },
      poke() { dirty = true; },
      debug: { view, want, cabs, scene, camera, renderer }
    };
  }

  /* ================================================================== interface */

  const stage = $('#stage'), canvas = $('#scene');
  let S = null, shownTotal = 0, totalAnim = 0, lastLines = {};

  function styleIcon(id) {
    const r = (i, sw) => '<rect x="' + (1 + i) + '" y="' + (1 + i) + '" width="' + (34 - 2 * i) + '" height="' + (46 - 2 * i) + '" rx="1" fill="none" stroke="currentColor" stroke-width="' + (sw || 1.2) + '"/>';
    const inner = id === 'shaker' ? r(6) : id === 'slim' ? r(2.5) : id === 'raised' ? r(6) + r(9.5, 1) : '';
    return '<svg viewBox="0 0 36 48" width="36" height="48" aria-hidden="true">' + r(0, 1.6) + inner + '</svg>';
  }
  function row(name, o, lead, right) {
    return '<label class="opt row"><input type="radio" name="' + name + '" id="' + name + '-' + o.id + '" value="' + o.id + '"><span class="face">' + lead +
      '<span class="tx"><span class="nm">' + L(o.name) + '</span></span><span class="amt">' + right + '</span></span></label>';
  }
  function buildControls() {
    $('#styles').innerHTML = Q.styles.map(o => '<label class="opt tile"><input type="radio" name="style" id="style-' + o.id + '" value="' + o.id + '"><span class="face">' + styleIcon(o.id) +
      '<span class="nm">' + L(o.name) + '</span><span class="diff" data-diff="style:' + o.id + '"></span></span></label>').join('');
    $('#finishes').innerHTML = Q.finishes.map(o => '<label class="opt sw" title="' + L(o.name) + '"><input type="radio" name="finish" id="finish-' + o.id + '" value="' + o.id + '" aria-label="' + L(o.name) +
      '"><span class="chip ' + o.kind + '" style="--c:' + o.hex + '"></span></label>').join('');
    $('#hardware').innerHTML = Q.hardware.map(o => row('hardware', o, '<span class="dot" style="--c:' + o.color + '"></span>', tr('each', { p: money(o.price) }))).join('');
    $('#counters').innerHTML = Q.counters.map(o => row('counter', o, '<span class="dot sq ' + o.id + '"></span>', tr('sqft', { p: money(o.price) }))).join('');
    $('#extras').innerHTML = Q.extras.map(o => '<label class="opt row" data-extra="' + o.id + '"><input type="checkbox" name="extra" id="extra-' + o.id + '" value="' + o.id + '"><span class="face"><span class="box" aria-hidden="true"></span>' +
      '<span class="tx"><span class="nm">' + L(o.name) + '</span><span class="note">' + L(o.note) + '</span></span><span class="amt" data-amt="' + o.id + '"></span></span></label>').join('');
    $('#cabs').innerHTML = Q.cabinets.map(c => '<li data-cab="' + c.id + '"><button type="button" class="pick" data-act="select" data-id="' + c.id + '"><span class="code">' + c.code + '</span><span class="nm">' + L(c.name) +
      '</span><span class="pr"></span></button><button type="button" class="mini" data-act="toggle" data-id="' + c.id + '"></button></li>').join('');
    $$('[data-t]').forEach(el => { el.textContent = tr(el.dataset.t); });
    canvas.setAttribute('aria-label', tr('canvas'));
    $('#cClose').setAttribute('aria-label', tr('close'));
    $('#nogl').textContent = tr('noGl');
    document.documentElement.lang = state.lang;
    $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang)));
  }

  function setTotal(v, instant) {
    const el = $('#total'), from = shownTotal, id = ++totalAnim, t0 = performance.now();
    $('#totalLive').textContent = tr('estimate') + ' ' + money(v);
    if (instant || RM || from === v) { shownTotal = v; el.textContent = money(v); return; }
    (function tick(now) {
      if (id !== totalAnim) return;
      const k = Math.min(1, (now - t0) / 520); shownTotal = Math.round(lerp(from, v, easeOut(k))); el.textContent = money(shownTotal);
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }
  function showDelta(d) {
    const el = $('#delta'); if (!d) return;
    el.textContent = signed(d); el.className = 'delta ' + (d > 0 ? 'up' : 'down');
    void el.offsetWidth; el.classList.add('show');
  }
  function labels() {
    $('#bTour span').textContent = tr(tour.on ? 'stop' : 'tour');
    $('#tourIcon').setAttribute('d', tour.on ? 'M2 2h8v8H2z' : 'M2.5 1.2v9.6L10.5 6z');
    $('#bOpen').textContent = tr(state.openAll ? 'closeAll' : 'openAll'); $('#bOpen').setAttribute('aria-pressed', String(state.openAll));
    $('#bOrbit').textContent = tr('orbit'); $('#bWalk').textContent = tr('walk');
    $('#bOrbit').setAttribute('aria-pressed', String(state.mode === 'orbit')); $('#bWalk').setAttribute('aria-pressed', String(state.mode === 'walk'));
    $('#bReset').textContent = tr('reset'); $('#bFull span').textContent = tr('full'); $('#bCopy').textContent = tr('copy');
    $('#hint').textContent = tr(TOUCH ? 'hintTouch' : state.mode === 'walk' ? 'hintWalk' : 'hintOrbit');
  }
  function dimsText(c) { return tr('dims', { w: inchText(c.dim[0]), h: inchText(c.dim[1]), d: inchText(c.dim[2]) }); }

  function refresh(instant) {
    const e = estimate();
    setTotal(e.total, instant);
    $('#summary').textContent = tr('summary', { n: e.count, h: e.handles, a: e.sqft.toLocaleString(Q.locales[state.lang]) });
    const lines = { lCabs: e.cabs, lHw: e.hardware, lCt: e.counter, lEx: e.extras };
    for (const k in lines) {
      const el = $('#' + k); el.textContent = money(lines[k]);
      if (!instant && lastLines[k] != null && lastLines[k] !== lines[k]) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
      lastLines[k] = lines[k];
    }
    ['style', 'finish', 'hardware', 'counter'].forEach(k => { const el = document.getElementById(k + '-' + state[k]); if (el) el.checked = true; });
    $$('[data-diff]').forEach(el => {
      const kv = el.dataset.diff.split(':'), d = state[kv[0]] === kv[1] ? 0 : estimate({ [kv[0]]: kv[1] }).total - e.total;
      el.textContent = d ? signed(d) : ''; el.className = 'diff' + (d > 0 ? ' up' : d < 0 ? ' down' : '');
    });
    const fin = byId(Q.finishes, state.finish), pct = Math.round((fin.mult - 1) * 100);
    $('#finishNote').textContent = L(fin.name) + ', ' + (pct ? tr('onCabs', { p: '+' + pct + '%' }) : tr('basePrice'));
    $('#hwNote').textContent = e.handles + ' × ' + money(byId(Q.hardware, state.hardware).price);
    $('#ctNote').textContent = e.sqft.toLocaleString(Q.locales[state.lang]) + ' sq ft';
    Q.extras.forEach(o => {
      $('#extra-' + o.id).checked = !!state.extras[o.id];
      $('[data-amt="' + o.id + '"]').textContent = e.avail[o.id] ? '+' + money(e.avail[o.id]) : '–';
      $('[data-extra="' + o.id + '"]').classList.toggle('off', !e.avail[o.id]);
    });
    $$('#cabs li').forEach(li => {
      const id = li.dataset.cab, gone = state.removed.has(id);
      li.classList.toggle('gone', gone); li.classList.toggle('sel', state.selected === id);
      $('.pr', li).textContent = money(e.price[id]); $('.mini', li).textContent = tr(gone ? 'addBack' : 'remove');
    });
    const card = $('#card'), c = state.selected && byId(Q.cabinets, state.selected);
    card.hidden = !c;
    if (c) {
      const gone = state.removed.has(c.id), bits = [];
      if (c.org && state.extras.organizers) bits.push(tr('withOrg', { p: '+' + money(c.org) }));
      if (c.roll && state.extras.rollouts) bits.push(tr('withRoll', { p: '+' + money(c.roll) }));
      card.classList.toggle('gone', gone);
      $('#cCode').textContent = c.code; $('#cName').textContent = L(c.name); $('#cDims').textContent = dimsText(c);
      $('#cInside').innerHTML = '<span>' + tr('inside') + ':</span> ' + L(c.inside);
      $('#cPrice').textContent = money(e.price[c.id]); $('#cNote').textContent = gone ? tr('notIn') : bits.join(', ');
      $('#cToggle').textContent = tr(gone ? 'addBack' : 'remove');
    }
    labels();
  }

  /* one entry point for every change to the design */
  function apply(patch, quiet) {
    const before = estimate().total;
    for (const k in patch) { if (k === 'extras') Object.assign(state.extras, patch.extras); else state[k] = patch[k]; }
    if (S) S.sync(patch);
    refresh();
    if (!quiet) showDelta(estimate().total - before);
  }
  function toggleCab(id) {
    const next = new Set(state.removed);
    if (next.has(id)) next.delete(id); else next.add(id);
    apply({ removed: next });
  }
  function select(id, flyThere) {
    state.selected = id || null;
    if (S) { S.select(state.selected); if (id && flyThere && state.mode === 'orbit') S.flyTo(S.focusPose(id), 1100); }
    refresh(true);
  }
  function setOpenAll(v) { state.openAll = v; if (S) S.setOpenAll(v); labels(); }
  function setMode(m) { state.mode = m; if (S) S.setMode(m); labels(); }

  /* ---------- guided tour */
  const tour = { on: false, id: 0, keep: null };
  function stopTour() {
    if (!tour.on) return;
    tour.on = false; tour.id++;
    Q.cabinets.forEach(c => S.force(c.id, false));
    $('#caption').hidden = true;
    const k = tour.keep; tour.keep = null;
    if (k) apply({ style: k.style, finish: k.finish, extras: k.extras }, true);
    labels();
  }
  async function playTour() {
    if (tour.on) { stopTour(); return; }
    if (!S) return;
    const my = ++tour.id; tour.on = true;
    tour.keep = { style: state.style, finish: state.finish, extras: Object.assign({}, state.extras) };
    select(null); setOpenAll(false); if (state.mode !== 'orbit') setMode('orbit');
    labels(); $('#caption').hidden = false;
    const wait = ms => new Promise((ok, no) => {
      const t0 = performance.now(), iv = setInterval(() => {
        if (tour.id !== my) { clearInterval(iv); no(new Error('stopped')); } else if (performance.now() - t0 >= ms) { clearInterval(iv); ok(); }
      }, 40);
    });
    const cap = i => { $('#capText').textContent = tr('tour' + i); $('#capBars').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map(n => '<i' + (n <= i ? ' class="on"' : '') + '></i>').join(''); };
    const there = id => !state.removed.has(id);
    const visit = async (i, ids, hold, pose) => {
      ids = ids.filter(there); if (!ids.length) return;
      cap(i); S.flyTo(pose || S.focusPose(ids[0]), 1700); await wait(950);
      ids.forEach(id => S.force(id, true)); await wait(hold);
      ids.forEach(id => S.force(id, false)); await wait(450);
    };
    try {
      const h = S.homePose();
      cap(1); S.flyTo(h, 1300); await wait(1100); S.flyTo(Object.assign({}, h, { yaw: h.yaw + .32 }), 4200); await wait(3900);
      await visit(2, ['b3d'], 4300);
      await visit(3, ['bsp'], 3300);
      await visit(4, ['bwb', 'sb'], 3700);
      await visit(5, ['pt'], 4200);
      apply({ extras: { led: true } }, true);
      await visit(6, ['w30', 'w36', 'w21'], 3900, { x: 1.55, y: 1.7, z: .3, yaw: .22, pitch: .1, dist: 3.8, fov: 44 });
      await visit(7, ['isl'], 4400);
      cap(8); S.flyTo(h, 1800); await wait(1900);
      apply({ finish: state.finish === 'navy' ? 'sage' : 'navy' }); await wait(1900);
      apply({ finish: 'oak' }); await wait(1900);
      apply({ style: state.style === 'slab' ? 'shaker' : 'slab' }); await wait(2100);
      apply({ style: tour.keep.style, finish: tour.keep.finish }); await wait(1700);
      stopTour();
    } catch (err) { /* the tour was stopped */ }
  }

  /* ---------- copy the estimate as text */
  function estimateText() {
    const e = estimate(), out = ['QW ' + tr('copyTitle'), ''];
    out.push(tr('style') + ': ' + L(byId(Q.styles, state.style).name), tr('finish') + ': ' + L(byId(Q.finishes, state.finish).name), '');
    Q.cabinets.forEach(c => { if (!state.removed.has(c.id)) out.push(c.code + '  ' + L(c.name) + '  ' + money(e.price[c.id])); });
    out.push('', tr('lHw') + ': ' + L(byId(Q.hardware, state.hardware).name) + ', ' + e.handles + ' × ' + money(byId(Q.hardware, state.hardware).price) + ' = ' + money(e.hardware));
    out.push(tr('lCt') + ': ' + L(byId(Q.counters, state.counter).name) + ', ' + e.sqft + ' sq ft = ' + money(e.counter));
    Q.extras.forEach(o => { if (state.extras[o.id] && e.avail[o.id]) out.push(L(o.name) + ': ' + money(e.avail[o.id])); });
    out.push('', tr('total') + ': ' + money(e.total), tr('sample'));
    return out.join('\n');
  }
  function copyEstimate() {
    const btn = $('#bCopy'), text = estimateText(), done = ok => { btn.textContent = tr(ok ? 'copied' : 'copyFail'); setTimeout(() => { btn.textContent = tr('copy'); }, 2200); };
    const fallback = () => {
      const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-999px;top:0';
      document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (err) { ok = false; } ta.remove(); done(ok);
    };
    try { navigator.clipboard.writeText(text).then(() => done(true), fallback); } catch (err) { fallback(); }
  }

  /* ---------- wiring */
  S = createScene(canvas, stage, { tag: $('#tag'), dimW: $('#dimW'), dimH: $('#dimH'), dimD: $('#dimD') }, {
    user() { if (tour.on) stopTour(); },
    hover(id) {
      if (!id) return;
      const c = byId(Q.cabinets, id), gone = state.removed.has(id);
      $('#tag b').textContent = c.code; $('#tag span').textContent = gone ? tr('removed') : money(estimate().price[id]);
    },
    pick(id) { if (!id || id === state.selected) select(null); else select(id, true); }
  });
  if (!S) { canvas.hidden = true; $('#nogl').hidden = false; }

  buildControls();
  refresh(true);

  $('#panel').addEventListener('change', e => {
    const t = e.target; if (!t.name) return;
    if (tour.on) stopTour();
    if (t.name === 'extra') apply({ extras: { [t.value]: t.checked } }); else apply({ [t.name]: t.value });
  });
  $('#panel').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (tour.on) stopTour();
    if (b.dataset.act === 'toggle') toggleCab(b.dataset.id); else select(b.dataset.id, true);
  });
  $$('[data-lang]').forEach(b => b.addEventListener('click', () => { state.lang = b.dataset.lang; buildControls(); refresh(true); if (S) S.poke(); }));
  $('#bTour').addEventListener('click', playTour);
  $('#bOpen').addEventListener('click', () => { if (tour.on) stopTour(); setOpenAll(!state.openAll); });
  $('#bOrbit').addEventListener('click', () => { if (tour.on) stopTour(); setMode('orbit'); });
  $('#bWalk').addEventListener('click', () => { if (tour.on) stopTour(); select(null); setMode('walk'); });
  $('#bReset').addEventListener('click', () => { if (tour.on) stopTour(); select(null); if (S) S.home(); });
  $('#bFull').addEventListener('click', () => {
    const el = $('.app');
    try { if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen().catch(() => {}); } catch (err) { /* full screen is not available in this frame */ }
  });
  $('#bCopy').addEventListener('click', copyEstimate);
  $('#cClose').addEventListener('click', () => select(null));
  $('#cToggle').addEventListener('click', () => { if (state.selected) toggleCab(state.selected); });

  shownTotal = 0; setTotal(estimate().total);
  if (S) S.intro();
  window.QWapp = { state, apply, select, estimate, scene: S };
})();
