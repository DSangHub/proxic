export type PublicConfig={authConfigured:boolean;firebaseWebApiKey:string|null;firebaseProjectId?:string|null;firebaseAuthDomain?:string|null;firebaseAppId?:string|null;phoneAuthEnabled?:boolean};
export class ApiError extends Error {constructor(public status:number,message:string){super(message);}}
export async function api<T>(path:string,method='GET',data?:unknown,token?:string):Promise<T>{
  const r=await fetch('/api/'+path,{method,credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-Proxic-Request':'1',...(token?{Authorization:'Bearer '+token}:{})},body:data===undefined?undefined:JSON.stringify(data)});
  if(r.status===204)return undefined as T;
  const result=await r.json().catch(()=>null);
  if(!r.ok)throw new ApiError(r.status,result?.error??'Request failed');
  return result as T;
}
type FirebaseResult={idToken?:string};
export async function firebaseRequest(key:string,action:'signInWithPassword'|'signUp'|'sendOobCode',data:Record<string,unknown>):Promise<FirebaseResult> {
  const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:'+action+'?key='+encodeURIComponent(key),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await r.json();
  if(!r.ok){
    const code=String(result.error?.message??'').split(' : ')[0];
    const messages:Record<string,string>={EMAIL_EXISTS:'An account may already exist. Try signing in or resetting your password.',WEAK_PASSWORD:'Choose a stronger password (at least 8 characters).',INVALID_LOGIN_CREDENTIALS:'Sign in failed. Check your email and password.',INVALID_PASSWORD:'Sign in failed. Check your email and password.',EMAIL_NOT_FOUND:'Sign in failed. Check your email and password.',TOO_MANY_ATTEMPTS_TRY_LATER:'Too many attempts. Try again later.',QUOTA_EXCEEDED:'Firebase email or account quota reached. Please try again later.',EMAIL_NOT_VERIFIED:'Your email address has not been verified.'};
    throw new Error(messages[code]??'Unable to complete account request. Please try again.');
  }
  return result;
}
