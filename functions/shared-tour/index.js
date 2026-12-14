'use strict';
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const roster=require('./field.json');

function configureSharedTour(admin,{pilot=false}={}){
 const db=admin.firestore();
 const events=db.collection(pilot?'sharedTourPilotEvents':'sharedTourEvents');
 const pilotPolicy=pilot?async uid=>{
  const config=(await db.collection('sharedTourPilotConfig').doc('control').get()).data();
  return config?.enabled===true&&Array.isArray(config.memberUids)&&
   config.memberUids.length<=16&&config.memberUids.includes(uid);
 }:undefined;
 const store={
  async list(uid){
   const query=await events.where('memberUids','array-contains',uid).select('id','name','state','featuredUntil').get();
   return query.docs.map(doc=>doc.data());
  },
  async listSeries(seriesId){
   const query=await events.where('seriesId','==',seriesId).select('id','season','state','circuit','archive').get();
   return query.docs.map(doc=>doc.data());
  },
  transact(id,operation){
   const ref=events.doc(id);
   return admin.firestore().runTransaction(transaction=>operation({
    async read(){return (await transaction.get(ref)).data();},
    write(event){transaction.set(ref,event);},
    async readEvent(eventId){return (await transaction.get(events.doc(eventId))).data();},
    writeEvent(eventId,event){transaction.set(events.doc(eventId),event);}
   }));
  }
 };
 const service=import('./service.mjs').then(({sharedTourService})=>sharedTourService({store,roster,allowMember:pilotPolicy}));
 return onCall({region:'us-central1',maxInstances:pilot?2:5,...(pilot?{cors:['https://austinevans33.github.io']}: {})},async request=>{
  try{return await (await service)(request);}
  catch(error){
   if(error.sharedTourCode)throw new HttpsError(error.sharedTourCode,error.message);
   console.error('Shared Tour request failed',error.code??'internal');
   throw new HttpsError('internal','Shared Tour could not complete this request. Retry from the same scorecard.');
  }
 });
}
const admin=require('firebase-admin');
admin.initializeApp();
const project=admin.app().options.projectId??process.env.GCLOUD_PROJECT;
if(project==='dagger-caddie-money-room'||project==='demo-dagger-shared-pilot')
 exports.sharedTourPilot=configureSharedTour(admin,{pilot:true});
else if(project==='dagger-country-club-staging')
 exports.sharedTour=configureSharedTour(admin);
