import { Inter } from 'next/font/google';
import './globals.css';

// Maketa tipogrāfija ir Inter (Figma: Label/Title/Display/Subtitle/Caption).
const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata = {
  title: 'SubSet',
  description: 'Subscription management app',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
