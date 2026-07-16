import { logoToSvgWithStrokeColor } from "@majico-xyz/content-templates";
import sharp from "sharp";

export type LockupVariant = "main" | "sign" | "vertical" | "wordmark";
export type LockupColorway = "black" | "accent" | "white";

export const LOCKUP_VARIANTS: LockupVariant[] = [
  "main",
  "sign",
  "vertical",
  "wordmark",
];
export const LOCKUP_COLORWAYS: LockupColorway[] = ["black", "accent", "white"];

const COLOR_MAP: Record<LockupColorway, string> = {
  black: "#0A0A0A",
  accent: "", // filled per call
  white: "#FFFFFF",
};

export type LockupLayoutParams = {
  markScale: number;
  textSize: number;
  gap: number;
  stackGap: number;
};

export type LockupValidationIssue = {
  code: "overlap" | "contrast" | "bounds" | "empty";
  message: string;
};

export type LockupSvgResult = {
  variant: LockupVariant;
  colorway: LockupColorway;
  svg: string;
  layout: LockupLayoutParams;
  valid: boolean;
  issues: LockupValidationIssue[];
};

function extractViewBox(markSvg: string): { w: number; h: number } {
  const match = markSvg.match(/viewBox=["']([^"']+)["']/i);
  if (match?.[1]) {
    const parts = match[1].split(/\s+/).map(Number);
    if (parts.length === 4) return { w: parts[2] ?? 64, h: parts[3] ?? 64 };
  }
  return { w: 64, h: 64 };
}

function innerSvgContent(markSvg: string): string {
  const open = markSvg.match(/<svg[^>]*>/i)?.[0] ?? "";
  const close = "</svg>";
  const start = markSvg.indexOf(open) + open.length;
  const end = markSvg.lastIndexOf(close);
  if (start < 0 || end < start) return markSvg;
  return markSvg.slice(start, end).trim();
}

function recolorMark(
  markSvg: string,
  strokeHex: string,
  fillForWhite: boolean
): string {
  let svg = logoToSvgWithStrokeColor(markSvg, strokeHex);
  if (fillForWhite) {
    svg = svg
      .replace(/\bfill\s*=\s*["']#0[aA]0[aA]0[aA]["']/g, 'fill="#FFFFFF"')
      .replace(/\bfill\s*=\s*["']black["']/gi, 'fill="#FFFFFF"');
  } else if (strokeHex === "#0A0A0A") {
    svg = svg.replace(/\bfill\s*=\s*["']currentColor["']/gi, 'fill="#0A0A0A"');
  }
  return svg;
}

function estimateTextWidth(text: string, fontSize: number): number {
  return text.length * fontSize * 0.55;
}

export function validateLockupSvg(args: {
  svg: string;
  variant: LockupVariant;
  colorway: LockupColorway;
  productName: string;
  accentHex: string;
  layout: LockupLayoutParams;
}): LockupValidationIssue[] {
  const issues: LockupValidationIssue[] = [];
  if (!args.svg.trim() || !/<svg[\s>]/i.test(args.svg)) {
    issues.push({ code: "empty", message: "SVG is empty or missing root" });
    return issues;
  }

  const vb = args.svg.match(/viewBox=["']([^"']+)["']/i);
  if (!vb?.[1]) {
    issues.push({ code: "bounds", message: "Missing viewBox" });
  } else {
    const parts = vb[1].split(/\s+/).map(Number);
    const w = parts[2] ?? 0;
    const h = parts[3] ?? 0;
    if (w <= 0 || h <= 0) {
      issues.push({ code: "bounds", message: "Invalid viewBox dimensions" });
    }
    if (args.variant !== "sign") {
      const textW = estimateTextWidth(args.productName, args.layout.textSize);
      const markW = 64 * args.layout.markScale;
      const totalW =
        args.variant === "vertical"
          ? Math.max(markW, textW)
          : markW + args.layout.gap + textW;
      if (totalW > w * 1.15) {
        issues.push({
          code: "bounds",
          message: "Text extends beyond viewBox width",
        });
      }
    }
  }

  if (args.variant !== "sign" && !args.svg.includes("<text")) {
    issues.push({
      code: "empty",
      message: "Wordmark text missing from lockup",
    });
  }

  const fg =
    args.colorway === "white"
      ? "#FFFFFF"
      : args.colorway === "black"
        ? "#0A0A0A"
        : args.accentHex;
  const bg =
    args.colorway === "white"
      ? "#0A0A0A"
      : args.colorway === "black"
        ? "#FFFFFF"
        : "#0A0A0A";
  const contrast = estimateContrast(fg, bg);
  if (args.variant !== "sign" && contrast < 3) {
    issues.push({
      code: "contrast",
      message: `Contrast ratio ${contrast.toFixed(1)} below minimum`,
    });
  }

  return issues;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace(/^#/, "");
  const n = parseInt(
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h,
    16
  );
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rs! + 0.7152 * gs! + 0.0722 * bs!;
}

function estimateContrast(fg: string, bg: string): number {
  try {
    const l1 = relativeLuminance(...hexToRgb(fg));
    const l2 = relativeLuminance(...hexToRgb(bg));
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  } catch {
    return 4.5;
  }
}

function composeLockup(args: {
  markSvg: string;
  productName: string;
  variant: LockupVariant;
  colorway: LockupColorway;
  accentHex: string;
  headingFont: string;
  layout: LockupLayoutParams;
}): string {
  const strokeHex =
    args.colorway === "accent" ? args.accentHex : COLOR_MAP[args.colorway];
  const mark = recolorMark(args.markSvg, strokeHex, args.colorway === "white");
  const markInner = innerSvgContent(mark);
  const { w: mw, h: mh } = extractViewBox(args.markSvg);
  const scale = args.layout.markScale;
  const markW = mw * scale;
  const markH = mh * scale;
  const fontFamily =
    args.headingFont
      .split(",")[0]
      ?.trim()
      .replace(/^['"]|['"]$/g, "") ?? "sans-serif";
  const textColor = strokeHex;
  const name = args.productName.replace(/[<>&"']/g, "");

  if (args.variant === "sign") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${markW} ${markH}" width="${markW}" height="${markH}">
  <g transform="scale(${scale})">${markInner}</g>
</svg>`;
  }

  if (args.variant === "wordmark") {
    const textW = estimateTextWidth(name, args.layout.textSize);
    const vbH = args.layout.textSize * 1.4;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${textW + 8} ${vbH}" width="${textW + 8}" height="${vbH}">
  <text x="4" y="${args.layout.textSize}" font-family="${fontFamily}, sans-serif" font-size="${args.layout.textSize}" font-weight="600" fill="${textColor}">${name}</text>
</svg>`;
  }

  if (args.variant === "vertical") {
    const textW = estimateTextWidth(name, args.layout.textSize);
    const vbW = Math.max(markW, textW) + 8;
    const vbH = markH + args.layout.stackGap + args.layout.textSize * 1.2;
    const textX = (vbW - textW) / 2;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${vbH}" width="${vbW}" height="${vbH}">
  <g transform="translate(${(vbW - markW) / 2}, 0) scale(${scale})">${markInner}</g>
  <text x="${textX}" y="${markH + args.layout.stackGap + args.layout.textSize}" font-family="${fontFamily}, sans-serif" font-size="${args.layout.textSize}" font-weight="600" fill="${textColor}">${name}</text>
</svg>`;
  }

  // main horizontal
  const textW = estimateTextWidth(name, args.layout.textSize);
  const vbW = markW + args.layout.gap + textW + 8;
  const vbH = Math.max(markH, args.layout.textSize * 1.4);
  const textY = vbH * 0.72;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${vbH}" width="${vbW}" height="${vbH}">
  <g transform="translate(0, ${(vbH - markH) / 2}) scale(${scale})">${markInner}</g>
  <text x="${markW + args.layout.gap}" y="${textY}" font-family="${fontFamily}, sans-serif" font-size="${args.layout.textSize}" font-weight="600" fill="${textColor}">${name}</text>
</svg>`;
}

const DEFAULT_LAYOUT: LockupLayoutParams = {
  markScale: 1,
  textSize: 22,
  gap: 12,
  stackGap: 10,
};

const RELAYOUT: LockupLayoutParams = {
  markScale: 0.85,
  textSize: 18,
  gap: 10,
  stackGap: 8,
};

export type BuildLockupsParams = {
  markSvg: string;
  productName: string;
  slug: string;
  accentHex: string;
  headingFont: string;
};

export type BuildLockupsResult = {
  lockups: LockupSvgResult[];
  pngPaths: Array<{
    variant: LockupVariant;
    colorway: LockupColorway;
    relativePath: string;
  }>;
};

/**
 * Generate 4×3 logo lockup grid (SVG). PNG rasterization is done by caller with Sharp.
 */
export function buildLogoLockups(
  params: BuildLockupsParams
): BuildLockupsResult {
  const lockups: LockupSvgResult[] = [];

  for (const variant of LOCKUP_VARIANTS) {
    for (const colorway of LOCKUP_COLORWAYS) {
      let layout = { ...DEFAULT_LAYOUT };
      let svg = composeLockup({
        markSvg: params.markSvg,
        productName: params.productName,
        variant,
        colorway,
        accentHex: params.accentHex,
        headingFont: params.headingFont,
        layout,
      });
      let issues = validateLockupSvg({
        svg,
        variant,
        colorway,
        productName: params.productName,
        accentHex: params.accentHex,
        layout,
      });

      if (issues.length > 0 && variant !== "sign") {
        layout = { ...RELAYOUT };
        svg = composeLockup({
          markSvg: params.markSvg,
          productName: params.productName,
          variant,
          colorway,
          accentHex: params.accentHex,
          headingFont: params.headingFont,
          layout,
        });
        issues = validateLockupSvg({
          svg,
          variant,
          colorway,
          productName: params.productName,
          accentHex: params.accentHex,
          layout,
        });
      }

      if (issues.length > 0) {
        const codes = issues.map((i) => i.code).join(", ");
        console.warn(
          `[build-lockups] ${variant}/${colorway} validation issues after retry (${codes}): ${issues.map((i) => i.message).join("; ")} — writing best-effort SVG/PNG`
        );
      }

      lockups.push({
        variant,
        colorway,
        svg,
        layout,
        valid: issues.length === 0 || variant === "sign",
        issues,
      });
    }
  }

  const pngPaths = lockups.map((l) => ({
    variant: l.variant,
    colorway: l.colorway,
    relativePath: `logos/png/${l.variant}-${l.colorway}-512.png`,
  }));

  return { lockups, pngPaths };
}

export function lockupSvgRelativePath(
  slug: string,
  variant: LockupVariant,
  colorway: LockupColorway
): string {
  return `logos/${variant}/${slug}-${variant}-${colorway}.svg`;
}

export async function rasterizeLockupsToPng(
  lockups: LockupSvgResult[],
  outDir: string,
  sharpFn: (input: Buffer) => ReturnType<typeof sharp>
): Promise<void> {
  const pngDir = `${outDir}/png`;
  const fs = await import("node:fs");
  const path = await import("node:path");
  fs.mkdirSync(pngDir, { recursive: true });

  for (const lockup of lockups) {
    const outName = `${lockup.variant}-${lockup.colorway}-512.png`;
    const buf = await sharpFn(Buffer.from(lockup.svg, "utf8"))
      .resize(512, 512, {
        fit: "contain",
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png()
      .toBuffer();
    fs.writeFileSync(path.join(pngDir, outName), buf);
  }
}

export function writeLockupSvgs(
  lockups: LockupSvgResult[],
  logosRootDir: string,
  slug: string
): string[] {
  const fs = require("node:fs") as typeof import("node:fs");
  const path = require("node:path") as typeof import("node:path");
  const written: string[] = [];

  for (const lockup of lockups) {
    const variantDir = path.join(logosRootDir, lockup.variant);
    fs.mkdirSync(variantDir, { recursive: true });
    const fileName = `${slug}-${lockup.variant}-${lockup.colorway}.svg`;
    const rel = `logos/${lockup.variant}/${fileName}`;
    fs.writeFileSync(
      path.join(logosRootDir, lockup.variant, fileName),
      lockup.svg
    );
    written.push(rel);
  }
  return written;
}

const GRID_VARIANTS: LockupVariant[] = ["main", "sign", "vertical"];

/** Compose a 3×3 lockup preview grid (main/sign/vertical × black/accent/white) for guidelines PDF. */
export async function composeLockupGridPng(
  lockups: LockupSvgResult[],
  outPath: string,
  sharpFn: (input: Buffer) => ReturnType<typeof sharp>
): Promise<string | null> {
  const fs = await import("node:fs");
  const pathMod = await import("node:path");
  const cellSize = 300;
  const cols = LOCKUP_COLORWAYS.length;
  const rows = GRID_VARIANTS.length;
  const width = cols * cellSize;
  const height = rows * cellSize;
  const composites: Array<{ input: Buffer; left: number; top: number }> = [];

  for (const variant of GRID_VARIANTS) {
    for (const colorway of LOCKUP_COLORWAYS) {
      const lockup = lockups.find(
        (l) => l.variant === variant && l.colorway === colorway
      );
      if (!lockup) continue;
      const cell = await sharpFn(Buffer.from(lockup.svg, "utf8"))
        .resize(cellSize - 16, cellSize - 16, {
          fit: "contain",
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .png()
        .toBuffer();
      const row = GRID_VARIANTS.indexOf(variant);
      const col = LOCKUP_COLORWAYS.indexOf(colorway);
      composites.push({
        input: cell,
        left: col * cellSize + 8,
        top: row * cellSize + 8,
      });
    }
  }

  if (composites.length === 0) return null;

  fs.mkdirSync(pathMod.dirname(outPath), { recursive: true });
  await sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 20, g: 20, b: 20, alpha: 255 },
    },
  })
    .composite(composites)
    .png()
    .toFile(outPath);
  return outPath;
}
