import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'HireStuff — self-hosted ATS',
  description:
    'Self-hosted applicant tracking system and hiring pipeline — unlimited jobs/candidates, no per-seat ATS tax.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
