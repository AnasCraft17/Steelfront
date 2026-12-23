// Cheap atmosphere for every preset, low end included: no extra render pass, only a few ALU ops per pixel in
// shader code every material already runs.
//  - height fog: the distance fog is joined by a layer that is thick in valleys and thin on hills, integrated
//    along the view ray (analytic exponential), so the horizon hazes and low ground fills with mist
//  - sun in-scattering: fog looking towards the sun takes the sun's warm colour, away from it stays sky-blue
//  - colour grade (only when post-processing is off): ACES, then a gentle contrast curve, a touch more
//    saturation and split toning (cool shadows, warm highlights)
// Uniform values are plain {x, y, z} objects shared by reference into every material's uniforms (cloneUniforms
// copies plain objects by reference), so updating them once updates the whole scene.
import * as THREE from 'three';

export const ATM = {
  sunDir: { x: 0, y: 1, z: 0 },
  sunCol: { x: 1, y: 0.8, z: 0.6 },   // in-scatter colour (linear)
  height: { x: 0.0, y: 0.02, z: 0 },  // density at base, falloff per metre, base height
};

let installed = false;
export function installAtmosphere() {
  if (installed) return; installed = true;
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying float vFogDepth;\n\tvarying vec3 vFogWorld;\n#endif';
  // world position from the view-space position (viewMatrix is rigid: inverse = transpose of its rotation)
  C.fog_vertex = '#ifdef USE_FOG\n\tvFogDepth = - mvPosition.z;\n\tvFogWorld = ( mvPosition.xyz - viewMatrix[ 3 ].xyz ) * mat3( viewMatrix );\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	varying vec3 vFogWorld;
	uniform vec3 atmSunDir;
	uniform vec3 atmSunCol;
	uniform vec3 atmHeight;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`;
  C.fog_fragment = `#ifdef USE_FOG
	vec3 fogRay = vFogWorld - cameraPosition;
	float fogDist = max( length( fogRay ), 1e-3 );
	vec3 fogDir = fogRay / fogDist;
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * fogDist * fogDist );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	if ( atmHeight.x > 0.0 ) {
		// integral of atmHeight.x * exp( -b * ( y - base ) ) along the ray from the camera
		float b = atmHeight.y, k = fogDir.y * fogDist * b;
		float od = atmHeight.x * exp( - b * ( cameraPosition.y - atmHeight.z ) ) * fogDist * ( abs( k ) > 1e-3 ? ( 1.0 - exp( - k ) ) / k : 1.0 - 0.5 * k );
		fogFactor = 1.0 - ( 1.0 - fogFactor ) * exp( - od );
	}
	float sunAmt = pow( max( dot( fogDir, atmSunDir ), 0.0 ), 6.0 );
	vec3 fogCol = mix( fogColor, atmSunCol, sunAmt * 0.75 );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogCol, fogFactor );
#endif`;
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
	vec3 c = ACESFilmicToneMapping( color );
	float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
	c = max( mix( vec3( l ), c, 1.1 ), 0.0 );
	// contrast S-curve in a perceptual (square-root) space, pivot near mid grey
	vec3 g = sqrt( c );
	g = mix( g, g * g * ( 3.0 - 2.0 * g ), 0.35 );
	c = g * g;
	// split toning: cool shadows, warm highlights
	float lg = sqrt( l );
	c *= mix( vec3( 0.96, 0.99, 1.06 ), vec3( 1.04, 1.01, 0.95 ), smoothstep( 0.15, 0.85, lg ) );
	return saturate( c );
}`);
  // the uniforms every built-in material with fog gets (each material clones these; the values stay shared)
  for (const k of Object.keys(THREE.ShaderLib)) {
    const u = THREE.ShaderLib[k].uniforms; if (!u || !u.fogColor) continue;
    u.atmSunDir = { value: ATM.sunDir }; u.atmSunCol = { value: ATM.sunCol }; u.atmHeight = { value: ATM.height };
  }
}

// called whenever the time of day, weather or view distance changes
export function setAtmosphere({ sunDir, night, dayK, weather, view }) {
  ATM.sunDir.x = sunDir.x; ATM.sunDir.y = sunDir.y; ATM.sunDir.z = sunDir.z;
  // in-scatter: warm, strongest with a low sun; none at night
  const low = 1 - Math.min(1, Math.max(0, sunDir.y) / 0.5), k = night ? 0 : 0.6 + 0.4 * dayK;
  ATM.sunCol.x = (1.0) * k; ATM.sunCol.y = (0.78 - 0.18 * low) * k; ATM.sunCol.z = (0.55 - 0.25 * low) * k;
  // valley haze: thicker with fog, rain and at dawn / dusk, scaled to the view distance so far hills still fade
  const base = weather === 'fog' ? 0.012 : weather === 'rain' ? 0.006 : weather === 'overcast' ? 0.004 : 0.0015;
  ATM.height.x = night ? base * 0.6 : base * (1 + low * 0.8) * Math.min(1.4, 650 / Math.max(300, view || 650));
  ATM.height.y = 1 / 28; ATM.height.z = 0;
}
