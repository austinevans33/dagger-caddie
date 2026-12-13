import {createHash} from 'node:crypto';

// Server-side adapter. The callable supplies the authenticated UID through
// careerSnapshotService. Client writes must stay disabled for this collection.
export function firestoreCareerStore(db){
 const collection=db.collection('memberCareerSnapshots');
 const memberDoc=uid=>collection.doc(createHash('sha256').update(uid).digest('hex'));
 return {
  async read(uid){
   return (await memberDoc(uid).get()).data();
  },
  transact(uid,operation){
   const ref=memberDoc(uid);
   return db.runTransaction(transaction=>operation({
    read:async()=>(await transaction.get(ref)).data(),
    write:snapshot=>transaction.set(ref,snapshot)
   }));
  }
 };
}
