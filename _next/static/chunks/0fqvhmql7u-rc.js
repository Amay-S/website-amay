(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,66704,e=>{"use strict";var t=e.i(90072),o=e.i(44673),a=e.i(19135),l=e.i(73780);let r=`
attribute vec3 aAt;       // across time, second direction, part (0 floor, 1 sheet, 2 section, 3 band)
uniform vec3 uSize;       // width, height, depth in px
uniform vec2 uNow;        // time, factor
varying vec3 vAt, vN, vW;
varying float vH;
float value(float x, float z) {
  float a = 0.14 + 0.6 * pow(max(x, 0.0), 1.5) + 0.13 * sin(3.1 * z + 2.4 * x) * (0.35 + 0.65 * x);
  float b = 0.4 + 0.16 * sin(5.2 * x - 2.2 * z + 0.4) + 0.12 * x * z;
  return mix(a, b, uNow.y);
}
float height(float x, float z) {
  float t = uNow.x;
  if (x <= t) return value(x, z);
  float now = value(t, z), slope = (now - value(0.0, z) + 0.045) / (t + 0.15);
  return clamp(now + slope * (x - t), 0.04, 1.0);
}
void main() {
  float x = aAt.x, z = aAt.y, y = -0.012, e = 0.01;
  vec3 n = vec3(0.0, 1.0, 0.0);
  if (aAt.z > 2.5) {
    x = mix(uNow.x, 1.0, x);
    y = clamp(height(x, 1.0) + (aAt.y * 2.0 - 1.0) * (x - uNow.x) * (0.12 + 0.24 * (1.0 - uNow.x)), 0.0, 1.12);
    z = 1.012;
    n = vec3(0.0, 0.0, 1.0);
  } else if (aAt.z > 1.5) {
    x *= uNow.x;
    y = height(x, 1.0) * aAt.y;
    z = 1.004;
    n = vec3(0.0, 0.0, 1.0);
  } else if (aAt.z > 0.5) {
    y = height(x, z);
    n = normalize(vec3(-(height(x + e, z) - height(x - e, z)) / (2.0 * e) * uSize.y / uSize.x, 1.0, -(height(x, z + e) - height(x, z - e)) / (2.0 * e) * uSize.y / uSize.z));
  }
  vAt = vec3(x, aAt.yz);
  vH = y;
  vN = normalize(mat3(modelMatrix) * n);
  vec4 w = modelMatrix * vec4((x - 0.5) * uSize.x, y * uSize.y, (z - 0.5) * uSize.z, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,i=`
uniform vec3 uA, uB, uBg, uGreen, uColA, uColB;
uniform vec2 uNow;
uniform float uLight, uDone;
varying vec3 vAt, vN, vW;
varying float vH;
${l.STUDIO}
float lines(float v, float count, float px) { float s = v * count, d = abs(s - floor(s + 0.5)) / max(fwidth(s), 1e-5); return 1.0 - smoothstep(px, px + 1.1, d); }
void main() {
  vec3 v = normalize(vW - cameraPosition), n = normalize(vN);
  if (dot(n, v) > 0.0) n = -n;
  float fresnel = 0.05 + 0.95 * pow(1.0 + dot(v, n), 5.0);
  vec3 refl = studioWorld(reflect(v, n));
  float past = 1.0 - smoothstep(uNow.x - 0.002, uNow.x + 0.002, vAt.x);
  float front = exp(-pow((vAt.x - uNow.x) * 22.0, 2.0));
  vec3 tint = mix(uColA, uColB, clamp(vH * 1.25, 0.0, 1.0));
  float year = lines(vAt.x, ${(o.YEARS-1).toFixed(1)}, 0.35), a, lit;

  if (vAt.z < 0.5) {                                  // floor
    a = 0.16 + year * 0.28 + lines(vAt.y, 4.0, 0.35) * 0.18;
    lit = 0.12;
    tint = uColA;
  } else if (vAt.z < 1.5) {                           // sheet: glass where time has passed, a grid ahead of it
    float grid = max(year, lines(vAt.y, 6.0, 0.35) * 0.75);
    a = mix(0.07 + grid * 0.5, 0.9 + grid * 0.1, past);
    lit = 0.16 + vH * 0.34 + grid * mix(0.5, 0.42, past) + front * 0.55;
  } else if (vAt.z < 2.5) {                           // section along the front edge
    float edge = 1.0 - smoothstep(1.5, 3.2, (1.0 - vAt.y) * vH / max(fwidth(vAt.y * vH), 1e-5));
    tint = mix(tint, uGreen, uDone);
    a = 0.5 + 0.3 * vAt.y + edge * 0.3 + year * 0.12;
    lit = 0.12 + vAt.y * 0.4 + edge * 1.1 + year * 0.12 + front * 0.4;
    refl *= 0.35;
  } else {                                            // band of what is still uncertain
    float d = min(vAt.y, 1.0 - vAt.y) / max(fwidth(vAt.y), 1e-5);
    float edge = 1.0 - smoothstep(0.6, 1.9, d);
    a = 0.2 + edge * 0.5;
    lit = 0.45 + edge * 0.45;
    tint = uColB;
    refl *= 0.0;
  }
  vec3 dark = uBg * 0.75 + tint * lit * 1.05 + refl * (fresnel + 0.1) * mix(0.25, 1.0, past);
  dark = dark / (1.0 + max(max(dark.r, dark.g), dark.b) * 0.16);
  float key = max(0.0, dot(n, normalize(vec3(-0.3, 0.75, 0.6))));
  vec3 pale = mix(vec3(0.84, 0.92, 1.0), tint, clamp(0.16 + lit * 0.72, 0.0, 1.0)) * (0.74 + 0.3 * key) + (refl - 0.6) * 0.1;
  gl_FragColor = vec4(mix(dark, clamp(pale, 0.0, 1.0), uLight), min(a, 1.0));
  #include <colorspace_fragment>
}
`;e.s(["createObesity",0,function(e){var l;let n,s,f,u,d,v,c=(0,a.createKit)(e,{pieces:8,links:32,dots:3}),m=(l=c.uniforms,n=[],s=[],(f=(e,t,o)=>{let a=n.length/3;for(let a=0;a<=t;a++)for(let l=0;l<=e;l++)n.push(l/e,a/t,o);for(let o=0;o<t;o++)for(let t=0;t<e;t++){let l=a+o*(e+1)+t;s.push(l,l+1,l+e+2,l,l+e+2,l+e+1)}})(1,1,0),f(90,28,1),f(90,1,2),f(48,1,3),(u=new t.BufferGeometry).setAttribute("position",new t.Float32BufferAttribute(new Float32Array(n.length),3)),u.setAttribute("aAt",new t.Float32BufferAttribute(n,3)),u.setIndex(s),d={uSize:{value:new t.Vector3(1,1,1)},uNow:{value:new t.Vector2},uDone:{value:0}},(v=new t.Mesh(u,new t.ShaderMaterial({uniforms:{...l,...d},vertexShader:r,fragmentShader:i,transparent:!0,side:t.DoubleSide}))).frustumCulled=!1,v.renderOrder=19,{mesh:v,...d,dispose(){u.dispose(),v.material.dispose()}});c.root.add(m.mesh);let x=-1,p=0,h=0,y=0,w=1,g=new t.Vector3,z=new t.Vector3,A=new t.Vector3,b=new t.Vector3,S=new t.Quaternion,N=new t.Quaternion,k=new t.Euler,B={root:c.root,uniforms:c.uniforms,blended:c.blended,ready:0,progress:0,update:function(e){let t=e.el.data,{ease:l}=c;c.begin(e,{...o.VIEW});let r=(0,o.forecastLayout)(c.w,c.h,!1),i=(0,a.signalPlan)(c.sw,c.sh);x<0&&(x=t.factor,h=t.at),x=l(x,t.factor,5),h=l(h,t.at,22),p=l(p,+!!t.held,9);let n=t.at>=.999;B.ready=l(B.ready,+!!n,4.5),B.progress=l(B.progress,t.at,6);let s=e=>c.w/2+(e-.5)*r.W,f=e=>r.floor-e*r.H;c.at(c.w/2,r.floor,0,m.mesh.position),m.mesh.quaternion.copy(c.lean),m.mesh.scale.setScalar(c.px),m.uSize.value.set(r.W,r.H,r.D),m.uNow.value.set(h,x),m.uDone.value=B.ready;let u=.516*r.D,d=(0,o.projected)(1,1,h,x);for(let t=0;t<26;t++){let a=h+(1-h)*t/26,l=h+(1-h)*(t+.55)/26;h<.995&&c.link(c.at(s(a),f((0,o.projected)(a,1,h,x)),u,z),c.at(s(l),f((0,o.projected)(l,1,h,x)),u,A),.05,.95,0,e.reduced?.99:((.5*c.time-t/26)%1+1)%1)}c.dot(c.at(s(h),f((0,o.projected)(h,1,h,x)),u+2,z),r.small?4.5:6,1.2,1,1),c.dot(c.at(s(1),f(d),u+2,z),r.small?4.5:6,1.1,1-B.ready,0),c.turn(0,Math.PI/2,0,void 0,S);let v=1.06*r.H;c.block(c.at(s(h),r.floor-v/2,0,g),S,1.05*r.D,v,3,.22+.1*p,.55+.5*p),c.link(c.at(s(h),r.floor,u,z),c.at(s(h),r.floor-v,u,A),.1,.5+.3*p,0,.99),c.block(c.at(c.w/2,r.floor+12,u+10,g),c.lean,r.W,5,8,.7,.12),c.block(c.at(c.w/2-r.W*(1-h)/2,r.floor+12,u+12,g),c.lean,Math.max(1,r.W*h),6,9,1,.7,B.ready),[0,.5,1].forEach((t,o)=>e.el.now[o]=c.seen(c.at(s(t),r.floor+12,u+16,g))),c.label(e.el.labels[0],c.at(s(h),r.floor+12,u+16,g)),c.label(e.el.labels[1],c.at(s(0),r.floor+(r.small?50:52),u+10,g)),c.label(e.el.labels[2],c.at(s(1),r.floor+(r.small?50:52),u+10,g)),y=l(y,d,8),w=l(w,(0,o.spread)(1,h),8),N.setFromEuler(k.set(.34+e.tiltX,-.6+1.5*e.tiltY,0)),c.sig(i.x,i.y,0,b);let M=.5*i.size,W=-(.42*i.room),C=e=>W+Math.max(.05,e)*i.room*.86,D=(e,t,o,a,l,r=0)=>{z.set(0,(e+t)/2,0).multiplyScalar(c.flat).applyQuaternion(N).add(b),c.block(z,N,o,Math.max(2,t-e),o,a,l,r)},H=C(y-w),j=C(Math.min(1.1,y+w));D(W-7,W-1,1.7*M,.8,.1+.3*B.ready,B.ready),D(W,H,M,1,.42+.2*B.ready,B.ready),j-H>3&&(D(H+1,j,.96*M,.3,.35),D(j,j+4,1.18*M,.95,.9),D(H-2,H+2,1.18*M,.95,.9)),c.below?c.at(s(1),r.floor,-r.D/2,z):c.at(s(1),f(d),u,z),A.copy(b),A.x+=(c.below?1:-1)*M*.95*c.flat,b.y+=(j+6)*c.flat,c.join(z,A,b,B.progress,B.ready,1.5*i.size),c.end()},dispose(){c.dispose(),m.dispose()}};return B}],66704)}]);