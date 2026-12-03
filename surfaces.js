// Pixel clusters are painted once onto repeatable tiles. The projection stays
// attached to the geometry as the camera orbits and zooms.
import {CanvasTexture, NearestFilter, NearestMipmapLinearFilter, RepeatWrapping,
  MeshLambertMaterial, InstancedBufferAttribute} from 'three';

function makeSurfaceMaterial() {
  function tile(paint) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=32;
    const g=canvas.getContext('2d');
    g.fillStyle='#e9e9e9'; g.fillRect(0,0,32,32);
    let seed=129;
    const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
    function dab(x,y,w,h,color) {
      g.fillStyle=color;
      for(const dx of [-32,0,32])for(const dy of [-32,0,32])g.fillRect(x+dx,y+dy,w,h);
    }
    paint(dab,rand);
    const map=new CanvasTexture(canvas);
    map.wrapS=map.wrapT=RepeatWrapping;
    map.magFilter=NearestFilter; map.minFilter=NearestMipmapLinearFilter;
    return {value:map};
  }
  const meadow=tile((dab,rand)=>{
    for(let i=0;i<22;i++){
      const x=rand(32),y=rand(32);
      dab(x,y,2+rand(4),2,'#c5cbd8');dab(x+1,y-1,2,1,'#c5cbd8');
      dab(x,y-2,1,2,'#ffffe8');dab(x+2,y-2,1,1,'#f9f7ca');
    }
  });
  const mineral=tile((dab,rand)=>{
    for(let i=0;i<15;i++){
      const x=rand(32),y=rand(32),w=1+rand(4);
      dab(x,y,w,1,'#b6b7c7');dab(x+1,y+1,w,1,'#fff5dc');
    }
    dab(4,11,6,1,'#9598ae');dab(9,12,3,1,'#9598ae');dab(11,13,1,2,'#9598ae');
  });
  const leaf=tile((dab,rand)=>{
    for(let i=0;i<24;i++){
      const x=rand(32),y=rand(32);
      dab(x,y,4,2,'#bdc1cf');dab(x+3,y-1,2,2,'#bdc1cf');
      dab(x+1,y-1,3,1,'#fff6d3');dab(x+3,y-2,2,1,'#fff6d3');
    }
  });
  const material=new MeshLambertMaterial({color:0xffffff});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{meadow,mineral,leaf});
    shader.vertexShader='attribute float surfaceId; varying float inkId; varying vec3 inkPos; varying vec3 inkNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ninkId=surfaceId; inkPos=(instanceMatrix*vec4(position,1.)).xyz; inkNormal=abs(normal);');
    shader.fragmentShader='uniform sampler2D meadow,mineral,leaf; varying float inkId; varying vec3 inkPos; varying vec3 inkNormal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 coord=(inkNormal.y>.5?inkPos.xz:inkNormal.x>.5?inkPos.zy:inkPos.xy)*.52;
      if(inkId>.5){
        vec3 mark=inkId<1.5?texture2D(meadow,coord).rgb:inkId<2.5?texture2D(mineral,coord).rgb:texture2D(leaf,coord).rgb;
        diffuseColor.rgb*=mark*1.08;
      }`);
  };
  return material;
}

export function paintLandscape(mesh,boxes,material=makeSurfaceMaterial()) {
  mesh.geometry=mesh.geometry.clone();
  mesh.geometry.setAttribute('surfaceId',new InstancedBufferAttribute(Float32Array.from(boxes,b=>b.surface||0),1));
  mesh.material=material;
  return material;
}
