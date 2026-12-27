// The sky dome, the far tree line / sea line, and the sea plane. Everything is a small shader: no image files.
import * as THREE from 'three';

const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+17.1;a*=.5;}return s;}`;

export const SKIES = {
  // picked from Alon's own field photos (blue) and from the same field in late light (brown)
  blue:   { top: '#1f5fc4', mid: '#5b9ae6', hor: '#cfe3f3', sun: '#fff2dc', si: 3.1, amb: 1.15, dir: [-4, 6.5, 4.5], cloud: .55, star: 0 },
  brown:  { top: '#2a60a8', mid: '#6d9fd0', hor: '#ffdcae', sun: '#ffcb90', si: 3.4, amb: 1.0, dir: [-6, 3.2, 3.5], cloud: .5, star: 0 },
  beach:  { top: '#1c6fce', mid: '#69b1ea', hor: '#e2f1f4', sun: '#fff0d6', si: 3.4, amb: 1.25, dir: [4.5, 6, 4], cloud: .45, star: 0 },
  sunset: { top: '#34418f', mid: '#e27f72', hor: '#ffc27a', sun: '#ff9d5c', si: 2.5, amb: .8, dir: [5, 2.0, -3], cloud: .75, star: .05 },
  night:  { top: '#050a22', mid: '#101c4a', hor: '#2c3a74', sun: '#8fa8e8', si: .55, amb: .42, dir: [-3, 6, 3], cloud: .04, star: 1 },
};
for (const k in SKIES) { const s = SKIES[k]; for (const c of ['top', 'mid', 'hor', 'sun']) s[c] = new THREE.Color(s[c]); s.dir = new THREE.Vector3(...s.dir).normalize(); }

export function mixSky(out, a, b, k) {
  for (const c of ['top', 'mid', 'hor', 'sun']) out[c].lerpColors(a[c], b[c], k);
  for (const c of ['si', 'amb', 'cloud', 'star']) out[c] = a[c] + (b[c] - a[c]) * k;
  out.dir.lerpVectors(a.dir, b.dir, k).normalize();
  return out;
}
export const newSky = () => mixSky({ top: new THREE.Color(), mid: new THREE.Color(), hor: new THREE.Color(), sun: new THREE.Color(), dir: new THREE.Vector3() }, SKIES.blue, SKIES.blue, 0);

export function makeSky() {
  const u = {
    top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3() }, cloud: { value: 0 }, star: { value: 0 }, sea: { value: 0 }, time: { value: 0 },
  };
  const m = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 vD;uniform vec3 top,mid,hor,sunCol,sunDir;uniform float cloud,star,sea,time;${NOISE}
    void main(){vec3 d=normalize(vD);float h=max(d.y,0.);
      vec3 c=mix(hor,mid,smoothstep(0.,.24,h));c=mix(c,top,smoothstep(.16,.78,h));
      float s=max(dot(d,sunDir),0.);c+=sunCol*(pow(s,220.)*.9+pow(s,9.)*.16)*(1.-star*.9);
      // small, separate fair-weather clouds, lit from the sun side
      vec2 q=d.xz/(d.y+.16)*1.15+vec2(time*.006,0.);
      float n=fbm(q*1.5+3.7),n2=fbm(q*1.5+3.7+sunDir.xz*.13);
      float cl=smoothstep(.60,.80,n)*smoothstep(.02,.14,h)*(1.-smoothstep(.75,.98,h))*cloud;
      vec3 cc=mix(mix(mid,vec3(1.),.55),mix(vec3(1.),sunCol,.35),clamp(.55+(n-n2)*4.,0.,1.));
      c=mix(c,cc,clamp(cl*1.5,0.,.95)*(1.-star*.8));
      if(star>.01){vec2 g=vec2(atan(d.z,d.x)*38.,asin(clamp(d.y,-1.,1.))*38.);vec2 id=floor(g);vec2 f=fract(g)-.5;float r=hash(id);
        vec2 o=vec2(hash(id+7.),hash(id+13.))*.7-.35;float b=smoothstep(.09,.0,length(f-o))*step(.72,r);
        float tw=.7+.3*sin(time*(1.+r*3.)+r*40.);c+=vec3(.86,.92,1.)*b*tw*star*(r-.6)*2.6*smoothstep(.0,.2,h);
        float mw=fbm(d.xz*3.2+d.y*2.)*smoothstep(.55,.0,abs(d.x*.6+d.z*.5-.1));c+=vec3(.16,.2,.42)*mw*mw*star*.6*smoothstep(.1,.5,h);}
      // the far line: trees over the field, water at the beach
      float az=atan(d.z,d.x);float th=.010+.075*pow(fbm(vec2(az*4.,1.)),2.4)+.010*abs(sin(az*38.+4.*noise(vec2(az*9.,3.))))*noise(vec2(az*21.,2.))+.007*noise(vec2(az*120.,5.));
      vec3 tree=mix(vec3(.028,.062,.016),hor*vec3(.30,.36,.26),.22)*(1.-star*.6);
      float isT=smoothstep(th+.0016,th-.0016,d.y)*(1.-sea);float lf=noise(vec2(az*190.,d.y*260.))*.6+noise(vec2(az*70.,d.y*90.))*.7;c=mix(c,tree*(.45+1.1*lf*smoothstep(0.,th,d.y+.012)),isT);if(sea<.5&&d.y<.004)c=mix(c,tree*.9,1.);
      if(sea>.5&&d.y<0.)c=hor;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  }));
  m.renderOrder = -10; m.frustumCulled = false;
  return { mesh: m, u };
}

export function makeSea() {
  const u = { deep: { value: new THREE.Color('#0d6a94') }, shallow: { value: new THREE.Color('#54c0c9') }, hor: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, time: { value: 0 }, lum: { value: 1 } };
  const g = new THREE.PlaneGeometry(200, 84, 1, 1).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, uniforms: u,
    vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vW;uniform vec3 deep,shallow,hor,sunCol,sunDir;uniform float time,lum;${NOISE}
    void main(){float shore=-4.9+.35*sin(vW.x*.32+.4)+.18*sin(vW.x*.9)+.42*sin(time*.55+vW.x*.11);
      float dist=shore-vW.z;if(dist<0.)discard;
      vec3 V=normalize(cameraPosition-vW);float far=length(cameraPosition-vW);
      vec2 p=vW.xz*vec2(.55,1.5);float k=1./(1.+far*.06);
      float e=.12;float h0=fbm(p+vec2(time*.12,time*.35)),hx=fbm(p+vec2(e,0.)+vec2(time*.12,time*.35)),hz=fbm(p+vec2(0.,e)+vec2(time*.12,time*.35));
      vec3 N=normalize(vec3((h0-hx)*2.6*k,1.,(h0-hz)*2.6*k));
      float fr=.04+.96*pow(1.-max(dot(N,V),0.),4.);
      vec3 c=mix(shallow,deep,smoothstep(0.,14.,dist+h0*3.))*lum;c=mix(c,hor*.92,clamp(fr,0.,.82));
      vec3 H=normalize(V+sunDir);c+=sunCol*pow(max(dot(N,H),0.),160.)*1.6*lum;
      // breaking lines and the foam edge
      float w=sin(dist*1.15-time*.8+fbm(vec2(vW.x*.28,dist*.3))*5.);float f=smoothstep(.93,1.,w)*smoothstep(9.,1.,dist)*smoothstep(.35,.6,noise(vec2(vW.x*1.1,dist*3.+time*.3)));
      f+=smoothstep(.32,.0,dist-.12*noise(vec2(vW.x*5.,time*.6)))*.95;
      c=mix(c,vec3(1.)*mix(.35,1.,lum),clamp(f,0.,.95));
      c=mix(c,hor,smoothstep(40.,85.,far));
      gl_FragColor=vec4(c,smoothstep(0.,.12,dist));
      #include <colorspace_fragment>
    }`,
  }));
  m.position.set(0, .012, -46);
  return { mesh: m, u };
}
