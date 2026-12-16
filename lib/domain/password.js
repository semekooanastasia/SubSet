// Paroles prasības no maketa (S-02R): trīs nosacījumi, kas tiek pārbaudīti
// atsevišķi, lai ekrāns varētu rādīt katru ar savu ķeksi.
// Saraksts ir īss ar nolūku — tas ir demonstrācijai, nevis īsts vārdnīcas fails.
export const COMMON_PASSWORDS = [
  '1234567890', 'password', 'password1', 'password123', 'qwertyuiop',
  'qwerty123', '123456789', '12345678910', 'iloveyou1', 'adminadmin',
  'letmein123', 'welcome123', 'abc12345678', 'subset1234',
];

const COMMON = new Set(COMMON_PASSWORDS);

export const MIN_LENGTH = 10;

// Katrs nosacījums atsevišķi: makets rāda, ka cipars var būt izpildīts arī
// tad, kad garums vēl nav. Tukša parole neizpilda nevienu.
export function passwordChecks(value = '') {
  const password = String(value);
  return [
    {
      id: 'length',
      label: `At least ${MIN_LENGTH} characters`,
      ok: password.length >= MIN_LENGTH,
    },
    {
      id: 'digit',
      label: 'At least 1 digit',
      ok: /\d/.test(password),
    },
    {
      id: 'common',
      label: 'Not a commonly used password',
      ok: password.length > 0 && !COMMON.has(password.toLowerCase()),
    },
  ];
}

export function passwordOk(value = '') {
  return passwordChecks(value).every((check) => check.ok);
}

// Viss, kas liedz saglabāt. Null nozīmē, ka var sūtīt uz serveri.
// Atkārtotā lauka vairs nav: blakus jaunajai parolei ir "Show", ar ko to var
// pārlasīt, un pārrakstīt to otrreiz nozīmē to pašu darbu divas reizes.
export function passwordProblem({ current, next }, { needsCurrent = true } = {}) {
  if (needsCurrent && !current) return 'Enter your current password.';
  if (!passwordOk(next)) return 'The new password does not meet all the requirements.';
  if (needsCurrent && current === next) return 'The new password must differ from the current one.';
  return null;
}
