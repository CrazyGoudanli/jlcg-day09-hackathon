// 轻量级纯本地标准 QR Code 生成器（ISO/IEC 18004, Byte Mode, ECC Level L, Versions 1-9）
// 零外部依赖，离线投影大屏输入任意链接即可生成手机可扫的高清二维码
(function (global) {
  'use strict';

  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Versions 1-9, ECC Level L: [dataCodewords, ecPerBlock, numBlocks, alignCenters]
  const VERSIONS = [
    null,
    [19, 7, 1, []],
    [34, 10, 1, [6, 18]],
    [55, 15, 1, [6, 22]],
    [80, 20, 1, [6, 26]],
    [108, 26, 1, [6, 30]],
    [136, 18, 2, [6, 34]],
    [156, 20, 2, [6, 22, 38]],
    [194, 24, 2, [6, 24, 42]],
    [232, 30, 2, [6, 26, 46]]
  ];

  function toUtf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return bytes;
  }

  function bchFormat(ecBits, mask) {
    const data = (ecBits << 3) | mask;
    let d = data << 10;
    const g = 0x537;
    for (let i = 14; i >= 10; i--) {
      if ((d >> i) & 1) d ^= g << (i - 10);
    }
    return ((data << 10) | d) ^ 0x5412;
  }

  function bchVersion(ver) {
    let d = ver << 12;
    const g = 0x1f25;
    for (let i = 17; i >= 12; i--) {
      if ((d >> i) & 1) d ^= g << (i - 12);
    }
    return (ver << 12) | d;
  }

  function buildCodewords(text) {
    const bytes = toUtf8Bytes(text);
    let ver = 0;
    for (let v = 1; v < VERSIONS.length; v++) {
      // Byte mode header: 4 bits mode + 8 bits length = 12 bits; + 4 bits terminator max -> bytes.length + 2 <= capacity
      if (bytes.length + 2 <= VERSIONS[v][0]) {
        ver = v;
        break;
      }
    }
    if (!ver) throw new Error('链接过长，请使用短链接（不超过 230 字节）');

    const [totalData, ecPerBlock, numBlocks] = VERSIONS[ver];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, 8); // Char count (V1-V9)
    for (const b of bytes) pushBits(b, 8);

    const maxBits = totalData * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      data.push(b);
    }
    const padBytes = [0xec, 0x11];
    let p = 0;
    while (data.length < totalData) {
      data.push(padBytes[p % 2]);
      p++;
    }

    const blockSize = totalData / numBlocks;
    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < numBlocks; b++) {
      const slice = data.slice(b * blockSize, (b + 1) * blockSize);
      dataBlocks.push(slice);
      ecBlocks.push(rsEncode(slice, ecPerBlock));
    }

    const interleaved = [];
    for (let i = 0; i < blockSize; i++) {
      for (let b = 0; b < numBlocks; b++) interleaved.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < numBlocks; b++) interleaved.push(ecBlocks[b][i]);
    }

    return { ver, codewords: interleaved };
  }

  function createMatrix(ver) {
    const size = ver * 4 + 17;
    const modules = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setMod = (r, c, val) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      modules[r][c] = val ? 1 : 0;
      isFunc[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          const on =
            (dr >= 0 && dr <= 6 && (dc === 0 || dc === 6)) ||
            (dc >= 0 && dc <= 6 && (dr === 0 || dr === 6)) ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
          setMod(r, c, on);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const centers = VERSIONS[ver][3];
    for (const r of centers) {
      for (const c of centers) {
        if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const on = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setMod(r + dr, c + dc, on);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      if (!isFunc[6][i]) setMod(6, i, i % 2 === 0);
      if (!isFunc[i][6]) setMod(i, 6, i % 2 === 0);
    }

    // Dark module
    setMod(size - 8, 8, 1);

    // Reserve format info cells
    for (let i = 0; i <= 8; i++) {
      if (!isFunc[8][i]) isFunc[8][i] = 1;
      if (!isFunc[i][8]) isFunc[i][8] = 1;
    }
    for (let i = size - 8; i < size; i++) {
      if (!isFunc[8][i]) isFunc[8][i] = 1;
      if (!isFunc[i][8]) isFunc[i][8] = 1;
    }

    // Version info for V7+
    if (ver >= 7) {
      const vBits = bchVersion(ver);
      for (let i = 0; i < 18; i++) {
        const bit = (vBits >> i) & 1;
        const r = Math.floor(i / 3);
        const c = size - 11 + (i % 3);
        setMod(r, c, bit);
        setMod(c, r, bit);
      }
    }

    return { size, modules, isFunc };
  }

  function maskFn(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function applyFormat(modules, size, mask) {
    // ECC Level L = 01
    const fmt = bchFormat(0b01, mask);
    for (let i = 0; i <= 5; i++) modules[8][i] = (fmt >> (14 - i)) & 1;
    modules[8][7] = (fmt >> 8) & 1;
    modules[8][8] = (fmt >> 7) & 1;
    modules[7][8] = (fmt >> 6) & 1;
    for (let i = 9; i < 15; i++) modules[14 - i][8] = (fmt >> (14 - i)) & 1;

    for (let i = 0; i < 7; i++) modules[size - 1 - i][8] = (fmt >> (14 - i)) & 1;
    for (let i = 0; i < 8; i++) modules[8][size - 8 + i] = (fmt >> (7 - i)) & 1;
  }

  function penaltyScore(modules, size) {
    let score = 0;
    // Rule 1: consecutive runs
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (modules[r][c] === modules[r][c - 1]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (modules[r][c] === modules[r - 1][c]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    // Rule 2: 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = modules[r][c];
        if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
          score += 3;
        }
      }
    }
    return score;
  }

  function generateQR(text) {
    const { ver, codewords } = buildCodewords(text);
    const base = createMatrix(ver);
    const { size, isFunc } = base;

    // Place data bits zigzag
    const raw = base.modules.map((row) => new Uint8Array(row));
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const upward = ((right + 1) & 2) === 0;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (!isFunc[r][c]) {
            let bit = 0;
            if (bitIdx < totalBits) {
              bit = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            raw[r][c] = bit;
          }
        }
      }
    }

    // Choose best mask 0..7
    let bestModules = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const cand = raw.map((row) => new Uint8Array(row));
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && maskFn(m, r, c)) cand[r][c] ^= 1;
        }
      }
      applyFormat(cand, size, m);
      const s = penaltyScore(cand, size);
      if (s < bestScore) {
        bestScore = s;
        bestModules = cand;
      }
    }

    return { size, modules: bestModules, version: ver };
  }

  function renderQRToCanvas(canvas, text, opts) {
    const o = Object.assign({ fg: '#030303', bg: '#ffde00', quietZone: 3 }, opts || {});
    const qr = generateQR(text);
    const total = qr.size + o.quietZone * 2;
    const px = canvas.width;
    const cell = Math.floor(px / total);
    const offset = Math.floor((px - cell * total) / 2);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = o.bg;
    ctx.fillRect(0, 0, px, px);
    ctx.fillStyle = o.fg;
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          ctx.fillRect(offset + (c + o.quietZone) * cell, offset + (r + o.quietZone) * cell, cell, cell);
        }
      }
    }
    return qr;
  }

  global.SimpleQR = { generate: generateQR, renderToCanvas: renderQRToCanvas };
})(typeof window !== 'undefined' ? window : globalThis);
