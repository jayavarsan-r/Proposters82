/** crypto.randomUUID needs HTTPS, which a phone on the shop's Wi-Fi test address does not have. */
export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join('');
