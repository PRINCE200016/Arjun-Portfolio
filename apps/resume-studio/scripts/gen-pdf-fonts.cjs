// Regenerates src/lib/pdfFonts.ts from the @fontsource/arimo dev dependency.
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'node_modules', '@fontsource', 'arimo', 'files');
const b64 = (w, s) => fs.readFileSync(path.join(dir, `arimo-latin-${w}-${s}.woff2`)).toString('base64');
const css = [['400', 'normal'], ['700', 'normal'], ['400', 'italic'], ['700', 'italic']]
  .map(([w, s]) => `@font-face{font-family:"Arimo";font-style:${s};font-weight:${w};src:url(data:font/woff2;base64,${b64(w, s)}) format("woff2");}`)
  .join('\n');
const out = `// Generated from @fontsource/arimo (latin subset). Arimo is metric-compatible with Arial, so the
// server-rendered PDF has the same line breaks as the on-screen resume. License: SIL OFL 1.1.
// Regenerate with: node scripts/gen-pdf-fonts.cjs
export const ARIMO_FONT_CSS = ${JSON.stringify(css)};
`;
fs.writeFileSync(path.join(__dirname, '..', 'src', 'lib', 'pdfFonts.ts'), out);
console.log('wrote src/lib/pdfFonts.ts');
