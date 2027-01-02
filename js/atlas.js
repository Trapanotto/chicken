// Alle Beschriftungen in einem einzigen Bild
const F = '"Helvetica Neue",Helvetica,Arial,sans-serif', S = 1024, H = 1792;
const R = {
  police: [960,798,64,21], crest: [960,819,64,21],
  rail: [960,736,64,48], sbb: [0,1024,360,64], ambulance: [368,1024,360,64], rescue: [736,1024,144,64],
  zurich: [0, 0, 512, 192], other: [512, 0, 512, 192], poulet: [0, 192, 512, 256], hike: [512, 192, 512, 256],
  migros: [0,544,1024,96], coop: [0,640,1024,96],
  trail: [0, 448, 1024, 96], prices: [0, 736, 192, 288], tank: [192, 736, 512, 64], rest: [192, 800, 512, 80], tunnel: [192, 880, 512, 64], gotthard: [192, 944, 384, 80],
  bus: [704, 792, 256, 48], sos: [704, 840, 96, 96], chevron: [800, 840, 96, 96], stau: [896, 840, 128, 96], bridge: [576, 944, 224, 80], eighty: [800, 936, 88, 88], rear: [888, 936, 136, 88],
};
R.migros2=[0,1088,1024,96];
R.coop2=[0,1184,1024,96];
// Je ein 8 x 8 Raster für Front und Heck, beide mit derselben Nummer.
const cantons='ZH BE LU UR SZ OW NW GL ZG FR SO BS BL SH AR AI SG GR AG TG TI VD VS NE GE JU'.split(' ');
for(let i=0;i<64;i++){
  const x=128*(i%8), y=1280+32*Math.floor(i/8);
  R['plate'+i]=[x,y,128,32];
  R['rearPlate'+i]=[x,y+256,128,32];
}
// Bildkoordinaten [u0, v0, u1, v1], v von unten, mit einem Pixel Rand
export const uv = Object.fromEntries(Object.entries(R).map(([k, [x, y, w, h]]) => [k, [(x + 1) / S, 1 - (y + h - 1) / H, (x + w - 1) / S, 1 - (y + 1) / H]]));
export const TRAIL_STEP = 96 / H;

export function drawAtlas() {
  const c = document.createElement('canvas'); c.width = S; c.height = H; const g = c.getContext('2d'); g.textBaseline = 'middle'; g.textAlign = 'center';
  const at = (n, bg, f) => { const [x, y, w, h] = R[n]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.fillStyle = bg; g.fillRect(0, 0, w, h); f(w, h); g.restore(); };
  const t = (s, x, y, px, col = '#fff', al = 'center', wt = 700) => { g.font = `${wt} ${px}px ${F}`; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
  const frame = (w, h, l = 5) => { g.strokeStyle = '#fff'; g.lineWidth = l; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 14); g.stroke(); };
  const up = (x, y, s) => { g.strokeStyle = '#fff'; g.lineWidth = s * .2; g.beginPath(); g.moveTo(x, y + s); g.lineTo(x, y - s * .8); g.moveTo(x - s * .45, y - s * .3); g.lineTo(x, y - s * .85); g.lineTo(x + s * .45, y - s * .3); g.stroke(); };
  at('police','#112f59',()=>t('POLIZEI',32,11,14,'#fff','center',900));
  at('crest','#f04a15',()=>{
    g.fillStyle='#de111b';g.fillRect(22,1,20,19);
    g.fillStyle='#fff';g.fillRect(30,3,4,15);g.fillRect(25,8,14,5);
  });
  at('rail','#ed0014',()=>{
    g.strokeStyle='#fff'; g.lineWidth=5;
    g.stroke(new Path2D('M8 24H56 M21 11L8 24L21 37 M43 11L56 24L43 37 M32 9V39'));
  });
  const label = (slot,bg,color,text) => at(slot,bg,(w,h)=>{
    g.fillStyle=color;
    g.font='900 46px '+F;
    g.fillText(text,w/2,h/2+2,w-26);
  });
  label('sbb','#f9f9f7','#101318','SBB CFF FFS');
  label('ambulance','#fff','#d61720','AMBULANZ');
  label('rescue','#d61720','#fff','144');

  at('zurich', '#00703c', (w, h) => { frame(w, h); g.fillStyle = '#d3121b'; g.fillRect(34, 34, 62, 50); t('1', 65, 60, 44); t('Zürich', 112, 62, 58, '#fff', 'left'); t('Gackerswil', 34, 132, 46, '#fff', 'left'); up(410, 70, 38); up(465, 70, 38); t('12 km', 482, 150, 30, '#fff', 'right'); });
  at('other', '#1746a8', (w, h) => { frame(w, h); t('Andere Seite', 34, 66, 52, '#fff', 'left'); up(465, 74, 38); t('2 km', 482, 150, 30, '#fff', 'right'); });
  at('poulet', '#c4141a', (w, h) => { const q = g.createRadialGradient(130, 120, 10, 130, 130, 130); q.addColorStop(0, '#ffd27a'); q.addColorStop(.55, '#d9771a'); q.addColorStop(1, '#6e2b08'); g.fillStyle = q; g.beginPath(); g.ellipse(125, 125, 88, 60, -.15, 0, 7); g.fill(); g.beginPath(); g.ellipse(200, 96, 34, 17, -.6, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(228, 74, 11, 0, 7); g.fill(); g.fillStyle = '#7c4a1c'; g.beginPath(); g.moveTo(24, 150); g.lineTo(226, 150); g.lineTo(204, 226); g.lineTo(46, 226); g.fill(); g.strokeStyle = '#c78a45'; g.lineWidth = 5; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(34 + i * 23, 152); g.lineTo(52 + i * 18, 226); g.stroke(); } for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(30 + i * 6, 166 + i * 22); g.lineTo(220 - i * 6, 166 + i * 22); g.stroke(); } t('POULET', 372, 70, 66, '#ffd23c'); t('im Chörbli', 372, 132, 44, '#ffd23c'); t('Nächste Ausfahrt', 372, 196, 28, '#fff', 'center', 500); });
  at('hike', '#1f56a6', (w, h) => { g.fillStyle = '#e9f0fa'; g.beginPath(); g.moveTo(0, 256); g.lineTo(90, 130); g.lineTo(130, 170); g.lineTo(220, 60); g.lineTo(300, 160); g.lineTo(350, 120); g.lineTo(512, 256); g.fill(); g.fillStyle = '#2f7a3a'; g.beginPath(); g.moveTo(0, 256); g.quadraticCurveTo(200, 170, 512, 236); g.lineTo(512, 256); g.fill(); t('WANDERN', 500, 48, 58, '#fff', 'right'); t('auf der Güggelialp', 500, 100, 34, '#ffd23c', 'right'); });
  ['#7b1016|EIER-ZENTRALE|#f7e9c8|Frisch gelegt, schnell gefahren'].forEach((s, i) => { const [bg, a, col, b] = s.split('|'), y = R.trail[1] + i * 96; g.fillStyle = bg; g.fillRect(0, y, S, 96); g.fillStyle = 'rgba(0,0,0,.10)'; for (let x = 0; x < S; x += 32) g.fillRect(x, y, 2, 96); t(a, 40, y + 38, 58, col, 'left'); t(b, 42, y + 78, 22, col, 'left', 500); });
  // Der Auflieger ist 4.45:1, die Atlaszeile 10.67:1.
  function advert(key, bg, accent, title, line1, line2) {
    at(key,bg,()=>{
      g.scale(1024/428,1);
      g.fillStyle=accent;
      g.fillRect(0,0,7,96);
      g.fillRect(172,18,2,60);
      t(title,90,50,title==='coop'?52:35,accent,'center',900);
      g.textAlign='left'; g.font='900 25px '+F;
      g.fillStyle='#211e1b'; g.fillText(line1,184,34,176);
      g.fillStyle=accent; g.fillText(line2,184,64,176);
      // Fliehendes Huhn mit weit aufgerissenen Augen.
      g.save();g.translate(391,48);
      const dot=(x,y,r,col)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,7);g.fill()};
      for(const x of [-10,0,10]) dot(x,-24,8,'#d5211b');
      dot(0,0,25,'#24201c');dot(0,0,23,'#fff');
      for(const x of [-9,9]) {dot(x,-6,8,'#222');dot(x,-6,6,'white');dot(x+3,-6,3,'black')}
      dot(1,10,10,'#ff9c00');dot(1,10,6,'#632016');
      g.restore();
    });
  }
  advert('migros','#fffaf1','#ef6200','MIGROS','Poulet to go.','Es rennt sogar.');
  advert('coop','#fff3c4','#ec4710','coop','Freiland, ja.','Autobahn, nein!');
  advert('migros2','#fffaf1','#e65100','MIGROS','Grillwochen!','RENN, RÖBI!');
  advert('coop2','#fff3c4','#d5350a','coop','Poulet gesucht.','Da! Fang es!');
  at('prices', '#0a0a0c', w => { g.fillStyle = '#c4121a'; g.fillRect(0, 0, w, 64); t('Chörbli', w / 2, 33, 40); [['Mais', '1.95'], ['Weizen', '2.10'], ['Würmli', '3.40'], ['Poulet', '-.--']].forEach(([a, p], i) => { t(a, 12, 94 + i * 54, 27, '#fff', 'left', 500); t(p, w - 10, 95 + i * 54, 33, '#ffb21a', 'right'); }); });
  at('tank', '#c4121a', (w, h) => t('CHÖRBLI TANK', w / 2, h / 2 + 2, 46)); at('rest', '#5e0a0e', (w, h) => t('Raststätte Chörbli', w / 2, h / 2 + 2, 52, '#ffe9c0'));
  at('tunnel', '#1b1d1f', (w, h) => t('GÜGGELITUNNEL', w / 2, h / 2 + 2, 46, '#ffd23c')); at('gotthard', '#00703c', (w, h) => { frame(w, h, 4); t('Gotthard', w / 2, h / 2 + 2, 46); }); at('bridge', '#fff', (w, h) => { g.strokeStyle = '#111'; g.lineWidth = 5; g.strokeRect(4, 4, w - 8, h - 8); t('Eierbrugg', w / 2, h / 2 + 2, 38, '#111'); });
  for(let i=0;i<64;i++) {
    const canton=cantons[i%cantons.length], small=['AI','AR','UR','OW','NW','GL','JU'].includes(canton);
    const digits=String(1000+(14831+i*7919)%(small?18000:820000));
    const number=canton+'·'+digits.replace(/(\d{3})$/, ' $1');
    at('plate'+i,'#171819',()=>{
      g.fillStyle='#fff';g.beginPath();g.roundRect(3,3,122,25,4);g.fill();
      g.fillStyle='#101012';g.font='bold 28px Arial,sans-serif';g.textAlign='center';
      g.fillText(number,64,17,114);
    });
    at('rearPlate'+i,'#25272b',()=>{
    g.fillStyle='#fafaf7'; g.fillRect(3,3,122,26);
    g.fillStyle='#d3121b'; g.fillRect(7,8,15,16);
    g.fillStyle='#fff'; g.fillRect(13,10,3,12); g.fillRect(9,14,11,4);
    t(number,73,17,17,'#101317');
    });
  }
  at('bus', '#111', (w, h) => t('101  Gackerswil', w / 2, h / 2 + 1, 31, '#ffae1a')); at('sos', '#ff5a14', () => t('SOS', 48, 50, 40));
  at('chevron', '#f7d417', w => { g.fillStyle = '#111'; for (let i = 0; i < 2; i++) { const x = 8 + i * 42; g.beginPath(); g.moveTo(x, 8); g.lineTo(x + 24, 48); g.lineTo(x, 88); g.lineTo(x + 18, 88); g.lineTo(x + 42, 48); g.lineTo(x + 18, 8); g.fill(); } });
  at('stau', '#0a0a0a', (w, h) => { g.strokeStyle = '#ff2a1a'; g.lineWidth = 7; g.beginPath(); g.moveTo(w / 2, 8); g.lineTo(w - 24, 66); g.lineTo(24, 66); g.closePath(); g.stroke(); t('STAU', w / 2, 82, 20, '#ffd23c'); g.fillStyle = '#ffd23c'; for (const x of [46, 64, 82]) g.fillRect(x - 6, 48, 12, 8); });
  at('eighty', '#0a0a0a', w => { g.strokeStyle = '#ff2a1a'; g.lineWidth = 9; g.beginPath(); g.arc(w / 2, w / 2, 36, 0, 7); g.stroke(); t('80', w / 2, w / 2 + 2, 38, '#fff'); });
  at('rear', '#d8b400', (w, h) => { g.fillStyle = '#c4121a'; for (let i = -2; i < 6; i++) { g.beginPath(); g.moveTo(i * 40, h); g.lineTo(i * 40 + 20, h); g.lineTo(i * 40 + 20 + h, 0); g.lineTo(i * 40 + h, 0); g.fill(); } });
  return c;
}
