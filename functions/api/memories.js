const JSON_HEADERS = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const PHOTO_ID_PATTERN = /^[0-9]+-[0-9a-f-]{36}$/;

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

// Anıların listesi (en yeni en başta)
export async function onRequestGet({ env }) {
  const raw = await env.MEMORIES.get("index");
  return new Response(raw || "[]", { headers: JSON_HEADERS });
}

// Yeni anı ekler
export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return reply({ error: "Geçersiz istek." }, 400);
  }

  const name = String(body.name || "").trim();
  const text = String(body.text || "").trim();
  const photoId = String(body.photoId || "");

  if (!name || !text) return reply({ error: "Ad ve anı boş olamaz." }, 400);
  if (photoId && !PHOTO_ID_PATTERN.test(photoId)) return reply({ error: "Geçersiz fotoğraf." }, 400);

  const createdAt = Date.now();
  const id = createdAt + "-" + crypto.randomUUID();

  const index = JSON.parse((await env.MEMORIES.get("index")) || "[]");
  index.unshift({ id, name, text, photoId, createdAt });
  await env.MEMORIES.put("index", JSON.stringify(index));

  return reply({ ok: true, id });
}
