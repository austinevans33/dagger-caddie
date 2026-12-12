const NOTES_KEY='dagger_hole_notes';

function keyFor(course,hole){
 return typeof course==='string'&&course.trim()&&Number.isInteger(hole)&&hole>=1&&hole<=18
  ?course.trim().toLowerCase()+'|'+hole:null;
}
function loadNotes(storage){
 const notes=JSON.parse(storage.getItem(NOTES_KEY)??'{}');
 if(!notes||typeof notes!=='object'||Array.isArray(notes))throw Error('Saved notes could not be read.');
 return notes;
}
export function readMemberHoleNote(storage,course,hole){
 const key=keyFor(course,hole);
 if(!key)return '';
 const note=loadNotes(storage)[key];
 return typeof note==='string'?note:'';
}
export function saveMemberHoleNote(storage,course,hole,text){
 const key=keyFor(course,hole);
 const note=text.trim();
 if(!key||note.length>240)throw Error('Choose a course and hole and enter up to 240 characters.');
 const notes=loadNotes(storage);
 if(note)notes[key]=note;
 else delete notes[key];
 storage.setItem(NOTES_KEY,JSON.stringify(notes));
}
