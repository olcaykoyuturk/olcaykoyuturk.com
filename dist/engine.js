export async function loadEngine() {
  const response = await fetch('/lab.wasm')
  if (!response.ok) throw Error('Lab module unavailable')
  const {
    instance: { exports: lab },
  } = await WebAssembly.instantiate(await response.arrayBuffer())
  lab.__wasm_call_ctors?.()
  return lab
}
