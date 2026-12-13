'use strict';
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const roster=require('./field.json');

function configureSharedTour(admin){
 const events=admin.firestore().collection('sharedTourEvents');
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
 const service=import('./service.mjs').then(({sharedTourService})=>sharedTourService({store,roster}));
 return onCall({region:'us-central1',maxInstances:5},async request=>{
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
exports.sharedTour=configureSharedTour(admin);
