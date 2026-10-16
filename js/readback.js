// Reading small render targets back to the CPU (wave heights under the hulls, sky probes, foam cover) without
// stalling the page. three's readRenderTargetPixelsAsync asks the driver for the readable format on every call
// (a synchronous round trip to the GPU process in Chromium), makes and deletes a buffer each time and polls
// its fence with 4 ms timers. Here each target keeps one pixel-pack buffer; the fence is checked once a frame
// from the render loop (pollReadbacks), which never blocks.
const pending = new Set(), slots = new WeakMap();

export function readAsync(renderer, rt, width, height, buffer) {
  const gl = renderer.getContext(), prev = renderer.getRenderTarget();
  let slot = slots.get(rt);
  if (!slot || slot.bytes !== buffer.byteLength) {
    if (slot) gl.deleteBuffer(slot.pbo);
    slot = { pbo: gl.createBuffer(), bytes: buffer.byteLength }; slots.set(rt, slot);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, slot.pbo);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, buffer.byteLength, gl.STREAM_READ);
  }
  renderer.setRenderTarget(rt);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, slot.pbo);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, 0);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  renderer.setRenderTarget(prev);
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  return new Promise((resolve, reject) => pending.add({ gl, sync, slot, buffer, resolve, reject, frames: 0 }));
}

export function pollReadbacks() {
  for (const r of pending) {
    const { gl } = r;
    const status = gl.getSyncParameter(r.sync, gl.SYNC_STATUS);
    if (status !== gl.SIGNALED && ++r.frames < 120) continue;
    pending.delete(r);
    gl.deleteSync(r.sync);
    if (status !== gl.SIGNALED) { r.reject(new Error('readback timed out')); continue; }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.slot.pbo);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, r.buffer);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    r.resolve(r.buffer);
  }
}
