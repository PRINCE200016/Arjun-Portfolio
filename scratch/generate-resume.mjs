// Builds the resume PDF and a PNG preview from scratch/resume/resume.html.
// Usage: node scratch/generate-resume.mjs [outDir]
// Set PUPPETEER_EXECUTABLE_PATH to use an installed Chrome/Edge if the bundled one fails.
import puppeteer from 'puppeteer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(process.argv[2] || path.join(__dirname, '../public/resume'));
fs.mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({
  headless: 'new',
  executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
});
const page = await browser.newPage();
const fileUrl = `file:///${path.join(__dirname, 'resume', 'resume.html').replace(/\\/g, '/')}`;
await page.goto(fileUrl, { waitUntil: 'networkidle0' });
await page.evaluateHandle('document.fonts.ready');

// Fail loudly if the content no longer fits on one A4 page (297mm ≈ 1123px at 96 dpi).
const height = await page.evaluate(() => document.body.scrollHeight);
console.log(`Content height: ${height}px (A4 page = 1123px)`);
if (height > 1123) {
  console.error('Resume is longer than one page. Trim the content.');
  process.exitCode = 1;
}

const pdfPath = path.join(outDir, 'Arjun_Rajawat_Resume.pdf');
await page.pdf({ path: pdfPath, format: 'A4', printBackground: true, preferCSSPageSize: true });

// Preview image for browsers that cannot show PDFs inline (most phones).
await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 2 });
const pngPath = path.join(outDir, 'resume-preview.png');
await page.screenshot({ path: pngPath, clip: { x: 0, y: 0, width: 794, height: 1123 } });

await browser.close();
console.log(`Saved ${pdfPath}\nSaved ${pngPath}`);
