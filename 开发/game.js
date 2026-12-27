import * as T from "three";
const $ = (id) => document.getElementById(id),
  PI = Math.PI,
  clamp = T.MathUtils.clamp,
  V = (...a) => new T.Vector3(...a);
let seed = 91826;
const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const renderer = new T.WebGLRenderer({
  canvas: $("view"),
  antialias: true,
  powerPreference: "high-performance",
});
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(70, 1, 0.035, 150),
  mirror = new T.PerspectiveCamera();
cam.rotation.order = "YXZ";
function group(parent = scene, x = 0, y = 0, z = 0) {
  let g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
const town = group(),
  bus = group(),
  inside = group(bus),
  hall = group(),
  fx = group(),
  titleSet = group();
const shapes = [
  new T.BoxGeometry(),
  new T.CylinderGeometry(0.5, 0.5, 1, 16),
  new T.SphereGeometry(0.5, 12, 9),
  new T.IcosahedronGeometry(0.5, 0),
  new T.TorusGeometry(0.41, 0.085, 8, 24),
];
let batches = new Map(),
  dummy = new T.Object3D();
function part(g, x, y, z, w, h, d, col, k = 0, rx = 0, ry = 0, rz = 0) {
  if (!batches.has(g))
    batches.set(
      g,
      shapes.map(() => []),
    );
  dummy.position.set(x, y, z);
  dummy.scale.set(w, h, d);
  dummy.rotation.set(rx, ry, rz);
  dummy.updateMatrix();
  batches
    .get(g)
    [k].push([dummy.matrix.clone(), new T.Color(col).convertLinearToSRGB()]);
}
const box = (...p) => part(...p);
function rod(g, a, b, r, c) {
  let p = V(...a),
    q = V(...b),
    m = p.clone().lerp(q, 0.5),
    u = q.sub(p),
    e = new T.Euler().setFromQuaternion(
      new T.Quaternion().setFromUnitVectors(V(0, 1, 0), u.clone().normalize()),
    );
  part(g, ...m.toArray(), r, u.length(), r, c, 1, e.x, e.y, e.z);
}
const U = {
  eye: { value: V() },
  dir: { value: V() },
  beam: { value: 0 },
  time: { value: 0 },
  intro: { value: 1 },
  night: { value: 0 },
  cabin: { value: 0 },
  mist: { value: new T.Color().setRGB(0.225, 0.336, 0.362) },
};
const shared = `
uniform vec3 eye,dir,mist;
uniform float time,beam,intro,night,cabin;
float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float torch(vec3 p){
 vec3 v=p-eye;float d=length(v);float k=dot(v/d,dir);
 return beam*(.23*smoothstep(.82,.97,k)+.83*smoothstep(.943,.993,k)+.18*smoothstep(.994,.999,k))/(1.+.026*d*d);
}
vec3 foggy(vec3 c,vec3 p){
 float d=distance(eye,p);float f=1.-exp(-.019*max(0.,d-3.)*(.92+intro*.22));
 if(p.z<-14.&&p.x>8.&&p.x<27.&&eye.z<-13.)f*=.27;
 return mix(c,mist*(.84+.18*noise(p.xz*.08+time*.018)),f);
}
`;
const surface = new T.ShaderMaterial({
  uniforms: U,
  vertexShader: `
varying vec3 P,N,C;
void main(){
 mat4 m=modelMatrix*instanceMatrix; P=(m*vec4(position,1.)).xyz;
 N=normalize(mat3(m)*normal);C=instanceColor;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`,
  fragmentShader:
    shared +
    `
varying vec3 P,N,C;
float pool(vec3 l,float s){vec3 v=P-l;return max(0.,1.-length(v)/s)*(.37+.63*max(0.,dot(normalize(-v),N)));}
void main(){
 vec3 n=normalize(N);vec3 light=vec3(.22,.32,.39)*(.77+.36*n.y+.17*n.x);
 if(intro>.5){
 light+=vec3(1.,.72,.44)*pool(vec3(-2.,5.,6.),9.)*.79;
 light+=vec3(.45,.66,.68)*pool(vec3(6.,4.,3.),8.)*.74;
 }else{
 if(P.z<-14.&&P.x>8.&&P.x<27.&&P.y<4.5){
 light*=.38;
 float s=pool(vec3(12.,3.8,-17.),7.)+pool(vec3(12.,3.8,-30.),7.)+pool(vec3(21.,3.7,-25.),8.);
 light+=vec3(.4,.66,.59)*s*(1.-night*.82);
 }else{
 light+=vec3(.96,.68,.41)*(pool(vec3(6.,5.,7.),9.)+pool(vec3(9.,5.,-10.),10.)+pool(vec3(19.,3.,2.),6.));
 light+=vec3(.41,.58,.58)*pool(vec3(0.,3.,8.),8.);
 }
 }
 light+=torch(P)*vec3(1.14,1.06,.86)*(.42+.58*abs(dot(n,normalize(eye-P))));
 vec2 uv=vec2(P.x+P.z,P.y+P.z*.76);
 float pat=.845+.105*noise(uv*2.)+.05*noise(uv*vec2(26.,.9))+.085*hash(floor(uv*175.));
 vec3 c=C*light*pat;
 if(C.r>.98||C.g>.98)c=C*(.99+.01*sin(time*33.));
 gl_FragColor=vec4(foggy(c,P),1.);
}`,
});
function finish() {
  for (let [g, list] of batches)
    list.forEach((a, i) => {
      if (!a.length) return;
      const m = new T.InstancedMesh(shapes[i], surface, a.length);
      a.forEach(([mat, c], j) => {
        m.setMatrixAt(j, mat);
        m.setColorAt(j, c);
      });
      g.add(m);
    });
  batches.clear();
}
function paint(w, h, fn) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  fn(cv.getContext("2d"), w, h);
  const map = new T.CanvasTexture(cv);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
const plane = new T.PlaneGeometry(1, 1);
function panel(g, x, y, z, w, h, map, rotation = 0, opacity = 1) {
  const m = new T.Mesh(
    plane,
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      opacity,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  g.add(m);
  m.position.set(x, y, z);
  m.scale.set(w, h, 1);
  m.rotation.y = rotation;
  return m;
}
function label(g, x, y, z, w, h, str, bg, fg, rotation = 0, led = false) {
  let map = paint(Math.round((192 * w) / h), 192, (c, W, H) => {
    if (bg) {
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);
    }
    c.fillStyle = fg;
    c.font =
      "bold " +
      Math.min(136, (W * 0.89) / str.length) +
      'px "Microsoft Yahei",sans-serif';
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.fillText(str, W / 2, H * 0.53, W * 0.94);
    if (led) {
      c.fillStyle = "#0007";
      for (let i = 0; i < W; i += 6) c.fillRect(i, 0, 1.6, H);
      for (let i = 0; i < H; i += 6) c.fillRect(0, i, W, 1.6);
    }
  });
  return panel(g, x, y, z, w, h, map, rotation);
}
const halo = paint(128, 128, (c) => {
  let a = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  ["#fff", "#ffffff80", "#ffffff28", "#ffffff09", "#ffffff00"].forEach((v, i) =>
    a.addColorStop([0, 0.08, 0.27, 0.62, 1][i], v),
  );
  c.fillStyle = a;
  c.fillRect(0, 0, 128, 128);
});
function glow(g, x, y, z, w, h, color, opacity = 0.6) {
  let m = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color,
      transparent: true,
      blending: T.AdditiveBlending,
      opacity,
      depthWrite: false,
    }),
  );
  m.scale.set(w, h, 1);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}
const sky = new T.Mesh(
  new T.SphereGeometry(120, 36, 18),
  new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: U,
    vertexShader:
      "varying vec3 v; void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      shared +
      `
varying vec3 v; void main(){vec3 d=normalize(v);float q=smoothstep(.0,.56,abs(d.y));vec2 u=d.xz/(abs(d.y)+.18);float a=noise(u*3.+time*.016)*.5+noise(u*8.)*.18;gl_FragColor=vec4(mix(mist*(.87+a*.4),vec3(.023,.052,.08)+a*.055,q),1.);}`,
  }),
);
scene.add(sky);
const rt = new T.WebGLRenderTarget(768, 432),
  wet = new T.Mesh(
    new T.PlaneGeometry(170, 170),
    new T.ShaderMaterial({
      uniforms: {
        ...U,
        reflection: { value: rt.texture },
        dims: { value: new T.Vector2() },
      },
      vertexShader:
        "varying vec3 P;void main(){P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}",
      fragmentShader:
        shared +
        `
 uniform sampler2D reflection;uniform vec2 dims;varying vec3 P;
 void main(){
 vec2 p=P.xz;vec2 uv=gl_FragCoord.xy/dims;
 float d=distance(eye,P);float grain=hash(floor(p*190.));float a=noise(p*vec2(8.,61.))+noise(p*vec2(47.,185.))*.58;
 float puddle=smoothstep(.26,.76,noise(p*1.7)+a*.16);
 vec2 j=vec2(.006,.054)*(a-.8)*(.7+.47*puddle)+vec2(.0006,.006)*sin(time*6.+p.y*31.)*noise(p*8.);
 vec3 r=texture2D(reflection,vec2(uv.x,1.-uv.y)+j).rgb;
 float road=mix(p.x,(p.x-2.7)*.675+p.y*.738,intro);
 vec3 c=vec3(.057,.087,.10);
 if(abs(road)>4.3)c+=.039-.035*step(.968,max(fract(p.x*1.5),fract(p.y)));
 if(abs(abs(road)-4.1)<.075)c+=.23;
 if(abs(road+2.)<.065&&fract((p.y-p.x*intro)*.25)>.37)c+=vec3(.32,.21,.065);
 if(intro<.5&&p.y< -13.9&&p.x>8.&&p.x<27.){c=vec3(.1,.16,.16)-.05*step(.973,max(fract(p.x),fract(p.y)));puddle=-.25;}
 c*=.58+.45*a+.62*grain;
 c+=torch(P)*(.3+.25*grain)*vec3(1.,.91,.71);
 c=mix(c,r,.16+.32*puddle+.09*grain);
 gl_FragColor=vec4(foggy(c,P),1.);
 }`,
    }),
  );
wet.rotation.x = -PI / 2;
scene.add(wet);
const rainPositions = [];
for (let i = 0; i < 4600; i++) {
  let x = rand() * 37 - 18,
    y = rand() * 18,
    z = rand() * 37 - 18;
  rainPositions.push(x, y, z, x + 0.025, y + 0.23 * rand() + 0.07, z);
}
const geo = new T.BufferGeometry();
geo.setAttribute("position", new T.Float32BufferAttribute(rainPositions, 3));
const rain = new T.LineSegments(
  geo,
  new T.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    vertexShader: `
 uniform float time,intro;uniform vec3 eye;varying float alpha;
 void main(){
 vec3 p=position;p.y=mod(p.y-time*10.,18.);if(p.y>17.62||p.y<.35)alpha=0.;p.x+=p.y*.109;
 p.xz+=floor(eye.xz/4.)*4.;
 alpha=step(.36,p.y)*step(p.y,17.62)*.14*min(1.,distance(eye,p)*.22);
 if(intro<.5&&((p.z<-13.8&&p.x>8.&&p.x<27.)||(abs(p.x)<1.4&&abs(p.z-8.)<5.8)))alpha=0.;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:
      "varying float alpha;void main(){gl_FragColor=vec4(.79,.93,1.,alpha);}",
  }),
);
rain.frustumCulled = false;
scene.add(rain);

// 嘉松线车身与车厢。前门位于本地坐标 +X、+Z。
const teal = 0x17716c,
  trim = 0x101b22,
  ivory = 0xe4dfc8,
  steel = 0x869a9d,
  gold = 0xe29c36;
const steps = group(bus);
function coach() {
  const b = bus;
  box(b, 0, 0.51, 0, 2.5, 0.28, 10.94, trim);
  box(b, 0, 3.05, 0, 2.56, 0.19, 11, ivory);
  box(b, 0, 3.19, -0.6, 1.86, 0.22, 4.6, steel);
  box(b, 0, 3.21, 3.6, 0.9, 0.15, 1.2, steel);
  box(b, 0, 1.98, -5.45, 2.54, 2.62, 0.1, teal);
  box(b, 0, 2.13, -5.38, 2.25, 1.25, 0.04, trim);
  label(
    b,
    0,
    2.49,
    -5.34,
    1.56,
    0.25,
    "嘉 松 线　末 班 车",
    "#081416",
    "#e8994a",
    0,
    true,
  );
  for (let s of [-1, 1]) {
    let x = 1.24 * s;
    for (let [y, h, c] of [
      [0.65, 0.47, teal],
      [1.1, 0.45, ivory],
      [1.32, 0.09, teal],
      [1.46, 0.18, ivory],
      [2.91, 0.24, ivory],
      [1.56, 0.08, trim],
      [2.79, 0.07, trim],
    ]) {
      box(b, x, y, s > 0 ? -0.81 : 0, 0.085, h, s > 0 ? 9.33 : 10.99, c);
    }
    if (s > 0) {
      box(b, x, 1.58, 5.28, 0.11, 2.3, 0.38, ivory);
      box(b, x, 2.92, 4.55, 0.11, 0.27, 1.54, ivory);
    }
    for (let i = 0; i <= 7; i++) {
      let z = -5.44 + i * 1.55;
      box(b, x, 2.17, z, 0.1, 1.24, 0.092, trim);
      if (s > 0 && i == 6) break;
      if (i < 7) {
        box(b, x, 2.46, z + 0.77, 0.055, 0.047, 1.5, trim);
        box(b, x, 2.61, z + 0.79, 0.03, 0.26, 0.04, trim);
      }
    }
    for (let z of [-3.52, 3.16]) {
      for (let [r, d, c] of [
        [1.02, 0.32, 0x090e13],
        [0.65, 0.34, 0x32434a],
        [0.51, 0.36, steel],
        [0.31, 0.4, trim],
        [0.2, 0.42, 0x757c78],
      ])
        part(b, 1.166 * s, 0.52, z, r, d, r, c, 1, 0, 0, PI / 2);
      for (let i = 0; i < 8; i++)
        part(
          b,
          1.364 * s,
          0.52 + Math.cos((i * PI) / 4) * 0.21,
          z + Math.sin((i * PI) / 4) * 0.21,
          0.065,
          0.033,
          0.065,
          trim,
          1,
          0,
          0,
          PI / 2,
        );
    }
    for (let i = -5; i <= 5; i += 2)
      box(b, 1.296 * s, 0.62, i, 0.025, 0.057, 0.13, 0xff8d27);
    box(b, x, 2.17, 5.4, 0.112, 1.5, 0.18, ivory);
    box(b, s * 1.12, 2.17, 5.45, 0.066, 1.4, 0.08, trim);
    rod(b, [s * 1.16, 2.74, 5.35], [s * 1.61, 2.75, 5.82], 0.045, trim);
    rod(b, [s * 1.61, 2.75, 5.82], [s * 1.61, 2.39, 5.82], 0.047, trim);
    box(b, s * 1.61, 2.32, 5.82, 0.21, 0.41, 0.13, trim);
    box(b, s * 1.61, 2.32, 5.74, 0.17, 0.36, 0.01, steel);
  }
  for (let [y, h, c] of [
    [0.49, 0.27, trim],
    [0.69, 0.2, teal],
    [1, 0.42, ivory],
    [1.28, 0.17, teal],
    [1.41, 0.14, ivory],
    [1.52, 0.065, trim],
    [2.91, 0.29, ivory],
    [2.73, 0.16, trim],
  ])
    box(b, 0, y, 5.46, 2.53, h, 0.15, c);
  box(b, 0, 2.1, 5.47, 0.044, 1.24, 0.061, trim);
  box(b, 0, 2.86, 5.55, 2.25, 0.39, 0.07, trim);
  label(
    b,
    0,
    2.86,
    5.59,
    2.16,
    0.342,
    "嘉 松 线   末班车",
    "#150f09",
    "#ffaf41",
    0,
    true,
  );
  glow(b, 0, 2.86, 5.68, 3.6, 1.3, 0xff7518, 0.38);
  label(b, 0, 0.63, 5.551, 0.66, 0.16, "嘉 A02347", "#bf8527", "#17191a");
  for (let i = 0; i < 6; i++)
    box(b, 0, 0.865 + 0.05 * i, 5.554, 1.14, 0.028, 0.032, trim);
  for (let s of [-1, 1]) {
    rod(b, [s * 0.47, 1.53, 5.61], [s * 0.47 - 0.335, 1.86, 5.61], 0.026, trim);
    rod(
      b,
      [s * 0.47 - 0.57, 1.69, 5.61],
      [s * 0.47 + 0.05, 2.07, 5.61],
      0.038,
      trim,
    );
    box(b, s * 0.931, 1, 5.552, 0.599, 0.286, 0.09, trim);
    box(b, s * 1.135, 1, 5.604, 0.102, 0.215, 0.02, 0xff7d20);
    box(b, s * 0.87, 1, 5.607, 0.399, 0.198, 0.022, 0xfff4ce);
    for (let i = 0; i < 4; i++)
      box(b, s * (0.74 + i * 0.08), 1, 5.62, 0.009, 0.193, 0.009, ivory);
    box(b, s * 0.95, 0.48, 5.58, 0.29, 0.088, 0.03, 0xffd592);
    box(b, s * 0.974, 3.045, 5.546, 0.186, 0.052, 0.021, 0xff7b23);
    glow(b, s * 0.86, 1, 5.72, 3.3, 3.3, 0xffde9c, 0.95);
    glow(b, s * 0.86, 1, 5.73, 5, 0.46, 0xffdea4, 0.62);
  }
  label(
    b,
    0.71,
    1.789,
    5.506,
    0.71,
    0.356,
    "停　驶",
    "#a6ad9e",
    "#7a231c",
  ).material.side = T.FrontSide;
  label(
    b,
    1.293,
    1.12,
    0.05,
    2.7,
    0.297,
    "嘉 松 公 共 交 通",
    null,
    "#183e3c",
    PI / 2,
  );
  label(
    b,
    1.293,
    2.501,
    2.99,
    1.35,
    0.34,
    "嘉松线",
    "#141c1b",
    "#edab59",
    PI / 2,
    true,
  );
  for (let i = 0; i < 5; i++)
    box(steps, 1.0, 0.122 + i * 0.115, 4.51, 0.5, 0.1, 1.17, steel);
  const g = inside;
  for (let s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      let z = -4.7 + i * 1.07,
        x = s * 0.833;
      box(g, x, 0.864, z, 0.12, 0.44, 0.12, steel);
      box(g, x, 1.09, z, 0.65, 0.116, 0.64, 0x12525c);
      box(g, x, 1.42, z - 0.311, 0.67, 0.74, 0.121, 0x185164, 0, -0.09);
      box(g, x, 1.86, z - 0.36, 0.63, 0.081, 0.097, gold);
      for (let side of [-1, 1])
        box(g, x + side * 0.281, 1.795, z - 0.36, 0.064, 0.16, 0.08, gold);
    }
    rod(g, [s * 0.48, 2.7, -5.24], [s * 0.48, 2.7, 4.03], 0.05, gold);
    for (let i = 0; i < 4; i++)
      rod(
        g,
        [s * 0.465, 0.65, i * 2.44 - 4],
        [s * 0.465, 2.967, i * 2.44 - 4],
        0.046,
        gold,
      );
    for (let i = 0; i < 10; i++) {
      let z = -4.4 + i * 0.85;
      box(g, s * 0.48, 2.6, z, 0.043, 0.24, 0.04, trim);
      part(g, s * 0.48, 2.425, z, 0.177, 0.192, 0.184, gold, 4);
    }
    for (let i = 0; i < 5; i++)
      box(
        g,
        s * 0.789,
        2.944,
        -4 + i * 2.05,
        0.156,
        0.037,
        1.263,
        i % 3 ? 0x9dffed : steel,
      );
  }
  box(g, 0, 2.572, 3.596, 2.4, 0.434, 0.126, trim);
  label(
    g,
    0,
    2.58,
    3.528,
    2.15,
    0.294,
    "下一站　嘉松大学",
    "#091311",
    "#ff7032",
    PI,
    true,
  );
  box(g, 0, 2.935, 3.58, 0.07, 0.397, 0.09, steel);
  box(g, 0, 1.24, 5.055, 2.31, 0.54, 0.742, trim);
  box(g, 0.091, 1.25, 4.226, 0.2, 1.144, 0.29, teal);
  box(g, 0.087, 1.785, 4.21, 0.288, 0.305, 0.283, gold);
  box(g, 0.087, 1.817, 4.056, 0.224, 0.099, 0.024, 0x44ffcd);
  box(g, -0.683, 1.22, 4.162, 0.642, 0.933, 0.51, trim);
  part(g, -0.674, 1.659, 4.819, 0.493, 0.466, 0.453, trim, 4, -0.74);
  box(g, -0.72, 2.87, 4.74, 0.046, 0.36, 0.043, trim);
  box(g, -0.72, 2.666, 4.74, 0.644, 0.249, 0.065, trim);
  box(g, -0.72, 2.666, 4.69, 0.602, 0.217, 0.022, steel);
}
coach();
const shut = group(bus);
for (let i = 0; i < 2; i++) {
  let z = 4.166 + i * 0.6;
  box(shut, 1.24, 1.59, z, 0.086, 2.326, 0.584, trim);
  box(shut, 1.24, 2.03, z, 0.093, 1.18, 0.472, 0x244048);
  box(shut, 1.24, 1.03, z, 0.093, 0.72, 0.472, teal);
}
function trees(g, x, z, h = 8) {
  let k = h / 8;
  part(g, x, h * 0.34, z, 0.39 * k, h * 0.68, 0.39 * k, 0x252127, 1);
  for (let j = 0; j < 9; j++) {
    let a = j * 2.405,
      h1 = (4.44 + rand() * 3.19) * k,
      dx = Math.cos(a) * (1.1 + rand()) * k,
      dz = Math.sin(a) * 2 * k;
    rod(g, [x, h1 - 2.88 * k, z], [x + dx, h1, z + dz], 0.142 * k, 0x242528);
    for (let i = 0; i < 6; i++)
      part(
        g,
        x + dx + (rand() - 0.5) * 2 * k,
        h1 + rand() * 1.34 * k,
        z + dz + (rand() - 0.5) * 2 * k,
        k * (1 + rand() * 2.3),
        k * (1.28 + rand()),
        k * (1 + rand() * 2.4),
        [0x0c2423, 0x152526, 0x203e32, 0x192b29][i % 4],
        3,
        rand(),
        rand(),
        rand(),
      );
  }
}
function lamp(g, x, z, s = 1) {
  part(g, x, 2.69, z, 0.115, 5.38, 0.115, steel, 1);
  part(g, x, 0.57, z, 0.22, 1.14, 0.22, trim, 1);
  rod(g, [x, 4.83, z], [x + s, 5.5, z], 0.064, steel);
  rod(g, [x, 5.35, z], [x + s * 1.18, 5.49, z], 0.088, steel);
  box(g, x + s * 1.25, 5.46, z, 0.86, 0.16, 0.39, trim);
  box(g, x + s * 1.25, 5.368, z, 0.76, 0.049, 0.351, 0xffe8b7);
  glow(g, x + s * 1.25, 5.265, z, 6, 6, 0xffb362, 0.88);
}
function building(g, x, z, w, h, d) {
  box(g, x, h / 2, z, w, h, d, 0x425051);
  for (let k = 2; k < h; k += 3.5) {
    box(g, x, k - 1.35, z, w + 0.32, 0.22, d + 0.35, 0x6e7970);
    for (let side of [-1, 1]) {
      for (let i = -w * 0.5 + 1; i < w * 0.5 - 0.5; i += 2.21)
        box(
          g,
          x + i,
          k,
          z + side * d * 0.5,
          1.42,
          1.791,
          0.056,
          rand() < 0.094 ? 0xffb675 : 0x071319,
        );
      for (let i = -d * 0.5 + 1; i < d * 0.5 - 0.5; i += 2.21)
        box(
          g,
          x + side * w * 0.5,
          k,
          z + i,
          0.056,
          1.82,
          1.375,
          rand() < 0.11 ? 0x9fffde : 0x071319,
        );
    }
  }
}
for (let i = 0; i < 13; i++) {
  trees(titleSet, -7 + i * 2.57, -7 - i * 0.5, 6 + rand() * 6);
  trees(titleSet, -8 - i * 2.54, 5 - i * 3.24, 8 + rand() * 5);
}
for (let i = 0; i < 5; i++)
  building(titleSet, -22 + i * 12, -24 - rand() * 13, 12, 11 + rand() * 15, 12);
lamp(titleSet, -3.8, 0.25, 1);
lamp(titleSet, 8.45, 2.21, -1);
lamp(titleSet, -12, -12, 1);
for (let i = 0; i < 90; i++)
  box(titleSet, -15 + i * 0.39, 1.14, -5, 0.052, 2.28, 0.052, 0x12212a);
for (let y of [0.4, 1.82]) box(titleSet, 1, y, -5, 34, 0.076, 0.076, trim);
for (let i = 0; i < 24; i++)
  box(titleSet, -15 + i * 1.1, 0.087, -4.7, 1.087, 0.174, 0.325, steel);
finish();

const logo = $("logo"),
  lc = logo.getContext("2d");
lc.fillStyle = lc.strokeStyle = "#e9e5d5";
function glyph(t, x, y, size, angle = 0) {
  lc.save();
  lc.translate(x, y);
  lc.rotate(angle);
  lc.font = "bold " + size + "px STZhongsong,SimSun,serif";
  lc.lineWidth = size * 0.017;
  lc.strokeText(t, 0, 0);
  lc.fillText(t, 0, 0);
  lc.restore();
}
[..."最后一班"].forEach((t, i) => glyph(t, 34 + 236 * i, 230, 224));
[..."嘉松线"].forEach((t, i) => glyph(t, 19 + 342 * i, 603, 349));
lc.save();
lc.translate(1043, 69);
lc.rotate(0.058);
lc.strokeStyle = lc.fillStyle = "#ce4631";
lc.lineWidth = 5;
lc.strokeRect(-39, -8, 78, 163);
lc.font = "bold 63px KaiTi";
lc.fillText("夜", -31, 58);
lc.fillText("行", -31, 132);
lc.restore();
lc.globalCompositeOperation = "destination-out";
for (let i = 0; i < 29500; i++) {
  lc.globalAlpha = rand();
  lc.fillRect(
    rand() * 1150,
    rand() * 690,
    rand() ** 5 * 6 + 1,
    rand() * 4 + 0.5,
  );
}
for (let i = 0; i < 170; i++) {
  lc.globalAlpha = rand() * 0.7;
  lc.fillRect(rand() * 1150, rand() * 690, 1, rand() * 80);
}
$("grain").style.backgroundImage =
  "url(" +
  paint(245, 245, (c) => {
    for (let i = 0; i < 60025; i++) {
      c.fillStyle = "rgba(200,211,216," + rand() * 0.72 + ")";
      c.fillRect(i % 245, ~~(i / 245), 1, 1);
    }
  }).image.toDataURL() +
  ")";
let mode = "menu",
  elapsed = 0,
  tick = 0,
  previous = performance.now(),
  lightOn = true,
  stage = 0;
function resize() {
  let w = innerWidth,
    h = innerHeight;
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, Math.sqrt(2240000 / (w * h))),
  );
  renderer.setSize(w, h, false);
  renderer.getDrawingBufferSize(wet.material.uniforms.dims.value);
  cam.aspect = w / h;
  cam.fov =
    mode === "menu"
      ? Math.max(32, (2 * Math.atan(0.472 / cam.aspect) * 180) / PI)
      : cam.aspect < 1
        ? 82
        : 70;
  cam.updateProjectionMatrix();
  rt.setSize(
    Math.round(810 * Math.min(1, cam.aspect)),
    Math.round(810 / Math.max(1, cam.aspect)),
  );
}
addEventListener("resize", resize);
function menu() {
  mode = "menu";
  town.visible = hall.visible = fx.visible = false;
  titleSet.visible = true;
  bus.position.set(2.7, 0, 0);
  bus.rotation.y = -0.83;
  shut.visible = true;
  steps.visible = false;
  resize();
  U.intro.value = 1;
  U.beam.value = 0;
}
function draw() {
  sky.position.copy(cam.position);
  U.time.value = elapsed;
  U.eye.value.copy(cam.position);
  cam.getWorldDirection(U.dir.value);
  if (tick % 2 === 0 || mode !== "menu") {
    mirror.copy(cam);
    mirror.position.y *= -1;
    mirror.up.set(0, 1, 0);
    mirror.lookAt(
      mirror.position
        .clone()
        .add(V(U.dir.value.x, -U.dir.value.y, U.dir.value.z)),
    );
    wet.visible = rain.visible = false;
    renderer.setRenderTarget(rt);
    renderer.render(scene, mirror);
    renderer.setRenderTarget(null);
    wet.visible = rain.visible = true;
  }
  renderer.render(scene, cam);
}
function loop(now) {
  const dt = Math.min(0.065, (now - previous) / 1000);
  previous = now;
  elapsed += dt;
  tick++;
  if (blocking && tick % 6 !== 0) {
    requestAnimationFrame(loop);
    return;
  }
  if (mode === "menu") {
    cam.position.set(0, 1.47 + Math.sin(elapsed * 0.3) * 0.017, 14.2);
    cam.lookAt(cam.aspect < 1 ? 1.75 : -2.02, cam.aspect < 1 ? 3.3 : 1.71, 0);
  } else update(dt);
  draw();
  requestAnimationFrame(loop);
}
menu();
$("err").hidden = true;
requestAnimationFrame(loop);

// 校园平面与通行区域
const walls = [],
  sq = (n) => n * n;
function solid(g, x, y, z, w, h, d, col) {
  box(g, x, y, z, w, h, d, col);
  walls.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
}
function free(x, z) {
  if (stage < 2) return Math.abs(x) < 0.29 && z > 3.42 && z < 11.25;
  if (x < -7 || x > 27.4 || z > 21 || z < -33.13) return false;
  if (z < -13.7 && (x < 9.3 || x > 25.6)) return false;
  return !walls.some(
    ([a, b, c, d]) =>
      x > a - 0.29 && x < c + 0.29 && z > b - 0.29 && z < d + 0.29,
  );
}
walls.push([-1.29, 2.43, 1.29, 13.56]);
for (let i = 0; i < 7; i++) {
  let z = -16 + i * 6.3;
  trees(town, -6.3, z, 9 + rand() * 3);
  trees(town, 26.67, z, 8 + rand() * 3);
  walls.push(
    [-6.52, z - 0.2, -6.08, z + 0.2],
    [26.45, z - 0.2, 26.89, z + 0.2],
  );
}
for (let [x, z, s] of [
  [6.55, 7, -1],
  [8, -10, 1],
  [21, -8, -1],
  [-4.87, 18, 1],
  [-5, -7, 1],
  [20, 16, -1],
]) {
  lamp(town, x, z, s);
  walls.push([x - 0.13, z - 0.13, x + 0.13, z + 0.13]);
}
for (let [x, z, w, d] of [
  [-17, 3, 12, 52],
  [11, 36, 69, 12],
  [40, 3, 14, 54],
  [-7, -31, 24, 13],
  [20, -43, 34, 9],
])
  building(town, x, z, w, 19, d);
for (let i = 0; i < 68; i++) {
  box(town, -7.51, 1.08, 21.63 - i * 0.54, 0.078, 2.16, 0.078, trim);
  box(town, 27.88, 1.08, 21.63 - i * 0.54, 0.078, 2.16, 0.078, trim);
  box(town, -7.51 + i * 0.54, 1.08, 21.63, 0.078, 2.16, 0.078, trim);
}
for (let y of [0.4, 1.86]) {
  for (let x of [-7.51, 27.88]) box(town, x, y, 3.6, 0.08, 0.08, 36.3, steel);
  box(town, 10, y, 21.63, 36, 0.08, 0.08, steel);
}
for (let x of [1, 31]) {
  solid(town, x, 1.8, -14.28, 17, 3.6, 0.34, 0x606663);
  for (let i = 0; i < 8; i++)
    box(town, x - 7 + i * 2, 1.85, -14.08, 1.5, 1.85, 0.082, trim);
}
for (let x of [7.21, 23.77])
  for (let z of [17.85, -4.6]) {
    solid(town, x, 0.29, z, 3.21, 0.58, 3.19, 0x636769);
    trees(town, x, z, 7.88);
    for (let i = 0; i < 52; i++)
      part(
        town,
        x + rand() * 2.73 - 1.365,
        0.69 + rand() * 0.16,
        z + rand() * 2.7 - 1.35,
        0.79,
        0.75,
        0.72,
        0x22402b,
        3,
        rand(),
        rand(),
        rand(),
      );
  }
for (let i = 0; i < 8; i++)
  box(town, -3.4 + i * 0.98, 0.008, -0.7, 0.55, 0.01, 2.44, 0x929997);
// 候车亭
box(town, 5.81, 2.84, 10.81, 2.94, 0.136, 6.71, teal);
for (let z of [7.61, 13.97]) solid(town, 7.04, 1.4, z, 0.12, 2.8, 0.12, steel);
solid(town, 7.04, 1.6, 10.82, 0.108, 2.1, 6.21, trim);
label(
  town,
  6.973,
  2.21,
  10.8,
  5.71,
  0.596,
  "嘉松大学　  JIASONG UNIVERSITY",
  "#214442",
  "#aec8bc",
  -PI / 2,
);
label(
  town,
  6.974,
  1.42,
  10.8,
  4.98,
  0.64,
  "嘉松线　　首班 05:45　　 末班 23:47",
  "#9caa9e",
  "#162c2f",
  -PI / 2,
);
solid(town, 6.3, 0.45, 10.79, 0.63, 0.103, 4.8, 0x8d5431);
for (let z of [8.77, 12.77]) box(town, 6.3, 0.229, z, 0.11, 0.46, 0.12, steel);
box(town, 5.5, 2.74, 10.77, 0.098, 0.039, 4.22, 0xbaffef);
solid(town, 4.81, 1.48, 6.41, 0.078, 2.96, 0.078, steel);
label(town, 4.81, 2.684, 6.47, 1.28, 0.61, "嘉松线", "#204749", "#f4e8c7");
label(town, 4.81, 1.678, 6.47, 0.856, 1.24, "终点站", "#bccdb6", "#162824");
function phone(x, z) {
  solid(town, x, 1.12, z, 1.67, 2.24, 1.31, 0x842527);
  box(town, x, 2.45, z, 1.84, 0.44, 1.47, 0x9b2d29);
  box(town, x, 1.22, z + 0.675, 1.414, 1.807, 0.078, 0x182326);
  label(
    town,
    x,
    2.44,
    z + 0.745,
    1.53,
    0.328,
    "公 用 电 话",
    "#e1c7a6",
    "#a2271e",
  );
  for (let side of [-1, 1])
    label(
      town,
      x + side * 0.926,
      2.44,
      z,
      1.22,
      0.3,
      "电话  ☎",
      "#c7b395",
      "#811813",
      (side * PI) / 2,
    );
  box(town, x, 1.43, z + 0.785, 0.69, 0.96, 0.235, steel);
  box(town, x, 1.667, z + 0.91, 0.44, 0.212, 0.052, 0x8affb3);
  for (let i = 0; i < 12; i++)
    box(
      town,
      x - 0.06 + (i % 3) * 0.107,
      1.44 - Math.floor(i / 3) * 0.106,
      z + 0.91,
      0.079,
      0.071,
      0.047,
      trim,
    );
  box(town, x - 0.239, 1.282, z + 0.955, 0.118, 0.54, 0.098, 0x120d13);
  for (let s of [-1, 1])
    box(town, x - 0.239, 1.282 + s * 0.211, z + 1, 0.141, 0.122, 0.167, trim);
  for (let i = 0; i < 14; i++)
    box(
      town,
      x - 0.24 + i * 0.018,
      0.998 - Math.sin((i / 13) * PI) * 0.378,
      z + 0.87,
      0.03,
      0.095,
      0.035,
      trim,
    );
  box(town, x, 2.144, z + 0.93, 1.27, 0.047, 0.091, 0xffe5a1);
  glow(town, x, 2.05, z + 1.14, 2.5, 2.1, 0xffc58b);
}
phone(19, 2);
const ring = glow(town, 19, 1.64, 3.15, 2, 2, 0x7affe6);
const plaster = 0x9b9f93,
  darkwall = 0x456f6b;
function wall(x, z, w, d) {
  solid(hall, x, 2, z, w, 4, d, plaster);
  box(hall, x, 0.616, z, w + 0.037, 1.232, d + 0.037, darkwall);
  for (let y of [0.1, 1.25])
    box(hall, x, y, z, w + 0.083, 0.085, d + 0.081, trim);
}
wall(9, -24, 0.22, 20);
wall(26, -24, 0.26, 20);
wall(17.5, -33.61, 17, 0.26);
wall(20.5, -14, 11, 0.28);
wall(15, -18.72, 0.23, 9.44);
wall(15, -30.1, 0.23, 7.28);
wall(20.52, -20.21, 11, 0.19);
wall(20.51, -30.16, 11, 0.22);
wall(10.02, -14, 2.14, 0.19);
wall(14, -14, 2.08, 0.19);
box(hall, 17.5, 4, -24, 17.21, 0.26, 20, 0x8a9893);
box(hall, 17.5, 9.32, -23.93, 17.21, 10.64, 20, 0x666660);
for (let k = 0; k < 3; k++) {
  box(hall, 17.5, 4.32 + k * 3.53, -13.82, 17.64, 0.226, 0.33, steel);
  for (let i = 0; i < 8; i++)
    box(
      hall,
      10 + i * 2.1,
      6.17 + k * 3.53,
      -13.904,
      1.51,
      1.98,
      0.17,
      rand() < 0.126 ? 0x9fffdf : trim,
    );
}
box(hall, 12, 3.35, -12.94, 6.52, 0.24, 3.29, teal);
box(hall, 12, 3.15, -12.41, 3.21, 0.084, 0.13, 0xffe6c6);
label(
  hall,
  12,
  3.84,
  -11.61,
  5.51,
  0.801,
  "第 四 教 学 楼",
  "#234240",
  "#c5d8b9",
);
glow(hall, 12, 3.01, -12.19, 5, 3, 0xffce8b, 0.42);
for (let x of [10.39, 13.58]) {
  solid(hall, x, 1.61, -11.47, 0.25, 3.22, 0.25, steel);
  box(hall, x, 1.52, -13.879, 0.912, 3.04, 0.121, 0x312822);
  box(hall, x, 1.85, -13.806, 0.63, 1.35, 0.053, trim);
}
for (let z of [-17, -21, -26, -30]) {
  for (let x of [12, 18, 23]) {
    box(hall, x, 3.792, z, 1.88, 0.093, 0.23, trim);
    box(hall, x, 3.704, z, 1.77, 0.068, 0.19, z === -21 ? steel : 0xacffe3);
  }
  box(hall, 9.137, 2, z, 0.054, 2, 2.62, trim);
  for (let k = 0; k < 4; k++)
    box(hall, 9.18, 2, z - 1.163 + k * 0.781, 0.055, 2, 0.053, steel);
}
for (let z of [-25.15, -27.92, -22.38]) {
  box(hall, 25.82, 2, z, 0.07, 2.39, 2.27, trim);
  box(hall, 25.77, 2, z, 0.05, 2.39, 0.055, steel);
}
for (let z of [-21.45, -23.44, -26.67])
  for (let x of [17.12, 20.37, 23.54]) {
    solid(hall, x, 0.808, z, 2.09, 0.123, 0.681, 0xc59057);
    for (let s of [-1, 1]) {
      box(hall, x + s * 0.88, 0.399, z, 0.08, 0.798, 0.54, trim);
      box(hall, x + s * 0.464, 0.452, z + 0.571, 0.66, 0.068, 0.41, 0x86562c);
      box(hall, x + s * 0.464, 0.232, z + 0.571, 0.13, 0.464, 0.252, steel);
      box(hall, x + s * 0.464, 0.677, z + 0.787, 0.66, 0.59, 0.074, 0x80562e);
      walls.push([
        x + s * 0.464 - 0.33,
        z + 0.41,
        x + s * 0.464 + 0.33,
        z + 0.82,
      ]);
    }
  }
label(
  hall,
  14.85,
  2.23,
  -22.69,
  1.03,
  0.38,
  "104",
  "#172c29",
  "#ebcd93",
  -PI / 2,
);
label(
  hall,
  14.851,
  2.28,
  -16.774,
  3.36,
  0.57,
  "104 教室　↑",
  "#173636",
  "#b5d3c6",
  -PI / 2,
);
label(hall, 12, 2.84, -33.464, 3.72, 0.61, "失 物 招 领", "#1b3737", "#b4d4bf");
label(
  hall,
  12,
  2.8,
  -14.26,
  1.72,
  0.434,
  "安全出口",
  "#105743",
  "#c1fbe5",
  PI,
).material.side = T.FrontSide;
solid(hall, 12, 1.067, -32.88, 5.32, 2.134, 1.08, 0x516667);
for (let i = 0; i < 6; i++) {
  let x = 9.828 + i * 0.866;
  box(hall, x, 1.063, -32.308, 0.831, 2.06, 0.061, 0x92a299);
  for (let j = 0; j < 5; j++)
    box(hall, x, 1.86 - j * 0.055, -32.268, 0.485, 0.024, 0.014, trim);
  label(
    hall,
    x,
    1.41,
    -32.265,
    0.44,
    0.222,
    "0" + (15 + i),
    "#859087",
    "#101c1c",
  );
  box(hall, x + 0.233, 0.99, -32.232, 0.11, 0.226, 0.108, trim);
}
box(hall, 12.63, 1.04, -32.122, 0.22, 0.41, 0.107, gold);
box(hall, 20.5, 1.99, -29.91, 8.05, 2.62, 0.126, 0x684f30);
box(hall, 20.5, 1.99, -29.814, 7.85, 2.49, 0.072, 0x103b32);
label(
  hall,
  20.5,
  2.59,
  -29.762,
  5.64,
  0.54,
  "值日顺序　  窗 → 门 → 讲台",
  null,
  "#d3d5ba",
);
label(
  hall,
  20.5,
  1.16,
  -29.76,
  6.31,
  0.46,
  "把三个座号按顺序写在 018 柜上",
  null,
  "#b4bea4",
);
const digits = group(hall);
let code = "";
function setDigits(v) {
  if (v === code) return;
  code = v;
  for (let child of digits.children) {
    child.material.map.dispose();
    child.material.dispose();
  }
  digits.clear();
  [
    "门边　" + v[1] + " 号",
    "讲台　" + v[2] + " 号",
    "窗边　" + v[0] + " 号",
  ].forEach((t, i) =>
    label(digits, 18 + i * 2.5, 1.89, -29.758, 2, 0.599, t, null, "#d5c799"),
  );
}
setDigits("731");
solid(hall, 24.97, 0.71, -25.02, 1.34, 1.42, 0.85, 0x524b3d);
const tapeMesh = group(hall);
box(tapeMesh, 24.96, 1.5, -25, 0.34, 0.1, 0.233, trim);
box(tapeMesh, 24.96, 1.554, -25, 0.294, 0.016, 0.175, 0xffdf96);
box(hall, 20.38, 0.888, -26.67, 0.421, 0.026, 0.31, 0xffe6c1);
finish();
// 雨衣人
function person() {
  const g = group(fx);
  part(g, 0, 1.755, 0, 0.397, 0.534, 0.438, 0x151719, 2);
  part(g, 0, 1.72, 0.086, 0.304, 0.382, 0.319, 0x020208, 2);
  part(g, 0, 1.15, 0, 0.625, 1.04, 0.418, 0x1c1c1e, 2);
  box(g, 0, 0.962, 0, 0.54, 0.72, 0.339, 0x191921);
  const legs = [];
  for (let s of [-1, 1]) {
    let leg = group(g, s * 0.142, 0.72, 0);
    legs.push(leg);
    part(leg, 0, -0.313, 0, 0.178, 0.671, 0.191, 0x0e1016, 1);
    box(leg, 0, -0.657, 0.071, 0.194, 0.124, 0.334, 0x0a0c0d);
    rod(g, [s * 0.242, 1.49, 0], [s * 0.339, 0.62, 0.077], 0.146, 0x161820);
    part(g, s * 0.34, 0.55, 0.08, 0.114, 0.238, 0.123, 0x95958a, 2);
    box(g, s * 0.061, 1.759, 0.239, 0.032, 0.013, 0.015, 0xffdbad);
  }
  finish();
  g.userData.legs = legs;
  return g;
}
const ghost = person(),
  rider = person();
ghost.visible = rider.visible = false;
rider.position.set(0, 0.65, 3.51);

// 音效由本地噪声、滤波器和瞬态振荡器生成
let ctx,
  master,
  hiss,
  hum,
  sample,
  muted = false;
function soundInit() {
  if (ctx) {
    ctx.resume();
    return;
  }
  if (!window.AudioContext) return;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.66;
  master.connect(ctx.destination);
  sample = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const buf = sample.getChannelData(0);
  for (let i = 0; i < buf.length; i++) buf[i] = Math.random() * 2 - 1;
  function drone(hz, v) {
    const src = hz ? ctx.createOscillator() : ctx.createBufferSource(),
      vol = ctx.createGain(),
      f = ctx.createBiquadFilter();
    if (hz) {
      src.type = "sawtooth";
      src.frequency.value = hz;
    } else {
      src.buffer = sample;
      src.loop = true;
    }
    f.type = "lowpass";
    f.frequency.value = hz ? 95 : 1450;
    vol.gain.value = v;
    src.connect(f).connect(vol).connect(master);
    src.start();
    return vol.gain;
  }
  hiss = drone(0, 0.095);
  hum = drone(38, 0.055);
}
function snd(
  freq,
  dur,
  amp = 0.14,
  end = freq,
  delay = 0,
  noise = false,
  pan = 0,
) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay,
    src = noise ? ctx.createBufferSource() : ctx.createOscillator(),
    v = ctx.createGain(),
    f = ctx.createBiquadFilter(),
    lr = ctx.createStereoPanner();
  lr.pan.value = clamp(pan, -1, 1);
  if (noise) {
    src.buffer = sample;
    src.loop = true;
    f.type = "lowpass";
  } else {
    f.frequency.value = 3500;
  }
  const h = noise ? f.frequency : src.frequency;
  h.setValueAtTime(freq, t);
  h.exponentialRampToValueAtTime(end, t + dur);
  v.gain.setValueAtTime(0.0001, t);
  v.gain.exponentialRampToValueAtTime(amp, t + Math.min(0.032, dur * 0.2));
  v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(v).connect(lr).connect(master);
  src.start(t);
  src.stop(t + dur + 0.03);
}
function click() {
  snd(1400, 0.071, 0.115, 290, 0, true);
}
function slam() {
  snd(135, 0.54, 0.31, 35);
  snd(1280, 0.49, 0.5, 48, 0.01, true);
}
function door() {
  snd(5400, 1.54, 0.36, 380, 0, true);
  snd(171, 0.75, 0.082, 70, 0.26);
  snd(144, 0.26, 0.27, 49, 0.72);
}
function toggleSound() {
  muted = !muted;
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.66, ctx.currentTime, 0.03);
  $("sound").lastElementChild.textContent = "声音 " + (muted ? "关" : "开");
  click();
}
$("sound").onclick = toggleSound;
$("full").onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
};
const play = $("play"),
  overlay = $("overlay");
play.innerHTML = `<div id="status"><small id="place"></small><div id="task"></div></div><div id="hudtools"><button id="journal">路线图 M</button><button id="pause">暂停</button></div>
<div id="mark"></div><div id="ret"></div><div id="prompt" hidden></div><div id="speech" hidden></div><div id="warning"></div>
<div id="meter"><span id="lamp"></span><div id="energy"><i></i></div></div><div id="keys">WASD 移动　 Shift 跑步　 E 互动　 F 手电　 Esc 暂停</div>
<div id="touch"><div id="stick"><i></i></div><button id="flash">手电</button><button id="use">互动</button><button id="sprint">奔跑</button></div>`;
const storage = "js.lastbus.v1";
function read(k, f) {
  try {
    return JSON.parse(localStorage.getItem(storage + k)) ?? f;
  } catch {
    return f;
  }
}
function write(k, v) {
  try {
    localStorage.setItem(storage + k, JSON.stringify(v));
  } catch {}
}
let state = read("save", null),
  ends = read("ends", []),
  blocking = "",
  pick = 0,
  opts = [],
  pin = "",
  keys = {},
  stickX = 0,
  stickY = 0,
  run = false,
  drag = null,
  pending = false;
let x = 0,
  z = 4.52,
  yaw = PI,
  pitch = 0,
  breath = 1,
  step = 0,
  foot = 0,
  speech = 0,
  live = 0,
  danger = 0,
  ringAt = 0,
  stalk = 0,
  walked = 0,
  stunned = false,
  spook = 0,
  fail = 0;
const hasSave = () =>
  state && state.stage >= 0 && state.stage <= 5 && /^\d{3}$/.test(state.code);
function menuBtns() {
  $("start").firstElementChild.textContent = hasSave()
    ? "继续游戏"
    : "开始游戏";
  $("reset").hidden = !hasSave();
}
menuBtns();
const isTouch = matchMedia("(pointer:coarse)").matches;
function clearKeys() {
  keys = {};
  stickX = stickY = 0;
  run = false;
  drag = null;
  $("stick").firstElementChild.style.transform = "";
}
function lock() {
  if (isTouch || mode !== "play" || blocking || pending) return;
  try {
    $("view")
      .requestPointerLock?.()
      ?.catch(() => {});
  } catch {}
}
function pop(type, head, title, body, buttons) {
  blocking = type;
  clearKeys();
  if (document.pointerLockElement) document.exitPointerLock();
  overlay.hidden = false;
  pick = 0;
  opts = buttons;
  overlay.innerHTML =
    '<div id="card" class="' +
    type +
    '"><div class="english">' +
    head +
    "</div><h1>" +
    title +
    "</h1><section>" +
    body +
    '</section><div id="opts"></div></div>';
  for (let [i, [t, fn]] of buttons.entries()) {
    let b = document.createElement("button");
    b.innerText = t;
    b.onclick = () => {
      click();
      fn();
    };
    b.onpointerenter = () => {
      pick = i;
      highlight();
    };
    $("opts").appendChild(b);
  }
  highlight();
  overlay.scrollTop = 0;
}
function highlight() {
  [...$("opts").children].forEach((b, i) =>
    b.classList.toggle("picked", i === pick),
  );
}
function close(restore = true) {
  overlay.hidden = true;
  blocking = "";
  opts = [];
  clearKeys();
  if (restore) lock();
}
function say(t, n = 4) {
  $("speech").textContent = t;
  speech = n;
  $("speech").hidden = false;
}
function help() {
  pop(
    "help",
    "PASSENGER NOTICE",
    "乘车须知",
    `嘉松大学，夜里十一点四十七分。你在空车上醒来。找到回去的路，留心时间和车票上的号码。

${isTouch ? "左下移动，右侧滑动转身，按住奔跑加速。" : "WASD 移动，Shift 奔跑。鼠标转向，也能拖动画面或用方向键。E 互动，F 开关手电。"}
靠近菱形标记后互动。路线图会记录位置和线索。游戏在关键处自动保存。

含突然出现的人影、追逐及惊吓音效。地点、人物和故事均属虚构。`,
    [["知道了", close]],
  );
}
$("help").onclick = help;
const endings = [
  [
    "一个人的末班车",
    "你把 017 投进票箱，车门立刻合上。\n\n车子驶过第四教学楼，驶过公用电话，又驶过第四教学楼。\n\n报站器响了。\n“嘉松大学，到了。现在是二十三点四十七分。”",
  ],
  [
    "替班",
    "你把两张票一起塞了进去。后排的人说了声谢谢，起身下车。\n\n你也想走，手里却多了一把钥匙。后视镜里，驾驶座第一次有了人。\n\n明晚十一点四十七分，记得准时来接下一位。",
  ],
  [
    "天亮以前",
    "你把 018 留在旁边的空座上。雨衣人坐下来，很轻地说了一句。\n\n“这一次，别再把我落下了。”\n\n旧桥渐渐隐进晨雾。司机在终点站的登记簿上划掉两行名字。\n\n05:45　首班车发出。车内无人滞留。",
  ],
];
$("collection").onclick = () =>
  pop(
    "collection",
    "ROUTE ARCHIVE　/　" + ends.length + " OF 3",
    "结局记录",
    endings
      .map(
        ([t], i) => "0" + (i + 1) + "　　 " + (ends.includes(i) ? t : "未抵达"),
      )
      .join("\n\n") + "\n\n抵达结局后可从车票交回前继续探索。",
    [["返回", close]],
  );
function pause() {
  if (blocking || pending || mode !== "play") return;
  pop(
    "pause",
    "23:47　/　PAUSED",
    "旅程暂停",
    "进度已停在这里。回到标题后，可以从最近一次关键互动继续。",
    [
      ["继续游戏", close],
      [
        "声音　" + (muted ? "关" : "开"),
        () => {
          toggleSound();
          close(false);
          pause();
        },
      ],
      ["回到标题", home],
    ],
  );
}
function home() {
  close(false);
  $("menu").hidden = false;
  play.hidden = true;
  U.night.value = 0;
  menu();
  menuBtns();
  if (ctx) {
    hiss.setTargetAtTime(0.057, ctx.currentTime, 0.4);
    hum.setTargetAtTime(0.033, ctx.currentTime, 0.4);
  }
}
function save() {
  Object.assign(state, { stage, code, fail, x, z, yaw, pitch });
  write("save", state);
  menuBtns();
}
function spawnGhost() {
  ghost.visible = stage === 5 && !state.called;
  if (!ghost.visible) return;
  ghost.position.set(12, 0, z < -28 ? -31.7 : -30.58);
  stalk = 0;
  walked = 0;
  stunned = false;
  danger = 0;
}
function start(fresh = false) {
  soundInit();
  if (fresh || !hasSave()) {
    const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    state = {
      stage: 0,
      code: Array.from(
        { length: 3 },
        () => numbers.splice(Math.floor(Math.random() * numbers.length), 1)[0],
      ).join(""),
      x: 0,
      z: 4.54,
      yaw: PI,
      pitch: 0,
      fail: 0,
    };
  }
  ({ stage, x, z, yaw, pitch, fail } = state);
  setDigits(state.code);
  close(false);
  $("menu").hidden = true;
  play.hidden = false;
  mode = "play";
  heartAt = 0;
  town.visible = hall.visible = fx.visible = true;
  titleSet.visible = false;
  bus.position.set(0, 0, 8);
  bus.rotation.y = 0;
  U.intro.value = 0;
  resize();
  lightOn = true;
  breath = 1;
  foot = 0;
  step = 0;
  live = 0;
  spook = 0;
  ringAt = 0;
  speech = 0;
  shut.visible = stage === 0;
  steps.visible = stage > 0;
  rider.visible = !!state.called;
  spawnGhost();
  save();
  lock();
  if (stage === 0) {
    snd(86, 1.77, 0.25, 31);
    snd(2700, 1.15, 0.18, 170, 0, true);
    say("我睡了多久？司机去哪儿了？", 4.8);
  } else if (ghost.visible) say("别让雨衣人靠近。回头用手电照住它。");
  else say("雨还在下。车上的钟依旧停在 23:47。");
}
$("start").onclick = () => start();
$("reset").onclick = () =>
  pop(
    "new",
    "NEW JOURNEY",
    "重新上车？",
    "新旅程会覆盖当前进度，已解锁的结局会保留。",
    [
      ["保留进度", close],
      ["重新开始", () => start(true)],
    ],
  );
$("pause").onclick = pause;
function fade(fn) {
  if (pending) return;
  pending = true;
  clearKeys();
  $("fade").style.opacity = "1";
  setTimeout(() => {
    fn();
    $("fade").style.opacity = "0";
    pending = false;
  }, 490);
}
function loopHall() {
  return stage === 3 && state.loops && !state.passed;
}
const tasks = [
  "去车头查看打票机",
  "从前门下车",
  "接听红色电话亭里的电话",
  "去第四教学楼 104 教室看黑板",
  "打开走廊尽头的 018 号柜",
  "带车票回到公交车前门",
];
const things = {
  pay: [0.09, 1.78, 12.11, 1.72, "取走车票"],
  exit: [1.13, 1.89, 12.43, 2.22, "从前门下车"],
  call: [19, 1.78, 3.13, 2.46, "接听电话"],
  sign: [6.1, 1.6, 10.88, 2.14, "查看末班时刻表"],
  board: [20.55, 2.02, -29.69, 3.58, "查看黑板"],
  locker: [12.43, 1.45, -32.19, 2.42, "检查 018 号柜"],
  tape: [24.91, 1.58, -25.07, 2.25, "拿起录音带"],
  diary: [20.37, 1.1, -26.57, 2.16, "读课桌上的纸条"],
  boardBus: [1.43, 1.64, 12.56, 2.31, "登上末班车"],
  loop: [12, 1.72, -21.83],
  corner: [3.92, 1.27, 4.33],
  entry: [12, 2.45, -13.86],
  room: [15.05, 2.14, -25.06],
};
function target() {
  if (stage === 2 && x < 7.55 && z > 6.13) return "corner";
  if (stage < 3) return ["pay", "exit", "call"][stage];
  if (loopHall() && z < -14) return "loop";
  if (stage === 3) return z > -12 ? "entry" : x < 14.6 ? "room" : "board";
  if (stage === 4)
    return x > 15 && z < -14 ? "room" : z > -12 ? "entry" : "locker";
  if (x > 15 && z < -14) return "room";
  if (z < -15) return "entry";
  if ((!state.tape || state.called) && x > 5.1 && z < 7.5 && z > -15)
    return "corner";
  return state.tape && !state.called ? "call" : "boardBus";
}
function near(id) {
  const [a, b, c, r] = things[id];
  return sq(x - a) + sq(z - c) < sq(r);
}
function focus() {
  if (stage < 2) return near(target()) ? target() : null;
  let list = [
    "call",
    "tape",
    "diary",
    "board",
    "locker",
    "boardBus",
    "sign",
  ].filter((id) => near(id) && (id !== "tape" || !state.tape));
  if (list.includes(target())) return target();
  list.sort((a, b) => {
    let score = (id) => {
      let [u, v, w] = things[id];
      return (x - u) * Math.sin(yaw) + (z - w) * Math.cos(yaw);
    };
    return score(b) - score(a);
  });
  return list[0];
}
const clue = () =>
  "门边 " + code[1] + " 号　 讲台 " + code[2] + " 号　 窗边 " + code[0] + " 号";
function interact() {
  if (mode !== "play" || blocking || pending) return;
  let id = focus();
  if (!id) {
    say("再靠近一点。按路线图可以查看目的地。", 1.8);
    return;
  }
  click();
  const note = (title, txt) =>
    pop("info", "嘉松大学　/　23:47", title, txt, [["收起", close]]);
  switch (id) {
    case "pay":
      pop(
        "story",
        "嘉松线　/　NO. 017",
        "一张潮湿的车票",
        "打票机吐出半张纸。墨还没干，背面有一行铅笔字。\n\n<strong>“下车接电话。别让 018 一个人留在这里。”</strong>\n\n车外的电话已经响了很久。",
        [
          [
            "拿走 017 号车票",
            () => {
              stage = 1;
              shut.visible = false;
              steps.visible = true;
              save();
              door();
              close();
              say("前门开了。", 2);
            },
          ],
        ],
      );
      break;
    case "exit":
      door();
      fade(() => {
        x = 3.82;
        z = 10.73;
        yaw = -0.108;
        pitch = -0.025;
        stage = 2;
        save();
        ringAt = 0;
        say("沿路往前走，绕过站台。铃声就在右边。", 3.6);
      });
      break;
    case "sign":
      state.sign = true;
      save();
      note(
        "被划掉的一班车",
        "05:45　首班\n22:10　末班\n23:47　临时加班车（已停运）\n\n有人在下面写着。\n“那天车上明明有两个人，为什么登记簿上只有一个名字？”",
      );
      break;
    case "call":
      if (stage === 2) {
        snd(420, 0.14, 0.075, 360);
        pop(
          "story",
          "来电　/　号码不详",
          "“你终于接了。”",
          "“我把票落在第四教学楼了。走廊最里面，018 号柜。密码写在 104 教室的黑板上。”\n\n“要是看见穿雨衣的人跟过来，就拿手电照住它。”\n\n听筒里传来报站声，和刚才车上的一模一样。",
          [
            [
              "挂断电话",
              () => {
                stage = 3;
                save();
                slam();
                close();
                say("四教在站台北面。进门后往右找 104。", 5);
              },
            ],
          ],
        );
      } else if (stage === 5 && state.tape && !state.called) {
        pop(
          "story",
          "录音回放　/　23:46",
          "电话那头是我自己的声音",
          "录音带开始转动。\n\n“出了事故，司机不让没票的人上车。我把她的票也投了，跟司机说只有我一个人。”\n\n“如果你又醒在车上，替我把她的票还给她。”\n\n你拿起听筒，说出了那晚没敢说的话。",
          [
            [
              "“还有一位乘客。请等她上车。”",
              () => {
                state.called = true;
                ghost.visible = false;
                rider.visible = true;
                save();
                door();
                close();
                say("身后的脚步停了。车厢后排亮起一盏灯。", 5);
              },
            ],
          ],
        );
      } else if (state.called)
        note("通话结束", "听筒里只剩雨声。她已经在车上等你了。");
      else
        note(
          "听筒里的杂音",
          stage < 5
            ? "“018 号柜……拿到票以后，再来找我。”"
            : "“我想听听当晚的录音。那盒带子……还在 104 靠窗的柜子上吗？”",
        );
      break;
    case "diary":
      state.diary = true;
      save();
      note(
        "值日生的纸条",
        "今晚又是我们两个最后走。她说司机每次都数错人，要把报站声录下来作证。\n\n录音带搁在靠窗的小柜上。电话亭的听筒坏了，只能听见过去的声音。",
      );
      break;
    case "tape":
      state.tape = true;
      save();
      snd(540, 0.31, 0.18, 70, 0, true);
      note(
        "磁带　23:46",
        "标签上写着“末班车事故，原始录音”。\n\n<strong>拿到 018 号车票后，把它带回红色电话亭。</strong>",
      );
      break;
    case "board":
      if (stage === 3) {
        stage = 4;
        save();
        spook = 1;
      }
      note(
        "黑板上的值日表",
        "三个座号被粉笔圈了出来。\n\n" +
          clue() +
          "\n\n<strong>顺序　窗 → 门 → 讲台</strong>\n\n粉笔灰里还有一行小字。\n“谁把她的名字擦掉了？”",
      );
      break;
    case "locker":
      if (stage < 4)
        note(
          "018 号柜",
          "柜门上挂着一把三位数的锁。背后刻着“104 值日生保管”。",
        );
      else if (stage === 4) keypad();
      else note("空柜子", "里面还有一摊水，倒映着车顶的扶手。");
      break;
    case "boardBus":
      if (stage !== 5) {
        note("车门纹丝不动", "打票机的红灯在闪。\n\n“仍有一位乘客未上车。”");
        break;
      }
      save();
      pop(
        "final",
        "终点站　/　嘉松大学",
        "司机伸出一只手",
        "“几位？”\n\n你低头看了看手里的两张票。" +
          (state.called
            ? "后排的乘客向你摊开了手。"
            : state.tape
              ? "录音带还在口袋里。"
              : "黑色的车窗上，映着一张陌生的脸。"),
        [
          ...(state.called ? [["把 018 还给后排的乘客", () => end(2)]] : []),
          ["只投自己的 017", () => end(0)],
          ["把两张票都投进去", () => end(1)],
          ["先不走", close],
        ],
      );
  }
}
function keypad() {
  pin = "";
  pop(
    "pin",
    "LOST PROPERTY　/　018",
    "三位数密码",
    clue() +
      '<br>值日顺序　窗 → 门 → 讲台<div id="pin">_ _ _</div><div id="pad"></div>',
    [["离开柜子", close]],
  );
  for (let n of "123456789删0开") {
    let b = document.createElement("button");
    b.textContent = n;
    b.onclick = () => press(n);
    $("pad").append(b);
  }
}
function press(n) {
  if (blocking !== "pin") return;
  snd(570, 0.11, 0.081, 430);
  if (n === "删") pin = pin.slice(0, -1);
  else if (n === "开") {
    if (pin === code) {
      slam();
      pop(
        "story",
        "嘉松线　/　NO. 018",
        "身后多了一串脚印",
        "你把票从湿透的雨衣里抽出来。整层楼的灯同时暗了下去。\n\n柜门里映出另一个人。它和你一样，正慢慢转过头。\n\n<strong>用手电对准它就能让它停下。按住奔跑可以拉开距离。</strong>",
        [
          [
            "拿好车票，转身",
            () => {
              stage = 5;
              x = 12;
              z = -29.6;
              yaw = PI;
              pitch = 0;
              spawnGhost();
              save();
              close();
              slam();
              say(
                state.tape
                  ? "录音带还在。先去红色电话亭。"
                  : "跑！沿走廊直走，从大门出去。",
                4,
              );
            },
          ],
        ],
      );
      return;
    }
    pin = "";
    $("pin").textContent = "锁住了";
    snd(107, 0.32, 0.235, 63);
    return;
  } else if (pin.length < 3) pin += n;
  $("pin").textContent = pin.padEnd(3, "_").split("").join(" ");
}
function end(i) {
  if (!ends.includes(i)) ends.push(i);
  write("ends", ends);
  close(false);
  door();
  fade(() => {
    pop(
      "ending",
      "到站　/　结局 0" + (i + 1) + "　　已发现 " + ends.length + " / 3",
      ...endings[i],
      [
        ["从上车前继续", () => start()],
        ["回到标题", home],
      ],
    );
  });
}

function journal() {
  if (blocking === "map") {
    close();
    return;
  }
  if (blocking || pending || mode !== "play") return;
  const hint = [
    "沿车厢过道往前走，靠近驾驶座旁的黄色机器。",
    "走到前门附近，按互动键离开车厢。",
    "电话亭在站台东北方，红色顶棚下。",
    loopHall()
      ? "面对绿色的出口牌后退，越过反复出现的那盏灯。"
      : "从四教正门进入，沿走廊走到 104 门牌处右转，在教室北侧找黑板。",
    "原路回到走廊，向北走到尽头。密码按窗、门、讲台的顺序输入。",
    state.called
      ? "去站台西侧的公交车，靠近车头的前门。"
      : state.tape
        ? "可以直接上车，或去电话亭听录音。"
        : "车头朝南。也可以先查查 104 教室里留下的录音。",
  ];
  pop(
    "map",
    "JIASONG UNIVERSITY　/　23:47",
    "夜间路线图",
    '<div id="notes"><canvas width="640" height="804" id="chart"></canvas><div><strong>' +
      tasks[stage] +
      "</strong>\n" +
      hint[stage] +
      "\n\n随身物品　" +
      [
        "手电",
        stage > 0 ? "017 号票" : "",
        stage === 5 ? "018 号票" : "",
        state.tape ? "录音带" : "",
      ]
        .filter(Boolean)
        .join("、") +
      (stage >= 4 ? "\n\n" + clue() : "") +
      (state.diary ? "\n录音带放在 104 窗边。" : "") +
      '\n\n<span style="color:#8ce8d5">▲ 你的位置</span>　<strong>◇ 目的地</strong></div></div>',
    [["收起地图", close]],
  );
  const c = $("chart").getContext("2d"),
    A = (x) => (x + 10) * 13 + 36,
    B = (z) => (z + 36) * 13 + 28;
  function rect(x, z, w, h, col) {
    c.fillStyle = col;
    c.fillRect(A(x), B(z), w * 13, h * 13);
  }
  function word(t, x, z, col = "#d6d4b8") {
    c.font = "23px Microsoft Yahei";
    c.fillStyle = col;
    c.textAlign = "center";
    c.fillText(t, A(x), B(z));
  }
  c.fillStyle = "#081517";
  c.fillRect(0, 0, 640, 804);
  rect(-7, -14, 35, 35, "#213536");
  rect(-4, -14, 8, 35, "#0d2023");
  rect(9, -34, 6, 21, "#425653");
  rect(15, -30, 11, 10, "#425653");
  rect(12, -26.5, 5, 3, "#425653");
  rect(-1.3, 2.5, 2.6, 11, "#985645");
  rect(5, 7, 2, 7, "#987851");
  rect(18, 1.4, 2, 1.4, "#c54d36");
  for (let [a, b, u, v] of walls)
    if (b > -33 && b < -14.2) rect(a, b, u - a, v - b, "#273735");
  word("↑ 北", -5, -30);
  word("失物柜", 12, -33.5);
  word("104 教室", 20.5, -24.2);
  word("第四教学楼", 17.5, -10.5);
  word("红色电话亭", 19, 0.1);
  word("站台", 8.8, 11);
  word("末班车", -0.1, 16.7);
  word("校 门", -1, -9.5);
  let [a, , b] =
    things[
      stage === 2
        ? "call"
        : stage === 3
          ? "board"
          : stage === 5 && !state.called && state.tape
            ? "call"
            : stage === 5
              ? "boardBus"
              : target()
    ];
  c.strokeStyle = "#ffc479";
  c.lineWidth = 4;
  c.save();
  c.translate(A(a), B(b));
  c.rotate(PI / 4);
  c.strokeRect(-11, -11, 22, 22);
  c.restore();
  c.translate(A(x), B(z));
  c.rotate(-yaw);
  c.beginPath();
  c.moveTo(0, -19);
  c.lineTo(-12, 12);
  c.lineTo(0, 6);
  c.lineTo(12, 12);
  c.closePath();
  c.fillStyle = "#8ce8d5";
  c.fill();
}
$("journal").onclick = journal;
function flash() {
  if (!blocking && !pending && mode === "play") {
    lightOn = !lightOn;
    click();
  }
}
$("flash").onclick = flash;
$("use").onclick = interact;
addEventListener("keydown", (e) => {
  let k = e.code;
  if (pending) return;
  if (k === "Tab" || k.startsWith("Arrow") || k === "Space" || k === "Enter")
    e.preventDefault();
  if (e.repeat) return;
  if (blocking) {
    if (blocking === "pin") {
      if (/^\d$/.test(e.key)) press(e.key);
      if (k === "Backspace") press("删");
      if (e.key === "Enter") press("开");
      if (k === "Escape") close();
      return;
    }
    if (k === "ArrowUp" || k === "ArrowDown") {
      pick = (pick + opts.length + (k === "ArrowUp" ? -1 : 1)) % opts.length;
      highlight();
    }
    if (k === "Enter" || k === "Space" || k === "KeyE") {
      click();
      opts[pick]?.[1]();
      return;
    }
    if (
      k === "Escape" ||
      (blocking === "map" && (k === "KeyM" || k === "Tab"))
    ) {
      if (blocking === "ending") home();
      else if (
        ["pause", "map", "help", "collection", "info", "new", "final"].includes(
          blocking,
        )
      )
        close();
    }
    return;
  }
  if (mode === "menu") {
    if (k === "Enter" || k === "Space") start();
    return;
  }
  if (k === "Escape" || k === "KeyP") pause();
  else if (k === "KeyE" || k === "Space") interact();
  else if (k === "KeyF") flash();
  else if (k === "Tab" || k === "KeyM") journal();
  else keys[k] = true;
});
addEventListener("keyup", (e) => delete keys[e.code]);
addEventListener("blur", () => {
  clearKeys();
  pause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    pause();
    ctx?.suspend();
  } else ctx?.resume();
});
let hadLock = false;
document.addEventListener("pointerlockchange", () => {
  if (
    hadLock &&
    !document.pointerLockElement &&
    !blocking &&
    mode === "play" &&
    !pending
  )
    pause();
  hadLock = !!document.pointerLockElement;
});
function look(dx, dy) {
  yaw -= dx;
  pitch = clamp(pitch - dy, -1.27, 1.18);
}
addEventListener("mousemove", (e) => {
  if (mode === "play" && !blocking && document.pointerLockElement && !pending)
    look(e.movementX * 0.00245, e.movementY * 0.00245);
});
$("view").onpointerdown = (e) => {
  if (mode !== "play" || blocking) return;
  if (document.pointerLockElement) {
    if (e.button === 0) interact();
    return;
  }
  if (e.pointerType === "mouse") lock();
  drag = [e.pointerId, e.clientX, e.clientY];
};
addEventListener("pointermove", (e) => {
  if (drag && e.pointerId === drag[0] && !document.pointerLockElement) {
    look((e.clientX - drag[1]) * 0.005, (e.clientY - drag[2]) * 0.005);
    drag = [e.pointerId, e.clientX, e.clientY];
  }
});
for (let type of ["pointerup", "pointercancel"])
  addEventListener(type, (e) => {
    if (e.pointerId === drag?.[0]) drag = null;
  });
const stick = $("stick");
function steer(e) {
  let r = stick.getBoundingClientRect(),
    dx = e.clientX - r.left - r.width / 2,
    dy = e.clientY - r.top - r.height / 2,
    n = Math.max(37, Math.hypot(dx, dy));
  stickX = dx / n;
  stickY = -dy / n;
  stick.firstElementChild.style.transform =
    "translate(" + stickX * 37 + "px," + -stickY * 37 + "px)";
}
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId);
  steer(e);
};
stick.onpointermove = (e) => {
  if (stick.hasPointerCapture(e.pointerId)) steer(e);
};
stick.onlostpointercapture = () => {
  stickX = stickY = 0;
  stick.firstElementChild.style.transform = "";
};
$("sprint").onpointerdown = (e) => {
  e.target.setPointerCapture(e.pointerId);
  run = true;
};
$("sprint").onlostpointercapture = () => (run = false);
function nav() {
  const id = target(),
    [a, b, c] = things[id],
    pt = V(a, b, c),
    dist = Math.hypot(a - x, c - z);
  let angle = Math.atan2(x - a, z - c) - yaw;
  angle = Math.atan2(Math.sin(angle), Math.cos(angle));
  pt.project(cam);
  let m = $("mark");
  m.hidden = (!!focus() && id === focus()) || dist < 1.2;
  let off = Math.abs(angle) > 1.54 || Math.abs(pt.x) > 0.9;
  m.style.left =
    (off ? (angle > 0 ? 7 : 93) : clamp(50 + pt.x * 50, 7, 93)) + "%";
  m.style.top = (off ? 47 : clamp(50 - pt.y * 50, 24, 69)) + "%";
  m.innerHTML =
    "<b>" +
    (off ? (angle > 0 ? "‹" : "›") : "◇") +
    "</b>" +
    Math.ceil(dist) +
    " m";
  let f = focus();
  $("prompt").hidden = !f;
  if (f) $("prompt").textContent = (isTouch ? "" : "[ E ]　") + things[f][4];
  $("place").textContent =
    "23:47　 /　" +
    (stage < 2
      ? "嘉松线"
      : z < -14
        ? x > 15
          ? "104 教室"
          : "第四教学楼"
        : "嘉松大学站");
  $("task").textContent = loopHall()
    ? "面向出口，倒退穿过走廊"
    : stage === 5 && state.tape && !state.called
      ? "去电话亭播放录音，或直接回车上"
      : tasks[stage];
  $("lamp").textContent = "手电 " + (lightOn ? "开启" : "关闭") + "　　体力";
  $("energy").firstElementChild.style.width = breath * 100 + "%";
  $("speech").hidden = speech <= 0;
}
function caught() {
  fail++;
  slam();
  snd(930, 1, 0.24, 31);
  snd(7000, 0.67, 0.52, 180, 0, true);
  const p = ghost.position;
  p.set(x - Math.sin(yaw) * 0.55, 0, z - Math.cos(yaw) * 0.55);
  ghost.rotation.y = yaw;
  pitch = 0.08;
  cam.rotation.set(pitch, yaw, 0, "YXZ");
  fade(() => {
    x = 12;
    z = -29.6;
    yaw = PI;
    pitch = 0;
    lightOn = true;
    breath = 1;
    spawnGhost();
    save();
    say("它退回了柜子旁。", 3);
    pop(
      "caught",
      "23:47　/　回声 " + fail,
      "又回到走廊了",
      "车票还攥在手里。\n\n沿走廊直走，穿过门口两根立柱。按住奔跑拉开距离，回头用手电照它。" +
        (fail >= 2 ? "\n\n雨衣人的脚步慢了下来。" : ""),
      [["重新逃离", close]],
    );
  });
}
let heartAt = 0;
function chase(dt) {
  const p = ghost.position;
  stalk += dt;
  let tx = x,
    tz = z,
    d = Math.hypot(p.x - x, p.z - z);
  if (p.z < -14 && z > -13.6) {
    tx = 12;
    tz = -12.8;
  } else if (p.z > -14 && z < -14) {
    tx = 12;
    tz = -15;
  } else if (p.x < 15 && x > 15 && z < -14 && Math.abs(p.z + 25) > 1) {
    tx = 14.5;
    tz = -25;
  } else if (p.x > 15 && x < 15 && p.z < -14 && Math.abs(p.z + 25) > 1) {
    tx = 15.5;
    tz = -25;
  }
  let dx = tx - p.x,
    dz = tz - p.z;
  ghost.rotation.y = Math.atan2(x - p.x, z - p.z);
  let seen =
    lightOn &&
    d < 21 &&
    Math.abs(pitch) < 0.68 &&
    (-Math.sin(yaw) * (p.x - x) - Math.cos(yaw) * (p.z - z)) / d > 0.865;
  stunned = seen;
  if (d < 10 && live > heartAt) {
    heartAt = live + 0.52 + d * 0.046;
    snd(77, 0.25, 0.136, 42);
    snd(65, 0.19, 0.105, 38, 0.158);
  }
  const speed = fail >= 2 ? 2.26 : 3.28;
  if (stalk > 2.8 && !seen) {
    let l = Math.max(0.001, Math.hypot(dx, dz));
    p.x += (dx / l) * dt * speed;
    p.z += (dz / l) * dt * speed;
    walked += dt * speed;
    ghost.userData.legs.forEach(
      (g, i) => (g.rotation.x = Math.sin(walked * 3 + i * PI) * 0.51),
    );
    if (walked > danger) {
      danger = walked + 1.25;
      snd(
        315,
        0.5,
        0.6 / (1 + d * 0.14),
        60,
        0,
        true,
        ((p.x - x) * Math.cos(yaw) - (p.z - z) * Math.sin(yaw)) / d,
      );
      snd(76, 0.25, 0.162 / (1 + d * 0.1), 33);
    }
    if (d < 0.99) caught();
  }
  $("warning").textContent = seen
    ? "光束照住了它"
    : d < 6
      ? "脚步逼近　 /　 奔跑或回头照它"
      : "";
}
function update(dt) {
  if (pending || blocking) return;
  live += dt;
  speech -= dt;
  const k = (a) => (keys[a] ? 1 : 0);
  look(
    (k("ArrowRight") - k("ArrowLeft")) * dt * 2.16,
    (k("ArrowDown") - k("ArrowUp")) * dt * 1.49,
  );
  const side = k("KeyD") - k("KeyA") + stickX,
    forward = k("KeyW") - k("KeyS") + stickY,
    amount = Math.hypot(forward, side);
  const sprint =
    (run || k("ShiftLeft") || k("ShiftRight")) &&
    breath > 0.04 &&
    amount > 0.12;
  const v =
    (dt * (stage < 2 ? 2.18 : sprint ? 5.56 : 2.85)) / Math.max(1, amount);
  const dx = (side * Math.cos(yaw) - forward * Math.sin(yaw)) * v,
    dz = (-forward * Math.cos(yaw) - side * Math.sin(yaw)) * v;
  let ox = x,
    oz = z;
  if (free(x + dx, z)) x += dx;
  if (free(x, z + dz)) z += dz;
  const distance = Math.hypot(x - ox, z - oz);
  breath = clamp(
    breath + dt * (sprint && distance > 0.001 ? -0.141 : 0.116),
    0,
    1,
  );
  step += distance * 3.45;
  foot += distance;
  if (foot > (sprint ? 1.28 : 0.898)) {
    foot = 0;
    snd(z < -14 ? 390 : 920, 0.21, 0.218, 78, 0, true);
    snd(109, 0.16, 0.086, 48);
  }
  cam.position.set(
    x,
    (stage < 2 ? 2.278 : 1.663) +
      Math.sin(step) * 0.036 +
      Math.sin(live * 1.69) * 0.008,
    z,
  );
  cam.rotation.set(pitch, yaw, 0, "YXZ");
  cam.updateMatrixWorld();
  U.beam.value = lightOn ? (stage < 2 ? 0.58 : 1) : 0;
  U.night.value = stage === 5 && !state.called ? 1 : loopHall() ? 0.76 : 0;
  if (hiss) {
    hiss.setTargetAtTime(
      stage < 2 ? 0.075 : z < -14 ? 0.037 : 0.162,
      ctx.currentTime,
      0.32,
    );
    hum.setTargetAtTime(
      stage < 2 ? 0.097 : z < -14 ? 0.014 : 0.035,
      ctx.currentTime,
      0.49,
    );
  }
  tapeMesh.visible = !state.tape;
  ring.material.opacity = stage === 2 ? 0.46 + 0.4 * Math.sin(live * 11) : 0.11;
  if (stage === 2 && live > ringAt) {
    let d = Math.hypot(x - 19, z - 3),
      pan = clamp(
        ((19 - x) * Math.cos(yaw) - (3 - z) * Math.sin(yaw)) / Math.max(1, d),
        -1,
        1,
      );
    for (let i = 0; i < 9; i++)
      snd(
        1020 + (i % 2) * 200,
        0.14,
        0.117 / (1 + d * 0.08),
        1000,
        i * 0.093,
        false,
        pan,
      );
    ringAt = live + 3.9;
  }
  if (stage === 3 && !state.passed && z < -20.6 && x < 15) {
    if (state.loops && (-Math.cos(yaw) > 0.67 || state.loops >= 3)) {
      state.passed = true;
      save();
      snd(500, 0.5, 0.136, 58, 0, true);
      say("脚步声消失了。104 的门开着。", 3.6);
    } else {
      state.loops = (state.loops || 0) + 1;
      slam();
      snd(1220, 1.13, 0.41, 80, 0, true);
      z = -16.34;
      x = 12;
      save();
      fade(() => {
        pop(
          "story",
          "第四教学楼　/　23:47",
          "又是同一盏灯",
          "你明明走过了三盏灯。眨眼间，脚下又是进门的那块碎砖。\n\n墙上多出一行湿漉漉的字。\n\n<strong>“它只认得你的脸。背对它，倒着走。”</strong>",
          [
            [
              "转身面向出口",
              () => {
                yaw = PI;
                pitch = 0;
                close();
                say(
                  isTouch
                    ? "向下拉摇杆，倒退穿过走廊。"
                    : "保持面向出口，按住 S 倒退穿过走廊。",
                  6,
                );
              },
            ],
          ],
        );
      });
      return;
    }
  }
  if (stage === 3 && z < -14 && z > -22 && x < 15 && !state.passed) {
    ghost.visible = true;
    ghost.position.set(12, 0, -29.25);
    ghost.rotation.y = 0;
    if (!spook) {
      spook = 1;
      slam();
      say("刚才有人站在柜子前面。", 3.5);
    }
  } else if (stage !== 5) ghost.visible = false;
  if (stage === 4 && spook === 1) {
    slam();
    spook = 2;
    snd(1870, 0.47, 0.14, 290, 0.21, true);
    say("走廊里传来铁柜被撞的声音。", 3);
  }
  if (stage === 5 && ghost.visible) chase(dt);
  else $("warning").textContent = "";
  nav();
}
if (location.search === "?qa")
  window.qa = {
    get info() {
      return {
        x,
        z,
        yaw,
        pitch,
        stage,
        code,
        mode,
        blocking,
        focus: focus(),
        target: target(),
        state,
        ends,
        ghost: ghost.position.toArray(),
        fail,
        stalk,
        tick,
      };
    },
    move: (a, b, r = 0, t = 0) => {
      if (!free(a, b)) throw Error("solid " + a + "," + b);
      x = a;
      z = b;
      yaw = r;
      pitch = t;
    },
    free,
    interact,
    advance: (n) => {
      for (let i = 0; i < n; i++) update(0.04);
      draw();
    },
  };
