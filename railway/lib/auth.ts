import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { HttpError } from './http';

export function authConfigured() {
  return Boolean(process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY);
}
function firebaseApp() {
  if (!authConfigured()) throw new HttpError(503, 'Secure account access has not been configured');
  return getApps()[0] ?? initializeApp({ credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID!,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL!,
    privateKey: process.env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, '\n')
  }) });
}
export async function requireUser(req: Request) {
  const header = req.headers.get('authorization');
  if (!header?.startsWith('Bearer ') || !header.slice(7).trim()) throw new HttpError(401, 'Sign in required');
  const app = firebaseApp();
  try {
    const decoded = await getAuth(app).verifyIdToken(header.slice(7), true);
    return { uid: decoded.uid };
  } catch {
    throw new HttpError(401, 'Invalid or expired credentials');
  }
}
