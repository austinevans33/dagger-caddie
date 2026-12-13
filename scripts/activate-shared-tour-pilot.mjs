import {readFileSync,writeFileSync} from 'node:fs';
import {createPrivateKey,createPublicKey,generateKeyPairSync,diffieHellman,createDecipheriv,createCipheriv,createHash,randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

const [mode,path,value] = process.argv.slice(2);
const from64 = input => Buffer.from(input,'base64url');
const publicDer = key => key.export({format:'der',type:'spki'}).toString('base64url');
const secret = (privateKey,publicKey) => createHash('sha256').update(diffieHellman({
 privateKey,publicKey:createPublicKey({key:from64(publicKey),format:'der',type:'spki'})
})).digest();
const keyFile = '/tmp/dagger-pilot-key.pem';

if (mode === 'key') {
 const {privateKey,publicKey} = generateKeyPairSync('x25519');
 writeFileSync(keyFile,privateKey.export({format:'pem',type:'pkcs8'}),{mode:0o600,flag:'wx'});
 console.log(publicDer(publicKey));
} else if (mode === 'seal') {
 const keys = generateKeyPairSync('x25519');
 const iv = randomBytes(12);
 const cipher = createCipheriv('aes-256-gcm',secret(keys.privateKey,value),iv);
 const ciphertext = Buffer.concat([cipher.update(readFileSync(path)),cipher.final()]);
 console.log(JSON.stringify({key:publicDer(keys.publicKey),iv:iv.toString('base64url'),
  ciphertext:ciphertext.toString('base64url'),tag:cipher.getAuthTag().toString('base64url')}));
} else if (mode === 'activate' || mode === 'check') {
 try {
  const {key,iv,ciphertext,tag} = JSON.parse(readFileSync(path,'utf8'));
  const decipher = createDecipheriv('aes-256-gcm',secret(createPrivateKey(readFileSync(keyFile)),key),from64(iv));
  decipher.setAuthTag(from64(tag));
  const plaintext = Buffer.concat([decipher.update(from64(ciphertext)),decipher.final()]);
  assert.equal(createHash('sha256').update(plaintext).digest('hex'),value);
  const {emails,nonce} = JSON.parse(plaintext);
  assert.ok(Array.isArray(emails)&&emails.length===2&&new Set(emails).size===2&&
   emails.every(email=>typeof email==='string'&&/^[^@\s]+@[^@\s]+$/.test(email))&&/^[a-f0-9]{64}$/.test(nonce));
  if(mode==='check') console.log('Encrypted input and binding verified.');
  else await activate(emails);
 } catch(error) {
  console.error(error.safeMessage ?? 'Activation stopped before confirming the control document.');
  process.exitCode=1;
 }
}

async function activate(emails) {
 const project = 'dagger-caddie-money-room';
 const token = execFileSync('gcloud',['auth','print-access-token'],{encoding:'utf8'}).trim();
 assert.ok(token);
 const headers = {'authorization':'Bearer '+token,'content-type':'application/json'};
 const read = async (url,method='GET',data) => {
  const response = await fetch(url,{method,headers,body:data===undefined?undefined:JSON.stringify(data),
    redirect:'error',signal:AbortSignal.timeout(20000)});
  return {status:response.status, data:await response.json()};
 };
 const stop = safeMessage => {throw Object.assign(new Error('Activation failed'),{safeMessage});};
 const accounts = await read('https://identitytoolkit.googleapis.com/v1/projects/'+project+'/accounts:lookup','POST',{email:emails});
 if(accounts.status!==200) stop('Production account lookup returned HTTP '+accounts.status+'.');
 const uids = emails.map((email,index)=>{
  const matches = (accounts.data.users??[]).filter(user=>user.email?.toLowerCase()===email.toLowerCase());
  if(matches.length!==1) stop('Approved account '+(index+1)+' did not resolve to exactly one existing Firebase account.');
  const user = matches[0];
  if(user.disabled===true||!user.localId) stop('Approved account '+(index+1)+' is disabled or missing an identity.');
  if(user.emailVerified!==true) stop('Approved account '+(index+1)+' has an unverified sign-in email.');
  return user.localId;
 });
 if(new Set(uids).size!==2) stop('Approved accounts did not resolve to two distinct identities.');
 const collection='https://firestore.googleapis.com/v1/projects/'+project+'/databases/(default)/documents/sharedTourPilotConfig';
 const fields={enabled:{booleanValue:true},memberUids:{arrayValue:{values:uids.map(stringValue=>({stringValue}))}}};
 const created=await read(collection+'?documentId=control','POST',{fields});
 if(created.status!==200&&created.status!==409) stop('Production control creation returned HTTP '+created.status+'.');
 const saved=await read(collection+'/control');
 if(saved.status!==200) stop('Production control verification returned HTTP '+saved.status+'.');
 const actual=saved.data.fields;
 const values=actual?.memberUids?.arrayValue?.values?.map(item=>item.stringValue)??[];
 if(actual?.enabled?.booleanValue!==true||values.length!==2||!uids.every(uid=>values.includes(uid)))
  stop('The current pilot control differs from the approved accounts. Existing data was preserved.');
 console.log('Production pilot control verified enabled for exactly two existing, verified Firebase accounts.');
}
