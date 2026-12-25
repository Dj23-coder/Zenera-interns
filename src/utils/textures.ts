const TEXTURE_PALETTES: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['--dirt', ['#5C3D2E', '#6b4a35', '#4a3024', '#7a5940']],
  ['--st', ['#7f7f7f', '#888', '#767676', '#828282']],
  ['--ob', ['#18181B', '#221d30', '#101013', '#1d1b24']],
];

function seededPick(seed: number, length: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return Math.floor((x - Math.floor(x)) * length);
}

export function applyPixelTextures(): void {
  if (typeof document === 'undefined') return;

  TEXTURE_PALETTES.forEach(([cssVar, palette], paletteIndex) => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let step = paletteIndex * 100;
    for (let x = 0; x < 64; x += 8) {
      for (let y = 0; y < 64; y += 8) {
        step += 1;
        ctx.fillStyle = palette[seededPick(step, palette.length)];
        ctx.fillRect(x, y, 8, 8);
      }
    }

    document.documentElement.style.setProperty(cssVar, `url(${canvas.toDataURL()})`);
  });
}
