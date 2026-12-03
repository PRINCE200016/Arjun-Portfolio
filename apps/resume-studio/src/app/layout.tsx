import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import Nav from '@/components/Nav';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = {
  title: 'Resume Studio',
  description: 'Private job-search workspace: find jobs, tailor resumes and track applications.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0b0f14' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <div className="shell">
          <Nav />
          <div className="shell-main">{children}</div>
        </div>
      </body>
    </html>
  );
}
