// Staging transport for a Firebase-authenticated browser. Every retry sends
// the exact same command. No local update is treated as a confirmed write.
const commandPath = '/demo-dagger-multiplayer/us-central1/multiplayerCommand';
const stagingEndpoint = 'https://us-central1-dagger-country-club-staging.cloudfunctions.net/multiplayerCommand';
const uncertain = new Set(['UNAVAILABLE','DEADLINE_EXCEEDED','INTERNAL','ABORTED']);

export function multiplayerClient({auth, endpoint = stagingEndpoint, request = fetch} = {}) {
  const url = new URL(endpoint);
  if (url.href !== stagingEndpoint &&
      !(url.origin === 'http://127.0.0.1:5101' && url.pathname === commandPath && !url.search && !url.hash)) {
    throw new Error('Use the dedicated staging or emulator endpoint.');
  }
  async function send(body, uid, signal){
    const user = auth?.currentUser;
    if (!user || user.uid !== uid) throw new Error('Sign in as the participant who started this request.');
    const token = await user.getIdToken();
    if (auth.currentUser?.uid !== uid) throw new Error('The signed-in account changed.');
    const response = await request(url.href,{
      method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
      body:JSON.stringify({data:body}),signal
    });
    const data = await response.json();
    if (auth.currentUser?.uid !== uid) throw new Error('The signed-in account changed.');
    if (data.error) {
      const error = new Error(data.error.message || 'The server rejected this request.');
      error.code = data.error.status;
      throw error;
    }
    if (!response.ok || !Object.hasOwn(data,'result')) throw new Error('The result could not be confirmed.');
    return data.result;
  }
  return {
    read(id, signal){
      return send({id,action:'read'},auth?.currentUser?.uid,signal);
    },
    prepare(body){
      const uid = auth?.currentUser?.uid;
      if(!uid) throw new Error('Sign in to continue.');
      const original = structuredClone({...body, operationId:body.operationId ?? crypto.randomUUID()});
      let pending;
      return {
        operationId:original.operationId,
        confirm(signal){
          if(auth.currentUser?.uid!==uid)return Promise.reject(new Error('Sign in as the participant who started this request.'));
          if(pending)return pending;
          pending=send(original,uid,signal).catch(error=>{
            if(!error.code||uncertain.has(error.code))pending=undefined;
            throw error;
          });
          return pending;
        }
      };
    }
  };
}
