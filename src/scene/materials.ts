import * as THREE from 'three';

/** Fine surface detail, worked out in the unposed body's own space so it sticks to the cloth and skin. */
export type Finish = 'skin' | 'pique' | 'twill' | 'leather' | 'rubber' | 'brushed' | 'plain' | 'hair';
const HEIGHT: Record<Finish, string> = {
  skin: 'return (vn(p*620.)*.6+vn(p*1500.)*.4)*.00016;',
  pique: 'float k=2600.; float w=sin((p.x+p.z)*k)*sin((p.y-p.z*.4)*k); return w*.00036*keep(p,k)+vn(p*46.)*.0016;',
  twill: 'float k=4200.; return sin((p.x+p.y*1.4+p.z)*k)*.00010*keep(p,k)+vn(p*vec3(52.,20.,52.))*.0012;',
  leather: 'return abs(vn(p*420.)-.5)*.00040+vn(p*95.)*.0004;',
  rubber: 'float k=2100.; return smoothstep(.1,.6,sin(p.x*k+p.y*k)*sin(p.y*k-p.z*k))*.00030*keep(p,k);',
  brushed: 'return vn(p*vec3(300.,4000.,300.))*.00001;',
  hair: 'return vn(p*vec3(1500.,240.,1500.))*.0011;',
  plain: 'return 0.;',
};
const PAINT: Partial<Record<Finish, string>> = {
  // button line: makes the chest direction readable from every camera
  pique: 'if(uLine>.5&&vBind.z>.02){ float e=fwidth(vBind.x)+.0004; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.013,.045,.147),1.-smoothstep(.0105-e,.0105+e,abs(vBind.x))); }',
};
export interface Uniforms { uLine: { value: number }; uSwell: { value: number } }

/** Physically based material with procedural bump and baked ambient occlusion. */
export function pbr(finish: Finish, p: THREE.MeshPhysicalMaterialParameters & { line?: boolean; baked?: boolean } = {}) {
  const { line, baked, ...rest } = p, m = new THREE.MeshPhysicalMaterial(rest), u: Uniforms = { uLine: { value: line ? 1 : 0 }, uSwell: { value: 0 } };
  m.userData.u = u; if (baked) m.defines = { ...m.defines, BAKED: '' };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind; uniform float uSwell;\n#ifdef BAKED\nattribute float ao; varying float vAo;\n#endif')
      .replace('#include <begin_vertex>', 'vec3 transformed = position + normal * uSwell; vBind = position;\n#ifdef BAKED\nvAo = ao;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vBind; uniform float uLine;
      #ifdef BAKED
      varying float vAo;
      #endif
      float hs(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float vn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
        return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float keep(vec3 p,float k){ return 1.-smoothstep(.5,1.6,length(fwidth(p))*k); }
      float high(vec3 p){ ${HEIGHT[finish]} }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${PAINT[finish] ?? ''}`)
      .replace('#include <normal_fragment_maps>', finish === 'plain' ? '#include <normal_fragment_maps>' : `#include <normal_fragment_maps>
      { float h=high(vBind); vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), a=cross(sy,normal), b=cross(normal,sx); float d=dot(sx,a)*(gl_FrontFacing?1.:-1.);
        normal=normalize(abs(d)*normal-sign(d)*(dFdx(h)*a+dFdy(h)*b)); }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n#ifdef BAKED\nreflectedLight.indirectDiffuse*=vAo; reflectedLight.indirectSpecular*=vAo*vAo; reflectedLight.directDiffuse*=mix(1.,vAo,.35);\n#endif');
  };
  m.customProgramCacheKey = () => finish + (baked ? 'b' : '');
  return m;
}
