(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,83106,e=>{"use strict";var t=e.i(90072),a=e.i(59232),r=e.i(19135),l=e.i(73780);let o=`
attribute float aPart;        // 0 front plate, 1 metal, 2 glass back
attribute vec3 iP;
attribute vec4 iQ;
attribute vec4 iS;            // radius, opacity, light, logo cell
attribute float iOpen;        // 1 = still in progress
varying vec3 vN, vW, vO;
varying vec4 vS;
varying float vPart, vOpen;
vec3 turn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  vO = position;
  vS = iS;
  vPart = aPart;
  vOpen = iOpen;
  vN = normalize(mat3(modelMatrix) * turn(iQ, normal));
  vec4 w = modelMatrix * vec4(iP + turn(iQ, position * iS.x), 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,i=`
uniform vec3 uA, uB, uBg, uColA, uColB;
uniform float uLight;
uniform sampler2D uLogos;
varying vec3 vN, vW, vO;
varying vec4 vS;
varying float vPart, vOpen;
${l.STUDIO}
float ring(float r, float at, float px) { return 1.0 - smoothstep(px, px + 1.2, abs(r - at) / max(fwidth(r), 1e-5)); }
void main() {
  if (vS.y < 0.01) discard;
  vec3 v = normalize(vW - cameraPosition), n = normalize(vN);
  float r = length(vO.xy), ang = atan(vO.x, vO.y) / 6.28318 + 0.5, a = vS.y;
  float key = max(0.0, dot(n, normalize(vec3(-0.3, 0.6, 0.75))));
  vec3 cool = mix(uColA, uColB, 0.45), dark, pale;

  if (vPart > 0.5 && vPart < 1.5) {                    // metal: brushed around, milled on the edge
    float mill = smoothstep(0.975, 0.99, r);
    vec3 around = normalize(vec3(-vN.y, vN.x, 0.0) + 1e-4);
    n = normalize(n + around * sin(ang * 6.28318 * 120.0) * 0.22 * mill);
    vec3 refl = studioWorld(reflect(v, n));
    vec3 steel = vec3(0.72, 0.8, 0.92);
    dark = steel * (0.05 + refl * 0.62) + cool * (0.06 + vS.z * 0.5);
    pale = mix(vec3(0.2, 0.27, 0.4), vec3(0.9, 0.95, 1.0), clamp(refl.g * 0.4 + key * 0.3 - 0.12, 0.0, 1.0)) + cool * vS.z * 0.12;
    if (vOpen > 0.5) {                                 // twelve segments, seven of them fitted
      float s = ang * 12.0, gap = min(fract(s), 1.0 - fract(s)) / max(fwidth(s), 1e-5);
      float fitted = step(floor(s), 6.5), seam = 1.0 - smoothstep(0.8, 2.0, gap);
      float edge = max(seam, max(ring(r, 0.825, 0.4), ring(r, 0.985, 0.4)));
      vec3 wire = mix(uColB * 0.85, uColA * 0.8, uLight);
      dark = mix(wire * (0.3 + edge * 0.7), dark * (1.0 - seam * 0.6), fitted);
      pale = mix(wire, pale * (1.0 - seam * 0.3), fitted);
      a *= mix(0.07 + edge * 0.6, 1.0, fitted);
    }
  } else if (vPart < 0.5) {                            // plate: ceramic under clear glass, both themes light
    float fresnel = 0.04 + 0.96 * pow(1.0 - max(0.0, -dot(v, n)), 5.0);
    vec3 refl = studioWorld(reflect(v, n)), plate = vec3(0.89, 0.915, 0.95) * (0.74 + 0.26 * key);
    plate *= 1.0 - 0.16 * smoothstep(0.6, 0.82, r);
    vec2 uv = vO.xy / 1.42 + 0.5, cell = vec2(mod(vS.w, 4.0), floor(vS.w / 4.0 + 0.01));
    vec4 logo = texture2D(uLogos, (cell + vec2(uv.x, 1.0 - uv.y)) / vec2(4.0, 2.0));
    if (uv.x < 0.01 || uv.x > 0.99 || uv.y < 0.01 || uv.y > 0.99) logo = vec4(0.0);
    vec3 face = plate * (1.0 - logo.a) + logo.rgb * (0.82 + 0.18 * key);   // premultiplied
    if (vOpen > 0.5) {                                 // a bare plate with its drawing lines, the logo not yet full
      float lines = max(ring(r, 0.72, 0.3), max(1.0 - smoothstep(0.3, 1.3, abs(vO.x) / fwidth(vO.x)), 1.0 - smoothstep(0.3, 1.3, abs(vO.y) / fwidth(vO.y))));
      face = mix(mix(plate, face, 0.62), uColA, lines * 0.3 * (1.0 - logo.a));
    }
    vec3 shine = refl * (fresnel + 0.035);
    dark = face * 0.86 + shine;
    pale = face + shine * 0.5;
  } else {                                             // back: deep glass with engraved rings; the words on it are HTML
    float fresnel = 0.05 + 0.95 * pow(1.0 - max(0.0, -dot(v, n)), 5.0);
    vec3 refl = studioWorld(reflect(v, n));
    float cut = max(ring(r, 0.76, 0.5), ring(r, 0.72, 0.2) * 0.5);
    dark = uBg * 0.8 + cool * (0.035 + 0.1 * smoothstep(0.2, 0.82, r) + cut * 0.6) + refl * (fresnel * 0.6 + 0.02);
    pale = mix(vec3(0.93, 0.96, 1.0), cool, 0.03 + 0.1 * smoothstep(0.3, 0.82, r) + cut * 0.4) + (refl - 0.6) * 0.03;
  }
  dark = dark / (1.0 + max(max(dark.r, dark.g), dark.b) * 0.1);
  gl_FragColor = vec4(mix(dark, clamp(pale, 0.0, 1.0), uLight), a);
  #include <colorspace_fragment>
}
`,n=[[0,.062,0,1],[.5,.056,.03,1],[.8,.04,.06,1]],s=[[.8,.04,-.9,.4],[.825,.085,-.8,.6],[.85,.1,-.15,1],[.93,.1,.1,1],[.985,.07,.8,.6],[1,.035,1,.08],[1,0,1,0]];e.s(["createHonours",0,function(e){let l=(0,r.createKit)(e,{pieces:1,links:12}),d=null,v=Array.from({length:12},()=>({flip:0,x:0,y:0,hot:0})),u=new t.Vector3,f=new t.Quaternion,c=new t.Quaternion,p={root:l.root,uniforms:l.uniforms,blended:l.blended,ready:0,progress:0,update:function(e){let r=e.el.data,m=r.logos.length,{ease:h}=l;d||(d=function(e,a){let r,l,d,v,u,f=a.length,{pos:c,nor:p,part:m,index:h}=(r=[],l=[],d=[],v=[],(u=(e,t,a)=>{let o=r.length/3;for(let[o,i,n,s]of e)for(let e=0;e<=96;e++){let v=e/96*Math.PI*2,u=Math.sin(v),f=Math.cos(v),c=Math.hypot(n,s);r.push(u*o,f*o,i*t),l.push(u*n/c,f*n/c,s/c*t),d.push(a)}for(let a=0;a<e.length-1;a++)for(let e=0;e<96;e++){let r=o+97*a+e,l=r+97;t>0?v.push(r,l+1,l,r,r+1,l+1):v.push(r,l,l+1,r,l+1,r+1)}})(n,-1,2),u(s,-1,1),u(n,1,0),u(s,1,1),{pos:r,nor:l,part:d,index:v}),g=new t.InstancedBufferGeometry;g.setAttribute("position",new t.Float32BufferAttribute(c,3)),g.setAttribute("normal",new t.Float32BufferAttribute(p,3)),g.setAttribute("aPart",new t.Float32BufferAttribute(m,1)),g.setIndex(h),g.instanceCount=f;let x=(e,a)=>{let r=new t.InstancedBufferAttribute(new Float32Array(f*a),a).setUsage(t.DynamicDrawUsage);return g.setAttribute(e,r),r},y=x("iP",3),w=x("iQ",4),b=x("iS",4),O=x("iOpen",1),M=document.createElement("canvas"),S=M.getContext("2d");M.width=1280,M.height=640;let k=new t.CanvasTexture(M);Object.assign(k,{colorSpace:t.SRGBColorSpace,flipY:!1,premultiplyAlpha:!0,anisotropy:4});let P=!1;a.forEach((e,t)=>{let a=t%4*320,r=320*Math.floor(t/4);if(!e){for(let e of(S.save(),S.translate(a+44.800000000000004,r+44.800000000000004),S.scale(9.6,9.6),Object.assign(S,{strokeStyle:"#1d4ed8",lineWidth:1.5,lineCap:"round",lineJoin:"round"}),["M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z","M22 10v6","M6 12.5V16a6 3 0 0 0 12 0v-3.5"]))S.stroke(new Path2D(e));S.restore();return}let l=new Image;l.onload=()=>{if(P)return;let e=281.6/Math.max(l.naturalWidth,l.naturalHeight),t=l.naturalWidth*e,o=l.naturalHeight*e;S.drawImage(l,a+(320-t)/2,r+(320-o)/2,t,o),k.needsUpdate=!0},l.src=e});let A=new t.Mesh(g,new t.ShaderMaterial({uniforms:{...e,uLogos:{value:k}},vertexShader:o,fragmentShader:i,transparent:!0}));return A.frustumCulled=!1,A.renderOrder=23,{mesh:A,set(e,t,a,r,l,o,i){y.setXYZ(e,t.x,t.y,t.z),w.setXYZW(e,a.x,a.y,a.z,a.w),b.setXYZW(e,r,l,o,e),O.setX(e,+!!i)},end(){y.needsUpdate=w.needsUpdate=b.needsUpdate=O.needsUpdate=!0},dispose(){P=!0,g.dispose(),k.dispose(),A.material.dispose()}}}(l.uniforms,r.logos),l.root.add(d.mesh)),l.begin(e,{lean:0,scale:1}),l.lean.identity();let g=e.el.area.getBoundingClientRect();for(let t=0;t<m;t++){let o=e.el.labels[t],i=e.el.labels[m+t],n=v[t],s=o?.getBoundingClientRect();if(!s)continue;let p=r.flipped===t,x=Number(o.dataset.tx||0),y=Number(o.dataset.ty||0),w=void 0!==o.dataset.tx||o.matches(":focus-visible");n.flip=h(n.flip,+!!p,5.5),n.x=h(n.x,x,9),n.y=h(n.y,y,9),n.hot=h(n.hot,+!!w,8);let b=e.reduced?1:(0,a.smooth)(1.02,.74,(s.top+.4*s.height)/e.H),O=e.reduced?0:1-.75*n.flip,M=Math.sin(.7*l.time+1.3*t)*O,S=Math.cos(.55*l.time+.9*t)*O,k=n.flip*Math.PI,P=34*Math.sin(n.flip*Math.PI)+8*n.hot;l.at(s.left-g.left+s.width/2,s.top-g.top+s.height/2,P,u);let A=n.flip>.5?.35:1;l.turn(-.06+.05*S-.38*n.y*A+e.tiltX,.13*M+.42*n.x*A+e.tiltY-(1-b)*1.9+k,0,c,f);let C=Math.max(.55*n.hot,n.flip);d.set(t,u,f,s.width/2*.94*l.px*(.82+.18*b),b,C,r.open[t]),i&&(i.style.opacity=p?(0,a.smooth)(.72,.97,n.flip).toFixed(2):"0"),l.glow(u.setZ(-.25),.62*s.width,.16*C*b)}d.end(),p.progress=h(p.progress,null===r.flipped?.5:.9,4),l.end()},dispose(){d?.dispose(),l.dispose()}};return p}],83106)}]);