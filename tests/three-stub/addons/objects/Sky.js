import { Mesh, Vector3 } from 'three';
export class Sky extends Mesh { constructor() { super(null, { uniforms: { turbidity: { value: 0 }, rayleigh: { value: 0 }, mieCoefficient: { value: 0 }, mieDirectionalG: { value: 0 }, sunPosition: { value: new Vector3() } } }); } }
