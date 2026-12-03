(function () {
  "use strict";

  const FALLBACK_API_ORIGIN = "https://progress-website.pages.dev";
  const TOKEN_KEY = "gtedu_gb_token_v1";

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
    loaded: false,
    loading: false,
  };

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
        renderAuthBox();
        renderMessages();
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
        renderMessages();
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
