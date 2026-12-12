/* =========================================================
   Tujhi Saath — Biodata Document Reader & AI Field Extractor
   Supports PDF text streams (including FlateDecode via
   DecompressionStream), plain text, and Scanned Images (OCR).
   ========================================================= */
(function (global) {
  'use strict';

  const HEIGHT_OPTIONS = [
    [56, "4' 8\""], [58, "4' 10\""], [60, "5' 0\""], [62, "5' 2\""],
    [63, "5' 3\""], [64, "5' 4\""], [65, "5' 5\""], [66, "5' 6\""],
    [67, "5' 7\""], [68, "5' 8\""], [69, "5' 9\""], [70, "5' 10\""],
    [71, "5' 11\""], [72, "6' 0\""], [74, "6' 2\""]
  ];

  const MONTHS = {
    jan: '01', january: '01', feb: '02', february: '02', mar: '03', march: '03',
    apr: '04', april: '04', may: '05', jun: '06', june: '06',
    jul: '07', july: '07', aug: '08', august: '08', sep: '09', sept: '09', september: '09',
    oct: '10', october: '10', nov: '11', november: '11', dec: '12', december: '12'
  };

  function nearestHeightOption(inches) {
    if (!inches || inches < 48 || inches > 82) return '';
    let best = HEIGHT_OPTIONS[0];
    let diff = Math.abs(inches - best[0]);
    for (const opt of HEIGHT_OPTIONS) {
      const d = Math.abs(inches - opt[0]);
      if (d < diff) {
        best = opt;
        diff = d;
      }
    }
    return best[1];
  }

  function normalizeHeight(val) {
    const s = String(val || '').trim();
    if (!s) return '';
    // Matches 5' 6", 5'6, 5 ft 6 in, 5 feet 6 inches, 5.6
    let m = s.match(/(\d)\s*(?:'|ft|feet)\s*(\d{1,2})?/i);
    if (m) {
      const ft = Number(m[1]);
      const inch = Number(m[2] || 0);
      return nearestHeightOption(ft * 12 + Math.min(11, inch));
    }
    m = s.match(/\b(\d)\.(\d{1,2})\b/);
    if (m && Number(m[1]) >= 4 && Number(m[1]) <= 6) {
      return nearestHeightOption(Number(m[1]) * 12 + Math.min(11, Number(m[2])));
    }
    m = s.match(/(\d{3})\s*cm/i);
    if (m) {
      return nearestHeightOption(Math.round(Number(m[1]) / 2.54));
    }
    return '';
  }

  function normalizeDob(val) {
    const s = String(val || '').trim();
    if (!s) return '';
    // YYYY-MM-DD
    let m = s.match(/\b(19\d\d|200\d)[-\/](0?[1-9]|1[0-2])[-\/](0?[1-9]|[12]\d|3[01])\b/);
    if (m) return `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`;

    // DD/MM/YYYY or DD-MM-YYYY
    m = s.match(/\b(0?[1-9]|[12]\d|3[01])[-\/\s.](0?[1-9]|1[0-2])[-\/\s.](19\d\d|200\d)\b/);
    if (m) return `${m[3]}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;

    // 15 Aug 1998 or 15th August, 1998
    m = s.match(/\b(0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?[\s,.-]+([a-z]{3,9})[\s,.-]+(19\d\d|200\d)\b/i);
    if (m && MONTHS[m[2].toLowerCase()]) {
      return `${m[3]}-${MONTHS[m[2].toLowerCase()]}-${String(m[1]).padStart(2, '0')}`;
    }

    // Aug 15, 1998
    m = s.match(/\b([a-z]{3,9})[\s,.-]+(0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?[\s,.-]+(19\d\d|200\d)\b/i);
    if (m && MONTHS[m[1].toLowerCase()]) {
      return `${m[3]}-${MONTHS[m[1].toLowerCase()]}-${String(m[2]).padStart(2, '0')}`;
    }
    return '';
  }

  function mapChoice(val, table) {
    const low = String(val || '').toLowerCase().trim();
    if (!low) return '';
    for (const [patterns, target] of table) {
      const list = Array.isArray(patterns) ? patterns : [patterns];
      if (list.some(rx => rx.test(low))) return target;
    }
    return '';
  }

  function mapIncome(val) {
    const low = String(val || '').toLowerCase();
    if (!low) return '';
    if (/prefer not|n\/a|undisclosed/i.test(low)) return 'Prefer not to say';
    const numMatch = low.match(/(\d+(?:\.\d+)?)\s*(lpa|lac|lakh|lakhs|cr|crore|k)/i);
    if (numMatch) {
      let n = parseFloat(numMatch[1]);
      const unit = numMatch[2].toLowerCase();
      if (unit.startsWith('cr')) n *= 100;
      else if (unit === 'k') n = (n * 12) / 100; // assume monthly k if small
      if (n < 3) return 'Below 3 LPA';
      if (n < 6) return '3–6 LPA';
      if (n < 10) return '6–10 LPA';
      if (n < 20) return '10–20 LPA';
      return '20+ LPA';
    }
    return '';
  }

  function unescapePdfLiteral(str) {
    return str
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\n')
      .replace(/\\t/g, ' ')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\')
      .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
  }

  function extractPdfOperatorsText(str) {
    const out = [];
    // Extract text from BT ... ET or general (...) Tj / [(...)] TJ patterns
    const tjRegex = /\((?:\\.|[^\\()])*\)\s*Tj|\[(?:[^\[\]]|\((?:\\.|[^\\()])*\))*\]\s*TJ/g;
    let m;
    while ((m = tjRegex.exec(str)) !== null) {
      const seg = m[0];
      const litRegex = /\(((?:\\.|[^\\()])*)\)/g;
      let lm;
      const lineParts = [];
      while ((lm = litRegex.exec(seg)) !== null) {
        const clean = unescapePdfLiteral(lm[1]).replace(/[^\x20-\x7E\n]/g, ' ');
        if (clean.trim()) lineParts.push(clean);
      }
      if (lineParts.length) out.push(lineParts.join(''));
    }
    return out.join('\n');
  }

  async function tryInflateStream(bytes) {
    if (typeof DecompressionStream !== 'function') return '';
    for (const fmt of ['deflate', 'deflate-raw']) {
      try {
        const ds = new DecompressionStream(fmt);
        const stream = new Blob([bytes]).stream().pipeThrough(ds);
        const buf = await new Response(stream).arrayBuffer();
        const text = new TextDecoder('latin1').decode(buf);
        if (text && (text.includes('Tj') || text.includes('TJ') || /[A-Za-z]{4,}/.test(text))) {
          return text;
        }
      } catch (e) {}
    }
    return '';
  }

  async function extractTextFromPdfBuffer(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const latin = new TextDecoder('latin1').decode(bytes);
    const collected = [];

    // 1. Direct PDF text operators
    const directOps = extractPdfOperatorsText(latin);
    if (directOps.trim()) collected.push(directOps);

    // 2. Decompress FlateDecode streams
    const streamRegex = /stream\r?\n/g;
    let match;
    let streamsChecked = 0;
    while ((match = streamRegex.exec(latin)) !== null && streamsChecked < 40) {
      streamsChecked++;
      const start = match.index + match[0].length;
      const endIdx = latin.indexOf('endstream', start);
      if (endIdx <= start) continue;
      let end = endIdx;
      if (latin[end - 1] === '\n') end--;
      if (latin[end - 1] === '\r') end--;
      if (end - start <= 8 || end - start > 2 * 1024 * 1024) continue;
      const slice = bytes.slice(start, end);
      const inflated = await tryInflateStream(slice);
      if (inflated) {
        const opsText = extractPdfOperatorsText(inflated);
        if (opsText.trim()) collected.push(opsText);
      }
    }

    // 3. Fallback: extract readable label:value lines from plain text if operators missed them
    if (collected.join('\n').trim().length < 25) {
      const lines = latin.match(/[A-Za-z][A-Za-z0-9\s.'/,&()-]{4,120}/g) || [];
      const meaningful = lines.filter(l => /name|birth|dob|height|city|caste|religion|father|mother|education|income|@|\d{10}/i.test(l));
      if (meaningful.length) collected.push(meaningful.join('\n'));
    }

    return collected.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function loadTesseractCdn() {
    if (global.Tesseract) return Promise.resolve(global.Tesseract);
    return new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-ts-ocr]');
      if (existing) {
        existing.addEventListener('load', () => resolve(global.Tesseract));
        existing.addEventListener('error', () => reject(new Error('OCR library could not be loaded')));
        return;
      }
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      s.dataset.tsOcr = '1';
      s.onload = () => (global.Tesseract ? resolve(global.Tesseract) : reject(new Error('OCR unavailable')));
      s.onerror = () => reject(new Error('OCR script blocked or offline'));
      document.head.appendChild(s);
    });
  }

  async function extractTextFromFile(file, onProgress) {
    if (!file) return { text: '', method: 'none' };
    const name = (file.name || '').toLowerCase();
    const type = (file.type || '').toLowerCase();

    if (type.startsWith('text/') || name.endsWith('.txt')) {
      const text = await file.text();
      return { text, method: 'text' };
    }

    if (type === 'application/pdf' || name.endsWith('.pdf')) {
      if (onProgress) onProgress('Reading PDF biodata...');
      const buf = await file.arrayBuffer();
      const text = await extractTextFromPdfBuffer(buf);
      return { text, method: 'pdf' };
    }

    if (type.startsWith('image/')) {
      if (onProgress) onProgress('Loading AI OCR engine for image...');
      try {
        const Tesseract = await loadTesseractCdn();
        const result = await Tesseract.recognize(file, 'eng', {
          logger: m => {
            if (onProgress && m && m.status === 'recognizing text') {
              const pct = Math.round((m.progress || 0) * 100);
              onProgress(`Scanning biodata image (${pct}%)...`);
            }
          }
        });
        return { text: (result && result.data && result.data.text) || '', method: 'ocr' };
      } catch (err) {
        return { text: '', method: 'ocr_unavailable', warning: err.message };
      }
    }

    return { text: '', method: 'unsupported' };
  }

  function parseBiodataText(rawText) {
    const text = String(rawText || '').replace(/\r/g, '\n');
    if (!text.trim()) return {};
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const out = {};

    const grab = (labelPatterns) => {
      for (const line of lines) {
        for (const pat of labelPatterns) {
          const rx = new RegExp(`^(?:${pat})\\s*[:\\-–|]\\s*(.+)$`, 'i');
          const m = line.match(rx);
          if (m && m[1]) return m[1].trim();
        }
      }
      return '';
    };

    const rawName = grab(['full\\s*name', 'candidate\\s*name', 'bride\\s*name', 'groom\\s*name', 'name']);
    if (rawName && rawName.length >= 2 && !/^biodata$/i.test(rawName)) {
      out.full_name = rawName.replace(/\s+/g, ' ').slice(0, 80);
    }

    const emailMatch = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    if (emailMatch) out.email = emailMatch[0].toLowerCase();

    const phoneMatch = text.match(/(?:\+91[\s-]?)?([6-9]\d{9})\b/);
    if (phoneMatch) out.mobile = phoneMatch[1];

    const dobRaw = grab(['date\\s*of\\s*birth', 'd\\.?o\\.?b\\.?', 'birth\\s*date', 'born\\s*on']) || text;
    const dob = normalizeDob(dobRaw);
    if (dob) out.dob = dob;

    const htRaw = grab(['height', 'ht']);
    const ht = normalizeHeight(htRaw || (text.match(/\b([4-6]\s*(?:'|ft|feet)\s*\d{0,2}\s*(?:"|in|inches)?)\b/i)?.[0] || ''));
    if (ht) out.height = ht;

    const maritalRaw = grab(['marital\\s*status', 'marriage\\s*status']);
    const marital = mapChoice(maritalRaw, [
      [/never|unmarried|single|bachelor|spinster/i, 'Never married'],
      [/awaiting/i, 'Awaiting divorce'],
      [/divorced/i, 'Divorced'],
      [/widow/i, 'Widowed']
    ]);
    if (marital) out.marital_status = marital;

    const tongueRaw = grab(['mother\\s*tongue', 'native\\s*language', 'language']);
    const tongue = mapChoice(tongueRaw, [
      [/marathi/i, 'Marathi'], [/hindi/i, 'Hindi'], [/gujarati/i, 'Gujarati'],
      [/konkani/i, 'Konkani'], [/kannada/i, 'Kannada'], [/telugu/i, 'Telugu'],
      [/tamil/i, 'Tamil'], [/urdu/i, 'Urdu'], [/english/i, 'English']
    ]);
    if (tongue) out.mother_tongue = tongue;

    const dietRaw = grab(['diet', 'food\\s*habit(?:s)?', 'eating\\s*habit(?:s)?']);
    const diet = mapChoice(dietRaw, [
      [/non[\s-]*veg/i, 'Non-vegetarian'], [/egg/i, 'Eggetarian'],
      [/jain/i, 'Jain'], [/vegan/i, 'Vegan'], [/veg/i, 'Vegetarian']
    ]);
    if (diet) out.diet = diet;

    const compRaw = grab(['complexion', 'skin\\s*tone']);
    const comp = mapChoice(compRaw, [
      [/fair/i, 'Fair'], [/wheatish/i, 'Wheatish'], [/dusky|dark/i, 'Dusky']
    ]);
    if (comp) out.complexion = comp;

    const cityRaw = grab(['current\\s*city', 'residing\\s*(?:at|in)', 'current\\s*location', 'city', 'location']);
    if (cityRaw) {
      const parts = cityRaw.split(',').map(p => p.trim()).filter(Boolean);
      if (parts[0]) out.city = parts[0].slice(0, 50);
      if (parts[1] && !out.state) out.state = parts[1].slice(0, 50);
    }
    const stateRaw = grab(['state', 'province']);
    if (stateRaw) out.state = stateRaw.split(',')[0].trim().slice(0, 50);
    const countryRaw = grab(['country']);
    if (countryRaw) out.country = countryRaw.slice(0, 40);

    const relRaw = grab(['religion', 'faith']);
    const rel = mapChoice(relRaw, [
      [/hindu/i, 'Hindu'], [/muslim|islam/i, 'Muslim'], [/christian/i, 'Christian'],
      [/sikh/i, 'Sikh'], [/jain/i, 'Jain'], [/buddhist|buddhism/i, 'Buddhist'], [/parsi|zoroastrian/i, 'Parsi']
    ]);
    if (rel) out.religion = rel;

    const casteRaw = grab(['caste']);
    if (casteRaw) {
      const subMatch = casteRaw.match(/^([^(,]+)[(,]\s*(.+?)\)?$/);
      if (subMatch) {
        out.caste = subMatch[1].trim();
        out.sub_caste = subMatch[2].trim();
      } else {
        out.caste = casteRaw;
      }
    }
    const subCasteRaw = grab(['sub[\\s-]*caste']);
    if (subCasteRaw) out.sub_caste = subCasteRaw;
    const commRaw = grab(['community', 'samaj']);
    if (commRaw) out.community = commRaw;
    const gotraRaw = grab(['gotra', 'gothra']);
    if (gotraRaw) out.gotra = gotraRaw;
    const rashiRaw = grab(['rashi', 'raashi', 'moon\\s*sign']);
    if (rashiRaw) out.rashi = rashiRaw;
    const manglikRaw = grab(['manglik', 'mangal']);
    const manglik = mapChoice(manglikRaw, [
      [/anshik/i, 'Anshik'], [/no|non/i, 'No'], [/yes/i, 'Yes'], [/don'?t/i, "Don't know"]
    ]);
    if (manglik) out.manglik = manglik;

    const eduRaw = grab(['highest\\s*(?:education|qualification)', 'education', 'qualification', 'degree']);
    if (eduRaw) {
      out.degree = eduRaw.slice(0, 90);
      const eduCat = mapChoice(eduRaw, [
        [/ph\.?\s*d|doctorate/i, 'Doctorate'],
        [/\bca\b|\bcs\b|mbbs|\bmd\b|\bllb\b|chartered/i, 'Professional (CA / CS / MBBS / LLB)'],
        [/m\.?tech|m\.?e\.|mba|m\.?sc|m\.?com|mca|master|post\s*grad/i, 'Post Graduate'],
        [/b\.?tech|b\.?e\.|b\.?sc|b\.?com|b\.?a\.|bca|bba|bachelor|graduate/i, 'Graduate'],
        [/diploma/i, 'Diploma'],
        [/10th|12th|hsc|ssc/i, '10th / 12th']
      ]);
      if (eduCat) out.education = eduCat;
    }

    const occRaw = grab(['occupation', 'profession', 'designation', 'job\\s*title', 'working\\s*as']);
    if (occRaw) {
      const occCat = mapChoice(occRaw, [
        [/doctor|physician|surgeon|dentist/i, 'Doctor'],
        [/engineer|developer|architect|software|analyst|it\b/i, 'Engineer'],
        [/teacher|professor|lecturer|educator/i, 'Teacher'],
        [/govt|government|ias|ips|psu|civil\s*service/i, 'Government job'],
        [/business|entrepreneur|founder|director/i, 'Business'],
        [/self[\s-]*employed|freelance|consultant|advocate|lawyer|ca\b/i, 'Self-employed / Professional'],
        [/not\s*working|homemaker/i, 'Not working'],
        [/manager|lead|executive|private|corporate|banker/i, 'Private job']
      ]) || 'Other';
      out.occupation = occCat;
    }

    const compRaw2 = grab(['company', 'organi[sz]ation', 'employer', 'working\\s*(?:at|with|in)']);
    if (compRaw2) out.company = compRaw2.slice(0, 80);

    const incRaw = grab(['annual\\s*income', 'income', 'salary', 'package', 'ctc']);
    const inc = mapIncome(incRaw);
    if (inc) out.income = inc;

    const workLocRaw = grab(['work\\s*location', 'job\\s*location', 'office\\s*location']);
    if (workLocRaw) out.work_location = workLocRaw.slice(0, 60);

    const fatherRaw = grab(["father'?s?\\s*name", 'father']);
    if (fatherRaw) out.father_name = fatherRaw.slice(0, 80);
    const fatherOccRaw = grab(["father'?s?\\s*occupation"]);
    if (fatherOccRaw) out.father_occupation = fatherOccRaw.slice(0, 80);

    const motherRaw = grab(["mother'?s?\\s*name", 'mother']);
    if (motherRaw) out.mother_name = motherRaw.slice(0, 80);
    const motherOccRaw = grab(["mother'?s?\\s*occupation"]);
    if (motherOccRaw) out.mother_occupation = motherOccRaw.slice(0, 80);

    const broRaw = grab(['brothers?', 'no\\.?\\s*of\\s*brothers']);
    if (broRaw) {
      const bm = broRaw.match(/\d+/);
      if (bm) out.brothers = String(Math.min(10, Number(bm[0])));
      else if (/none|nil|no\b/i.test(broRaw)) out.brothers = '0';
    }
    const sisRaw = grab(['sisters?', 'no\\.?\\s*of\\s*sisters']);
    if (sisRaw) {
      const sm = sisRaw.match(/\d+/);
      if (sm) out.sisters = String(Math.min(10, Number(sm[0])));
      else if (/none|nil|no\b/i.test(sisRaw)) out.sisters = '0';
    }

    const famRaw = grab(['family\\s*type']);
    const fam = mapChoice(famRaw, [[/joint/i, 'Joint'], [/nuclear/i, 'Nuclear']]);
    if (fam) out.family_type = fam;

    const natRaw = grab(['native\\s*place', 'hometown', 'native', 'ancestral\\s*place']);
    if (natRaw) out.native_place = natRaw.slice(0, 80);

    const aboutRaw = grab(['about\\s*(?:me|bride|groom)?', 'partner\\s*expectations', 'bio', 'summary']);
    if (aboutRaw) out.about = aboutRaw.slice(0, 400);

    return out;
  }

  global.TS_BIODATA = {
    extractTextFromFile,
    parseBiodataText,
    normalizeDob,
    normalizeHeight
  };
})(window);
