'use client';

// Reģistrē service worker, kas ļauj lietotni atvērt bez tīkla.
//
// Izstrādē tas netiek reģistrēts: Turbopack sūta izmaiņas lapā tūlīt, un kešs
// pa vidu nozīmētu, ka ekrānā redzams vecais kods. Būvētajā versijā tādas
// problēmas nav, jo failu nosaukumos ir jaucējkods.
import { useEffect } from 'react';

export default function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    // Pārlūks bez atbalsta: lietotne strādā tāpat, tikai bez bezsaistes režīma.
    // Pēc SP1-1 akcepta kritērija konsolē nedrīkst parādīties kļūda.
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* bez bezsaistes režīma lietotne turpina darboties */
    });
  }, []);

  return null;
}
