// Styles for server-rendered PDFs. Mirrors the .paper / .letter rules in app/globals.css (keep them in step).
// Everything stays in normal flow so the PDF text order is top-to-bottom for ATS parsers.
export const PAPER_CSS = `
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #fff; }
.paper {
  --s: 1;
  width: 210mm; height: 296mm; overflow: hidden; margin: 0; background: #fff; color: #000;
  padding: 30px 45px 26px;
  font-family: Arimo, Arial, Helvetica, sans-serif; font-size: calc(9.4pt * var(--s)); line-height: 1.28;
  font-variant-ligatures: none; font-feature-settings: 'liga' 0, 'clig' 0;
}
.paper * { position: static !important; }
.paper a { color: #000; text-decoration: none; }
.paper header { text-align: center; }
.paper h1 { font-size: calc(19pt * var(--s)); font-weight: 700; margin: 0; letter-spacing: 0.01em; }
.paper .r-title { font-size: calc(10pt * var(--s)); font-weight: 700; margin-top: 2px; }
.paper .r-contact { margin-top: 3px; font-size: calc(9pt * var(--s)); }
.paper h2 {
  font-size: calc(10.5pt * var(--s)); font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
  margin: 7px 0 3px; padding-bottom: 1px; border-bottom: 1px solid #000; color: #000; display: block;
}
.paper p { margin: 0; }
.paper .r-row { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
.paper .r-left { font-weight: 700; }
.paper .r-right { white-space: nowrap; }
.paper .r-sub { display: flex; justify-content: space-between; font-style: italic; }
.paper .r-tech { font-style: italic; }
.paper ul { margin: 2px 0 0; padding-left: 15px; }
.paper li { margin: 1px 0; }
.paper .r-entry + .r-entry { margin-top: 5px; }
.paper .r-skills p { margin: 1px 0; }
.paper .r-x, .paper .r-tools, .paper .no-print { display: none !important; }
.paper .restored { background: none; }
.letter { font-size: 11pt; line-height: 1.5; padding: 60px 70px; }
.letter .l-head { margin-bottom: 26px; }
.letter .l-name { font-size: 16pt; font-weight: 700; }
.letter p { margin: 0 0 12px; white-space: pre-wrap; }
`;
