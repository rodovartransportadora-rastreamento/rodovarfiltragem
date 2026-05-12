import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'rodovar-secret';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

export function signToken(password: string) {
  if (password !== ADMIN_PASSWORD) return null;
  return jwt.sign({ role: 'admin' }, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}
