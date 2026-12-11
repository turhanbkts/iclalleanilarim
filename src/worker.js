const JSON_HEADERS = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const ID_PATTERN = /^[0-9]+-[0-9a-f-]{36}$/;

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

const SONG_PATTERN = /^(yt:[A-Za-z0-9_-]{11}|sp:[A-Za-z0-9]{22})$/;

async function readJson(request) {
  try {
    return await request.json();
  } catch (e) {
    return null;
  }
}

// ---------- /api/memories ----------
async function handleMemories(request, env) {
  if (request.method === "GET") {
    const raw = await env.MEMORIES.get("index");
    return new Response(raw || "[]", { headers: JSON_HEADERS });
  }

  if (request.method === "POST") {
    const body = await readJson(request);
    if (!body) return reply({ error: "Geçersiz istek." }, 400);

    const name = String(body.name || "").trim();
    const text = String(body.text || "").trim();
    const photoId = String(body.photoId || "");

    if (!name || !text) return reply({ error: "Ad ve anı boş olamaz." }, 400);
    if (photoId && !ID_PATTERN.test(photoId)) return reply({ error: "Geçersiz fotoğraf." }, 400);

    const song = String(body.song || "");
    if (song && !SONG_PATTERN.test(song)) return reply({ error: "Geçersiz şarkı." }, 400);

    const createdAt = Date.now();
    const id = createdAt + "-" + crypto.randomUUID();

    const index = JSON.parse((await env.MEMORIES.get("index")) || "[]");
    index.unshift({ id, name, text, photoId, song, createdAt });
    await env.MEMORIES.put("index", JSON.stringify(index));

    return reply({ ok: true, id });
  }

  return new Response("Method not allowed", { status: 405 });
}

// ---------- /api/photo ----------
async function handlePhoto(request, env) {
  if (request.method === "GET") {
    const id = new URL(request.url).searchParams.get("id") || "";
    if (!ID_PATTERN.test(id)) return new Response("Geçersiz", { status: 400 });

    const stream = await env.MEMORIES.get("photo:" + id, "stream");
    if (!stream) return new Response("Bulunamadı", { status: 404 });

    return new Response(stream, {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff"
      }
    });
  }

  if (request.method === "PUT") {
    if (request.headers.get("Content-Type") !== "image/jpeg") {
      return reply({ error: "Sadece JPEG fotoğraf kabul edilir." }, 400);
    }
    const data = await request.arrayBuffer();
    if (data.byteLength === 0 || data.byteLength > 6000000) {
      return reply({ error: "Fotoğraf boyutu uygun değil." }, 400);
    }
    const photoId = Date.now() + "-" + crypto.randomUUID();
    await env.MEMORIES.put("photo:" + photoId, data);
    return reply({ photoId });
  }

  return new Response("Method not allowed", { status: 405 });
}

// ---------- /api/comments ----------
async function handleComments(request, env) {
  if (request.method === "GET") {
    const memoryId = new URL(request.url).searchParams.get("memoryId") || "";
    if (!ID_PATTERN.test(memoryId)) return reply({ error: "Geçersiz anı." }, 400);

    const raw = await env.MEMORIES.get("comments:" + memoryId);
    return new Response(raw || "[]", { headers: JSON_HEADERS });
  }

  if (request.method === "POST") {
    const body = await readJson(request);
    if (!body) return reply({ error: "Geçersiz istek." }, 400);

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

  return new Response("Method not allowed", { status: 405 });
}

// ---------- Yönlendirme ----------
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/memories") return handleMemories(request, env);
    if (pathname === "/api/photo") return handlePhoto(request, env);
    if (pathname === "/api/comments") return handleComments(request, env);
    return env.ASSETS.fetch(request);
  }
};
