export function landscape() {
  let seed = 71;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let art = "";
  for (let i = 0; i < 150; i++)
    art += `<circle cx="${rand() * 1200}" cy="${rand() * 135}" r="${rand() * 1.1}" fill="white" opacity="${rand()}"/>`;
  function ridge(points: number[], color: string, trees = 0) {
    let path = "M0 220",
      forest = "";
    for (let x = 0; x < 1200; x += 2) {
      const n = (x / 1200) * (points.length - 1),
        k = Math.floor(n);
      const y =
        points[k] +
        (points[k + 1] - points[k]) * (n - k) +
        Math.sin(x * 0.13) +
        rand() * 3 +
        Math.sin(x * 0.04) * 2;
      path += `L${x} ${y.toFixed(1)}`;
      if (trees && rand() < 0.55) {
        const h =
          trees * (0.12 + rand() ** 3) * Math.min(1, Math.abs(914 - x) / 240);
        forest += `<use href="#fir" transform="translate(${x} ${y + 4}) scale(${h / 60})"/>`;
      }
    }
    return `<g fill="${color}"><path d="${path}L1200 220Z"/>${forest}</g>`;
  }
  const back =
    ridge(
      [
        123, 110, 120, 105, 73, 112, 92, 128, 105, 83, 115, 126, 133, 109, 91,
        117, 84,
      ],
      "#7279a5",
    ) +
    ridge(
      [
        120, 135, 125, 94, 123, 128, 110, 91, 81, 114, 128, 139, 145, 130, 113,
        85, 72,
      ],
      "#464e80",
    ) +
    ridge(
      [
        110, 100, 130, 124, 115, 140, 130, 116, 132, 142, 151, 154, 166, 141,
        136, 104, 75,
      ],
      "#2d3965",
      11,
    );
  let water = "";
  for (let i = 0; i < 160; i++)
    water += `<rect x="${925 + (rand() - 0.5) * 140}" y="${166 + rand() * 53}" width="${rand() * 46}" height="1" opacity="${rand() * 0.45}" fill="#ffdec6"/>`;
  return `<svg aria-hidden="true" viewBox="0 0 1200 220" preserveAspectRatio="xMaxYMid slice"><defs>
<radialGradient id="sky" cx="77%" cy="85%" r="70%" gradientTransform="translate(0 -1.7) scale(1 3)"><stop stop-color="#ffbf9d"/><stop offset=".18" stop-color="#dcacc1"/><stop offset=".47" stop-color="#8186bf"/><stop offset=".82" stop-color="#414c85"/><stop offset="1" stop-color="#202948"/></radialGradient>
<linearGradient id="shade"><stop stop-color="#10162f" stop-opacity=".85"/><stop offset=".73" stop-color="#161735" stop-opacity="0"/></linearGradient>
<path id="fir" d="M0 -60L-5 -39L-2 -41L-8 -27L-4 -29L-10 -14L-5 -17L-13 0H13L5 -17L10 -14L4 -29L8 -27L2 -41L5 -39Z"/>
<g id="range">${back}</g></defs>
<rect width="1200" height="220" fill="url(#sky)"/>${art}
<circle cx="928" cy="82" r="44" fill="#ffe8d9" opacity=".1"/><circle cx="928" cy="82" r="30" fill="#fff2da"/>
<use href="#range"/><rect y="166" width="1200" height="54" fill="url(#sky)"/><use href="#range" transform="translate(0 249) scale(1 -.5)" opacity=".55"/>${water}
${ridge([104, 119, 130, 138, 130, 144, 131, 141, 159, 171, 179, 187, 226, 194, 163, 148, 118], "#182442", 32)}
${ridge([152, 150, 146, 153, 162, 183, 161, 158, 179, 193, 201, 220, 245, 223, 191, 174, 157], "#0c142b", 65)}
<rect width="1200" height="220" fill="url(#shade)"/></svg>`;
}
