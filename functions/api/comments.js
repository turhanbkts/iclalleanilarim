const JSON_HEADERS = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const ID_PATTERN = /^[0-9]+-[0-9a-f-]{36}$/;

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

// Bir anının yorumları (en eski en başta)
export async function onRequestGet({ request, env }) {
  const memoryId = new URL(request.url).searchParams.get("memoryId") || "";
  if (!ID_PATTERN.test(memoryId)) return reply({ error: "Geçersiz anı." }, 400);

  const raw = await env.MEMORIES.get("comments:" + memoryId);
  return new Response(raw || "[]", { headers: JSON_HEADERS });
}

// Yeni yorum ekler
export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return reply({ error: "Geçersiz istek." }, 400);
  }

  const memoryId = String(body.memoryId || "");
  const name = String(body.name || "").trim();
  const text = String(body.text || "").trim();

  if (!ID_PATTERN.test(memoryId)) return reply({ error: "Geçersiz anı." }, 400);
  if (!name || !text) return reply({ error: "Ad ve yorum boş olamaz." }, 400);

  // Anı gerçekten var mı?
  const index = await env.MEMORIES.get("index");
  if (!index || !index.includes('"id":"' + memoryId + '"')) {
    return reply({ error: "Bu anı bulunamadı." }, 404);
  }

  const list = JSON.parse((await env.MEMORIES.get("comments:" + memoryId)) || "[]");
  list.push({ name, text, createdAt: Date.now() });
  await env.MEMORIES.put("comments:" + memoryId, JSON.stringify(list));

  return reply({ ok: true });
}
