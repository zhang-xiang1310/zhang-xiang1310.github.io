import { uploadPresigned } from "./vendor/vercel-blob-client.bundle.js";

const hero = document.querySelector(".heroSection");
const planetPages = Array.from(document.querySelectorAll(".planetPage"));
const planetJumpLinks = Array.from(document.querySelectorAll("[data-planet-jump]"));
let lastPageId = null;

function formatSize(bytes) {
  const size = Number(bytes) || 0;
  if (size >= 1024 * 1024) return (size / 1024 / 1024).toFixed(1) + " MB";
  if (size >= 1024) return (size / 1024).toFixed(1) + " KB";
  return size + " B";
}

function sanitizeFileName(name) {
  const cleaned = String(name || "")
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

  return cleaned || "installer";
}

async function fetchApps() {
  const response = await fetch("/api/apps");
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "加载应用列表失败");
  }
  return {
    apps: data.apps || [],
    upload: data.upload || null
  };
}

async function fetchLinks() {
  const response = await fetch("/api/links");
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "加载链接列表失败");
  }
  return data.links || [];
}

function renderApps(list, apps, options = {}) {
  const { withMapping = false, allowDelete = false } = options;
  list.innerHTML = "";

  if (!apps.length) {
    const empty = document.createElement("li");
    empty.textContent = "还没有上传的 App";
    list.appendChild(empty);
    return;
  }

  apps.forEach((app, index) => {
    const item = document.createElement("li");
    const name = document.createElement("strong");
    name.textContent = app.name;
    const meta = document.createElement("span");
    const mapping = index < 4 ? `显示在卫星 ${index + 1}` : "超出卫星数量，暂不渲染";
    meta.textContent = withMapping
      ? `${app.fileName} · ${formatSize(app.size)} · ${mapping}`
      : `${app.fileName} · ${formatSize(app.size)}`;
    const link = document.createElement("a");
    link.href = app.url;
    link.download = app.fileName || "";
    link.textContent = "下载安装包";
    const content = document.createElement("div");
    content.className = "resourceItem";
    content.append(name, meta, link);
    item.appendChild(content);
    if (allowDelete) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "resourceDelete";
      remove.dataset.deleteApp = app.id;
      remove.textContent = "删除";
      item.appendChild(remove);
    }
    list.appendChild(item);
  });
}

function renderLinks(list, links, options = {}) {
  const { allowDelete = false } = options;
  list.innerHTML = "";

  if (!links.length) {
    const empty = document.createElement("li");
    empty.textContent = "还没有上传的链接";
    list.appendChild(empty);
    return;
  }

  links.forEach((link) => {
    const item = document.createElement("li");
    const anchor = document.createElement("a");
    anchor.href = link.url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.textContent = link.name;
    const url = document.createElement("span");
    url.textContent = link.url;
    const content = document.createElement("div");
    content.className = "resourceItem";
    content.append(anchor, url);
    item.appendChild(content);
    if (allowDelete) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "resourceDelete";
      remove.dataset.deleteLink = link.id;
      remove.textContent = "删除";
      item.appendChild(remove);
    }
    list.appendChild(item);
  });
}

async function loadPlanetResources() {
  const linkList = document.getElementById("resource-links");
  const appList = document.getElementById("resource-apps");

  if (linkList) {
    try {
      renderLinks(linkList, await fetchLinks());
    } catch (error) {
      linkList.textContent = error.message || "加载链接列表失败";
    }
  }

  if (appList) {
    try {
      const { apps } = await fetchApps();
      renderApps(appList, apps);
    } catch (error) {
      appList.textContent = error.message || "加载应用列表失败";
    }
  }
}

function updateRoute() {
  const pageId = window.location.hash.slice(1);
  const activePage = planetPages.find((page) => page.id === pageId);

  hero?.classList.toggle("is-hidden", Boolean(activePage));
  for (const page of planetPages) {
    const active = page === activePage;
    page.classList.toggle("is-active", active);
    page.setAttribute("aria-hidden", active ? "false" : "true");
  }

  for (const link of planetJumpLinks) {
    link.classList.toggle("is-active", link.dataset.planetJump === pageId);
  }

  if (activePage?.id === "planet-1") {
    loadPlanetResources();
  }

  if (!activePage && lastPageId) {
    window.__aiUniverse?.reloadApps?.();
    window.__aiUniverse?.reset?.();
  }
  lastPageId = activePage ? pageId : null;
}

function updatePointerParallax(event) {
  if (!hero) return;

  const rect = hero.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 32;
  const y = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 24;

  hero.style.setProperty("--mx", `${x.toFixed(2)}px`);
  hero.style.setProperty("--my", `${y.toFixed(2)}px`);
  hero.style.setProperty("--depth-x", `${(-x * 0.35).toFixed(2)}px`);
  hero.style.setProperty("--depth-y", `${(-y * 0.35).toFixed(2)}px`);
  hero.style.setProperty("--star-x", `${(x * 0.45).toFixed(2)}px`);
  hero.style.setProperty("--star-y", `${(y * 0.45).toFixed(2)}px`);
  hero.style.setProperty("--panel-x", `${(-x * 0.18).toFixed(2)}px`);
  hero.style.setProperty("--panel-y", `${(-y * 0.18).toFixed(2)}px`);
  hero.style.setProperty("--status-x", `${(x * 0.16).toFixed(2)}px`);
  hero.style.setProperty("--status-y", `${(y * 0.16).toFixed(2)}px`);
  hero.style.setProperty("--mission-x", `${(-x * 0.12).toFixed(2)}px`);
  hero.style.setProperty("--mission-y", `${(y * 0.12).toFixed(2)}px`);
}

function resetPointerParallax() {
  hero?.style.setProperty("--mx", "0px");
  hero?.style.setProperty("--my", "0px");
  hero?.style.setProperty("--depth-x", "0px");
  hero?.style.setProperty("--depth-y", "0px");
  hero?.style.setProperty("--star-x", "0px");
  hero?.style.setProperty("--star-y", "0px");
  hero?.style.setProperty("--panel-x", "0px");
  hero?.style.setProperty("--panel-y", "0px");
  hero?.style.setProperty("--status-x", "0px");
  hero?.style.setProperty("--status-y", "0px");
  hero?.style.setProperty("--mission-x", "0px");
  hero?.style.setProperty("--mission-y", "0px");
}

async function loadSiteAssets() {
  const response = await fetch("/api/assets");
  if (!response.ok) {
    throw new Error(`/api/assets 请求失败：${response.status}`);
  }
  const data = await response.json();
  const assets = data.assets || {};

  const portraitImg = document.querySelector(".avatarPlaceholder img");
  if (assets.portrait?.url && portraitImg) {
    portraitImg.src = assets.portrait.url;
  }

  const cards = document.querySelectorAll(".projectCard");
  ["work-one", "work-two", "work-three"].forEach((slot, index) => {
    const asset = assets[slot];
    const media = cards[index]?.querySelector(".projectMedia");
    if (!asset?.url || !media) return;
    const img = document.createElement("img");
    img.src = asset.url;
    img.alt = "";
    media.replaceChildren(img);
  });

  const icon = document.querySelector('link[rel="icon"]');
  if (assets.mark?.url && icon) {
    icon.href = assets.mark.url;
  }
}

function initLogin() {
  const form = document.getElementById("login-form");
  if (!form) return;

  const message = document.getElementById("login-message");
  const submit = form.querySelector('button[type="submit"]');
  const loginHeader = document.getElementById("login-header");
  const uploadPanel = document.getElementById("upload-panel");
  const appForm = document.getElementById("app-form");
  const appMessage = document.getElementById("app-message");
  const appSubmit = appForm?.querySelector('button[type="submit"]');
  const appList = document.getElementById("app-list");
  const linkForm = document.getElementById("link-form");
  const linkMessage = document.getElementById("link-message");
  const linkSubmit = linkForm?.querySelector('button[type="submit"]');
  const linkList = document.getElementById("link-list");

  let appUploadConfig = null;

  async function loadApps() {
    if (!appList) return;

    try {
      const { apps, upload: uploadConfig } = await fetchApps();
      appUploadConfig = uploadConfig;
      renderApps(appList, apps, { withMapping: true, allowDelete: true });
    } catch (error) {
      appList.textContent = error.message || "加载应用列表失败";
    }
  }

  async function loadLinks() {
    if (!linkList) return;

    try {
      renderLinks(linkList, await fetchLinks(), { allowDelete: true });
    } catch (error) {
      linkList.textContent = error.message || "加载链接列表失败";
    }
  }

  function showUpload() {
    loginHeader.hidden = true;
    form.hidden = true;
    uploadPanel.hidden = false;
    loadLinks();
    loadApps();
  }

  linkList?.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-delete-link]");
    if (!button) return;
    if (!window.confirm("确定删除这个链接吗？")) return;

    button.disabled = true;
    button.textContent = "删除中…";

    try {
      const response = await fetch(`/api/links?id=${encodeURIComponent(button.dataset.deleteLink)}`, {
        method: "DELETE",
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "删除失败");
      }

      linkMessage.textContent = "链接已删除";
      linkMessage.classList.remove("is-error");
      await loadLinks();
    } catch (error) {
      linkMessage.textContent = error.message || "删除失败";
      linkMessage.classList.add("is-error");
      button.disabled = false;
      button.textContent = "删除";
    }
  });

  appList?.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-delete-app]");
    if (!button) return;
    if (!window.confirm("确定删除这个 App 吗？")) return;

    button.disabled = true;
    button.textContent = "删除中…";

    try {
      const response = await fetch(`/api/apps?id=${encodeURIComponent(button.dataset.deleteApp)}`, {
        method: "DELETE",
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "删除失败");
      }

      appMessage.textContent = "App 已删除";
      appMessage.classList.remove("is-error");
      await loadApps();
    } catch (error) {
      appMessage.textContent = error.message || "删除失败";
      appMessage.classList.add("is-error");
      button.disabled = false;
      button.textContent = "删除";
    }
  });

  linkForm?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = linkForm.elements.linkName.value.trim();
    const url = linkForm.elements.linkUrl.value.trim();

    if (!name) {
      linkMessage.textContent = "请输入链接名称";
      linkMessage.classList.add("is-error");
      return;
    }

    if (!url) {
      linkMessage.textContent = "请输入链接地址";
      linkMessage.classList.add("is-error");
      return;
    }

    linkSubmit.disabled = true;
    linkMessage.textContent = "正在上传…";
    linkMessage.classList.remove("is-error");

    try {
      const response = await fetch("/api/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, url }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "上传失败");
      }

      linkMessage.textContent = `上传成功：${data.link.name}`;
      linkForm.reset();
      await loadLinks();
    } catch (error) {
      linkMessage.textContent = error.message || "上传失败";
      linkMessage.classList.add("is-error");
    } finally {
      linkSubmit.disabled = false;
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;

    if (!email || !password) {
      message.textContent = "请输入账号和密码";
      message.classList.add("is-error");
      return;
    }

    submit.disabled = true;
    message.textContent = "正在登录…";
    message.classList.remove("is-error");

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message === "Invalid credentials." ? "账号或密码错误" : data.message || "登录失败");
      }

      message.textContent = "";
      form.reset();
      showUpload();
    } catch (error) {
      message.textContent = error.message || "登录失败";
      message.classList.add("is-error");
    } finally {
      submit.disabled = false;
    }
  });

  appForm?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const appName = appForm.elements.appName.value.trim();
    const file = appForm.elements.installer.files[0];

    if (!appName) {
      appMessage.textContent = "请输入 App 名称";
      appMessage.classList.add("is-error");
      return;
    }

    if (!file) {
      appMessage.textContent = "请选择安装包文件";
      appMessage.classList.add("is-error");
      return;
    }

    appSubmit.disabled = true;
    appMessage.textContent = "正在上传…";
    appMessage.classList.remove("is-error");

    try {
      let uploadConfig = appUploadConfig;

      if (!uploadConfig) {
        const result = await fetchApps();
        uploadConfig = result.upload;
        appUploadConfig = uploadConfig;
      }

      let response;

      if (uploadConfig.direct) {
        const pathname = `${uploadConfig.prefix}/apps/${crypto.randomUUID()}/${sanitizeFileName(file.name)}`;
        const blob = await uploadPresigned(pathname, file, {
          access: "public",
          handleUploadUrl: "/api/apps/upload",
          contentType: file.type || undefined,
          multipart: file.size > 5 * 1024 * 1024,
          onUploadProgress: ({ percentage }) => {
            appMessage.textContent = `正在上传… ${Math.round(percentage)}%`;
          }
        });

        response = await fetch("/api/apps", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: appName, fileName: file.name, url: blob.url })
        });
      } else {
        response = await fetch(
          `/api/apps?name=${encodeURIComponent(appName)}&fileName=${encodeURIComponent(file.name)}`,
          {
            method: "POST",
            headers: { "Content-Type": file.type || "application/octet-stream" },
            body: file,
          }
        );
      }

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "上传失败");
      }

      appMessage.textContent = `上传成功：${data.app.name}`;
      appForm.reset();
      await loadApps();
    } catch (error) {
      appMessage.textContent = error.message || "上传失败";
      appMessage.classList.add("is-error");
    } finally {
      appSubmit.disabled = false;
    }
  });

  fetch("/api/session")
    .then((response) => response.json())
    .then((data) => {
      if (data.authenticated) showUpload();
    })
    .catch((error) => {
      console.error("[session] 检查登录状态失败", error);
    });
}

hero?.addEventListener("pointermove", updatePointerParallax);
hero?.addEventListener("pointerleave", resetPointerParallax);
window.addEventListener("hashchange", updateRoute);

for (const link of planetJumpLinks) {
  link.addEventListener("click", (event) => {
    const pageId = link.dataset.planetJump;
    if (window.__aiUniverse && window.__aiUniverse.transitionToPage) {
      event.preventDefault();
      window.__aiUniverse.transitionToPage(pageId);
    }
  });
}

updateRoute();
initLogin();
loadSiteAssets().catch((error) => {
  console.error("[assets] 加载失败", error);
});
