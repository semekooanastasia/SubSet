import { Inter } from 'next/font/google';
import './globals.css';
import ServiceWorker from '../components/providers/ServiceWorker.js';

// Maketa tipogrāfija ir Inter (Figma: Label/Title/Display/Subtitle/Caption).
const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata = {
  title: 'SubSet',
  description: 'Subscription management app',
  // Uz iPhone lietotne no sākuma ekrāna atveras pilnekrānā tikai ar šo:
  // manifesta `display` Safari neņem vērā.
  appleWebApp: {
    capable: true,
    title: 'SubSet',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    apple: '/app-icons/apple-touch-icon.png',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  // Josla ap ekrānu uzliktā lietotnē. Tā pati krāsa, kas ieejas gradienta augša.
  themeColor: '#4b36e0',
  // Saturs zem iegriezuma un apaļajiem stūriem: bez tā uzliktā lietotnē paliek
  // baltas joslas augšā un apakšā.
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
