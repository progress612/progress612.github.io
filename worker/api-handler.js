const ALLOWED_ORIGINS = new Set([
  "https://progress612.github.io",
  "https://progress-website.pages.dev",
  "https://gtedu.progress612.workers.dev",
]);

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.progress-website\.pages\.dev$/i.test(origin)) return true;
  return false;
}

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-GB-Client-Id",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  } else {
    headers["Access-Control-Allow-Origin"] = "https://progress-website.pages.dev";
  }
  return headers;
}

function jsonResponse(request, data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(request),
    },
  });
}

function toHex(buf) {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

function randomHex(byteLen = 16) {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return toHex(digest);
}

async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: fromHex(saltHex),
      iterations: 100000,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );
  return toHex(derived);
}

async function getAuthUser(request, env) {
  const auth = request.headers.get("Authorization") || "";
  const match = auth.match(/^Bearer\s+([a-f0-9]{32,128})$/i);
  if (!match) return null;
  const tokenHash = await sha256Hex(match[1]);
  const row = await env.DB.prepare(
    `SELECT u.id, u.username, u.role
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND datetime(s.expires_at) > datetime('now')
     LIMIT 1`
  )
    .bind(tokenHash)
    .first();
  return row || null;
}

async function createSession(env, userId) {
  const token = randomHex(32);
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");
  await env.DB.prepare(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)`
  )
    .bind(tokenHash, userId, expiresAt)
    .run();
  return token;
}

function getLikerKey(request, authUser) {
  if (authUser && authUser.id) {
    return `u:${authUser.id}`;
  }
  const cid = String(request.headers.get("X-GB-Client-Id") || "").trim();
  if (/^[a-zA-Z0-9_-]{8,64}$/.test(cid)) {
    return `g:${cid}`;
  }
  return "";
}

async function parseJsonBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export async function handleApiRequest(request, env) {
  const url = new URL(request.url);
  const { pathname } = url;

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }

  try {
    if (pathname === "/api/health" && request.method === "GET") {
      return jsonResponse(request, { ok: true, service: "gtedu-guestbook" });
    }

    if (pathname === "/api/auth/register" && request.method === "POST") {
      const body = await parseJsonBody(request);
      const username = String(body?.username || "").trim();
      const password = String(body?.password || "");

      if (username.length < 2 || username.length > 20) {
        return jsonResponse(request, { error: "用户名长度需为 2～20 个字符" }, 400);
      }
      if (/[\r\n\t<>]/.test(username)) {
        return jsonResponse(request, { error: "用户名包含不支持的字符" }, 400);
      }
      if (password.length < 6 || password.length > 64) {
        return jsonResponse(request, { error: "密码长度需为 6～64 个字符" }, 400);
      }

      const usernameLower = username.toLowerCase();
      const existing = await env.DB.prepare(
        `SELECT id FROM users WHERE username_lower = ? LIMIT 1`
      )
        .bind(usernameLower)
        .first();
      if (existing) {
        return jsonResponse(request, { error: "该用户名已被注册，请换一个昵称" }, 409);
      }

      const salt = randomHex(16);
      const passwordHash = await hashPassword(password, salt);
      const res = await env.DB.prepare(
        `INSERT INTO users (username, username_lower, password_hash, salt) VALUES (?, ?, ?, ?)`
      )
        .bind(username, usernameLower, passwordHash, salt)
        .run();

      const userId = res.meta?.last_row_id;
      const token = await createSession(env, userId);
      return jsonResponse(
        request,
        { token, user: { id: userId, username, role: "user" } },
        201
      );
    }

    if (pathname === "/api/auth/login" && request.method === "POST") {
      const body = await parseJsonBody(request);
      const username = String(body?.username || "").trim();
      const password = String(body?.password || "");
      if (!username || !password) {
        return jsonResponse(request, { error: "请输入用户名和密码" }, 400);
      }

      const user = await env.DB.prepare(
        `SELECT id, username, password_hash, salt, role FROM users WHERE username_lower = ? LIMIT 1`
      )
        .bind(username.toLowerCase())
        .first();
      if (!user) {
        return jsonResponse(request, { error: "用户名或密码错误" }, 401);
      }

      const checkHash = await hashPassword(password, user.salt);
      if (checkHash !== user.password_hash) {
        return jsonResponse(request, { error: "用户名或密码错误" }, 401);
      }

      const token = await createSession(env, user.id);
      return jsonResponse(request, {
        token,
        user: { id: user.id, username: user.username, role: user.role },
      });
    }

    if (pathname === "/api/auth/logout" && request.method === "POST") {
      const auth = request.headers.get("Authorization") || "";
      const match = auth.match(/^Bearer\s+([a-f0-9]{32,128})$/i);
      if (match) {
        const tokenHash = await sha256Hex(match[1]);
        await env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`)
          .bind(tokenHash)
          .run();
      }
      return jsonResponse(request, { ok: true });
    }

    if (pathname === "/api/auth/me" && request.method === "GET") {
      const user = await getAuthUser(request, env);
      if (!user) {
        return jsonResponse(request, { user: null }, 401);
      }
      return jsonResponse(request, { user });
    }

    if (pathname === "/api/messages" && request.method === "GET") {
      let authUser = null;
      try {
        authUser = await getAuthUser(request, env);
      } catch {
        authUser = null;
      }
      const likerKey = getLikerKey(request, authUser);

      const { results } = await env.DB.prepare(
        `SELECT id, user_id, author_name, category, content, is_pinned, created_at
         FROM messages
         ORDER BY is_pinned DESC, id DESC
         LIMIT 100`
      ).all();
      const messages = results || [];
      if (!messages.length) {
        return jsonResponse(request, { messages: [] });
      }

      const msgIds = messages.map((m) => Number(m.id)).filter((n) => Number.isFinite(n));
      const placeholders = msgIds.map(() => "?").join(",");
      const repliesRes = await env.DB.prepare(
        `SELECT id, message_id, user_id, author_name, reply_to_author, content, created_at
         FROM message_replies
         WHERE message_id IN (${placeholders})
         ORDER BY id ASC`
      )
        .bind(...msgIds)
        .all();

      const likeCountsRes = await env.DB.prepare(
        `SELECT target_type, target_id, COUNT(*) AS cnt
         FROM message_likes
         GROUP BY target_type, target_id`
      ).all();

      const likeCountMap = new Map();
      for (const row of likeCountsRes.results || []) {
        likeCountMap.set(`${row.target_type}:${row.target_id}`, Number(row.cnt || 0));
      }

      const likedSet = new Set();
      if (likerKey) {
        const myLikesRes = await env.DB.prepare(
          `SELECT target_type, target_id FROM message_likes WHERE liker_key = ?`
        )
          .bind(likerKey)
          .all();
        for (const row of myLikesRes.results || []) {
          likedSet.add(`${row.target_type}:${row.target_id}`);
        }
      }

      const repliesByMsg = new Map();
      for (const r of repliesRes.results || []) {
        const rKey = `reply:${r.id}`;
        const replyObj = {
          ...r,
          like_count: likeCountMap.get(rKey) || 0,
          liked_by_me: likedSet.has(rKey),
        };
        const mid = Number(r.message_id);
        if (!repliesByMsg.has(mid)) repliesByMsg.set(mid, []);
        repliesByMsg.get(mid).push(replyObj);
      }

      const enriched = messages.map((m) => {
        const mKey = `message:${m.id}`;
        const replies = repliesByMsg.get(Number(m.id)) || [];
        return {
          ...m,
          like_count: likeCountMap.get(mKey) || 0,
          liked_by_me: likedSet.has(mKey),
          reply_count: replies.length,
          replies,
        };
      });

      return jsonResponse(request, { messages: enriched });
    }

    if (pathname === "/api/messages" && request.method === "POST") {
      const user = await getAuthUser(request, env);
      if (!user) {
        return jsonResponse(request, { error: "请先注册或登录后再发表留言" }, 401);
      }

      const body = await parseJsonBody(request);
      const categoryRaw = String(body?.category || "鼓励留言").trim();
      const category = categoryRaw === "功能建议" ? "功能建议" : "鼓励留言";
      const content = String(body?.content || "").trim();

      if (content.length < 2 || content.length > 500) {
        return jsonResponse(request, { error: "留言内容需为 2～500 个字符" }, 400);
      }

      const res = await env.DB.prepare(
        `INSERT INTO messages (user_id, author_name, category, content, is_pinned, created_at)
         VALUES (?, ?, ?, ?, 0, datetime('now', '+8 hours'))`
      )
        .bind(user.id, user.username, category, content)
        .run();

      const created = await env.DB.prepare(
        `SELECT id, user_id, author_name, category, content, is_pinned, created_at
         FROM messages WHERE id = ?`
      )
        .bind(res.meta?.last_row_id)
        .first();
      return jsonResponse(
        request,
        {
          message: {
            ...created,
            like_count: 0,
            liked_by_me: false,
            reply_count: 0,
            replies: [],
          },
        },
        201
      );
    }

    const delMatch = pathname.match(/^\/api\/messages\/(\d+)$/);
    if (delMatch && request.method === "DELETE") {
      const user = await getAuthUser(request, env);
      if (!user) {
        return jsonResponse(request, { error: "请先登录" }, 401);
      }
      const msgId = Number(delMatch[1]);
      const msg = await env.DB.prepare(
        `SELECT id, user_id, is_pinned FROM messages WHERE id = ?`
      )
        .bind(msgId)
        .first();
      if (!msg) {
        return jsonResponse(request, { error: "留言不存在" }, 404);
      }
      if (msg.is_pinned) {
        return jsonResponse(request, { error: "置顶寄语不可删除" }, 403);
      }
      if (msg.user_id !== user.id && user.role !== "admin") {
        return jsonResponse(request, { error: "只能删除自己发表的留言" }, 403);
      }
      await env.DB.prepare(
        `DELETE FROM message_likes
         WHERE target_type = 'reply'
           AND target_id IN (SELECT id FROM message_replies WHERE message_id = ?)`
      )
        .bind(msgId)
        .run();
      await env.DB.prepare(`DELETE FROM message_replies WHERE message_id = ?`)
        .bind(msgId)
        .run();
      await env.DB.prepare(
        `DELETE FROM message_likes WHERE target_type = 'message' AND target_id = ?`
      )
        .bind(msgId)
        .run();
      await env.DB.prepare(`DELETE FROM messages WHERE id = ?`).bind(msgId).run();
      return jsonResponse(request, { ok: true });
    }

    const replyPostMatch = pathname.match(/^\/api\/messages\/(\d+)\/replies$/);
    if (replyPostMatch && request.method === "POST") {
      const user = await getAuthUser(request, env);
      if (!user) {
        return jsonResponse(request, { error: "请先注册或登录后再回复" }, 401);
      }
      const msgId = Number(replyPostMatch[1]);
      const msg = await env.DB.prepare(`SELECT id FROM messages WHERE id = ?`)
        .bind(msgId)
        .first();
      if (!msg) {
        return jsonResponse(request, { error: "原留言不存在" }, 404);
      }

      const body = await parseJsonBody(request);
      const content = String(body?.content || "").trim();
      if (content.length < 1 || content.length > 300) {
        return jsonResponse(request, { error: "回复内容需为 1～300 个字符" }, 400);
      }
      let replyTo = String(body?.reply_to_author || "")
        .replace(/[\r\n\t<>]/g, "")
        .trim()
        .slice(0, 30);
      if (!replyTo) replyTo = null;

      const res = await env.DB.prepare(
        `INSERT INTO message_replies (message_id, user_id, author_name, reply_to_author, content, created_at)
         VALUES (?, ?, ?, ?, ?, datetime('now', '+8 hours'))`
      )
        .bind(msgId, user.id, user.username, replyTo, content)
        .run();

      const created = await env.DB.prepare(
        `SELECT id, message_id, user_id, author_name, reply_to_author, content, created_at
         FROM message_replies WHERE id = ?`
      )
        .bind(res.meta?.last_row_id)
        .first();
      return jsonResponse(
        request,
        { reply: { ...created, like_count: 0, liked_by_me: false } },
        201
      );
    }

    const replyDelMatch = pathname.match(/^\/api\/replies\/(\d+)$/);
    if (replyDelMatch && request.method === "DELETE") {
      const user = await getAuthUser(request, env);
      if (!user) {
        return jsonResponse(request, { error: "请先登录" }, 401);
      }
      const replyId = Number(replyDelMatch[1]);
      const reply = await env.DB.prepare(
        `SELECT id, user_id FROM message_replies WHERE id = ?`
      )
        .bind(replyId)
        .first();
      if (!reply) {
        return jsonResponse(request, { error: "回复不存在" }, 404);
      }
      if (reply.user_id !== user.id && user.role !== "admin") {
        return jsonResponse(request, { error: "只能删除自己发表的回复" }, 403);
      }
      await env.DB.prepare(
        `DELETE FROM message_likes WHERE target_type = 'reply' AND target_id = ?`
      )
        .bind(replyId)
        .run();
      await env.DB.prepare(`DELETE FROM message_replies WHERE id = ?`).bind(replyId).run();
      return jsonResponse(request, { ok: true });
    }

    const likeMatch = pathname.match(/^\/api\/(messages|replies)\/(\d+)\/like$/);
    if (likeMatch && request.method === "POST") {
      let authUser = null;
      try {
        authUser = await getAuthUser(request, env);
      } catch {
        authUser = null;
      }
      const likerKey = getLikerKey(request, authUser);
      if (!likerKey) {
        return jsonResponse(request, { error: "缺少客户端标识，请刷新页面重试" }, 400);
      }
      const targetType = likeMatch[1] === "replies" ? "reply" : "message";
      const targetId = Number(likeMatch[2]);

      const table = targetType === "reply" ? "message_replies" : "messages";
      const targetRow = await env.DB.prepare(`SELECT id FROM ${table} WHERE id = ?`)
        .bind(targetId)
        .first();
      if (!targetRow) {
        return jsonResponse(request, { error: "目标不存在" }, 404);
      }

      const existing = await env.DB.prepare(
        `SELECT id FROM message_likes WHERE target_type = ? AND target_id = ? AND liker_key = ? LIMIT 1`
      )
        .bind(targetType, targetId, likerKey)
        .first();

      let liked = false;
      if (existing) {
        await env.DB.prepare(`DELETE FROM message_likes WHERE id = ?`)
          .bind(existing.id)
          .run();
        liked = false;
      } else {
        await env.DB.prepare(
          `INSERT OR IGNORE INTO message_likes (target_type, target_id, liker_key) VALUES (?, ?, ?)`
        )
          .bind(targetType, targetId, likerKey)
          .run();
        liked = true;
      }

      const cntRow = await env.DB.prepare(
        `SELECT COUNT(*) AS cnt FROM message_likes WHERE target_type = ? AND target_id = ?`
      )
        .bind(targetType, targetId)
        .first();
      return jsonResponse(request, {
        liked,
        like_count: Number(cntRow?.cnt || 0),
      });
    }

    return jsonResponse(request, { error: "Not found" }, 404);
  } catch (err) {
    return jsonResponse(request, { error: "Internal Server Error" }, 500);
  }
}

function guessContentType(key) {
  const lower = key.toLowerCase();
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".json")) return "application/json; charset=utf-8";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  return "application/octet-stream";
}

export async function handleR2Request(request, env, rawKey, ctx) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  let key = "";
  try {
    key = decodeURIComponent(String(rawKey || "")).replace(/^\/+/, "");
  } catch {
    return new Response("Bad Request", { status: 400 });
  }

  if (!key || key.includes("..") || key.includes("\\")) {
    return new Response("Bad Request", { status: 400 });
  }

  if (!env.EXAM_ASSETS) {
    return new Response("R2 bucket not configured", { status: 503 });
  }

  let cache = null;
  let cacheKey = null;
  if (request.method === "GET") {
    try {
      cache = caches.default;
      const reqUrl = new URL(request.url);
      cacheKey = new Request(reqUrl.toString(), { method: "GET" });
      const cached = await cache.match(cacheKey);
      if (cached) return cached;
    } catch {
      cache = null;
      cacheKey = null;
    }
  }

  const obj =
    request.method === "HEAD"
      ? await env.EXAM_ASSETS.head(key)
      : await env.EXAM_ASSETS.get(key);

  if (!obj) {
    return new Response("Not Found", {
      status: 404,
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  }

  const ifNoneMatch = request.headers.get("If-None-Match");
  if (ifNoneMatch && obj.httpEtag && ifNoneMatch === obj.httpEtag) {
    return new Response(null, {
      status: 304,
      headers: {
        ETag: obj.httpEtag,
        "Cache-Control": "public, max-age=31536000, immutable",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }

  const headers = new Headers();
  if (typeof obj.writeHttpMetadata === "function") {
    obj.writeHttpMetadata(headers);
  }
  if (!headers.get("Content-Type")) {
    headers.set("Content-Type", obj.httpMetadata?.contentType || guessContentType(key));
  }
  if (obj.httpEtag) {
    headers.set("ETag", obj.httpEtag);
  }
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  headers.set("Access-Control-Allow-Origin", "*");

  const response = new Response(request.method === "HEAD" ? null : obj.body, {
    status: 200,
    headers,
  });

  if (request.method === "GET" && cache && cacheKey) {
    try {
      const putPromise = cache.put(cacheKey, response.clone());
      if (ctx && typeof ctx.waitUntil === "function") {
        ctx.waitUntil(putPromise);
      } else {
        await putPromise;
      }
    } catch {
      // ignore cache put errors
    }
  }

  return response;
}
