export async function onRequest({ request }) {
  const original = new URL(request.url);

  const destino = new URL(
    original.pathname + original.search,
    "https://figurinhas-com-audio.onrender.com"
  );

  const headers = new Headers(request.headers);
  headers.delete("host");

  headers.set("x-forwarded-host", original.host);
  headers.set("x-forwarded-proto", "https");

  const opcoes = {
    method: request.method,
    headers,
    redirect: "manual"
  };

  if (request.method !== "GET" && request.method !== "HEAD") {
    opcoes.body = request.body;
  }

  return fetch(new Request(destino, opcoes));
}
