import sharp from "sharp";
export type LockupVariant = "main" | "sign" | "vertical" | "wordmark";
export type LockupColorway = "black" | "accent" | "white";
export declare const LOCKUP_VARIANTS: LockupVariant[];
export declare const LOCKUP_COLORWAYS: LockupColorway[];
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
export declare function validateLockupSvg(args: {
    svg: string;
    variant: LockupVariant;
    colorway: LockupColorway;
    productName: string;
    accentHex: string;
    layout: LockupLayoutParams;
}): LockupValidationIssue[];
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
export declare function buildLogoLockups(params: BuildLockupsParams): BuildLockupsResult;
export declare function lockupSvgRelativePath(slug: string, variant: LockupVariant, colorway: LockupColorway): string;
export declare function rasterizeLockupsToPng(lockups: LockupSvgResult[], outDir: string, sharpFn: (input: Buffer) => ReturnType<typeof sharp>): Promise<void>;
export declare function writeLockupSvgs(lockups: LockupSvgResult[], logosRootDir: string, slug: string): string[];
/** Compose a 3×3 lockup preview grid (main/sign/vertical × black/accent/white) for guidelines PDF. */
export declare function composeLockupGridPng(lockups: LockupSvgResult[], outPath: string, sharpFn: (input: Buffer) => ReturnType<typeof sharp>): Promise<string | null>;
