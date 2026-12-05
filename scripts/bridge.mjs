import {LEGACY_ID} from './settings.mjs';
export const integration=()=>game.modules?.get(LEGACY_ID)?.active?game.modules?.get(LEGACY_ID).api?.automationBridge:null;
export const flatChecksEnabled=()=>integration()?.flatChecksEnabled?.()??false;
export const prepareTargetingFlat=(...args)=>integration()?.prepareTargetingFlat?.(...args)??null;
export const postTargetingFlat=(...args)=>integration()?.postTargetingFlat?.(...args);
export const senseDistance=(a,b)=>{try{const n=(a?.object??a)?.distanceTo?.(b?.object??b);return Number.isFinite(n)?n:null;}catch{return null;}};
export const mutualPerception=async(a,b)=>{const bridge=integration();if(bridge?.mutualPerception)return bridge.mutualPerception(a,b);return nativeSense(a,b)&&nativeSense(b,a);};
export const hearing=async(a,b)=>{const bridge=integration();if(bridge?.hearing)return bridge.hearing(a,b);return {reachable:!a.actor.hasCondition?.('deafened')&&nativeSense(a,b,'hearing')};};

/** Ask native detection modes for this observer only; never use global GM visibility. */
export function nativeSense(observer,target,onlyMode){const source=observer.object?.vision,object=target.object;if(!source||!object?.center)return false;
 const modes=globalThis.CONFIG?.Canvas?.detectionModes??{};for(const config of observer.detectionModes??[]){if(config.enabled===false||onlyMode&&config.id!==onlyMode)continue;const mode=modes[config.id];if(typeof mode?.testVisibility!=='function')continue;
 try{if(mode.testVisibility(source,config,{object,tests:[{point:{...object.center,elevation:target.elevation??0},los:new Map()}]}))return true;}catch{/* Missing native geometry is not assumed clear. */}}
 return false;
}
