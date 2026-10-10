/** HTML document for Fabric.js canvas inside a React Native WebView. */
export function buildFabricEditorHtml(): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <style>
    html, body { margin:0; padding:0; background:#E8E0D8; width:100%; height:100%; overflow:hidden; font-family: Inter, system-ui, sans-serif; }
    #wrap { width:100%; height:100%; display:flex; align-items:center; justify-content:center; touch-action:none; }
    #stage { box-shadow:0 8px 28px rgba(0,0,0,.18); background:#fff; }
    canvas { display:block; }
  </style>
  <script src="https://cdn.jsdelivr.net/npm/fabric@5.3.0/dist/fabric.min.js"></script>
</head>
<body>
  <div id="wrap"><canvas id="c"></canvas></div>
  <script>
    const RN = window.ReactNativeWebView;
    function post(msg){
      try {
        var raw = JSON.stringify(msg);
        if (RN && RN.postMessage) RN.postMessage(raw);
        // Browser / Expo web iframe bridge
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ source: 'lotus-fabric', payload: msg }, '*');
        }
      } catch(e){}
    }

    let canvas = null;
    let history = [];
    let historyIndex = -1;
    let applyingHistory = false;
    let canvasW = 1080;
    let canvasH = 1080;
    let zoom = 1;

    function uid(prefix){ return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2,7); }

    function customProps(){ return ['id','role','uppercase','selectable','evented','name','lang','latinSource']; }

    function ensureMeta(obj){
      if (!obj.id) obj.set('id', uid('layer'));
      if (!obj.role) obj.set('role', 'none');
      if (obj.uppercase == null) obj.set('uppercase', false);
      if (!obj.name) obj.set('name', obj.type || 'Object');
      obj.set('selectable', obj.selectable !== false);
      obj.set('evented', obj.evented !== false);
    }

    function normalizeIncomingJSON(data){
      if (!data) return data;
      var typeMap = {
        Image:'image', IText:'i-text', Textbox:'textbox', Text:'text',
        Rect:'rect', Circle:'circle', Ellipse:'ellipse', Triangle:'triangle',
        Line:'line', Path:'path', Polygon:'polygon', Group:'group', ActiveSelection:'activeSelection'
      };
      var out = Object.assign({}, data);
      out.objects = (data.objects || []).map(function(obj){
        var copy = Object.assign({}, obj);
        if (copy.type && typeMap[copy.type]) copy.type = typeMap[copy.type];
        return copy;
      });
      return out;
    }

    function normalizeOutgoingJSON(data){
      if (!data) return data;
      var typeMap = {
        image:'Image', 'i-text':'IText', textbox:'Textbox', text:'Text',
        rect:'Rect', circle:'Circle', ellipse:'Ellipse', triangle:'Triangle',
        line:'Line', path:'Path', polygon:'Polygon', group:'Group'
      };
      var out = Object.assign({}, data);
      out.version = out.version || '7.2.0';
      out.objects = (data.objects || []).map(function(obj){
        var copy = Object.assign({}, obj);
        var key = String(copy.type || '');
        if (typeMap[key]) copy.type = typeMap[key];
        return copy;
      });
      return out;
    }

    function serialize(){
      return normalizeOutgoingJSON(canvas.toJSON(customProps()));
    }

    function pushHistory(){
      if (applyingHistory) return;
      const snap = serialize();
      history = history.slice(0, historyIndex + 1);
      history.push(snap);
      if (history.length > 40) history.shift();
      historyIndex = history.length - 1;
      emitState();
    }

    function layerLabel(obj){
      if (obj.type === 'image') return 'Image';
      if (obj.type && String(obj.type).toLowerCase().includes('text')) return (obj.text || 'Text').slice(0,28);
      return obj.name || obj.type || 'Layer';
    }

    function layersFrontToBack(){
      const objs = canvas.getObjects().slice().reverse();
      return objs.map(function(obj){
        ensureMeta(obj);
        return {
          id: obj.id,
          name: layerLabel(obj),
          type: obj.type,
          visible: obj.visible !== false,
          locked: !obj.selectable,
          role: obj.role || 'none',
          thumb: obj.type === 'image' ? (obj.getSrc ? obj.getSrc() : obj.src) : undefined
        };
      });
    }

    function selectionInfo(){
      const obj = canvas.getActiveObject();
      if (!obj || obj.type === 'activeSelection') {
        return { id:null, type:null, role:'none' };
      }
      ensureMeta(obj);
      return {
        id: obj.id,
        type: obj.type,
        role: obj.role || 'none',
        text: obj.text,
        fill: typeof obj.fill === 'string' ? obj.fill : undefined,
        stroke: typeof obj.stroke === 'string' ? obj.stroke : undefined,
        fontSize: obj.fontSize,
        fontFamily: obj.fontFamily,
        fontWeight: String(obj.fontWeight || 'normal'),
        fontStyle: obj.fontStyle || 'normal',
        textAlign: obj.textAlign || 'left',
        opacity: obj.opacity
      };
    }

    function emitState(){
      post({
        type: 'state',
        canUndo: historyIndex > 0,
        canRedo: historyIndex < history.length - 1,
        zoom: Math.round(zoom * 100),
        layers: layersFrontToBack(),
        selection: selectionInfo(),
        dirty: historyIndex > 0
      });
    }

    function fitZoom(){
      const wrap = document.getElementById('wrap');
      const pad = 24;
      const availW = Math.max(120, wrap.clientWidth - pad);
      // Base zoom on width so opening soft keyboard from bottom does not shift or distort canvas layout
      zoom = Math.min(availW / canvasW, 1);
      canvas.setZoom(zoom);
      canvas.setWidth(canvasW * zoom);
      canvas.setHeight(canvasH * zoom);
      canvas.calcOffset();
      canvas.requestRenderAll();
      emitState();
    }

    function initCanvas(width, height, background){
      canvasW = width || 1080;
      canvasH = height || 1080;
      if (canvas) canvas.dispose();
      canvas = new fabric.Canvas('c', {
        width: canvasW,
        height: canvasH,
        backgroundColor: background || '#ffffff',
        preserveObjectStacking: true,
        selection: true
      });
      canvas.on('object:modified', function(){ pushHistory(); });
      canvas.on('object:added', function(e){ if (e.target) ensureMeta(e.target); if (!applyingHistory) { pushHistory(); } else emitState(); });
      canvas.on('object:removed', function(){ if (!applyingHistory) pushHistory(); else emitState(); });
      canvas.on('selection:created', emitState);
      canvas.on('selection:updated', emitState);
      canvas.on('selection:cleared', function(){
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
          document.activeElement.blur();
        }
        emitState();
      });
      canvas.on('mouse:down', function(e){
        if (e.target && String(e.target.type).toLowerCase().includes('text')) {
          setTimeout(function() {
            if (e.target && !e.target.isEditing) {
              e.target.enterEditing();
              if (e.target.hiddenTextarea) {
                e.target.hiddenTextarea.focus();
              }
            }
          }, 80);
        } else {
          // Focus changed away from text -> close software keyboard cleanly
          if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
          }
        }
      });
      fitZoom();
      window.addEventListener('resize', fitZoom);
    }

    function renderDeleteControl(ctx, left, top, styleOverride, fabricObject) {
      var size = 24;
      ctx.save();
      ctx.translate(left, top);
      ctx.beginPath();
      ctx.arc(0, 0, size / 2, 0, Math.PI * 2, false);
      ctx.fillStyle = '#FF383C';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('×', 0, 0);
      ctx.restore();
    }

    if (window.fabric && window.fabric.Object) {
      window.fabric.Object.prototype.controls.deleteControl = new window.fabric.Control({
        x: 0.5,
        y: -0.5,
        offsetY: -12,
        offsetX: 12,
        cursorStyle: 'pointer',
        mouseUpHandler: function(eventData, transform) {
          var target = transform.target;
          var c = target ? target.canvas : null;
          if (target && c) {
            c.remove(target);
            c.requestRenderAll();
            pushHistory();
          }
          return true;
        },
        render: renderDeleteControl,
        cornerSize: 24
      });
    }

    function loadJSON(json){
      applyingHistory = true;
      const data = normalizeIncomingJSON(json || { version:'5.3.0', objects:[], background:'#ffffff', width:canvasW, height:canvasH });
      canvasW = data.width || canvasW;
      canvasH = data.height || canvasH;
      canvas.setWidth(canvasW);
      canvas.setHeight(canvasH);
      canvas.loadFromJSON(data, function(){
        canvas.getObjects().forEach(ensureMeta);
        canvas.backgroundColor = data.background || '#ffffff';
        canvas.requestRenderAll();
        applyingHistory = false;
        history = [serialize()];
        historyIndex = 0;
        fitZoom();
        emitState();
        post({ type:'loaded' });
      });
    }

    function findById(id){
      return canvas.getObjects().find(function(o){ return o.id === id; });
    }

    function addImage(url){
      if (!url || String(url).indexOf('blob:') === 0) {
        post({ type:'error', message:'Invalid image URL' });
        return;
      }
      fabric.Image.fromURL(url, function(img){
        if (!img) { post({ type:'error', message:'Failed to load image' }); return; }
        const maxW = canvasW * 0.85;
        const maxH = canvasH * 0.85;
        const scale = Math.min(maxW / (img.width || 1), maxH / (img.height || 1), 1);
        img.set({
          left: canvasW / 2,
          top: canvasH / 2,
          originX: 'center',
          originY: 'center',
          scaleX: scale,
          scaleY: scale,
          id: uid('img'),
          role: 'none',
          name: 'Image',
          crossOrigin: 'anonymous'
        });
        canvas.add(img);
        canvas.setActiveObject(img);
        canvas.requestRenderAll();
      }, { crossOrigin: 'anonymous' });
    }

    function addText(payload){
      const text = new fabric.Textbox(payload.text || 'Text', {
        left: canvasW / 2,
        top: canvasH / 2,
        originX: 'center',
        originY: 'center',
        width: Math.min(canvasW * 0.8, 700),
        fontSize: payload.fontSize || 48,
        fontFamily: payload.fontFamily || 'Inter',
        fontWeight: payload.fontWeight || 'bold',
        fill: payload.fill || '#111111',
        textAlign: payload.textAlign || 'center',
        id: uid('text'),
        role: payload.role || 'none',
        name: payload.name || 'Text',
        uppercase: !!payload.uppercase
      });
      canvas.add(text);
      canvas.setActiveObject(text);
      canvas.requestRenderAll();
      setTimeout(function() {
        text.enterEditing();
        if (text.hiddenTextarea) {
          text.hiddenTextarea.focus();
        }
      }, 100);
    }

    function addShape(payload){
      const fill = payload.fill || '#FF6B00';
      const stroke = payload.stroke || '#000000';
      const strokeWidth = payload.strokeWidth == null ? 3 : payload.strokeWidth;
      const solid = payload.solidFill !== false;
      let shape = null;
      const common = {
        left: canvasW / 2,
        top: canvasH / 2,
        originX: 'center',
        originY: 'center',
        fill: solid ? fill : 'rgba(0,0,0,0)',
        stroke: stroke,
        strokeWidth: strokeWidth,
        id: uid('shape'),
        role: 'none',
        name: payload.kind || 'Shape'
      };
      switch (payload.kind) {
        case 'rectangle':
          shape = new fabric.Rect(Object.assign({ width: 280, height: 180 }, common));
          break;
        case 'circle':
          shape = new fabric.Circle(Object.assign({ radius: 120 }, common));
          break;
        case 'ellipse':
          shape = new fabric.Ellipse(Object.assign({ rx: 160, ry: 100 }, common));
          break;
        case 'triangle':
          shape = new fabric.Triangle(Object.assign({ width: 220, height: 200 }, common));
          break;
        case 'line':
          shape = new fabric.Line([ -140, 0, 140, 0 ], Object.assign({}, common, { fill: '', stroke: stroke, strokeWidth: strokeWidth }));
          break;
        case 'arrow':
          shape = new fabric.Path('M 0 0 L 200 0 L 170 -20 M 200 0 L 170 20', Object.assign({}, common, { fill: '', stroke: stroke, strokeWidth: strokeWidth }));
          break;
        case 'polygon':
          shape = new fabric.Polygon([
            {x:0,y:-110},{x:104,y:-34},{x:64,y:90},{x:-64,y:90},{x:-104,y:-34}
          ], common);
          break;
        case 'star':
          shape = new fabric.Polygon([
            {x:0,y:-120},{x:28,y:-36},{x:114,y:-36},{x:46,y:16},{x:70,y:100},
            {x:0,y:50},{x:-70,y:100},{x:-46,y:16},{x:-114,y:-36},{x:-28,y:-36}
          ], common);
          break;
        default:
          shape = new fabric.Rect(Object.assign({ width: 220, height: 160 }, common));
      }
      canvas.add(shape);
      canvas.setActiveObject(shape);
      canvas.requestRenderAll();
    }

    function setZoomPct(pct){
      zoom = Math.max(0.15, Math.min(2.5, (pct || 100) / 100));
      canvas.setZoom(zoom);
      canvas.setWidth(canvasW * zoom);
      canvas.setHeight(canvasH * zoom);
      canvas.requestRenderAll();
      emitState();
    }

    function undo(){
      if (historyIndex <= 0) return;
      applyingHistory = true;
      historyIndex -= 1;
      canvas.loadFromJSON(history[historyIndex], function(){
        canvas.getObjects().forEach(ensureMeta);
        applyingHistory = false;
        canvas.requestRenderAll();
        emitState();
      });
    }

    function redo(){
      if (historyIndex >= history.length - 1) return;
      applyingHistory = true;
      historyIndex += 1;
      canvas.loadFromJSON(history[historyIndex], function(){
        canvas.getObjects().forEach(ensureMeta);
        applyingHistory = false;
        canvas.requestRenderAll();
        emitState();
      });
    }

    function selectLayer(id){
      const obj = findById(id);
      if (!obj) return;
      canvas.setActiveObject(obj);
      canvas.requestRenderAll();
      emitState();
    }

    function reorderLayers(idsFrontToBack){
      // ids are front→back; canvas stack is bottom→top
      const byId = {};
      canvas.getObjects().forEach(function(o){ byId[o.id] = o; });
      const bottomToTop = idsFrontToBack.slice().reverse();
      bottomToTop.forEach(function(id, index){
        const obj = byId[id];
        if (obj) canvas.moveTo(obj, index);
      });
      canvas.requestRenderAll();
      pushHistory();
    }

    function setLayerVisible(id, visible){
      const obj = findById(id);
      if (!obj) return;
      obj.visible = !!visible;
      canvas.requestRenderAll();
      pushHistory();
    }

    function setLayerLocked(id, locked){
      const obj = findById(id);
      if (!obj) return;
      obj.selectable = !locked;
      obj.evented = !locked;
      if (locked && canvas.getActiveObject() === obj) canvas.discardActiveObject();
      canvas.requestRenderAll();
      pushHistory();
    }

    function deleteLayer(id){
      const obj = id ? findById(id) : canvas.getActiveObject();
      if (!obj) return;
      canvas.remove(obj);
      canvas.discardActiveObject();
      canvas.requestRenderAll();
    }

    function updateSelected(props){
      const obj = canvas.getActiveObject();
      if (!obj || obj.type === 'activeSelection') return;
      Object.keys(props || {}).forEach(function(key){
        if (key === 'fontBold') {
          obj.set('fontWeight', props[key] ? 'bold' : 'normal');
        } else if (key === 'fontItalic') {
          obj.set('fontStyle', props[key] ? 'italic' : 'normal');
        } else {
          obj.set(key, props[key]);
        }
      });
      if (props.uppercase && obj.text) {
        obj.set('text', String(obj.text).toUpperCase());
      }
      obj.setCoords();
      canvas.requestRenderAll();
      pushHistory();
    }

    function bring(dir){
      const obj = canvas.getActiveObject();
      if (!obj) return;
      if (dir === 'forward') obj.bringForward();
      if (dir === 'backward') obj.sendBackwards();
      if (dir === 'front') obj.bringToFront();
      if (dir === 'back') obj.sendToBack();
      canvas.requestRenderAll();
      pushHistory();
    }

    function exportAll(){
      const json = serialize();
      // detect blobs
      const hasBlob = (json.objects || []).some(function(o){
        const src = o.src || '';
        const t = String(o.type || '').toLowerCase();
        return t === 'image' && String(src).indexOf('blob:') === 0;
      });
      if (hasBlob) {
        post({ type:'error', message:'Wait for uploads to finish before saving.' });
        return;
      }
      let thumbnail = '';
      try {
        thumbnail = canvas.toDataURL({ format:'jpeg', quality:0.72, multiplier: Math.min(1, 1080 / canvasW) });
      } catch (e) {}
      post({ type:'exported', fabricJSON: json, thumbnail: thumbnail, width: canvasW, height: canvasH, background: canvas.backgroundColor });
    }

    function handleMessage(raw){
      var data;
      try { data = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch(e){ return; }
      if (!data || !data.type) return;
      switch(data.type){
        case 'init':
          initCanvas(data.width, data.height, data.background);
          loadJSON(data.fabricJSON);
          break;
        case 'loadJSON':
          loadJSON(data.fabricJSON);
          break;
        case 'addImage': addImage(data.url); break;
        case 'addText': addText(data); break;
        case 'addShape': addShape(data); break;
        case 'setZoom': setZoomPct(data.zoom); break;
        case 'undo': undo(); break;
        case 'redo': redo(); break;
        case 'selectLayer': selectLayer(data.id); break;
        case 'reorderLayers': reorderLayers(data.ids || []); break;
        case 'setVisible': setLayerVisible(data.id, data.visible); break;
        case 'setLocked': setLayerLocked(data.id, data.locked); break;
        case 'deleteLayer': deleteLayer(data.id); break;
        case 'updateSelected': updateSelected(data.props || {}); break;
        case 'bring': bring(data.dir); break;
        case 'export': exportAll(); break;
        case 'discard': canvas && canvas.discardActiveObject(); canvas && canvas.requestRenderAll(); emitState(); break;
        default: break;
      }
    }

    document.addEventListener('message', function(e){ handleMessage(e.data); });
    window.addEventListener('message', function(e){ handleMessage(e.data); });
    post({ type:'ready' });
  </script>
</body>
</html>`;
}
