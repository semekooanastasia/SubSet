import { createHash, randomBytes } from 'node:crypto';

// Marķieris ir 32 nejauši baiti. To nevar izrēķināt no e-pasta, atšķirībā no
// testa servera marķiera, kas bija vienkārši base64 no adreses.
export function createToken() {
  return randomBytes(32).toString('base64url');
}

// Datubāzē nonāk tikai jaucējsumma. Marķieris ir nejaušs un garš, tāpēc te
// nav vajadzīgs lēns algoritms ar sāli — to nevar uzminēt ar vārdnīcu.
// Nozīme ir tā: ja kāds izlasa `sessions` tabulu, viņš neiegūst derīgus
// marķierus un nevar ieiet svešos kontos.
export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}
