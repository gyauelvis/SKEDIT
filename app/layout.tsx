import AuthProvider from './providers/AuthProvider';
import { Geist, Geist_Mono } from 'next/font/google';
import { Nav } from './components/nav';
import "./globals.css";
import { ExtractedDataProvider } from '@/contexts';

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: 'SkedIt — Smart Timetable Sync',
  description:
    'SkedIt helps students extract class schedules from any file and sync them directly with Google Calendar. Intelligent, fast, and student-friendly.',
  authors: [{ name: "SkedIt Team" }],
  keywords: ['AI', 'Timetable', 'OCR', 'NLP', 'Calendar Sync', 'Student App'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body className="min-h-screen font-sans bg-gradient-to-br from-[#F9FAFB] via-white to-[#E5E7EB] text-slate-900">
        <AuthProvider>
          <ExtractedDataProvider>
            <div className="relative z-10">
              <Nav />
              <main className="px-4 sm:px-8 md:px-16 py-8">
                {children}
              </main>
            </div>
          </ExtractedDataProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
