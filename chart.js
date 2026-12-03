// North-up field chart. Cache the survey once, then redraw only party and quest markers.
export function fieldChart(env) {
  const extent=env.mapCells.reduce((b,c)=>({
    left:Math.min(b.left,c.x),right:Math.max(b.right,c.x),
    top:Math.min(b.top,c.z),bottom:Math.max(b.bottom,c.z)
  }),{left:0,right:0,top:0,bottom:0});
  const land=document.createElement('canvas');
  land.width=extent.right-extent.left+1;land.height=extent.bottom-extent.top+1;
  const brush=land.getContext('2d');
  const palette={hub:'#aebf88',wind:'#a9bb7b',mine:'#79b0b3',ash:'#c28773'};
  for(const cell of env.mapCells){
    brush.fillStyle=palette[cell.region]||palette.hub;
    const x=cell.x-extent.left,z=cell.z-extent.top;
    brush.fillRect(x,z,1,1);
    const y=env.heightAt(cell.x,cell.z);
    const north=env.heightAt(cell.x,cell.z-1),east=env.heightAt(cell.x+1,cell.z);
    if(north<y-.1 || east<y-.1){
      brush.fillStyle='rgba(44,69,68,.27)';brush.fillRect(x,z,1,1);
    }else if(y>.3){
      brush.fillStyle='rgba(255,235,184,.23)';brush.fillRect(x,z,1,1);
    }
    if((Math.abs(cell.z)<1&&Math.abs(cell.x)>14)||(Math.abs(cell.x)<1&&cell.z<-14)){
      brush.fillStyle='rgba(255,224,160,.7)';brush.fillRect(x,z,1,1);
    }
  }
  return function draw(canvas,player,quest){
    const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    const large=w>300, border=large?36:9;
    const scale=Math.min((w-border*2)/land.width,(h-border*2)/land.height);
    const ox=(w-land.width*scale)/2-extent.left*scale;
    const oz=(h-land.height*scale)/2-extent.top*scale;
    const px=x=>ox+(x+.5)*scale, py=z=>oz+(z+.5)*scale;
    g.fillStyle='#172f3c';g.fillRect(0,0,w,h);
    g.strokeStyle='#29434c';g.lineWidth=1;
    for(let x=ox%32;x<w;x+=32){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke();}
    for(let z=oz%32;z<h;z+=32){g.beginPath();g.moveTo(0,z);g.lineTo(w,z);g.stroke();}
    g.imageSmoothingEnabled=false;
    g.drawImage(land,px(extent.left)-scale/2,py(extent.top)-scale/2,land.width*scale,land.height*scale);
    // Survey the three crossings again so newly opened routes appear on the chart.
    for(const [x,z,wid,dep] of [[52,7,5,3],[0,-51.5,3.4,2],[-49,0,1,5]]){
      if(env.heightAt(x,z)<-4)continue;
      g.fillStyle='#ebca8b';
      g.fillRect(px(x)-wid*scale/2,py(z)-dep*scale/2,wid*scale,dep*scale);
    }
    function marker(x,z,color,r){
      g.save();g.translate(px(x),py(z));g.rotate(Math.PI/4);
      g.fillStyle='#26373e';g.fillRect(-r-1,-r-1,r*2+2,r*2+2);
      g.fillStyle=color;g.fillRect(-r,-r,r*2,r*2);g.restore();
    }
    if(large){
      for(const c of quest.caches){
        const x=px(c.x),y=py(c.z);
        g.fillStyle='#413e39';g.fillRect(x-4,y-3,9,7);
        g.fillStyle=c.open?'#aaa58c':'#ffcf77';g.fillRect(x-3,y-2,7,2);g.fillRect(x-1,y,2,2);
      }
      g.textAlign='center';g.font='bold 13px sans-serif';g.fillStyle='#1f4143';g.fillText('营地',px(0),py(0)+16);
    }
    for(const b of quest.beacons){
      marker(b.x,b.z,b.lit?'#ffe193':'#374d58',large?4:2.5);
      if(large){
        g.font='bold 14px sans-serif';g.textAlign='center';g.lineWidth=3;
        g.strokeStyle='#253b43';g.fillStyle='#fff5d3';
        g.strokeText(b.label,px(b.x),py(b.z)-12);g.fillText(b.label,px(b.x),py(b.z)-12);
      }
    }
    if(quest.target){
      g.beginPath();g.arc(px(quest.target.x),py(quest.target.z),large?9:4,0,Math.PI*2);
      g.lineWidth=large?2:1.5;g.strokeStyle='#ffd48f';g.stroke();
    }
    g.save();g.translate(px(player.x),py(player.z));g.rotate(-player.angle);
    const n=large?7:4;g.beginPath();g.moveTo(0,n);g.lineTo(-n*.74,-n);g.lineTo(0,-n*.55);g.lineTo(n*.74,-n);g.closePath();
    g.fillStyle='#fff8df';g.strokeStyle='#28363d';g.lineWidth=2;g.stroke();g.fill();g.restore();
    g.fillStyle='#e4dfc7';g.font='bold '+(large?14:10)+'px monospace';g.textAlign='left';g.fillText('N ↑',6,large?20:12);
  };
}
