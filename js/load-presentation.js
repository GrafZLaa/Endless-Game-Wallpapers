// The loading screen describes the same selected position as Environment.applyScenario/settings.
// Historical scenarios take precedence over stale custom coordinates from the free sandbox.
import { SCENARIOS } from './env.js';
import { REGIONS,regionFor } from './regions.js';
import { sceneVessel } from './vessels.js';

export function coordinates(latitude,longitude){
  const part=(value,pos,neg)=>{
    const total=Math.round(Math.abs(value)*60*100)/100,d=Math.floor(total/60),minutes=total-d*60;
    return `${d}°${minutes.toFixed(2).replace(/\.00$/,'').padStart(2,'0')}′ ${value<0?neg:pos}`;
  };
  return `${part(latitude,'с. ш.','ю. ш.')} · ${part(longitude,'в. д.','з. д.')}`;
}
export function loaderSubtitle(settings){
  const sc=SCENARIOS[settings.scenario],region=REGIONS[sc?.region??regionFor({...settings,vessel:sceneVessel(settings)})];
  const lat=sc?.latitude??(settings.customPosition?Number(settings.latitude):region.latitude);
  const lon=sc?.longitude??(settings.customPosition?Number(settings.longitude):region.longitude);
  const episode=sc?.name??`Свободное плавание · ${region.name}`;
  const moment=sc?.caption?.[0]??'';
  return [episode,`Координаты сцены: ${coordinates(lat,lon)}`,moment].filter(Boolean).join('\n');
}
