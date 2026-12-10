/**
 * Pixel masks voxelized from the Chromium offline T-rex sprite sheet
 * (BSD-3-Clause). Each row is a hex bitfield: x = 0 on the left, MSB first.
 * Eyes are the interior holes of the original sprite (the white eye pixel).
 * @see NOTICE
 */

export const DINO_FRAMES = {
  idle: {
    w: 44,
    h: 47,
    rows: [
      "0", "0", "ffff0", "ffff0",
      "3ffffc", "3ffffc", "3ffffc", "3ffffc",
      "3ffffc", "3ffffc", "3ffffc", "3ffffc",
      "3ffffc", "3ff000", "3ff000", "3fffc0",
      "3fffc0", "30000ffc000", "30000ffc000", "30007ffc000",
      "30007ffc000", "3c03ffffc00", "3c03ffffc00", "3f0ffffcc00",
      "3f0ffffcc00", "3ffffffc000", "3ffffffc000", "3ffffffc000",
      "3ffffffc000", "ffffffc000", "ffffff0000", "3fffff0000",
      "3fffff0000", "ffffc0000", "ffffc0000", "3fff00000",
      "3fff00000", "fcf00000", "fcf00000", "f0300000",
      "f0300000", "c0300000", "c0300000", "f03c0000",
      "f03c0000", "0", "0"
    ],
    eyes: []
  },
  jump: {
    w: 44,
    h: 47,
    rows: [
      "0", "0", "ffff0", "ffff0",
      "3ffffc", "3cfffc", "3cfffc", "3ffffc",
      "3ffffc", "3ffffc", "3ffffc", "3ffffc",
      "3ffffc", "3ff000", "3ff000", "3fffc0",
      "3fffc0", "30000ffc000", "30000ffc000", "30007ffc000",
      "30007ffc000", "3c03ffffc00", "3c03ffffc00", "3f0ffffcc00",
      "3f0ffffcc00", "3ffffffc000", "3ffffffc000", "3ffffffc000",
      "3ffffffc000", "ffffffc000", "ffffff0000", "3fffff0000",
      "3fffff0000", "ffffc0000", "ffffc0000", "3fff00000",
      "3fff00000", "fcf00000", "fcf00000", "f0300000",
      "f0300000", "c0300000", "c0300000", "f03c0000",
      "f03c0000", "0", "0"
    ],
    eyes: [[26, 5], [27, 5], [26, 6], [27, 6]]
  },
  runA: {
    w: 44,
    h: 47,
    rows: [
      "0", "0", "ffff0", "ffff0",
      "3ffffc", "3cfffc", "3cfffc", "3ffffc",
      "3ffffc", "3ffffc", "3ffffc", "3ffffc",
      "3ffffc", "3ff000", "3ff000", "3fffc0",
      "3fffc0", "30000ffc000", "30000ffc000", "30007ffc000",
      "30007ffc000", "3c03ffffc00", "3c03ffffc00", "3f0ffffcc00",
      "3f0ffffcc00", "3ffffffc000", "3ffffffc000", "3ffffffc000",
      "3ffffffc000", "ffffffc000", "ffffff0000", "3fffff0000",
      "3fffff0000", "ffffc0000", "ffffc0000", "3fff00000",
      "3fff00000", "fc3e0000", "fc3e0000", "f0000000",
      "f0000000", "c0000000", "c0000000", "f0000000",
      "f0000000", "0", "0"
    ],
    eyes: [[26, 5], [27, 5], [26, 6], [27, 6]]
  },
  runB: {
    w: 44,
    h: 47,
    rows: [
      "0", "0", "ffff0", "ffff0",
      "3ffffc", "3cfffc", "3cfffc", "3ffffc",
      "3ffffc", "3ffffc", "3ffffc", "3ffffc",
      "3ffffc", "3ff000", "3ff000", "3fffc0",
      "3fffc0", "30000ffc000", "30000ffc000", "30007ffc000",
      "30007ffc000", "3c03ffffc00", "3c03ffffc00", "3f0ffffcc00",
      "3f0ffffcc00", "3ffffffc000", "3ffffffc000", "3ffffffc000",
      "3ffffffc000", "ffffffc000", "ffffff0000", "3fffff0000",
      "3fffff0000", "ffffc0000", "ffffc0000", "3fff00000",
      "3fff00000", "f0f00000", "f0f00000", "3c300000",
      "3c300000", "300000", "300000", "3c0000",
      "3c0000", "0", "0"
    ],
    eyes: [[26, 5], [27, 5], [26, 6], [27, 6]]
  },
  crash: {
    w: 44,
    h: 47,
    rows: [
      "0", "0", "ffff0", "ffff0",
      "3ffffc", "3c3ffc", "3c3ffc", "3c3ffc",
      "3c3ffc", "3ffffc", "3ffffc", "3ffffc",
      "3ffffc", "3ffffc", "3ffffc", "3fffc0",
      "3fffc0", "30000ffc000", "30000ffc000", "30007ffc000",
      "30007ffc000", "3c03ffffc00", "3c03ffffc00", "3f0ffffcc00",
      "3f0ffffcc00", "3ffffffc000", "3ffffffc000", "3ffffffc000",
      "3ffffffc000", "ffffffc000", "ffffff0000", "3fffff0000",
      "3fffff0000", "ffffc0000", "ffffc0000", "3fff00000",
      "3fff00000", "fcf00000", "fcf00000", "f0300000",
      "f0300000", "c0300000", "c0300000", "f03c0000",
      "f03c0000", "0", "0"
    ],
    eyes: [[26, 5], [27, 5], [28, 5], [29, 5], [26, 6], [27, 6], [28, 6], [29, 6], [26, 7], [27, 7], [28, 7], [29, 7], [26, 8], [27, 8], [28, 8], [29, 8]]
  },
  duckA: {
    w: 59,
    h: 47,
    rows: [
      "0", "0", "0", "0",
      "0", "0", "0", "0",
      "0", "0", "0", "0",
      "0", "0", "0", "0",
      "0", "0", "0", "180000000000000",
      "1800000000ffff0", "1f807fffc0ffff0", "1f807fffc3ffffc", "1fffffffffcfffc",
      "1fffffffffcfffc", "7ffffffffffffc", "7ffffffffffffc", "1ffffffffffffc",
      "1ffffffffffffc", "7fffffffffffc", "7fffffffffffc", "1fffffffff000",
      "1fffffffff000", "7fffff0fffc0", "7fffff0fffc0", "1fffff000000",
      "1ffe0c000000", "30fc0c000000", "30fc0f000000", "3cf00f000000",
      "3cf000000000", "c000000000", "c000000000", "f000000000",
      "f000000000", "0", "0"
    ],
    eyes: [[41, 23], [42, 23], [41, 24], [42, 24]]
  },
  duckB: {
    w: 59,
    h: 47,
    rows: [
      "0", "0", "0", "0",
      "0", "0", "0", "0",
      "0", "0", "0", "0",
      "0", "0", "0", "0",
      "0", "0", "0", "180000000000000",
      "1800000000ffff0", "1f807fffc0ffff0", "1f807fffc3ffffc", "1fffffffffcfffc",
      "1fffffffffcfffc", "7ffffffffffffc", "7ffffffffffffc", "1ffffffffffffc",
      "1ffffffffffffc", "7fffffffffffc", "7fffffffffffc", "1fffffffff000",
      "1fffffffff000", "7fffff0fffc0", "7fffff0fffc0", "1fffff000000",
      "1ffe0c000000", "3f0f8c000000", "3f0f8f000000", "3c000f000000",
      "3c0000000000", "300000000000", "300000000000", "3c0000000000",
      "3c0000000000", "0", "0"
    ],
    eyes: [[41, 23], [42, 23], [41, 24], [42, 24]]
  }
};

export const OBSTACLE_FRAMES = {
  cactusSmall: {
    w: 17,
    h: 35,
    rows: [
      "0", "380", "7c0", "7c0",
      "7c0", "7c4", "7ce", "7ce",
      "7ce", "47ce", "e7ce", "e7ce",
      "e7ce", "e7ce", "e7ce", "e7ce",
      "e7fe", "e7fc", "e7f8", "e7c0",
      "ffc0", "7fc0", "3fc0", "7c0",
      "7c0", "7c0", "7c0", "7c0",
      "7c0", "7c0", "7c0", "7c0",
      "7c0", "7c0", "0"
    ],
    eyes: []
  },
  cactusWide: {
    w: 34,
    h: 35,
    rows: [
      "0", "7000380", "f8007c0", "f8007c0",
      "f8007c0", "cf8807c4", "1ef9c07ce", "1ef9c07ce",
      "1ef9c07ce", "1ef9c47ce", "1ef9ce7ce", "1ef9ce7ce",
      "1ef9ce7ce", "1ff9ce7ce", "1ff9ce7ce", "ff9ce7ce",
      "7f9ce7fe", "f9ce7fc", "ffce7f8", "ff8e7c0",
      "ff0ffc0", "f807fc0", "f803fc0", "f8007c0",
      "f8007c0", "f8007c0", "f8007c0", "f8007c0",
      "f8007c0", "f8007c0", "f8007c0", "f8007c0",
      "f8007c0", "f8007c0", "0"
    ],
    eyes: []
  },
  cactusLarge: {
    w: 25,
    h: 50,
    rows: [
      "0", "7c00", "fe00", "fe00",
      "fe00", "fe00", "fe00", "fe00",
      "fe00", "fe00", "fe00", "fe1c",
      "fe3e", "70fe3e", "f8fe3e", "f8fe3e",
      "f8fe3e", "f8fe3e", "f8fe3e", "f8fe3e",
      "f8fe3e", "f8fe3e", "f8fe3e", "f8fe3e",
      "f8fe3e", "f8fe3e", "f8fe3e", "fffffc",
      "fffff8", "7ffff0", "3fffe0", "1ffe00",
      "fe00", "fe00", "fe00", "fe00",
      "fe00", "fe00", "fe00", "fe00",
      "fe00", "fe00", "fe00", "fe00",
      "fe00", "fe00", "3fe00", "0",
      "0", "0"
    ],
    eyes: []
  },
  pteroA: {
    w: 46,
    h: 40,
    rows: [
      "0", "0", "0", "0",
      "0", "0", "0", "0",
      "f00000000", "f00000000", "3f00000000", "3f00000000",
      "ffc0000000", "ffc0000000", "3ffc0000000", "3ffc0000000",
      "fffffff0000", "fffffff0000", "ffffc000", "ffffc000",
      "3ffffffc", "3ffffffc", "fffff00", "fffff00",
      "ffffff0", "ffffff0", "ffffc00", "ffffc00",
      "ff00000", "ff00000", "fc00000", "fc00000",
      "f000000", "f000000", "f000000", "f000000",
      "c000000", "c000000", "0", "0"
    ],
    eyes: []
  },
  pteroB: {
    w: 46,
    h: 40,
    rows: [
      "0", "0", "30000000", "30000000",
      "3c000000", "3c000000", "3f000000", "3f000000",
      "f0fc00000", "f0fc00000", "3f0ff00000", "3f0ff00000",
      "ffcffc0000", "ffcffc0000", "3ffcfff0000", "3ffcfff0000",
      "fffffff0000", "fffffff0000", "ffffc000", "ffffc000",
      "3ffffffc", "3ffffffc", "fffff00", "fffff00",
      "3fffff0", "3fffff0", "fffc00", "fffc00",
      "0", "0", "0", "0",
      "0", "0", "0", "0",
      "0", "0", "0", "0"
    ],
    eyes: []
  }
};
