# Resume Studio

Private web app that turns any job post into a tailored, ATS-friendly, one-page resume, written only from real facts.

Paste a job link, the job description, a screenshot or a PDF, and it:

1. Reads the job (Workday, Greenhouse, Lever and LinkedIn public endpoints, schema.org job data, or plain page text; screenshots and PDFs are read by Gemini).
2. Analyzes it and gives an **Apply / Maybe / Skip** verdict with hard eligibility checks (graduation year, years of experience, degree, required skills, location), strengths, gaps and tips.
3. Writes a tailored resume: Gemini selects and rewrites facts from the fact bank; a validator restores any line whose numbers are not in the cited facts and drops skills you don't have.
4. Scores it for ATS keyword coverage and lists missing keywords, split into "you have it" and "not in your profile".
5. Lets you edit any line, auto-fits to one A4 page, and downloads a PDF with clean text order for ATS parsers.
6. Generates a cover letter, recruiter messages (LinkedIn note, email, referral ask) and interview prep (technical questions, STAR answers, questions to ask).
7. Tracks applications (status, notes, the exact resume used), with backup export/import.
8. Has a profile editor to add skills, facts, projects and achievements without touching code.

## Where the facts come from

The fact bank is built from the portfolio's own data (`../../src/data/galleryProjects.ts` and `portfolioData.ts`) plus checked resume bullets in `src/lib/profile.ts`. Update a project in the portfolio data and both the site and this tool change together.

## Run locally

```bash
cd apps/resume-studio
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:9010
```

## Environment variables

| Name | Required | Purpose |
|---|---|---|
| `STUDIO_PASSWORD` | yes | Password for the login screen. Without it the app stays locked. |
| `STUDIO_SECRET` | yes | Long random string that signs the login cookie. |
| `GEMINI_API_KEY` | yes | Google Gemini API key. |
| `PROFILE_PHONE` | no | Phone number printed on resumes (kept out of the public repo). |
| `GEMINI_MODEL` | no | Force a specific Gemini model first. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | no | Cloud storage for the tracker and profile edits. Without them, data stays in the browser. |

## Deploy on Vercel (separate project, same repo)

1. Vercel → **Add New → Project** → import `PRINCE200016/Arjun-Portfolio` again.
2. **Root Directory**: `apps/resume-studio`. Keep "Include files outside the root directory in the Build Step" **on** (the app reads `../../src/data`).
3. Framework: Next.js (detected). Add the environment variables above.
4. Deploy. The portfolio project is unaffected; both deploy from the same repo.

## Printing tips

In the print dialog choose **Save as PDF**, paper **A4**, margins **None**, and turn off headers and footers.
