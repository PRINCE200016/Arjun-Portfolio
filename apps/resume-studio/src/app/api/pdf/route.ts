import { NextResponse } from 'next/server';
import { ARIMO_FONT_CSS } from '@/lib/pdfFonts';
import { PAPER_CSS } from '@/lib/paperCss';
import { errorResponse, readJson } from '@/lib/server';

export const maxDuration = 60;
export const runtime = 'nodejs';

const MAX_HTML = 400_000;

/** Local Chrome/Edge for development; Vercel uses @sparticuz/chromium. */
function localBrowserPath(): string {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) return process.env.PUPPETEER_EXECUTABLE_PATH;
  if (process.platform === 'win32') return 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  if (process.platform === 'darwin') return '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  return '/usr/bin/google-chrome';
}

/** Removes anything executable from the resume HTML (it is the user's own content, but stay safe). */
function sanitize(html: string): string {
  return html
    .replace(/<(script|iframe|object|embed|link|meta|style)\b[\s\S]*?(<\/\1>|\/?>)/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\scontenteditable(\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/gi, '')
    .replace(/javascript:/gi, '');
}

export async function POST(req: Request) {
  let browser: import('puppeteer-core').Browser | null = null;
  try {
    const { html, fileName, kind } = await readJson<{ html?: string; fileName?: string; kind?: 'resume' | 'letter' }>(req);
    const letter = kind === 'letter';
    if (!html || html.length > MAX_HTML) throw new Error('Nothing to convert, or the page is too large.');
    const name = (fileName || 'Resume').replace(/[^a-z0-9_-]+/gi, '_').slice(0, 80) || 'Resume';

    const doc = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${name}</title>
      <style>${ARIMO_FONT_CSS}\n${PAPER_CSS}${letter ? '\n.paper.letter { height: auto; min-height: 296mm; overflow: visible; }' : ''}</style></head><body>${sanitize(html)}</body></html>`;

    const puppeteer = await import('puppeteer-core');
    const serverless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
    if (serverless) {
      const chromium = (await import('@sparticuz/chromium')).default;
      browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
    } else {
      browser = await puppeteer.launch({ executablePath: localBrowserPath(), headless: true });
    }

    const page = await browser.newPage();
    // No network at all: fonts are embedded as data URLs.
    await page.setRequestInterception(true);
    page.on('request', (r) => (r.url().startsWith('data:') ? r.continue() : r.abort()));
    await page.setContent(doc, { waitUntil: 'load', timeout: 20000 });
    await page.evaluate(() => document.fonts.ready);
    // A resume is always exactly one page; a cover letter may run longer.
    const pdf = await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true, ...(letter ? {} : { pageRanges: '1' }) });

    return new NextResponse(Buffer.from(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${name}.pdf"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e) {
    return errorResponse(e, 'Could not create the PDF.');
  } finally {
    await browser?.close().catch(() => {});
  }
}
