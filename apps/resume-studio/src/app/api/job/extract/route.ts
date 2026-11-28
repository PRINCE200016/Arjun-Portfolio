import { NextResponse } from 'next/server';
import { extractJobFromMedia } from '@/lib/ai';
import { fetchJob, JobFetchError } from '@/lib/jobFetch';
import { errorResponse } from '@/lib/server';

export const maxDuration = 60;

const MAX_FILE = 8 * 1024 * 1024;
const MEDIA = ['image/png', 'image/jpeg', 'image/webp', 'image/heic', 'application/pdf'];

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const url = String(form.get('url') ?? '').trim();
    const text = String(form.get('text') ?? '').trim();
    const file = form.get('file');

    if (file && typeof file !== 'string' && file.size > 0) {
      if (file.size > MAX_FILE) throw new Error('File is larger than 8 MB.');
      const type = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : '');
      if (type === 'text/plain') {
        return NextResponse.json({ jobText: (await file.text()).slice(0, 30000), source: 'Text file' });
      }
      if (!MEDIA.includes(type)) throw new Error('Upload a screenshot (PNG/JPG/WebP) or a PDF.');
      const base64 = Buffer.from(await file.arrayBuffer()).toString('base64');
      const jobText = await extractJobFromMedia(type, base64);
      if (/NOT_A_JOB_POST/.test(jobText)) throw new Error('That file does not look like a job posting.');
      return NextResponse.json({ jobText, source: type === 'application/pdf' ? 'PDF' : 'Screenshot' });
    }
    if (url) {
      const job = await fetchJob(url);
      return NextResponse.json({ jobText: job.text, source: job.source, title: job.title, company: job.company });
    }
    if (text.length > 80) {
      return NextResponse.json({ jobText: text.slice(0, 30000), source: 'Pasted text' });
    }
    throw new Error('Add a job link, paste the job description, or upload a screenshot/PDF.');
  } catch (e) {
    if (e instanceof JobFetchError) return NextResponse.json({ error: e.message, needsManual: true }, { status: 422 });
    return errorResponse(e);
  }
}
