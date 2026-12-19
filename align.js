/* Согласование векторных геологических участков с административным контуром.
 * Все операции выполняются над полигонами, а не над изображением карты.
 * При замене границы исходная схема переносится в новый охват;
 * краевые пробелы распределяются по ближайшим исходным участкам. */
'use strict';
function alignGeology(sourceFeatures, sourceBoundary, targetBoundary) {
  const pc=window.polygonClipping;
  if(!pc)throw Error('Не загружен модуль согласования полигонов');
  const bounds = features => {const e=ol.extent.createEmpty();features.forEach(f=>ol.extent.extend(e,f.getGeometry().getExtent()));return e;};
  const a=bounds(sourceBoundary), b=bounds(targetBoundary);
  const norm=(c,e)=>[(c[0]-e[0])/(e[2]-e[0]),(c[1]-e[1])/(e[3]-e[1])].map(v=>Math.round(v*1e9)/1e9);
  const toMulti=(f,e)=>{const g=f.getGeometry(),p=g.getType()==='Polygon'?[g.getCoordinates()]:g.getCoordinates();return p.map(poly=>poly.map(r=>r.map(c=>norm(c,e))));};
  const target=pc.union(...targetBoundary.map(f=>toMulti(f,b)));
  const zones=sourceFeatures.map(f=>toMulti(f,a));
  let remaining=target;
  const pieces=zones.map(z=>{if(!remaining.length)return [];const p=pc.intersection(remaining,z);if(p.length)remaining=pc.difference(remaining,p);return p;});
  // В недостающих краевых полосах строим продолжение ближайших участков.
  // Ячейки Вороного ограничены реальным контуром; внешних полигонов нет.
  if(remaining.length){
    const sites=[], seen=new Set(), step=.035;
    zones.forEach((zone,k)=>zone.forEach(poly=>poly.forEach(ring=>{
      for(let j=1;j<ring.length;j++){
        const p=ring[j-1],q=ring[j],n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/step));
        for(let i=0;i<n;i++){
          const t=i/n,x=p[0]+t*(q[0]-p[0]),y=p[1]+t*(q[1]-p[1]);
          const key=Math.round(x*1e7)+','+Math.round(y*1e7);if(!seen.has(key)){seen.add(key);sites.push({x,y,k});}
        }
      }
    })));
    function halfplane(poly,nx,ny,c){const out=[];for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length],dp=nx*p[0]+ny*p[1]-c,dq=nx*q[0]+ny*q[1]-c,inside=dp<=1e-12,next=dq<=1e-12;
      if(inside)out.push(p);if(inside!==next){const t=dp/(dp-dq);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}
    }return out;}
    const additions=zones.map(()=>[]);
    for(const s of sites){let cell=[[-.01,-.01],[1.01,-.01],[1.01,1.01],[-.01,1.01]];
      for(const q of sites){if(q===s)continue;const nx=q.x-s.x,ny=q.y-s.y;cell=halfplane(cell,nx,ny,(q.x*q.x+q.y*q.y-s.x*s.x-s.y*s.y)/2);if(cell.length<3)break;}
      if(cell.length<3)continue;
      cell=cell.map(p=>p.map(v=>Math.round(v*1e9)/1e9));cell.push(cell[0]);
      const part=pc.intersection(remaining,[[cell]]);if(part.length)additions[s.k].push(part);
    }
    for(let i=0;i<pieces.length;i++)if(additions[i].length)pieces[i]=pc.union(pieces[i],...additions[i]);
  }
  // Последовательное вычитание исключает наложения и мелкие зазоры.
  // Последний (главный) участок — точный остаток контура района.
  remaining=target;const result=[];
  for(let i=0;i<sourceFeatures.length;i++){
    const part=i===sourceFeatures.length-1?remaining:(remaining.length&&pieces[i].length?pc.intersection(remaining,pieces[i]):[]);
    if(!part.length)continue;
    if(i!==sourceFeatures.length-1)remaining=pc.difference(remaining,part);
    const coords=part.map(poly=>poly.map(r=>r.map(p=>[b[0]+p[0]*(b[2]-b[0]),b[1]+p[1]*(b[3]-b[1])])));
    const f=sourceFeatures[i].clone();f.setGeometry(new ol.geom.MultiPolygon(coords));result.push(f);
  }
  if(!result.length)throw Error('Не удалось согласовать геологию');
  return result;
}
