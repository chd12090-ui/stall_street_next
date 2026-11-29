const porcelain = ['#F8FAF8','#E6ECE8','#CDD7D1','#A3B2AA'];
const ivory = ['#F5E8BF','#E7D8AC','#D0C294','#AFA380'];
// Fixed rear colors keep the distance effect consistent over the wall and windows.
const rearPorcelain = ['#DFE5DD','#D3DCD2','#C2CEC3','#A7B5A9'];
const rearIvory = ['#DDD2AA','#CFC49B','#BDB28C','#A69D7D'];
const hairlines = {
  cistern:[
    [6,2],[7,3],[8,4],[9,5],[8,6],[9,7],[10,8],[11,9],
    [14,8],[15,9],[14,10],[15,11],[16,12],[17,13],
    [4,8],[3,9],[4,10],[5,11],[4,12]
  ],
  lower:[
    [26,4],[25,5],[24,6],[23,7],[22,8],[23,9],[22,10],[21,11],[20,12],[19,13],
    [10,12],[11,13],[12,14],[11,15],[10,16],[9,17],
    [6,4],[7,5],[8,6],[9,7],[10,8],[9,9],
    [15,5],[16,6],[17,7],[16,8],[17,9]
  ]
};
const sprites = {};
let ready;

function recolor(image,colors,cracks,crackColor,crackWidth=1) {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  const palette = colors.map(color => [1,3,5].map(i => parseInt(color.slice(i,i+2),16)));
  ctx.drawImage(image,0,0);
  const pixels = ctx.getImageData(0,0,canvas.width,canvas.height);
  for (let i=0;i<pixels.data.length;i+=4) {
    if (!pixels.data[i+3]) continue;
    const green = pixels.data[i+1];
    const [r,g,b] = palette[green>=215 ? 0 : green>=183 ? 1 : green>=160 ? 2 : 3];
    pixels.data[i] = r;
    pixels.data[i+1] = g;
    pixels.data[i+2] = b;
  }
  ctx.putImageData(pixels,0,0);
  if (cracks) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = crackColor;
    for (const [x,y] of cracks) ctx.fillRect(x,y,crackWidth,crackWidth);
    ctx.globalCompositeOperation = 'source-over';
  }
  return canvas;
}

export function loadCeramics() {
  if (ready) return ready;
  ready = Promise.all(['lower','cistern','rim'].map(name => new Promise(resolve => {
    const image = new Image();
    image.onload = () => {
      const variants = {normal:image};
      try {
        variants.normal = recolor(image,porcelain);
        const cracks = hairlines[name];
        if (cracks) {
          variants.defective = recolor(image,ivory,cracks,'#827655');
          variants.rear = recolor(image,rearPorcelain);
          // The rear belt draws at half scale. Two source pixels keep each line visible.
          variants.rearDefective = recolor(image,rearIvory,cracks,'#8E8768',2);
        }
      } catch {}
      sprites[name] = variants;
      resolve();
    };
    image.onerror = resolve;
    image.src = '/rhythm/'+name+'.webp';
  })));
  return ready;
}

export function ceramic(name,defective=false,rear=false) {
  const variants = sprites[name];
  if (!variants) return;
  const front = defective ? variants.defective ?? variants.normal : variants.normal;
  return rear ? (defective ? variants.rearDefective : variants.rear) ?? front : front;
}
