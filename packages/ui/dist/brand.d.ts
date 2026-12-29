/** Controlled tenant color inputs. Raw CSS is deliberately not accepted. */
export type BrandPalette = {
    primary: string;
    surface: string;
    text: string;
};
export type BrandKit = {
    light: BrandPalette;
    dark: BrandPalette;
};
export declare function contrastRatio(first: string, second: string): number;
/** Reject palettes that cannot support readable text or an identifiable focus ring. */
export declare function validateBrandKit(kit: BrandKit): string[];
export declare function brandVariables(kit: BrandKit, mode: keyof BrandKit): Record<string, string>;
