import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { HttpError } from './http';
import { isUSPhoneClaim } from './phone';

export const SESSION_NAME = 'proxic_session';
export const SESSION_SECONDS = 60 * 60 * 24 * 5;
export function phoneAuthEnabled(){return process.env.PHONE_AUTH_ENABLED==='true';}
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
export function requireSameOriginMutation(req: Request) {
  // Non-simple header cannot be sent cross-origin without a CORS preflight.
  // These routes never grant cross-origin requests access.
  const site = req.headers.get('sec-fetch-site');
  if (req.headers.get('x-proxic-request') !== '1' || (site && site !== 'same-origin' && site !== 'none')) {
    throw new HttpError(403, 'Cross-origin request not allowed');
  }
}
function sessionFrom(req:Request) {
  return req.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(SESSION_NAME+'='))?.slice(SESSION_NAME.length+1);
}
function bearerFrom(req:Request) {
  const header=req.headers.get('authorization');
  return header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
}
export async function requireUser(req: Request) {
  const token=bearerFrom(req);
  const cookie=sessionFrom(req);
  if (!token && !cookie) throw new HttpError(401, 'Sign in required');
  if (!token && !['GET','HEAD','OPTIONS'].includes(req.method)) requireSameOriginMutation(req);
  const auth = getAuth(firebaseApp());
  try {
    const decoded = token ? await auth.verifyIdToken(token,true) : await auth.verifySessionCookie(cookie!,true);
    if(decoded.firebase?.sign_in_provider==='phone'&&(!phoneAuthEnabled()||!isUSPhoneClaim(decoded.phone_number)))throw new HttpError(403,'Only U.S. phone sign-in is supported.');
    return {uid:decoded.uid,email:decoded.email??'',emailVerified:decoded.email_verified===true,phoneNumber:decoded.phone_number??''};
  } catch {
    throw new HttpError(401, 'Invalid or expired credentials');
  }
}
export async function createSession(req:Request) {
  requireSameOriginMutation(req);
  const token=bearerFrom(req);
  if(!token) throw new HttpError(401,'Sign in required');
  const auth=getAuth(firebaseApp());
  try {
    const decoded=await auth.verifyIdToken(token,true);
    if(decoded.firebase?.sign_in_provider==='phone'&&(!phoneAuthEnabled()||!isUSPhoneClaim(decoded.phone_number)))throw new HttpError(403,'Phone sign-in is not enabled or number is unsupported.');
    if (Date.now()/1000-decoded.auth_time>5*60) throw new HttpError(401,'Sign in again to start a session');
    return await auth.createSessionCookie(token,{expiresIn:SESSION_SECONDS*1000});
  } catch {
    throw new HttpError(401,'Unable to start a secure session. Sign in again.');
  }
}
export function sessionHeader(value:string, maxAge=SESSION_SECONDS) {
  return SESSION_NAME+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+maxAge+(process.env.NODE_ENV==='production'?'; Secure':'');
}
