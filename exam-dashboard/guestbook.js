(function () {
  "use strict";

  const FALLBACK_API_ORIGIN = "https://progress-website.pages.dev";
  const TOKEN_KEY = "gtedu_gb_token_v1";
  const CLIENT_ID_KEY = "gtedu_gb_client_v1";

  function getApiBase() {
    const host = window.location.hostname;
    if (
      host.endsWith(".pages.dev") ||
      host.endsWith(".workers.dev") ||
      host === "localhost" ||
      host === "127.0.0.1"
    ) {
      return "";
    }
    return FALLBACK_API_ORIGIN;
  }

  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function toast(msg, type = "info") {
    if (typeof window.__gteduToast === "function") {
      window.__gteduToast(msg, type);
      return;
    }
    console.log(`[Guestbook:${type}]`, msg);
  }

  const gbState = {
    user: null,
    authMode: "login",
    messages: [],
    replyTarget: null,
    loaded: false,
    loading: false,
  };

  function getClientId() {
    try {
      let cid = localStorage.getItem(CLIENT_ID_KEY) || "";
      if (!/^[a-zA-Z0-9_-]{8,64}$/.test(cid)) {
        const arr = new Uint8Array(12);
        if (window.crypto && window.crypto.getRandomValues) {
          window.crypto.getRandomValues(arr);
          cid = Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
        } else {
          cid = "gb_" + Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
        }
        localStorage.setItem(CLIENT_ID_KEY, cid);
      }
      return cid;
    } catch {
      return "gb_ephemeral_01";
    }
  }

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || "";
    } catch {
      return "";
    }
  }

  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore storage errors
    }
  }

  async function apiFetch(path, options = {}) {
    const base = getApiBase();
    const headers = { ...(options.headers || {}) };
    const token = getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const cid = getClientId();
    if (cid) headers["X-GB-Client-Id"] = cid;
    if (options.body && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    const resp = await fetch(`${base}${path}`, { ...options, headers });
    let data = {};
    try {
      data = await resp.json();
    } catch {
      data = {};
    }
    if (!resp.ok) {
      const err = new Error(data.error || `请求失败 (${resp.status})`);
      err.status = resp.status;
      throw err;
    }
    return data;
  }

  function renderAuthBox() {
    const box = document.getElementById("gb-auth-box");
    const form = document.getElementById("gb-post-form");
    if (!box || !form) return;

    if (gbState.user) {
      box.innerHTML = `
        <div class="gb-user-bar">
          <div>
            <span class="gb-user-badge">👤 ${escapeHtml(gbState.user.username)}</span>
            <span class="muted">已登录，可直接发表鼓励或建议</span>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="gb-logout-btn">退出登录</button>
        </div>`;
      form.classList.remove("hidden");
      document.getElementById("gb-logout-btn")?.addEventListener("click", async () => {
        try {
          await apiFetch("/api/auth/logout", { method: "POST" });
        } catch {
          // ignore
        }
        setToken("");
        gbState.user = null;
        gbState.replyTarget = null;
        renderAuthBox();
        loadGuestbookData();
        toast("已退出登录");
      });
      return;
    }

    form.classList.add("hidden");
    const isReg = gbState.authMode === "register";
    box.innerHTML = `
      <div class="gb-auth-tabs">
        <button type="button" class="gb-auth-tab ${!isReg ? "active" : ""}" data-auth-mode="login">登录发言</button>
        <button type="button" class="gb-auth-tab ${isReg ? "active" : ""}" data-auth-mode="register">注册新昵称（防重名）</button>
      </div>
      <form id="gb-auth-form" class="gb-auth-form">
        <input type="text" id="gb-username" class="gb-input" minlength="2" maxlength="20" required placeholder="昵称（2～20字符，全站唯一）" />
        <input type="password" id="gb-password" class="gb-input" minlength="6" maxlength="64" required placeholder="密码（至少6位）" />
        <button type="submit" class="btn btn-primary btn-sm">${isReg ? "注册并登录" : "登录"}</button>
      </form>`;

    box.querySelectorAll("[data-auth-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        gbState.authMode = btn.dataset.authMode;
        renderAuthBox();
      });
    });

    document.getElementById("gb-auth-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const username = document.getElementById("gb-username")?.value.trim() || "";
      const password = document.getElementById("gb-password")?.value || "";
      const endpoint = gbState.authMode === "register" ? "/api/auth/register" : "/api/auth/login";
      try {
        const res = await apiFetch(endpoint, {
          method: "POST",
          body: JSON.stringify({ username, password }),
        });
        setToken(res.token);
        gbState.user = res.user;
        renderAuthBox();
        loadGuestbookData();
        toast(gbState.authMode === "register" ? `欢迎加入，${res.user.username}！` : `欢迎回来，${res.user.username}！`, "success");
      } catch (err) {
        toast(err.message || "认证失败", "error");
      }
    });
  }

  function renderMessages() {
    const list = document.getElementById("gb-messages-list");
    if (!list) return;
    if (gbState.loading) {
      list.innerHTML = `<p class="muted">正在加载留言...</p>`;
      return;
    }
    if (!gbState.messages.length) {
      list.innerHTML = `<p class="muted">暂无留言，来写下第一条鼓励吧！</p>`;
      return;
    }

    list.innerHTML = gbState.messages
      .map((m) => {
        const pinned = Number(m.is_pinned) === 1;
        const canDelete = !pinned && gbState.user && Number(m.user_id) === Number(gbState.user.id);
        const catClass =
          m.category === "站长寄语"
            ? "gb-cat-pinned"
            : m.category === "功能建议"
              ? "gb-cat-suggest"
              : "gb-cat-encourage";
        const likeCount = Number(m.like_count || 0);
        const liked = Boolean(m.liked_by_me);
        const replies = Array.isArray(m.replies) ? m.replies : [];
        const replyCount = replies.length;
        const isReplyingHere = gbState.replyTarget && Number(gbState.replyTarget.messageId) === Number(m.id);

        const repliesHtml = replies.length
          ? `<div class="gb-replies-list">
              ${replies
                .map((r) => {
                  const rLiked = Boolean(r.liked_by_me);
                  const rLikeCnt = Number(r.like_count || 0);
                  const canDelReply = gbState.user && Number(r.user_id) === Number(gbState.user.id);
                  return `
                    <div class="gb-reply-item">
                      <div class="gb-reply-head">
                        <div class="gb-reply-meta">
                          <strong class="gb-reply-author">${escapeHtml(r.author_name)}</strong>
                          ${r.reply_to_author ? `<span class="gb-reply-to">回复 @${escapeHtml(r.reply_to_author)}</span>` : ""}
                        </div>
                        <span class="gb-time">${escapeHtml(String(r.created_at || "").slice(0, 19))}</span>
                      </div>
                      <p class="gb-reply-body">${escapeHtml(r.content)}</p>
                      <div class="gb-reply-actions">
                        <button type="button" class="gb-act-btn gb-act-btn-xs gb-like-btn ${rLiked ? "is-liked" : ""}" data-like-reply="${r.id}" data-parent-msg="${m.id}">
                          👍 ${rLiked ? "已赞" : "赞"}${rLikeCnt > 0 ? ` <span>${rLikeCnt}</span>` : ""}
                        </button>
                        <button type="button" class="gb-act-btn gb-act-btn-xs" data-reply-msg="${m.id}" data-reply-to="${escapeHtml(r.author_name)}">💬 回复</button>
                        ${canDelReply ? `<button type="button" class="gb-del-btn" data-del-reply="${r.id}" data-parent-msg="${m.id}">删除</button>` : ""}
                      </div>
                    </div>`;
                })
                .join("")}
            </div>`
          : "";

        const replyFormHtml = isReplyingHere
          ? `<form class="gb-reply-form" data-reply-form="${m.id}">
              <div class="gb-reply-form-head">
                <span>回复 <strong>@${escapeHtml(gbState.replyTarget.replyToAuthor || m.author_name)}</strong></span>
                <span class="gb-char-count" data-reply-count="${m.id}">0 / 300</span>
              </div>
              <textarea class="gb-textarea gb-reply-textarea" rows="2" maxlength="300" required placeholder="写下你的回复..."></textarea>
              <div class="gb-reply-form-actions">
                <button type="button" class="btn btn-ghost btn-sm" data-cancel-reply>取消</button>
                <button type="submit" class="btn btn-primary btn-sm">发送回复</button>
              </div>
            </form>`
          : "";

        return `
          <article class="gb-msg-card ${pinned ? "is-pinned" : ""}">
            <div class="gb-msg-head">
              <div class="gb-msg-meta">
                ${pinned ? '<span class="gb-pin-tag">📌 置顶寄语</span>' : ""}
                <strong class="gb-author">${escapeHtml(m.author_name)}</strong>
                <span class="gb-cat ${catClass}">${escapeHtml(m.category)}</span>
              </div>
              <div class="gb-msg-right">
                <span class="gb-time">${escapeHtml(String(m.created_at || "").slice(0, 19))}</span>
                ${canDelete ? `<button type="button" class="gb-del-btn" data-del-msg="${m.id}" title="删除我的留言">删除</button>` : ""}
              </div>
            </div>
            <p class="gb-msg-body">${escapeHtml(m.content)}</p>
            <div class="gb-msg-actions">
              <button type="button" class="gb-act-btn gb-like-btn ${liked ? "is-liked" : ""}" data-like-msg="${m.id}">
                👍 ${liked ? "已赞" : "点赞"}${likeCount > 0 ? ` <span>${likeCount}</span>` : ""}
              </button>
              <button type="button" class="gb-act-btn" data-reply-msg="${m.id}" data-reply-to="${escapeHtml(m.author_name)}">
                💬 回复${replyCount > 0 ? ` <span>${replyCount}</span>` : ""}
              </button>
            </div>
            ${replyFormHtml}
            ${repliesHtml}
          </article>`;
      })
      .join("");

    list.querySelectorAll("[data-del-msg]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.delMsg;
        try {
          await apiFetch(`/api/messages/${id}`, { method: "DELETE" });
          gbState.messages = gbState.messages.filter((x) => String(x.id) !== String(id));
          renderMessages();
          toast("留言已删除");
        } catch (err) {
          toast(err.message || "删除失败", "error");
        }
      });
    });

    list.querySelectorAll("[data-like-msg]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.dataset.likeMsg);
        btn.disabled = true;
        try {
          const res = await apiFetch(`/api/messages/${id}/like`, { method: "POST" });
          const target = gbState.messages.find((x) => Number(x.id) === id);
          if (target) {
            target.liked_by_me = Boolean(res.liked);
            target.like_count = Number(res.like_count || 0);
          }
          renderMessages();
        } catch (err) {
          toast(err.message || "点赞失败", "error");
        } finally {
          btn.disabled = false;
        }
      });
    });

    list.querySelectorAll("[data-like-reply]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const rid = Number(btn.dataset.likeReply);
        const mid = Number(btn.dataset.parentMsg);
        btn.disabled = true;
        try {
          const res = await apiFetch(`/api/replies/${rid}/like`, { method: "POST" });
          const msg = gbState.messages.find((x) => Number(x.id) === mid);
          const reply = msg?.replies?.find((r) => Number(r.id) === rid);
          if (reply) {
            reply.liked_by_me = Boolean(res.liked);
            reply.like_count = Number(res.like_count || 0);
          }
          renderMessages();
        } catch (err) {
          toast(err.message || "点赞失败", "error");
        } finally {
          btn.disabled = false;
        }
      });
    });

    list.querySelectorAll("[data-reply-msg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!gbState.user) {
          toast("请先在下方登录或注册昵称后再回复", "warn");
          const authBox = document.getElementById("gb-auth-box");
          authBox?.scrollIntoView({ behavior: "smooth", block: "nearest" });
          document.getElementById("gb-username")?.focus();
          return;
        }
        const messageId = Number(btn.dataset.replyMsg);
        const replyToAuthor = btn.dataset.replyTo || "";
        gbState.replyTarget = { messageId, replyToAuthor };
        renderMessages();
        const activeForm = list.querySelector(`[data-reply-form="${messageId}"] textarea`);
        activeForm?.focus();
      });
    });

    list.querySelectorAll("[data-cancel-reply]").forEach((btn) => {
      btn.addEventListener("click", () => {
        gbState.replyTarget = null;
        renderMessages();
      });
    });

    list.querySelectorAll("[data-reply-form]").forEach((form) => {
      const mid = Number(form.dataset.replyForm);
      const ta = form.querySelector("textarea");
      const cnt = form.querySelector(`[data-reply-count="${mid}"]`);
      ta?.addEventListener("input", () => {
        if (cnt) cnt.textContent = `${ta.value.length} / 300`;
      });
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const content = ta?.value.trim() || "";
        if (!content) {
          toast("请输入回复内容", "warn");
          return;
        }
        const submitBtn = form.querySelector("button[type='submit']");
        if (submitBtn) submitBtn.disabled = true;
        try {
          const res = await apiFetch(`/api/messages/${mid}/replies`, {
            method: "POST",
            body: JSON.stringify({
              content,
              reply_to_author: gbState.replyTarget?.replyToAuthor || "",
            }),
          });
          const msg = gbState.messages.find((x) => Number(x.id) === mid);
          if (msg && res.reply) {
            msg.replies = Array.isArray(msg.replies) ? [...msg.replies, res.reply] : [res.reply];
            msg.reply_count = msg.replies.length;
          }
          gbState.replyTarget = null;
          renderMessages();
          toast("回复成功！", "success");
        } catch (err) {
          toast(err.message || "回复失败", "error");
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    });

    list.querySelectorAll("[data-del-reply]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const rid = Number(btn.dataset.delReply);
        const mid = Number(btn.dataset.parentMsg);
        try {
          await apiFetch(`/api/replies/${rid}`, { method: "DELETE" });
          const msg = gbState.messages.find((x) => Number(x.id) === mid);
          if (msg && Array.isArray(msg.replies)) {
            msg.replies = msg.replies.filter((r) => Number(r.id) !== rid);
            msg.reply_count = msg.replies.length;
          }
          renderMessages();
          toast("回复已删除");
        } catch (err) {
          toast(err.message || "删除失败", "error");
        }
      });
    });
  }

  async function loadGuestbookData() {
    gbState.loading = true;
    renderMessages();
    if (getToken() && !gbState.user) {
      try {
        const me = await apiFetch("/api/auth/me");
        gbState.user = me.user;
      } catch {
        setToken("");
        gbState.user = null;
      }
    }
    renderAuthBox();

    try {
      const data = await apiFetch("/api/messages");
      gbState.messages = data.messages || [];
      gbState.loaded = true;
    } catch (err) {
      gbState.messages = [
        {
          id: 1,
          author_name: "ProGress（站长）",
          category: "站长寄语",
          content: "酌贪泉而觉爽，处涸辙以犹欢。大家加油！",
          is_pinned: 1,
          created_at: "2026-12-03 08:40:50",
          like_count: 0,
          liked_by_me: false,
          reply_count: 0,
          replies: [],
        },
      ];
      toast("留言板暂未能连接云端，当前显示本地缓存置顶寄语", "warn");
    } finally {
      gbState.loading = false;
      renderMessages();
    }
  }

  function initGuestbook() {
    const openBtn = document.getElementById("btn-guestbook");
    const modal = document.getElementById("guestbook-modal");
    const postForm = document.getElementById("gb-post-form");
    const textarea = document.getElementById("gb-content");
    const charCount = document.getElementById("gb-char-count");

    openBtn?.addEventListener("click", () => {
      modal?.classList.remove("hidden");
      loadGuestbookData();
    });

    textarea?.addEventListener("input", () => {
      if (charCount) charCount.textContent = `${textarea.value.length} / 500`;
    });

    postForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const category = document.getElementById("gb-category")?.value || "鼓励留言";
      const content = textarea?.value.trim() || "";
      if (content.length < 2) {
        toast("请输入至少 2 个字再发布", "warn");
        return;
      }
      const btn = document.getElementById("gb-submit-btn");
      if (btn) btn.disabled = true;
      try {
        const res = await apiFetch("/api/messages", {
          method: "POST",
          body: JSON.stringify({ category, content }),
        });
        if (res.message) {
          const pinned = gbState.messages.filter((m) => Number(m.is_pinned) === 1);
          const rest = gbState.messages.filter((m) => Number(m.is_pinned) !== 1);
          gbState.messages = [...pinned, res.message, ...rest];
          if (textarea) textarea.value = "";
          if (charCount) charCount.textContent = "0 / 500";
          renderMessages();
          toast("留言发布成功！", "success");
        }
      } catch (err) {
        toast(err.message || "发布失败", "error");
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  document.addEventListener("DOMContentLoaded", initGuestbook);
})();
