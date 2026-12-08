const PHOTO_ID_PATTERN = /^[0-9]+-[0-9a-f-]{36}$/;

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

// Tek bir fotoğrafı verir
export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!PHOTO_ID_PATTERN.test(id)) return new Response("Geçersiz", { status: 400 });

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

// Yeni fotoğrafı kaydeder
export async function onRequestPut({ request, env }) {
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
