import { findUserByToken } from '../db/users.js';
import { errors } from './errors.js';

// `Authorization: Bearer <marķieris>`. Testa serveris pārbaudīja tikai to, ka
// galvene vispār ir; šeit marķieris tiek meklēts datubāzē un pārbaudīts tā
// derīguma termiņš, tāpēc pats sagudrots marķieris vairs nepalīdz.
export function bearerToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
}

export function requireAuth(pool) {
  return async (req, res, next) => {
    const token = bearerToken(req);
    if (!token) {
      next(errors.unauthorized());
      return;
    }
    const user = await findUserByToken(pool, token);
    if (!user) {
      next(errors.unauthorized());
      return;
    }
    req.user = user;
    req.token = token;
    next();
  };
}
