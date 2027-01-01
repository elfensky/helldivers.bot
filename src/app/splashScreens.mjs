// Portrait start screens of iOS, as [width, height, pixel ratio] in CSS pixels. iOS shows an image only
// for an exact match, so a new device size needs a new line here and a run of scripts/app-icons.mjs.
export const SPLASH_SCREENS = [
    [1032, 1376, 2],
    [1024, 1366, 2],
    [834, 1210, 2],
    [834, 1194, 2],
    [834, 1112, 2],
    [820, 1180, 2],
    [810, 1080, 2],
    [768, 1024, 2],
    [744, 1133, 2],
    [626, 890, 3],
    [466, 678, 3],
    [440, 956, 3],
    [430, 932, 3],
    [428, 926, 3],
    [420, 912, 3],
    [414, 896, 3],
    [414, 896, 2],
    [414, 736, 3],
    [402, 874, 3],
    [393, 852, 3],
    [390, 844, 3],
    [375, 812, 3],
    [375, 667, 2],
    [320, 568, 2],
];

/**
 * The public path of a start screen.
 * @param {number[]} screen A line of `SPLASH_SCREENS`: width, height and pixel ratio
 * @returns {string}
 */
export function splashPath([width, height, ratio]) {
    return `/splash/apple-splash-${width * ratio}-${height * ratio}.png`;
}
