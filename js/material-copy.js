// Material.copy JSON-serialises userData; ours contains live Texture uniforms.
// Keep those references instead of serialising images or losing Texture methods.
export function copyMaterial(source) {
  const data=source.userData;
  source.userData={};
  try { const copy=source.clone();copy.userData={...data};return copy; }
  finally { source.userData=data; }
}
