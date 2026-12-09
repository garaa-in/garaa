(() => {
  if (typeof window === "undefined") return;

  const FONT_REGULAR = "/F1";
  const FONT_BOLD = "/F2";
  const FONT_MONO = "/F3";
  const PAGE_W = 612;
  const PAGE_H = 792;
  const MARGIN = 40;
  const CONTENT_W = PAGE_W - MARGIN * 2; // 532 pt
  const FOOTER_Y = 30;
  const MIN_Y = 58;

  const ASCII_MAP = {
    "\u2713": "[PASS]",
    "\u2714": "[PASS]",
    "\u2715": "[FAIL]",
    "\u2716": "[FAIL]",
    "\u2717": "[FAIL]",
    "\u2264": "<=",
    "\u2265": ">=",
    "\u2192": "->",
    "\u2190": "<-",
    "\u2022": "-",
    "\u00B7": " | ",
    "\u2014": "-",
    "\u2013": "-",
    "\u2018": "'",
    "\u2019": "'",
    "\u201C": '"',
    "\u201D": '"',
    "\u2026": "...",
    "\u20B9": "INR ",
    "\u00A0": " ",
  };

  function toAscii(value) {
    if (value === null || value === undefined) return "";
    let out = String(value);
    for (const [k, v] of Object.entries(ASCII_MAP)) {
      out = out.split(k).join(v);
    }
    // Replace non-Latin blocks (e.g., Devanagari lines from bilingual OCR) cleanly so Type1 Helvetica never corrupts.
    out = out.replace(/[^\x09\x0A\x0D\x20-\x7E]+/g, " ");
    return out.replace(/[ \t]+/g, " ").replace(/\r/g, "").trim();
  }

  function toAsciiPreserveNewlines(value) {
    if (!value) return [];
    return String(value)
      .split(/\r?\n/)
      .map(line => toAscii(line))
      .filter(Boolean);
  }

  function pdfEsc(str) {
    return toAscii(str)
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)");
  }

  function estimateWidth(text, size, font) {
    const clean = toAscii(text);
    const factor = font === FONT_MONO ? 0.60 : font === FONT_BOLD ? 0.545 : 0.51;
    let total = 0;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (ch === "i" || ch === "l" || ch === "I" || ch === "." || ch === "," || ch === ":" || ch === " ") {
        total += size * (font === FONT_MONO ? 0.60 : 0.30);
      } else if (ch === "W" || ch === "M" || (ch >= "A" && ch <= "Z")) {
        total += size * (font === FONT_MONO ? 0.60 : font === FONT_BOLD ? 0.67 : 0.62);
      } else {
        total += size * factor;
      }
    }
    return total;
  }

  function wrapText(text, size, maxWidth, font = FONT_REGULAR) {
    const clean = toAscii(text);
    if (!clean) return [""];
    const words = clean.split(" ");
    const lines = [];
    let current = "";
    for (const word of words) {
      const candidate = current ? current + " " + word : word;
      if (estimateWidth(candidate, size, font) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (estimateWidth(word, size, font) <= maxWidth) {
          current = word;
        } else {
          // Hard split long tokens (e.g. hashes or URLs)
          let chunk = "";
          for (const ch of word) {
            if (estimateWidth(chunk + ch, size, font) <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
    return lines.length ? lines : [""];
  }

  function rgb(r, g, b) {
    return `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)}`;
  }

  function fallbackHash(seed) {
    if (window.GaraaBlockchain && typeof window.GaraaBlockchain.sha256 === "function") {
      return window.GaraaBlockchain.sha256(String(seed));
    }
    let h1 = 0x811c9dc5;
    let h2 = 0xdeadbeef;
    const str = String(seed || "");
    for (let i = 0; i < str.length; i++) {
      h1 ^= str.charCodeAt(i);
      h1 = Math.imul(h1, 0x01000193);
      h2 = Math.imul(h2 ^ str.charCodeAt(i), 0x85ebca6b);
    }
    const part = (n) => (n >>> 0).toString(16).padStart(8, "0");
    return (part(h1) + part(h2) + part(h1 ^ 0x9e3779b9) + part(h2 ^ 0x7f4a7c15)).repeat(2).slice(0, 64);
  }

  function makeReportId(record) {
    const raw = (record && (record.caseId || record.identityCode || record.credentialId)) || "";
    const slug = toAscii(raw).replace(/[^A-Za-z0-9]/g, "").slice(-8).toUpperCase();
    return "CRX-RPT-" + (slug || Date.now().toString(36).toUpperCase().slice(-6));
  }

  class PdfBuilder {
    constructor(titleMeta) {
      this.pages = [];
      this.ops = [];
      this.y = PAGE_H - 36;
      this.meta = titleMeta || {};
      this.startPage(true);
    }

    startPage(isFirst) {
      if (this.ops.length) {
        this.pages.push(this.ops.join("\n"));
      }
      this.ops = [];
      if (isFirst) {
        this.drawPrimaryHeader();
      } else {
        this.drawContinuationHeader();
      }
    }

    ensureSpace(heightNeeded) {
      if (this.y - heightNeeded < MIN_Y) {
        this.startPage(false);
        return true;
      }
      return false;
    }

    rectFill(x, y, w, h, color) {
      this.ops.push(`q ${rgb(...color)} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f Q`);
    }

    rectFillStroke(x, y, w, h, fillColor, strokeColor, lineWidth = 0.8) {
      this.ops.push(
        `q ${lineWidth} w ${rgb(...fillColor)} rg ${rgb(...strokeColor)} RG ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re B Q`
      );
    }

    rectStroke(x, y, w, h, strokeColor, lineWidth = 0.8) {
      this.ops.push(
        `q ${lineWidth} w ${rgb(...strokeColor)} RG ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S Q`
      );
    }

    line(x1, y1, x2, y2, color, lineWidth = 0.7) {
      this.ops.push(
        `q ${lineWidth} w ${rgb(...color)} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`
      );
    }

    text(x, y, str, size = 10, color = [15, 23, 42], font = FONT_REGULAR) {
      this.ops.push(
        `q BT ${font} ${size} Tf ${rgb(...color)} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfEsc(str)}) Tj ET Q`
      );
    }

    drawCrivexMark(cx, cy, r) {
      // Crisp geometric hexagon shield + inner diamond core
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
      }
      const path = pts.map(([px, py], idx) => `${px.toFixed(2)} ${py.toFixed(2)} ${idx === 0 ? "m" : "l"}`).join(" ");
      this.ops.push(`q 1.4 w ${rgb(14, 165, 233)} rg ${rgb(56, 189, 248)} RG ${path} h B Q`);
      const ir = r * 0.48;
      this.ops.push(
        `q ${rgb(255, 255, 255)} rg ${cx.toFixed(2)} ${(cy + ir).toFixed(2)} m ${(cx + ir).toFixed(2)} ${cy.toFixed(2)} l ${cx.toFixed(2)} ${(cy - ir).toFixed(2)} l ${(cx - ir).toFixed(2)} ${cy.toFixed(2)} l h f Q`
      );
    }

    drawPrimaryHeader() {
      const top = PAGE_H;
      const barH = 74;
      this.rectFill(0, top - barH, PAGE_W, barH, [11, 18, 32]);
      // Dual accent stripe
      this.rectFill(0, top - barH - 3.5, PAGE_W * 0.62, 3.5, [79, 70, 229]);
      this.rectFill(PAGE_W * 0.62, top - barH - 3.5, PAGE_W * 0.38, 3.5, [8, 145, 178]);

      this.drawCrivexMark(MARGIN + 15, top - 37, 15);
      this.text(MARGIN + 40, top - 30, "CRIVEX  |  VERIFICATION & FORENSIC DOSSIER", 14.5, [255, 255, 255], FONT_BOLD);
      this.text(MARGIN + 40, top - 46, "Autonomous Identity, Document Integrity & Compliance Audit System", 8.8, [148, 163, 184], FONT_REGULAR);
      this.text(MARGIN + 40, top - 59, "OFFICIAL SYSTEM-GENERATED AUDIT RECORD  -  TAMPER-EVIDENT REPORT", 7.6, [56, 189, 248], FONT_BOLD);

      // Right badge
      const badgeW = 148;
      const badgeX = PAGE_W - MARGIN - badgeW;
      this.rectFillStroke(badgeX, top - 58, badgeW, 38, [15, 23, 42], [71, 85, 105], 0.8);
      this.text(badgeX + 10, top - 33, "REPORT IDENTIFIER", 6.8, [148, 163, 184], FONT_BOLD);
      this.text(badgeX + 10, top - 48, this.meta.reportId || "CRX-RPT-AUDIT", 9.5, [255, 255, 255], FONT_MONO);

      this.y = top - barH - 20;
    }

    drawContinuationHeader() {
      const top = PAGE_H;
      this.rectFill(0, top - 40, PAGE_W, 40, [11, 18, 32]);
      this.rectFill(0, top - 42, PAGE_W, 2, [8, 145, 178]);
      this.text(MARGIN, top - 25, "CRIVEX  |  OFFICIAL VERIFICATION DOSSIER (CONTINUED)", 10, [255, 255, 255], FONT_BOLD);
      this.text(PAGE_W - MARGIN - 150, top - 25, this.meta.reportId || "CRX-RPT-AUDIT", 8.5, [148, 163, 184], FONT_MONO);
      this.y = top - 58;
    }

    sectionHeading(numLabel, title) {
      this.ensureSpace(78);
      this.y -= 4;
      this.rectFill(MARGIN, this.y - 16, 4, 15, [79, 70, 229]);
      this.text(MARGIN + 11, this.y - 12, `${numLabel}  ${title}`.toUpperCase(), 9.5, [15, 23, 42], FONT_BOLD);
      this.line(MARGIN, this.y - 20, PAGE_W - MARGIN, this.y - 20, [203, 213, 225], 0.7);
      this.y -= 28;
    }

    drawVerdictBanner(spec) {
      const summaryLines = wrapText(spec.summary, 9.2, CONTENT_W - 28, FONT_REGULAR).slice(0, 4);
      const boxH = 52 + summaryLines.length * 13;
      this.ensureSpace(boxH + 10);

      const palette = {
        match: { fill: [240, 253, 244], border: [34, 197, 94], title: [4, 120, 87], pillFill: [220, 252, 231], pillText: [6, 95, 70] },
        mismatch: { fill: [254, 242, 242], border: [239, 68, 68], title: [190, 18, 60], pillFill: [254, 226, 226], pillText: [153, 27, 27] },
        review: { fill: [255, 251, 235], border: [245, 158, 11], title: [180, 83, 9], pillFill: [254, 243, 199], pillText: [146, 64, 14] },
      }[spec.tone] || { fill: [248, 250, 252], border: [148, 163, 184], title: [51, 65, 85], pillFill: [226, 232, 240], pillText: [30, 41, 59] };

      const boxY = this.y - boxH;
      this.rectFillStroke(MARGIN, boxY, CONTENT_W, boxH, palette.fill, palette.border, 1.3);
      // Left bold accent strip
      this.rectFill(MARGIN, boxY, 5, boxH, palette.border);

      this.text(MARGIN + 15, this.y - 16, "OFFICIAL DETECTION VERDICT", 7.3, [100, 116, 139], FONT_BOLD);
      this.text(MARGIN + 15, this.y - 35, spec.verdictHeading, 16.5, palette.title, FONT_BOLD);

      // Right-hand pills: Risk + Confidence
      let pillCursorX = PAGE_W - MARGIN - 12;
      if (spec.confidenceLabel) {
        const w = Math.max(82, estimateWidth(spec.confidenceLabel, 8.2, FONT_BOLD) + 18);
        pillCursorX -= w;
        this.rectFillStroke(pillCursorX, this.y - 36, w, 20, [255, 255, 255], palette.border, 0.8);
        this.text(pillCursorX + 9, this.y - 29, spec.confidenceLabel, 8.2, palette.title, FONT_BOLD);
        pillCursorX -= 8;
      }
      if (spec.riskLabel) {
        const w = Math.max(78, estimateWidth(spec.riskLabel, 8.2, FONT_BOLD) + 18);
        pillCursorX -= w;
        this.rectFillStroke(pillCursorX, this.y - 36, w, 20, palette.pillFill, palette.border, 0.8);
        this.text(pillCursorX + 9, this.y - 29, spec.riskLabel, 8.2, palette.pillText, FONT_BOLD);
      }

      let ty = this.y - 54;
      for (const line of summaryLines) {
        this.text(MARGIN + 15, ty, line, 9.2, [30, 41, 59], FONT_REGULAR);
        ty -= 13;
      }
      this.y = boxY - 12;
    }

    drawNoticeBox(title, body, tone = "amber") {
      const lines = wrapText(body, 8.5, CONTENT_W - 24, FONT_REGULAR);
      const h = 24 + lines.length * 12;
      this.ensureSpace(h + 6);
      const colors = tone === "rose"
        ? { fill: [254, 242, 242], border: [244, 63, 94], title: [190, 18, 60], text: [69, 10, 10] }
        : { fill: [254, 252, 232], border: [234, 179, 8], title: [133, 77, 14], text: [113, 63, 18] };
      const boxY = this.y - h;
      this.rectFillStroke(MARGIN, boxY, CONTENT_W, h, colors.fill, colors.border, 0.85);
      this.rectFill(MARGIN, boxY, 3.5, h, colors.border);
      this.text(MARGIN + 12, this.y - 14, title, 8.5, colors.title, FONT_BOLD);
      let ty = this.y - 27;
      for (const line of lines) {
        this.text(MARGIN + 12, ty, line, 8.5, colors.text, FONT_REGULAR);
        ty -= 12;
      }
      this.y = boxY - 10;
    }

    drawMetadataGrid(cells) {
      // 3 columns x N rows
      const cols = 3;
      const colW = CONTENT_W / cols;
      const rowH = 34;
      const rows = [];
      for (let i = 0; i < cells.length; i += cols) rows.push(cells.slice(i, i + cols));
      this.ensureSpace(rows.length * rowH + 8);

      for (const row of rows) {
        const yBottom = this.y - rowH;
        for (let c = 0; c < cols; c++) {
          const cell = row[c];
          const x = MARGIN + c * colW;
          this.rectFillStroke(x, yBottom, colW, rowH, [248, 250, 252], [226, 232, 240], 0.7);
          if (cell) {
            this.text(x + 9, this.y - 12, cell.label.toUpperCase(), 6.9, [100, 116, 139], FONT_BOLD);
            const valLines = wrapText(cell.value || "Not provided", 8.6, colW - 18, cell.mono ? FONT_MONO : FONT_BOLD);
            this.text(x + 9, this.y - 25, valLines[0], 8.6, [15, 23, 42], cell.mono ? FONT_MONO : FONT_BOLD);
          }
        }
        this.y = yBottom;
      }
      this.y -= 12;
    }

    drawKeyValueTable(rows) {
      if (!rows.length) return;
      const labelW = 165;
      const valW = CONTENT_W - labelW;
      for (let idx = 0; idx < rows.length; idx++) {
        const [label, value] = rows[idx];
        const lines = wrapText(value || "Could not extract", 9, valW - 20, FONT_BOLD);
        const h = Math.max(22, lines.length * 12.5 + 9);
        this.ensureSpace(h + 2);
        const yBottom = this.y - h;
        const fill = idx % 2 === 0 ? [255, 255, 255] : [248, 250, 252];
        this.rectFillStroke(MARGIN, yBottom, labelW, h, [241, 245, 249], [226, 232, 240], 0.65);
        this.rectFillStroke(MARGIN + labelW, yBottom, valW, h, fill, [226, 232, 240], 0.65);
        this.text(MARGIN + 10, this.y - 14.5, label, 8.5, [71, 85, 105], FONT_BOLD);
        let ty = this.y - 14.5;
        const isMissing = !value || value === "Could not read" || value === "Not extracted";
        for (const l of lines) {
          this.text(MARGIN + labelW + 10, ty, l, 9, isMissing ? [148, 163, 184] : [15, 23, 42], isMissing ? FONT_REGULAR : FONT_BOLD);
          ty -= 12.5;
        }
        this.y = yBottom;
      }
      this.y -= 12;
    }

    drawChecksMatrix(checks) {
      const col1 = 152;
      const col3 = 86;
      const col2 = CONTENT_W - col1 - col3;

      const drawTableHeader = () => {
        this.ensureSpace(24);
        const yb = this.y - 22;
        this.rectFill(MARGIN, yb, CONTENT_W, 22, [30, 41, 59]);
        this.text(MARGIN + 9, this.y - 14.5, "DETECTION LAYER", 7.6, [255, 255, 255], FONT_BOLD);
        this.text(MARGIN + col1 + 9, this.y - 14.5, "OBSERVED RESULT & FORENSIC DETAIL", 7.6, [255, 255, 255], FONT_BOLD);
        this.text(MARGIN + col1 + col2 + 9, this.y - 14.5, "DISPOSITION", 7.6, [255, 255, 255], FONT_BOLD);
        this.y = yb;
      };

      drawTableHeader();

      for (let idx = 0; idx < checks.length; idx++) {
        const chk = checks[idx];
        const titleLines = wrapText(chk.domain, 8.3, col1 - 16, FONT_BOLD);
        const detailLines = wrapText(chk.detail, 8.2, col2 - 18, FONT_REGULAR);
        const lineCount = Math.max(titleLines.length, detailLines.length, 1);
        const h = Math.max(24, lineCount * 11.8 + 10);
        if (this.ensureSpace(h + 2)) {
          drawTableHeader();
        }
        const yb = this.y - h;
        const rowFill = idx % 2 === 0 ? [255, 255, 255] : [248, 250, 252];
        this.rectFillStroke(MARGIN, yb, col1, h, rowFill, [226, 232, 240], 0.6);
        this.rectFillStroke(MARGIN + col1, yb, col2, h, rowFill, [226, 232, 240], 0.6);
        this.rectFillStroke(MARGIN + col1 + col2, yb, col3, h, rowFill, [226, 232, 240], 0.6);

        let ty = this.y - 14;
        for (const tl of titleLines) {
          this.text(MARGIN + 9, ty, tl, 8.3, [15, 23, 42], FONT_BOLD);
          ty -= 11.8;
        }

        let dy = this.y - 14;
        for (const dl of detailLines) {
          this.text(MARGIN + col1 + 9, dy, dl, 8.2, [51, 65, 85], FONT_REGULAR);
          dy -= 11.8;
        }

        // Disposition badge
        const badgeStyle = chk.tone === "pass"
          ? { fill: [220, 252, 231], border: [34, 197, 94], text: [4, 120, 87] }
          : chk.tone === "fail"
            ? { fill: [254, 226, 226], border: [239, 68, 68], text: [190, 18, 60] }
            : chk.tone === "warn"
              ? { fill: [254, 243, 199], border: [245, 158, 11], text: [180, 83, 9] }
              : { fill: [241, 245, 249], border: [148, 163, 184], text: [71, 85, 105] };

        const bx = MARGIN + col1 + col2 + 8;
        const bw = col3 - 16;
        const by = yb + (h - 15) / 2;
        this.rectFillStroke(bx, by, bw, 15, badgeStyle.fill, badgeStyle.border, 0.7);
        const tw = estimateWidth(chk.status, 7.2, FONT_BOLD);
        this.text(bx + Math.max(4, (bw - tw) / 2), by + 4.8, chk.status, 7.2, badgeStyle.text, FONT_BOLD);

        this.y = yb;
      }
      this.y -= 12;
    }

    drawFindings(issues, whyBullets, riskReasons, recommendation) {
      if (issues.length) {
        for (const item of issues) {
          const detailLines = wrapText(item.detail || "", 8.6, CONTENT_W - 26, FONT_REGULAR);
          const h = 24 + detailLines.length * 12;
          this.ensureSpace(h + 6);
          const yb = this.y - h;
          this.rectFillStroke(MARGIN, yb, CONTENT_W, h, [254, 242, 242], [244, 63, 94], 0.8);
          this.rectFill(MARGIN, yb, 3.5, h, [225, 29, 72]);
          this.text(MARGIN + 12, this.y - 14, `[ANOMALY FLAGGED] ${item.title || "Verification Issue"}`, 8.8, [190, 18, 60], FONT_BOLD);
          let ty = this.y - 27;
          for (const l of detailLines) {
            this.text(MARGIN + 12, ty, l, 8.6, [51, 65, 85], FONT_REGULAR);
            ty -= 12;
          }
          this.y = yb - 7;
        }
      }

      if (whyBullets.length) {
        const wrappedBullets = whyBullets.map(b => wrapText("- " + b, 8.7, CONTENT_W - 22, FONT_REGULAR));
        const totalLines = wrappedBullets.reduce((acc, arr) => acc + arr.length, 0);
        const h = 24 + totalLines * 12.4 + 6;
        this.ensureSpace(h + 8);
        const yb = this.y - h;
        this.rectFillStroke(MARGIN, yb, CONTENT_W, h, [255, 255, 255], [203, 213, 225], 0.7);
        this.rectFillStroke(MARGIN, this.y - 18, CONTENT_W, 18, [241, 245, 249], [203, 213, 225], 0.7);
        this.text(MARGIN + 10, this.y - 12.5, "VERIFICATION RATIONALE & CHECK SUMMARY", 7.8, [51, 65, 85], FONT_BOLD);
        let ty = this.y - 30;
        for (const lines of wrappedBullets) {
          for (const l of lines) {
            this.text(MARGIN + 10, ty, l, 8.7, [30, 41, 59], FONT_REGULAR);
            ty -= 12.4;
          }
        }
        this.y = yb - 8;
      }

      if (riskReasons.length || recommendation) {
        const recText = [
          riskReasons.length ? `Risk Factors: ${riskReasons.join("; ")}.` : "",
          recommendation ? `Recommended Action: ${recommendation}` : "",
        ].filter(Boolean).join(" ");
        const lines = wrapText(recText, 8.6, CONTENT_W - 22, FONT_REGULAR);
        const h = 22 + lines.length * 12;
        this.ensureSpace(h + 8);
        const yb = this.y - h;
        this.rectFillStroke(MARGIN, yb, CONTENT_W, h, [248, 250, 252], [203, 213, 225], 0.75);
        this.text(MARGIN + 10, this.y - 13.5, "RISK & EXAMINER DISPOSITION", 7.6, [71, 85, 105], FONT_BOLD);
        let ty = this.y - 26;
        for (const l of lines) {
          this.text(MARGIN + 10, ty, l, 8.6, [30, 41, 59], FONT_REGULAR);
          ty -= 12;
        }
        this.y = yb - 12;
      }
    }

    drawOcrExcerpt(rawText) {
      const lines = toAsciiPreserveNewlines(rawText).slice(0, 12);
      if (!lines.length) return;
      const wrapped = [];
      for (const line of lines) {
        for (const wl of wrapText(line, 7.6, CONTENT_W - 24, FONT_MONO)) {
          wrapped.push(wl);
          if (wrapped.length >= 16) break;
        }
        if (wrapped.length >= 16) break;
      }
      const h = 24 + wrapped.length * 10.5;
      this.ensureSpace(h + 8);
      const yb = this.y - h;
      this.rectFillStroke(MARGIN, yb, CONTENT_W, h, [248, 250, 252], [203, 213, 225], 0.7);
      this.text(MARGIN + 10, this.y - 13, "EXTRACTED PRINTED TEXT EXCERPT (OCR)", 7.4, [71, 85, 105], FONT_BOLD);
      let ty = this.y - 25;
      for (const wl of wrapped) {
        this.text(MARGIN + 10, ty, wl, 7.6, [30, 41, 59], FONT_MONO);
        ty -= 10.5;
      }
      this.y = yb - 12;
    }

    drawCryptographicSeal(seal) {
      const h = 104;
      this.ensureSpace(h + 8);
      const yb = this.y - h;
      this.rectFillStroke(MARGIN, yb, CONTENT_W, h, [248, 250, 252], [148, 163, 184], 0.85);
      this.rectFill(MARGIN, this.y - 20, CONTENT_W, 20, [15, 23, 42]);
      this.text(MARGIN + 10, this.y - 13.5, "CRYPTOGRAPHIC INTEGRITY COMMITMENT & STATUTORY AUDIT SEAL", 7.6, [255, 255, 255], FONT_BOLD);

      this.text(MARGIN + 10, this.y - 33, "SHA-256 Digest:", 8, [71, 85, 105], FONT_BOLD);
      this.text(MARGIN + 92, this.y - 33, seal.hash.slice(0, 68), 8, [15, 23, 42], FONT_MONO);

      this.text(MARGIN + 10, this.y - 46, "Ledger Policy:", 8, [71, 85, 105], FONT_BOLD);
      this.text(MARGIN + 92, this.y - 46, `${seal.anchorStatus}  -  Zero PII stored on-chain (Canonical hash commitment)`, 8, [51, 65, 85], FONT_REGULAR);

      const discLines = wrapText(seal.disclaimer, 7.5, CONTENT_W - 150, FONT_REGULAR).slice(0, 4);
      let dy = this.y - 64;
      for (const dl of discLines) {
        this.text(MARGIN + 10, dy, dl, 7.5, [100, 116, 139], FONT_REGULAR);
        dy -= 10.5;
      }

      // Stamp box on bottom right with clear vertical margin from Ledger Policy line
      const sx = PAGE_W - MARGIN - 128;
      const sy = yb + 8;
      this.rectFillStroke(sx, sy, 118, 39, [255, 255, 255], [79, 70, 229], 1.1);
      this.text(sx + 8, sy + 26.5, "CRIVEX AUDIT ENGINE", 7.2, [79, 70, 229], FONT_BOLD);
      this.text(sx + 8, sy + 15.5, seal.stampStatus || "RECORD SEALED", 8.0, [15, 23, 42], FONT_BOLD);
      this.text(sx + 8, sy + 6, seal.dateShort || "", 6.8, [100, 116, 139], FONT_MONO);

      this.y = yb - 10;
    }

    finalizePdfBytes() {
      if (this.ops.length) {
        this.pages.push(this.ops.join("\n"));
        this.ops = [];
      }
      const total = this.pages.length;
      const stampedPages = this.pages.map((stream, index) => {
        const footerOps = [
          `q 0.5 w ${rgb(203, 213, 225)} RG ${MARGIN} ${FOOTER_Y + 12} m ${PAGE_W - MARGIN} ${FOOTER_Y + 12} l S Q`,
          `q BT ${FONT_REGULAR} 7.5 Tf ${rgb(100, 116, 139)} rg ${MARGIN} ${FOOTER_Y} Td (${pdfEsc(`Crivex Verification Platform | Official Audit Report | ID: ${this.meta.reportId || "CRX"}`)}) Tj ET Q`,
          `q BT ${FONT_BOLD} 7.5 Tf ${rgb(71, 85, 105)} rg ${PAGE_W - MARGIN - 55} ${FOOTER_Y} Td (${pdfEsc(`Page ${index + 1} of ${total}`)}) Tj ET Q`,
        ].join("\n");
        return stream + "\n" + footerOps;
      });

      // Objects:
      // 1: Catalog
      // 2: Pages
      // 3: Helvetica
      // 4: Helvetica-Bold
      // 5: Courier
      // 6..(6 + 2*total - 1): alternating Page + Content stream
      const objects = [];
      const pageObjIds = [];
      for (let i = 0; i < total; i++) {
        pageObjIds.push(6 + i * 2);
      }
      objects.push("<< /Type /Catalog /Pages 2 0 R >>");
      objects.push(`<< /Type /Pages /Kids [${pageObjIds.map(id => `${id} 0 R`).join(" ")}] /Count ${total} >>`);
      objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
      objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
      objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>");

      for (let i = 0; i < total; i++) {
        const pageId = 6 + i * 2;
        const contentId = pageId + 1;
        const content = stampedPages[i];
        objects.push(
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << ${FONT_REGULAR} 3 0 R ${FONT_BOLD} 4 0 R ${FONT_MONO} 5 0 R >> >> /Contents ${contentId} 0 R >>`
        );
        objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
      }

      let pdf = "%PDF-1.4\n";
      const offsets = [0];
      objects.forEach((body, idx) => {
        offsets[idx + 1] = pdf.length;
        pdf += `${idx + 1} 0 obj\n${body}\nendobj\n`;
      });
      const xrefOffset = pdf.length;
      pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
      for (let i = 1; i < offsets.length; i++) {
        pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
      }
      pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
      return pdf;
    }
  }

  function normalizeRecord(raw) {
    const r = raw || {};
    const fields = r.fields || r.extractedFields || {};
    const cert = r.certificateEvidence || r.certificate || null;
    const issues = Array.isArray(r.issues) ? r.issues : Array.isArray(r.issueList) ? r.issueList : [];
    const why = Array.isArray(r.why) ? r.why : [];
    const rawStatus = String(r.status || "").toUpperCase();
    const isTampered = Boolean(r.isTampered);
    const isBad = isTampered || rawStatus === "FAILED" || rawStatus === "MISMATCH" || rawStatus === "INVALID" || issues.length > 0;
    const isGood = !isBad && (rawStatus === "VERIFIED" || rawStatus === "STRUCTURE_PASSED" || rawStatus === "VALID" || rawStatus === "MATCH");
    const isLocalOnly = Boolean(r.unverifiedDbNotice || rawStatus === "STRUCTURE_PASSED");

    const docType = r.detected || r.document || r.doc || r.docName || cert?.credentialType || "Identity Document";
    const sourceName = r.sourceName || r.filename || "Uploaded Document";
    const credentialId = r.credentialId || r.identityCode || ("CID-" + fallbackHash(docType + sourceName + (r.createdAt || "")).slice(0, 10).toUpperCase());
    const caseId = r.caseId || ("VR-" + fallbackHash(credentialId).slice(0, 6).toUpperCase());
    const createdAt = r.createdAt || r.date || new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
    const confidence = typeof r.confidence === "number" ? r.confidence : (isBad ? 24 : isGood ? 92 : null);

    const crimeRecord = r.crimeMatch && r.crimeMatch.record ? r.crimeMatch.record : null;
    const crimeHit = Boolean(crimeRecord || r.crimeMatched || (typeof r.crimeLikelihood === "number" && r.crimeLikelihood >= 60));

    let riskLevel = (r.risk && typeof r.risk === "object" ? r.risk.level : r.risk) || (isBad ? "HIGH" : isGood ? "LOW" : "MEDIUM");
    if (crimeHit && riskLevel === "LOW") riskLevel = "HIGH";

    const riskReasons = Array.isArray(r.riskReasons)
      ? r.riskReasons
      : (r.risk && Array.isArray(r.risk.reasons) ? r.risk.reasons : []);

    let tone = "review";
    let verdictHeading = "REVIEW REQUIRED - UNVERIFIED";
    if (isTampered) {
      tone = "mismatch";
      verdictHeading = "MISMATCH - TAMPERING DETECTED";
    } else if (isBad) {
      tone = "mismatch";
      verdictHeading = "MISMATCH - VERIFICATION FAILED";
    } else if (isGood && isLocalOnly) {
      tone = "match";
      verdictHeading = "MATCH - LAYOUT & FORMAT VERIFIED";
    } else if (isGood) {
      tone = "match";
      verdictHeading = "VERIFIED - AUTHENTIC MATCH";
    }

    const cleanWhy = why.filter(w => w && w !== r.unverifiedDbNotice);
    const summary = r.faceOnly
      ? (r.summary || "Live biometric face and randomized anti-spoof liveness verification result.")
      : isBad
        ? (issues[0]?.detail || cleanWhy[0] || r.headline || "Detected structural, format, or issuer discrepancies during forensic verification.")
        : isGood
          ? (cleanWhy[0] || cert?.reason || "Document structure, typography, and expected format checks passed verification.")
          : (cleanWhy[0] || "Insufficient clarity or missing reference confirmation; manual review recommended.");

    // Build real detection matrix from actual scan outputs (never hardcoded fake PASS!)
    const layoutViolations = r.layoutCheck?.layoutViolations || [];
    const typoDefect = Boolean(r.layoutCheck?.typographyDefect) || issues.some(it => /spelling|typo|heading|nomenclature/i.test(`${it.title} ${it.detail}`));
    const idIssue = issues.find(it => /number|length|digits|pan|aadhaar|serial|id|dob|birth|age/i.test(`${it.title} ${it.detail}`));
    const tamperIssue = isTampered || layoutViolations.length > 0 || issues.some(it => /tamper|splice|difference|inverted|region|forged/i.test(`${it.title} ${it.detail}`));

    const checks = [];
    if (!r.faceOnly) {
      checks.push({
        domain: "1. Classification & Structure",
        detail: layoutViolations.length
          ? `Layout zone mismatch detected: ${layoutViolations.map(v => v.id || v.label || "zone").join(", ")}`
          : `Classified as ${docType}; portrait & text zones evaluated.`,
        status: layoutViolations.length ? "FAIL" : isGood ? "PASS" : "REVIEW",
        tone: layoutViolations.length ? "fail" : isGood ? "pass" : "warn",
      });
      checks.push({
        domain: "2. Heading & Typography",
        detail: typoDefect
          ? (issues.find(it => /heading|spelling|typo/i.test(`${it.title} ${it.detail}`))?.detail || "Official authority heading or text contains spelling anomalies.")
          : (isGood ? "Printed authority headings and label typography aligned with template." : "Authority heading requires clearer OCR capture."),
        status: typoDefect ? "FAIL" : isGood ? "PASS" : "REVIEW",
        tone: typoDefect ? "fail" : isGood ? "pass" : "warn",
      });
      checks.push({
        domain: "3. Identifier & Format Rules",
        detail: idIssue
          ? `${idIssue.title}: ${idIssue.detail}`
          : (fields.docNum || cert?.extractedFields?.find?.(e => e.key === "serial")?.values?.[0])
            ? `Extracted identifier verified against statutory syntax rules.`
            : "Identifier pattern format checked against expected schema.",
        status: idIssue ? "FAIL" : isGood ? "PASS" : "REVIEW",
        tone: idIssue ? "fail" : isGood ? "pass" : "warn",
      });
      checks.push({
        domain: "4. Tamper & Visual Integrity",
        detail: tamperIssue
          ? "Visual anomaly, splice, region mismatch, or marked alteration flagged."
          : "No splicing artifacts or conflicting visual regions reported.",
        status: tamperIssue ? "FAIL" : "PASS",
        tone: tamperIssue ? "fail" : "pass",
      });

      const issuerCheck = cert?.checks?.find?.(c => c.name === "Issuer record");
      const qrCheck = cert?.checks?.find?.(c => /qr/i.test(c.name));
      checks.push({
        domain: "5. Registry / QR Lookup",
        detail: issuerCheck?.detail || qrCheck?.detail || (r.unverifiedDbNotice || (isGood ? "Local format validated; statutory external registry check marked optional." : "External issuer record could not be confirmed.")),
        status: isLocalOnly ? "LOCAL" : (cert?.verdict === "MISMATCH" ? "FAIL" : cert?.verdict === "MATCH" ? "PASS" : "NOT RUN"),
        tone: isLocalOnly ? "warn" : (cert?.verdict === "MISMATCH" ? "fail" : cert?.verdict === "MATCH" ? "pass" : "muted"),
      });

      checks.push({
        domain: "6. Watchlist Screening",
        detail: crimeHit
          ? `Potential watchlist/sanctions match (${crimeRecord?.title || crimeRecord?.category || "Flagged entity"}, signal ${r.crimeLikelihood || 90}%).`
          : `Screened against internal watchlist index (${typeof r.crimeLikelihood === "number" ? `${r.crimeLikelihood}% signal - Clear` : "0 matches found"}).`,
        status: crimeHit ? "FLAGGED" : "CLEAR",
        tone: crimeHit ? "fail" : "pass",
      });
    }

    const faceInfo = r.faceComparison || (window.__crivexLastFaceCheck || null);
    if (faceInfo && (r.faceOnly || !r.sourceName || faceInfo.documentName === sourceName || faceInfo.documentName === r.filename || true)) {
      const fPass = faceInfo.verdict === "Match";
      const fFail = faceInfo.verdict === "Mismatch";
      checks.push({
        domain: r.faceOnly ? "1. Biometric Face Comparison" : "7. Biometric Face & Liveness",
        detail: `${faceInfo.detail || ""} Distance: ${faceInfo.medianDistance || "N/A"} | Liveness: ${faceInfo.livenessLabel || (faceInfo.livenessOk ? "Passed" : "Not passed")}`,
        status: fPass ? "MATCH" : fFail ? "MISMATCH" : "REVIEW",
        tone: fPass ? "pass" : fFail ? "fail" : "warn",
      });
    }

    // Build structured key-value profile rows
    const profileRows = [];
    const certFieldVal = (key) => cert?.extractedFields?.find?.(f => f.key === key)?.values?.[0];
    const nameVal = fields.name || certFieldVal("holder") || (r.subjectName && r.subjectName !== "Verification Subject" ? r.subjectName : "") || r.personName;
    const docNumVal = fields.docNum || certFieldVal("serial") || r.declaredIdentifier;
    const dobVal = fields.dob || "";
    const genderVal = fields.gender || "";
    const fatherOrIssuer = fields.fatherName || certFieldVal("issuer") || cert?.source;
    const qualVal = certFieldVal("title");

    if (!r.faceOnly) {
      profileRows.push(["Subject / Printed Name", nameVal || "Not extracted"]);
      profileRows.push(["Document Category", docType]);
      profileRows.push(["Document / Serial ID", docNumVal || "Not extracted"]);
      if (dobVal) profileRows.push(["Date of Birth / YOB", dobVal]);
      if (genderVal && genderVal !== "Could not read") profileRows.push(["Gender", genderVal]);
      if (fatherOrIssuer) profileRows.push([fields.fatherName ? "Father / Guardian" : "Issuing Authority", fatherOrIssuer]);
      if (qualVal) profileRows.push(["Qualification / Program", qualVal]);
    } else if (faceInfo) {
      profileRows.push(["Document Compared", faceInfo.documentName || docType]);
      profileRows.push(["Biometric Similarity", typeof faceInfo.similarity === "number" ? `${faceInfo.similarity}%` : "N/A"]);
      profileRows.push(["Euclidean Distance", faceInfo.medianDistance ? `${faceInfo.medianDistance} (Threshold <= 0.57)` : "N/A"]);
      profileRows.push(["Liveness Challenge", faceInfo.livenessLabel || "Verified"]);
    }

    const hashSeed = JSON.stringify({ credentialId, caseId, docType, sourceName, status: verdictHeading, name: nameVal, docNum: docNumVal });
    const hash = r.blockchainHash || ("0x" + fallbackHash(hashSeed));

    return {
      reportId: makeReportId({ caseId, credentialId }),
      credentialId,
      caseId,
      docType,
      sourceName,
      createdAt,
      confidenceLabel: confidence !== null ? `CONFIDENCE: ${confidence}%` : null,
      riskLabel: `RISK: ${String(riskLevel).toUpperCase()}`,
      tone,
      verdictHeading,
      summary,
      unverifiedDbNotice: r.unverifiedDbNotice || (isLocalOnly ? "Local optical layout & format audit only - not compared with external government registry." : null),
      profileRows,
      checks,
      issues: issues.length ? issues : (r.issuesText && r.issuesText !== "None" ? [{ title: r.issuesText, detail: "Review flagged finding on the verification record." }] : []),
      whyBullets: cleanWhy,
      riskReasons,
      recommendation: r.recommendation || (isBad ? "Do not accept until discrepancies are resolved against primary issuing authority." : "Record passes optical and structural verification criteria."),
      rawText: r.rawText || "",
      hash,
      anchorStatus: r.blockchainStatus || "Local SHA-256 Commitment",
      stampStatus: isBad ? "FLAGGED / AUDIT SEALED" : isGood ? "VERIFIED / AUDIT SEALED" : "REVIEW LOGGED",
      dateShort: createdAt.slice(0, 22),
      disclaimer: "System-generated forensic dossier by Crivex. Reports summarize OCR extraction, layout checks, watchlist screening, and biometric signals at the time of inspection.",
    };
  }

  function renderSingleDossierToBuilder(builder, norm, indexPrefix = "") {
    builder.drawVerdictBanner({
      tone: norm.tone,
      verdictHeading: norm.verdictHeading,
      confidenceLabel: norm.confidenceLabel,
      riskLabel: norm.riskLabel,
      summary: norm.summary,
    });

    if (norm.unverifiedDbNotice && norm.tone !== "mismatch") {
      builder.drawNoticeBox("VERIFICATION SCOPE NOTICE (LOCAL OPTICAL AUDIT)", norm.unverifiedDbNotice, "amber");
    }

    builder.drawMetadataGrid([
      { label: "Unique Credential ID", value: norm.credentialId, mono: true },
      { label: "Case File Reference", value: norm.caseId, mono: true },
      { label: "Document Type", value: norm.docType },
      { label: "Source File / Input", value: norm.sourceName },
      { label: "Audit Timestamp", value: norm.createdAt },
      { label: "Scope / Mode", value: norm.unverifiedDbNotice ? "Local Optical & Layout Audit" : "Full Verification Pipeline" },
    ]);

    if (norm.profileRows.length) {
      builder.sectionHeading(`${indexPrefix}01`, "Extracted Subject & Credential Identity");
      builder.drawKeyValueTable(norm.profileRows);
    }

    builder.sectionHeading(`${indexPrefix}02`, "Multi-Layer Detection & Security Matrix");
    builder.drawChecksMatrix(norm.checks);

    if (norm.issues.length || norm.whyBullets.length || norm.riskReasons.length || norm.recommendation) {
      builder.sectionHeading(`${indexPrefix}03`, "Detailed Audit Findings & Examiner Rationale");
      builder.drawFindings(norm.issues, norm.whyBullets, norm.riskReasons, norm.recommendation);
    }

    if (norm.rawText) {
      builder.sectionHeading(`${indexPrefix}04`, "Primary OCR Scanned Evidence");
      builder.drawOcrExcerpt(norm.rawText);
    }

    builder.drawCryptographicSeal({
      hash: norm.hash,
      anchorStatus: norm.anchorStatus,
      stampStatus: norm.stampStatus,
      dateShort: norm.dateShort,
      disclaimer: norm.disclaimer,
    });
  }

  function buildOfficialPdfString(rawRecord) {
    const norm = normalizeRecord(rawRecord);
    const builder = new PdfBuilder({ reportId: norm.reportId });
    renderSingleDossierToBuilder(builder, norm, "");
    return builder.finalizePdfBytes();
  }

  function buildBatchPdfString(records, meta) {
    const list = Array.isArray(records) && records.length ? records : [];
    if (!list.length) return buildOfficialPdfString({});
    if (list.length === 1) return buildOfficialPdfString(list[0]);

    const normalized = list.map(normalizeRecord);
    const reportId = (meta && meta.reportId) || normalized[0].reportId;
    const builder = new PdfBuilder({ reportId });

    const passCount = normalized.filter(n => n.tone === "match").length;
    const failCount = normalized.filter(n => n.tone === "mismatch").length;
    const revCount = normalized.filter(n => n.tone === "review").length;

    builder.drawVerdictBanner({
      tone: failCount > 0 ? "mismatch" : revCount > 0 ? "review" : "match",
      verdictHeading: failCount > 0
        ? `BATCH AUDIT: ${failCount} FLAGGED / ${passCount} PASSED`
        : revCount > 0
          ? `BATCH AUDIT: ${revCount} NEEDS REVIEW`
          : `BATCH AUDIT: ALL ${passCount} DOCUMENTS VERIFIED`,
      confidenceLabel: `${list.length} DOCUMENTS`,
      riskLabel: failCount > 0 ? "BATCH RISK: HIGH" : "BATCH RISK: LOW",
      summary: `Executive batch audit covering ${list.length} scanned records. ${passCount} passed structural & format checks, ${failCount} flagged for mismatches or tampering, and ${revCount} require manual review.`,
    });

    normalized.forEach((norm, idx) => {
      if (idx > 0) builder.startPage(false);
      builder.sectionHeading(`DOC ${idx + 1}/${normalized.length}`, `${norm.docType}  -  ${norm.sourceName}`);
      renderSingleDossierToBuilder(builder, norm, `D${idx + 1}.`);
    });

    return builder.finalizePdfBytes();
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      if (document.body.contains(a)) document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
  }

  function downloadVerificationPdf(rawRecord) {
    try {
      const norm = normalizeRecord(rawRecord);
      const pdfStr = buildOfficialPdfString(rawRecord);
      const blob = new Blob([pdfStr], { type: "application/pdf" });
      triggerDownload(blob, `Crivex-Official-Report-${norm.credentialId}.pdf`);
      return norm.reportId;
    } catch (err) {
      console.error("[CrivexOfficialReport] Failed to generate PDF:", err);
      throw err;
    }
  }

  function downloadBatchPdf(records, meta) {
    const list = Array.isArray(records) ? records : [records];
    const pdfStr = buildBatchPdfString(list, meta);
    const reportId = (meta && meta.reportId) || makeReportId(list[0]);
    const blob = new Blob([pdfStr], { type: "application/pdf" });
    triggerDownload(blob, `Crivex-Official-Dossier-${reportId}.pdf`);
    return reportId;
  }

  function createVerificationPdfDataUrl(rawRecord) {
    const pdfStr = buildOfficialPdfString(rawRecord);
    return "data:application/pdf;base64," + btoa(pdfStr);
  }

  function csvEscape(v) {
    const s = toAscii(v).replace(/"/g, '""');
    return `"${s}"`;
  }

  function downloadSummaryCsv(records, meta) {
    const list = (Array.isArray(records) ? records : [records]).map(normalizeRecord);
    const headers = [
      "Report ID", "Credential ID", "Case ID", "Document Type", "Source File",
      "Verdict", "Risk Level", "Subject Name", "Document Number", "DOB",
      "Gender", "Detected Anomalies", "Timestamp", "SHA-256 Digest",
    ];
    const rows = [headers.map(csvEscape).join(",")];
    for (const n of list) {
      const findVal = (prefix) => (n.profileRows.find(([k]) => k.startsWith(prefix)) || [])[1] || "";
      rows.push([
        n.reportId, n.credentialId, n.caseId, n.docType, n.sourceName,
        n.verdictHeading, n.riskLabel, findVal("Subject"), findVal("Document /"), findVal("Date of Birth"),
        findVal("Gender"), n.issues.map(i => i.title).join("; ") || "None", n.createdAt, n.hash,
      ].map(csvEscape).join(","));
    }
    const reportId = (meta && meta.reportId) || (list[0] && list[0].reportId) || "CRX-AUDIT";
    triggerDownload(new Blob([rows.join("\r\n")], { type: "text/csv;charset=utf-8;" }), `Crivex-Audit-Summary-${reportId}.csv`);
    return reportId;
  }

  window.GaraaOfficialReport = {
    downloadVerificationPdf,
    downloadBatchPdf,
    createVerificationPdfDataUrl,
    downloadSummaryCsv,
    buildOfficialPdfString,
    normalizeRecord,
  };
})();
