/* WebMaps / OpenLayers. Оформление № 8; новые блоки 15, 18, 21, 26, 27, 28. */
'use strict';
const $ = id => document.getElementById(id);
const status = s => $('status').textContent = s;
const UMBRA_URL = 'https://umbra-open-data-catalog.s3.amazonaws.com/sar-data/tasks/ship_detection_testdata/b1b492b1-6161-47dd-bc28-461f30ca9cd3/2024-02-12-16-09-47_UMBRA-08/2024-02-12-16-09-47_UMBRA-08_GEC.tif';
const UMBRA_PREVIEW = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/Ship_detection_testdata_%282024-02-12-16-09-47_UMBRA-08%29.tiff/lossy-page1-500px-Ship_detection_testdata_%282024-02-12-16-09-47_UMBRA-08%29.tiff.jpg';
if (!window.ol) { status('Не удалось загрузить OpenLayers. Проверьте интернет и запустите сайт через Live Server.'); }
else { init(); }
function init() {
  if (window.proj4 && ol.proj.proj4) {
    for (let i=1;i<=60;i++) { proj4.defs('EPSG:'+(32600+i),`+proj=utm +zone=${i} +datum=WGS84 +units=m +no_defs`); proj4.defs('EPSG:'+(32700+i),`+proj=utm +zone=${i} +south +datum=WGS84 +units=m +no_defs`); }
    ol.proj.proj4.register(proj4);
  }
  const view = new ol.View({center:ol.proj.fromLonLat([59.02,55.8]),zoom:9});
  const osm = new ol.layer.Tile({className:'img-layer',source:new ol.source.OSM()});
  const map = new ol.Map({target:'map',layers:[osm],view});
  map.addControl(new ol.control.ScaleLine({units:'metric'}));
  let homeExtent = ol.proj.transformExtent([58.43907,55.43052,59.65493,56.16894],'EPSG:4326','EPSG:3857');
  const fit = extent => { if(extent && extent.every(Number.isFinite)) view.fit(extent,{padding:[35,40,35,40],duration:450,maxZoom:19}); };
  const districtStyle = new ol.style.Style({stroke:new ol.style.Stroke({color:'#202020',width:3}),fill:new ol.style.Fill({color:'rgba(255,255,255,0.015)'})});
  const approxStyle = new ol.style.Style({stroke:new ol.style.Stroke({color:'#333',width:2.5,lineDash:[7,5]})});
  let boundaryVerified=false, boundaryRun=0;
  let originalDistrict=[], originalGeology=[];
  const format = new ol.format.GeoJSON();
  const district = new ol.layer.Vector({source:new ol.source.Vector(),style:approxStyle,zIndex:30,visible:true});
  let hovered=null;
  // Пользовательские цвета полигонов (панель «Настройка цветов полигонов»).
  const polyCfg={
    polygons:{on:false,fill:'#3f51b5',stroke:'#1b5e20',alpha:.5,width:2},
    geology:{on:false,fill:'#3f51b5',stroke:'#1b5e20',alpha:.5,width:2}
  };
  const rgba=(hex,a)=>{const n=parseInt(hex.slice(1),16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`;};
  const customStyles=new Map();
  function customStyle(c,hot){
    const key=[c.fill,c.stroke,c.alpha,c.width,hot].join('|');
    if(!customStyles.has(key))customStyles.set(key,new ol.style.Style({fill:new ol.style.Fill({color:rgba(c.fill,c.alpha)}),stroke:new ol.style.Stroke({color:hot?'#173f2b':c.stroke,width:c.width+(hot?2:0)}),zIndex:hot?2:1}));
    return customStyles.get(key);
  }
  const geoStyles = new Map();
  const geology = new ol.layer.Vector({source:new ol.source.Vector(),zIndex:20,opacity:.7,visible:true,style:f=>{
    const color=f.get('color')||'#ddd'; const hot=f===hovered; if(polyCfg.geology.on)return customStyle(polyCfg.geology,hot); const key=color+hot; if(!geoStyles.has(key)) geoStyles.set(key,new ol.style.Style({fill:new ol.style.Fill({color}),stroke:new ol.style.Stroke({color:hot?'#173f2b':'#70645b',width:hot?3:1}),zIndex:hot?2:1})); return geoStyles.get(key);
  }});
  map.addLayer(geology); map.addLayer(district);
  const points = new ol.layer.Vector({source:new ol.source.Vector({url:'data/points.geojson',format}),zIndex:40,visible:true,style:new ol.style.Style({image:new ol.style.Circle({radius:5,fill:new ol.style.Fill({color:'#e53935'}),stroke:new ol.style.Stroke({color:'white',width:2})})})});
  const lines = new ol.layer.Vector({source:new ol.source.Vector({url:'data/lines.geojson',format}),zIndex:34,visible:true,style:new ol.style.Style({stroke:new ol.style.Stroke({color:'#1e5bff',width:3,lineDash:[10,6]})})});
  const demoPolygonStyles = new Map();
  const polygons = new ol.layer.Vector({source:new ol.source.Vector({url:'data/polygons.geojson',format}),zIndex:33,visible:true,style:f=>{
    if(polyCfg.polygons.on)return customStyle(polyCfg.polygons,false);
    const fill=f.get('color')||'rgba(255,255,255,0.45)'; const stroke=f.get('stroke')||'#2b2b2b'; const key=fill+'|'+stroke;
    if(!demoPolygonStyles.has(key)) demoPolygonStyles.set(key,new ol.style.Style({fill:new ol.style.Fill({color:fill}),stroke:new ol.style.Stroke({color:stroke,width:2})}));
    return demoPolygonStyles.get(key);
  }});
  map.addLayer(polygons); map.addLayer(lines); map.addLayer(points);
  const readFeatures = obj => format.readFeatures(obj,{dataProjection:'EPSG:4326',featureProjection:'EPSG:3857'});
  function applyBoundary(obj, sourceName){
    const fs=readFeatures(obj).filter(f=>['Polygon','MultiPolygon'].includes(f.getGeometry()?.getType()));
    if(!fs.length)throw Error('Нет полигональной границы');
    const extent=ol.extent.createEmpty();fs.forEach(f=>ol.extent.extend(extent,f.getGeometry().getExtent()));
    const ex=ol.proj.transformExtent(extent,'EPSG:3857','EPSG:4326');
    if(!ex.every(Number.isFinite)||ex[0]<57||ex[1]<54||ex[2]>61||ex[3]>57||ex[2]-ex[0]<.35||ex[3]-ex[1]<.35||ex[2]-ex[0]>2||ex[3]-ex[1]>2)throw Error('Граница вне района или неверный масштаб');
    fs.forEach(f=>f.setProperties({name:'Белокатайский район',source:sourceName,accuracy:sourceName==='OpenStreetMap'?'Административная граница из OSM; не кадастровая.':'Граница из загруженного GeoJSON'}));
    // Меняем оба слоя одновременно, только после успешного согласования.
    const aligned=alignGeology(originalGeology,originalDistrict,fs);
    geology.getSource().clear();geology.getSource().addFeatures(aligned);
    district.getSource().clear();district.getSource().addFeatures(fs);district.setStyle(districtStyle);boundaryVerified=true;homeExtent=extent;hideTip();refreshLegend();geology.changed();
    $('boundaryStatus').textContent='Граница: '+sourceName;
    if(!currentId||!['umbra','uav'].includes(currentId))fit(homeExtent);
  }
  async function fetchJSON(url){const c=new AbortController();const timer=setTimeout(()=>c.abort(),12000);try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw Error('HTTP '+r.status);return await r.json();}finally{clearTimeout(timer);}}
  async function loadBoundary(){
    const run=++boundaryRun;$('boundaryStatus').textContent='Загрузка границы OpenStreetMap…';
    try{
      const saved=localStorage.getItem('belokatay-osm-boundary-v3');if(saved){applyBoundary(JSON.parse(saved),'OpenStreetMap');return;}
    }catch(e){}
    const query=new URLSearchParams({q:'Белокатайский район, Республика Башкортостан, Россия',format:'jsonv2',polygon_geojson:'1',limit:'5', 'accept-language':'ru'});
    const jobs=[async()=>{const r=await fetchJSON('https://nominatim.openstreetmap.org/search?'+query);const found=r.find(v=>v.osm_type==='relation'&&v.category==='boundary'&&v.type==='administrative'&&/Белокатайский район/i.test(v.display_name)&&['Polygon','MultiPolygon'].includes(v.geojson?.type));if(!found)throw Error('Граница не найдена');return {type:'Feature',properties:{osm_id:found.osm_id},geometry:found.geojson};},async()=>fetchJSON('https://maps.wikimedia.org/geoshape?getgeojson=1&ids=Q258760')];
    for(const job of jobs){try{const obj=await job();if(run!==boundaryRun)return;applyBoundary(obj,'OpenStreetMap');try{localStorage.setItem('belokatay-osm-boundary-v3',JSON.stringify(obj));}catch(e){}return;}catch(e){if(run!==boundaryRun)return;}}
    $('boundaryStatus').textContent=boundaryVerified?'Граница сохранена; обновление недоступно.':'Показан локальный согласованный контур. Обновление OSM недоступно.';
  }
  // Отображаем уже согласованные векторы. Дополнительная отсечка нужна лишь
  // для сглаживания краевых пикселей при рендеринге.
  let clipped=false;
  geology.on('prerender',e=>{if(!district.getSource().getFeatures().length||!e.context?.save)return;const ctx=e.context;ctx.save();ctx.beginPath();for(const f of district.getSource().getFeatures()){const g=f.getGeometry(),polys=g.getType()==='Polygon'?[g.getCoordinates()]:g.getCoordinates();for(const poly of polys)for(const ring of poly){ring.forEach((c,i)=>{const pix=ol.render.getRenderPixel(e,map.getPixelFromCoordinate(c));if(i===0)ctx.moveTo(pix[0],pix[1]);else ctx.lineTo(pix[0],pix[1]);});ctx.closePath();}}ctx.clip('evenodd');clipped=true;});
  geology.on('postrender',e=>{if(clipped){e.context.restore();clipped=false;}});
  function withinBoundary(c){return district.getSource().getFeatures().some(f=>f.getGeometry().intersectsCoordinate(c));}

  const buttons = [...document.querySelectorAll('[data-raster]')];
  let current=null,currentId=null,currentExtent=null,token=0;
  function active(b,on) {b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}
  function clearRaster(){token++;if(current){map.removeLayer(current);current=null;}currentId=null;currentExtent=null;buttons.forEach(b=>active(b,false));active($('clearRaster'),true);$('loading').hidden=true;status('Подложка OpenStreetMap');}
  function setRaster(layer,extent){if(current)map.removeLayer(current);current=layer;currentExtent=extent;current.setOpacity(Number($('opacity').value)/100);current.setZIndex(10);map.addLayer(current);}
  function selectRaster(id,move=true){
    if(currentId===id && current){clearRaster();return;}
    clearRaster();const request=token;currentId=id;active($('clearRaster'),false);buttons.forEach(b=>active(b,b.dataset.raster===id));$('details').textContent='';
    if(id==='umbra'){loadUmbra(request);return;}
    const d=rasterData.find(x=>x.id===id);if(!d)return;
    const src=new ol.source.ImageStatic({url:d.url,imageExtent:d.extent,projection:'EPSG:3857'});
    $('loading').hidden=false;status('Загрузка: '+d.name);
    src.on('imageloadend',()=>{if(token===request){$('loading').hidden=true;status(d.name+' — '+d.description);}});
    src.on('imageloaderror',()=>{if(token===request){$('loading').hidden=true;status('Не удалось загрузить '+d.name+'. Проверьте файлы проекта.');}});
    setRaster(new ol.layer.Image({className:'img-layer',source:src}),d.extent);if(move)fit(d.extent);
  }
  function loadUmbra(request){
    $('loading').hidden=false;status('Umbra-08: загрузка открытого GeoTIFF из США…');
    let fallbackUsed=false;
    function fallback(){
      if(token!==request||fallbackUsed)return;fallbackUsed=true;
      // Резервный снимок того же источника: только ориентировочное положение по опубликованному центру.
      const ex=ol.proj.transformExtent([-75.195,39.8815,-75.16,39.9085],'EPSG:4326','EPSG:3857');
      const source=new ol.source.ImageStatic({url:UMBRA_PREVIEW,imageExtent:ex,projection:'EPSG:3857',attributions:'Umbra Lab, Inc. / CC BY 4.0 (Wikimedia Commons)'});
      source.on('imageloadend',()=>{if(token===request){$('loading').hidden=true;status('Umbra-08 — резервное превью, привязка приблизительная. Филадельфия, 12.02.2024.');}});
      source.on('imageloaderror',()=>{if(token===request){$('loading').hidden=true;status('Сервер Umbra и резервное превью недоступны. Проверьте интернет. Ссылка на оригинал — в README.');}});
      setRaster(new ol.layer.Image({className:'img-layer',source}),ex);fit(ex);status('Umbra: загрузка резервного превью…');
    }
    try {
      const source=new ol.source.GeoTIFF({sources:[{url:UMBRA_URL}],normalize:true,attributions:'Umbra Lab, Inc. / CC BY 4.0'});
      const layer=new ol.layer.WebGLTile({className:'img-layer',source});
      source.on('tileloaderror',fallback);
      source.getView().then(options=>{
        if(token!==request||fallbackUsed)return;
        let ex=options.extent;if(!ex)throw Error('Нет границ GeoTIFF');
        const projection=options.projection||source.getProjection()||'EPSG:4326';
        ex=ol.proj.transformExtent(ex,projection,'EPSG:3857');
        if(!ex.every(Number.isFinite))throw Error('Неизвестная проекция');
        setRaster(layer,ex);fit(ex);$('loading').hidden=true;status('Umbra-08 — SAR, Филадельфия (США), 12.02.2024. © Umbra Lab, Inc.');
      }).catch(fallback);
      setTimeout(()=>{if(token===request&&!current)fallback();},15000);
    } catch(e){fallback();}
  }
  buttons.forEach(b=>b.addEventListener('click',()=>selectRaster(b.dataset.raster)));
  $('clearRaster').onclick=clearRaster;
  function vectorButton(id,layer){const b=$(id);active(b,layer.getVisible());b.onclick=()=>{layer.setVisible(!layer.getVisible());active(b,layer.getVisible());refreshLegend();};}
  vectorButton('toggleDistrict',district);vectorButton('toggleGeology',geology);vectorButton('togglePoints',points);vectorButton('toggleLines',lines);vectorButton('togglePolygons',polygons);
  $('reloadBoundary').onclick=()=>{try{localStorage.removeItem('belokatay-osm-boundary-v3');}catch(e){}loadBoundary();};
  $('importBoundary').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;const obj=JSON.parse(await file.text());applyBoundary(obj,'Импорт GeoJSON');boundaryRun++;}catch(err){$('boundaryStatus').textContent='Не удалось импортировать: '+err.message;}e.target.value='';};
  $('clearVectors').onclick=()=>{district.setVisible(false);geology.setVisible(false);points.setVisible(false);lines.setVisible(false);polygons.setVisible(false);active($('toggleDistrict'),false);active($('toggleGeology'),false);active($('togglePoints'),false);active($('toggleLines'),false);active($('togglePolygons'),false);hideTip();$('details').textContent='';refreshLegend();};
  $('home').onclick=()=>{if(currentId==='umbra'||currentId==='uav')clearRaster();fit(homeExtent);};
  $('fitRaster').onclick=()=>{if(currentExtent)fit(currentExtent);else fit(homeExtent);};
  $('opacity').oninput=e=>{const n=Number(e.target.value);$('opacityValue').textContent=n+'%';if(current)current.setOpacity(n/100);};
  $('geoOpacity').oninput=e=>{const n=Number(e.target.value);$('geoOpacityValue').textContent=n+'%';geology.setOpacity(n/100);};
  $('toggleLegend').onclick=()=>{$('legend').hidden=!$('legend').hidden;$('toggleLegend').setAttribute('aria-expanded',String(!$('legend').hidden));};
  function sourcePanel(open){$('sourcePanel').hidden=!open;$('toggleSource').setAttribute('aria-expanded',String(open));}
  $('toggleSource').onclick=()=>sourcePanel($('sourcePanel').hidden);$('closeSource').onclick=()=>sourcePanel(false);
  $('fullScreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch(e){status('Полноэкранный режим недоступен.');}};
  document.addEventListener('fullscreenchange',()=>map.updateSize());
  function refreshLegend(){const node=$('legendContent');node.replaceChildren();function row(color,label,cls=''){const r=document.createElement('div');r.className='legend-row';const sw=document.createElement('span');sw.className='swatch '+cls;if(color)sw.style.background=color;const txt=document.createElement('span');txt.textContent=label;r.append(sw,txt);node.append(r);}
    if(district.getVisible())row(null,boundaryVerified?'Граница района':'Приблизительная граница',boundaryVerified?'boundary':'approx');
    if(points.getVisible())row('#e53935','Точки — населённые пункты','point');
    if(lines.getVisible())row(null,'Линии — демонстрационные','line');
    if(polygons.getVisible())polygons.getSource().getFeatures().forEach(f=>row(polyCfg.polygons.on?rgba(polyCfg.polygons.fill,polyCfg.polygons.alpha):f.get('color'),f.get('name')));
    if(geology.getVisible())geology.getSource().getFeatures().forEach(f=>row(polyCfg.geology.on?rgba(polyCfg.geology.fill,polyCfg.geology.alpha):f.get('color'),f.get('legend')||f.get('name')));
    if(!node.children.length)node.textContent='Векторные слои выключены.';
  }
  geology.getSource().on('featuresloadend',refreshLegend);points.getSource().on('featuresloadend',refreshLegend);lines.getSource().on('featuresloadend',refreshLegend);polygons.getSource().on('featuresloadend',refreshLegend);
  for(const l of [geology,points,lines,polygons])l.getSource().on('featuresloaderror',()=>status('Ошибка загрузки GeoJSON. Откройте сайт через Live Server.'));
  function pick(e){let chosen=null;map.forEachFeatureAtPixel(e.pixel,(f,l)=>{if(l===points||l===lines||l===polygons||(l===geology&&withinBoundary(e.coordinate))){chosen={f,l};return true;}if(l===district&&!chosen)chosen={f,l};},{hitTolerance:5});return chosen;}
  function hideTip(){if(hovered){hovered=null;geology.changed();}$('hoverTip').hidden=true;map.getTargetElement().style.cursor='';}
  map.on('pointermove',e=>{
    const c=ol.proj.toLonLat(e.coordinate);$('coords').textContent=`Широта: ${c[1].toFixed(5)}° · Долгота: ${c[0].toFixed(5)}°`;
    if(e.dragging){hideTip();return;}const chosen=pick(e);if(!chosen||chosen.l===district){hideTip();return;}
    const {f,l}=chosen;const next=l===geology?f:null;if(next!==hovered){hovered=next;geology.changed();}
    const tip=$('hoverTip');
    $('tipKind').textContent=l===geology?'Геология':l===points?'Населённый пункт':l===lines?'Линия':'Полигон';
    $('tipColor').style.background=l===geology?f.get('color'):l===points?'#e53935':l===lines?'#1e5bff':(f.get('color')||'rgba(255,255,255,0.45)');
    $('tipName').textContent=f.get('name');
    $('tipNote').textContent=l===geology?[f.get('index'),f.get('location')].filter(Boolean).join(' · '):(f.get('description')||'');
    tip.hidden=false;
    const x=e.originalEvent.clientX,y=e.originalEvent.clientY;tip.style.left=Math.max(4,Math.min(x+15,window.innerWidth-tip.offsetWidth-8))+'px';tip.style.top=Math.max(4,Math.min(y+15,window.innerHeight-tip.offsetHeight-8))+'px';map.getTargetElement().style.cursor='pointer';
  });
  map.getViewport().addEventListener('pointerleave',hideTip);map.on('movestart',hideTip);[geology,points,lines,polygons].forEach(l=>l.on('change:visible',hideTip));
  map.on('singleclick',e=>{const chosen=pick(e);const d=$('details');d.replaceChildren();if(chosen){const f=chosen.f,b=document.createElement('strong');b.textContent=f.get('name');const p=document.createElement('div');p.textContent=chosen.l===geology?[f.get('index'),f.get('location')].filter(Boolean).join(' · '):f.get('description')||f.get('accuracy')||'';d.append(b);if(p.textContent)d.append(p);}});

  // ===== Вкладки: Карта / Информация / О проекте =====
  const pages={info:$('infoPage'),about:$('aboutPage')};
  function showTab(name){
    document.querySelectorAll('[data-tab]').forEach(b=>{const on=b.dataset.tab===name;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
    Object.entries(pages).forEach(([k,p])=>p.hidden=k!==name);
    hideTip();if(name==='info')refreshInfoPage();if(name==='map')map.updateSize();
  }
  document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.tab)));
  document.querySelectorAll('[data-tab-link]').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.tabLink)));
  function refreshInfoPage(){
    const root=$('infoContent');root.replaceChildren();
    const card=(title,value)=>{const d=document.createElement('div');d.className='info-card';const b=document.createElement('b');b.textContent=title;const v=document.createElement('span');v.textContent=value;d.append(b,v);return d;};
    const c=ol.proj.toLonLat(view.getCenter()),rd=rasterData.find(x=>x.id===currentId);
    const grid=document.createElement('div');grid.className='info-grid';
    grid.append(
      card('Подложка','OpenStreetMap'),
      card('Активный растр',currentId==='umbra'?'Umbra — радиолокация':rd?rd.name+' — '+rd.description:'нет'),
      card('Проекция','EPSG:3857 (Web Mercator)'),
      card('Центр карты',c[1].toFixed(4)+'° с. ш., '+c[0].toFixed(4)+'° в. д.'),
      card('Уровень масштаба',view.getZoom().toFixed(1)),
      card('Граница района',$('boundaryStatus').textContent||'—'),
      card('Точки / линии / полигоны',[points,lines,polygons].map(l=>l.getSource().getFeatures().length).join(' / ')),
      card('Геологических участков',String(geology.getSource().getFeatures().length))
    );
    root.append(grid);
    const h=document.createElement('h3');h.textContent='Геологические подразделения';root.append(h);
    geology.getSource().getFeatures().forEach(f=>{
      const r=document.createElement('div');r.className='legend-row';
      const sw=document.createElement('span');sw.className='swatch';sw.style.background=polyCfg.geology.on?rgba(polyCfg.geology.fill,polyCfg.geology.alpha):f.get('color');
      const t=document.createElement('span');t.textContent=[f.get('legend')||f.get('name'),f.get('index')].filter(Boolean).join(' · ');
      r.append(sw,t);root.append(r);
    });
  }

  // ===== Фильтры: яркость, контрастность, сетка координат =====
  function applyFilters(){
    const b=$('brightness').value,c=$('contrast').value,m=$('map');
    m.style.setProperty('--br',b/100);m.style.setProperty('--ct',c/100);
    $('brightnessValue').textContent=b+'%';$('contrastValue').textContent=c+'%';
  }
  function sliderToggle(btn,slider){btn.onclick=()=>{slider.hidden=!slider.hidden;btn.setAttribute('aria-expanded',String(!slider.hidden));active(btn,!slider.hidden);};slider.oninput=applyFilters;}
  sliderToggle($('btnBrightness'),$('brightness'));sliderToggle($('btnContrast'),$('contrast'));
  $('resetFilters').onclick=()=>{$('brightness').value=100;$('contrast').value=100;applyFilters();};
  const graticule=new ol.layer.Graticule({strokeStyle:new ol.style.Stroke({color:'rgba(20,40,25,.55)',width:1,lineDash:[2,4]}),showLabels:true,wrapX:false,zIndex:50});
  let gridOn=false;
  $('toggleGrid').onclick=()=>{gridOn=!gridOn;graticule.setMap(gridOn?map:null);active($('toggleGrid'),gridOn);};
  applyFilters();

  // ===== Настройка цветов полигонов =====
  const polyTarget=()=>polyCfg[$('polyTarget').value];
  function syncPolyInputs(){
    const c=polyTarget();$('polyFill').value=c.fill;$('polyStroke').value=c.stroke;
    $('polyAlpha').value=Math.round(c.alpha*100);$('polyWidth').value=c.width;
    $('polyAlphaValue').textContent=Math.round(c.alpha*100)+'%';$('polyWidthValue').textContent=c.width+' px';
  }
  function polyChanged(){
    const c=polyTarget();
    c.on=true;c.fill=$('polyFill').value;c.stroke=$('polyStroke').value;
    c.alpha=Number($('polyAlpha').value)/100;c.width=Number($('polyWidth').value);
    $('polyAlphaValue').textContent=$('polyAlpha').value+'%';$('polyWidthValue').textContent=c.width+' px';
    polygons.changed();geology.changed();refreshLegend();
  }
  ['polyFill','polyStroke','polyAlpha','polyWidth'].forEach(id=>$(id).addEventListener('input',polyChanged));
  $('polyTarget').onchange=syncPolyInputs;
  $('polyReset').onclick=()=>{polyTarget().on=false;polygons.changed();geology.changed();refreshLegend();};
  syncPolyInputs();

  refreshLegend();clearRaster();fit(homeExtent);
  $('reloadBoundary').disabled=true;$('importBoundary').disabled=true;
  Promise.all(['data/district.geojson','data/geology.geojson'].map(fetchJSON)).then(([d,g])=>{
    originalDistrict=readFeatures(d);originalGeology=readFeatures(g);
    district.getSource().addFeatures(originalDistrict.map(f=>f.clone()));
    geology.getSource().addFeatures(originalGeology.map(f=>f.clone()));
    homeExtent=district.getSource().getExtent();refreshLegend();if(!currentId)fit(homeExtent);
    $('reloadBoundary').disabled=false;$('importBoundary').disabled=false;loadBoundary();
  }).catch(()=>{$('boundaryStatus').textContent='Не удалось открыть локальные векторные слои.';});

}
