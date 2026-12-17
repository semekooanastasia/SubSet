// Viens kļūdas tips visam serverim. Lietotne gaida vienmēr vienādu ķermeni
// `{ error: { code, message } }` un šķiro pēc `code`, nevis pēc teksta
// (`lib/api/errors.js`), tāpēc kods ir daļa no līguma, ne tikai paskaidrojums.
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export const fail = (status, code, message) => new ApiError(status, code, message);

// Gatavas kļūdas, kas atkārtojas vairākos ceļos. Teksti ir angliski, jo tos
// var ieraudzīt lietotājs — saskarnes valoda ir angļu.
export const errors = {
  unauthorized: () => fail(401, 'AUTH-01', 'Authorization required.'),
  invalidEmail: () => fail(400, 'AUTH-02', 'Invalid email format.'),
  notFound: () => fail(404, 'SUB-404', 'Abonements nav atrasts.'),
};

// Pēdējā instance: viss, kas izkrita no maršrutiem, kļūst par vienādu atbildi.
// Negaidītas kļūdas neaiziet pie klienta ar savu tekstu — tajā var būt gan
// tabulu nosaukumi, gan datubāzes adrese.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    next(error);
    return;
  }
  if (error instanceof ApiError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  // Nederīgs JSON ķermenī: express to met kā SyntaxError.
  if (error?.type === 'entity.parse.failed' || error instanceof SyntaxError) {
    res.status(400).json({ error: { code: 'VALID-02', message: 'Invalid JSON.' } });
    return;
  }
  console.error('Neapstrādāta kļūda:', error);
  res.status(500).json({ error: { code: 'SYNC-01', message: 'The server failed to handle the request.' } });
}
