const centerX=word=>word.x+word.w/2;
const centerY=word=>word.y+word.h/2;
const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

export function coursePlayMetadata(lines){
 const title=lines.findIndex(line=>/Course Play$/i.test(line));
 const date=lines[title+1]?.match(/^([A-Z][a-z]{2}) (\d{1,2}),\s*(\d{4})$/);
 const month=date&&months.indexOf(date[1])+1;
 const par=lines.findIndex(line=>/^Par\s+\d+\s*[·•–-]\s*18 Holes(?:\s+\d+)?$/i.test(line));
 const tee=lines[par+1]?.match(/^(.+?)\s+Tees?\s*[·•*–-]\s*Stroke Play$/i);
 if(title<0||!month||par<=title+1||!tee||!lines[par-1])return {};
 return {
  course:lines[par-1].replace(/\s+SCORE$/i,''),
  tee:tee[1],
  date:date[3]+'-'+String(month).padStart(2,'0')+'-'+date[2].padStart(2,'0')
 };
}

function readWords(tsv){
 return tsv.split(/\r?\n/).flatMap(line=>{
  const [level, , , , , ,x,y,w,h,conf,...value]=line.split('\t');
  return level==='5'&&Number(conf)>=0&&Number(w)>0&&Number(h)>0
   ?[{x:Number(x),y:Number(y),w:Number(w),h:Number(h),value:value.join(' ').toUpperCase()}]:[];
 });
}

export function trackmanGrid(tsv){
 const words=readWords(tsv);
 const bands=['OUT','IN'].map(label=>{
  const isSubtotal=value=>label==='OUT'?/^O{1,2}UT$/.test(value):value==='IN';
  const subtotal=words.find(word=>isSubtotal(word.value)&&words.some(other=>
   other.value==='HOLE'&&other.x<word.x&&Math.abs(centerY(other)-centerY(word))<word.h));
  if(!subtotal)return null;
  const header=words.find(word=>word.value==='HOLE'&&word.x<subtotal.x&&
   Math.abs(centerY(word)-centerY(subtotal))<subtotal.h);
  const par=words.find(word=>word.value==='PAR'&&Math.abs(word.x-header.x)<header.w&&
   centerY(word)-centerY(header)>header.h*2&&centerY(word)-centerY(header)<header.h*7);
  if(!par)return null;
  const first=words.find(word=>/^[1-9]$/.test(word.value)&&word.x>=par.x+par.w&&
   Math.abs(centerY(word)-centerY(par))<par.h*.65);
  if(!first||first.x-par.x>par.w*2)return null;
  const step=(centerX(subtotal)-centerX(first))/9;
  const separation=centerY(par)-centerY(header);
  if(step<first.h*1.8||step>first.h*6||separation<step*.65||separation>step*1.75)return null;
  return {x:centerX(first),y:centerY(par)+separation*1.09,step};
 });
 if(bands.some(band=>!band)||bands[1].y<=bands[0].y||Math.abs(bands[0].x-bands[1].x)>bands[0].step*.25)
  return null;
 return {bands,words};
}

function makeCanvas(width,height){
 const canvas=document.createElement('canvas');
 canvas.width=width;
 canvas.height=height;
 const context=canvas.getContext('2d',{willReadFrequently:true});
 context.fillStyle='white';
 context.fillRect(0,0,width,height);
 return {canvas,context};
}

function inkCell(source,target,crop,output,threshold=170,percent=false){
 const cell=makeCanvas(output.w,output.h);
 cell.context.drawImage(source,crop.x,crop.y,crop.w,crop.h,0,0,output.w,output.h);
 const pixels=cell.context.getImageData(0,0,output.w,output.h);
 for(let index=0;index<pixels.data.length;index+=4){
  const r=pixels.data[index],g=pixels.data[index+1],b=pixels.data[index+2];
  const minimum=Math.min(r,g,b);
  const tone=minimum>threshold&&Math.max(r,g,b)-minimum<72?0:255;
  pixels.data[index]=pixels.data[index+1]=pixels.data[index+2]=tone;
 }
 if(percent){
  const runs=[];
  for(let x=0;x<output.w;x++){
   let ink=false;
   for(let y=0;y<output.h&&!ink;y++)ink=pixels.data[(y*output.w+x)*4]===0;
   if(!ink)continue;
   if(runs.at(-1)?.end===x-1)runs.at(-1).end=x;
   else runs.push({start:x,end:x});
  }
  const suffix=runs.pop();
  if(!suffix||!runs.length||runs.length>3||
   suffix.end-suffix.start<Math.max(...runs.map(run=>run.end-run.start))*1.12)return false;
  for(let x=suffix.start;x<output.w;x++){
   for(let y=0;y<output.h;y++){
    const index=(y*output.w+x)*4;
    pixels.data[index]=pixels.data[index+1]=pixels.data[index+2]=255;
   }
  }
 }
 target.putImageData(pixels,output.x,output.y);
 return true;
}

export function checkedNines(text){
 const lines=text.trim().split(/\r?\n/).filter(line=>line.trim());
 if(lines.length!==2)return [];
 return lines.map(line=>{
  if(!/^\s*(?:\d+\s+){9}\d+\s*$/.test(line))return null;
  const scores=line.trim().split(/\s+/).map(Number);
  const total=scores.pop();
  return scores.every(score=>score>=1&&score<=20)&&scores.reduce((sum,score)=>sum+score,0)===total?scores:null;
 });
}

function checkedMetrics(text){
 const rows=text.trim().split(/\r?\n/).filter(line=>line.trim());
 if(rows.length!==2)return [];
 const percentages=rows[0].match(/^\s*(\d{1,3})\s+(\d{1,3})\s*$/);
 const counts=rows[1].match(/^\s*(\d{1,3})\s*Y\s+(\d{1,3})\s*$/i);
 return [
  ...(percentages&&+percentages[1]<=100&&+percentages[2]<=100?[
   'Fairways hit: '+percentages[1]+'%', 'Greens in regulation: '+percentages[2]+'%'
  ]:[]),
  ...(counts&&+counts[1]>0&&+counts[2]<=180?['Average drive: '+counts[1]+' yd','Total putts: '+counts[2]]:[])
 ];
}

function metricCrops(source,words){
 const start=words.find(word=>word.value==='KEY');
 if(!start)return null;
 const labels=['FAIRWAY','GREENS','AVG','TOTAL'].map(value=>words.find(word=>
  word.value===value&&word.y>start.y));
 if(labels.some(word=>!word))return null;
 const [fairways,greens,drive,putts]=labels;
 if(Math.abs(fairways.y-greens.y)>fairways.h*.5||Math.abs(drive.y-putts.y)>drive.h*.5||
  drive.y-fairways.y<fairways.h*6||greens.x-fairways.x<fairways.h*10)return null;
 const {canvas,context}=makeCanvas(650,180);
 for(const [index,label] of labels.entries()){
  const x=label.x-label.h*.6,y=label.y+label.h*1.75,w=label.h*10,h=label.h*4.2;
  if(x<0||x+w>source.width||y+h>source.height)return null;
  const percent=index<2;
  if(percent&&!words.some(word=>/%$/.test(word.value)&&word.x>=x&&word.x<x+w&&word.y>=y&&word.y<y+h))return null;
  if(!inkCell(source,context,{x,y,w,h},
   {x:index%2*325,y:Math.floor(index/2)*90,w:320,h:86},190,percent))return null;
 }
 return canvas;
}

export async function recognizeTrackmanGrid({file,tsv,worker,PSM}){
 const geometry=trackmanGrid(tsv);
 if(!geometry)return '';
 const url=URL.createObjectURL(file);
 try{
  const source=new Image();
  source.src=url;
  await source.decode();
  const {canvas,context}=makeCanvas(1000,180);
  for(const [row,band] of geometry.bands.entries()){
   for(let col=0;col<10;col++){
    const w=band.step*.77,h=band.step*.57;
    const x=band.x+band.step*col-w/2,y=band.y-h/2;
    if(x<0||x+w>source.width||y<0||y+h>source.height)return '';
    inkCell(source,context,{x,y,w,h},{x:col*100+8,y:row*90+13,w:84,h:64});
   }
  }
  await worker.setParameters({tessedit_pageseg_mode:PSM.SINGLE_BLOCK,tessedit_char_whitelist:'0123456789 '});
  const {data}=await worker.recognize(canvas);
  const scores=checkedNines(data.text).flatMap((nine,row)=>{
   if(!nine)return [];
   const holes=nine.map((_,col)=>row*9+col+1);
   return ['Hole '+holes.join(' '),'Strokes '+nine.join(' ')];
  });
  const metrics=metricCrops(source,geometry.words);
  if(metrics){
   await worker.setParameters({tessedit_char_whitelist:'0123456789Y '});
   const result=await worker.recognize(metrics);
   scores.push(...checkedMetrics(result.data.text));
  }
  return scores.join('\n');
 }finally{
  URL.revokeObjectURL(url);
 }
}
