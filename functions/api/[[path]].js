export async function onRequest(context) {
  const url = new URL(context.request.url);

  const destino = new URL(
    url.pathname + url.search,
    "https://figurinhas-com-audio.onrender.com"
  );

  const requisicao = new Request(destino, context.request);

  return fetch(requisicao);
}
