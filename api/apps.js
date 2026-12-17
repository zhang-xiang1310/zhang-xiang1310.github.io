import { readSession } from "../lib/auth.js";
import { readBody, readJson, sendJson } from "../lib/http.js";
import {
  deleteApp,
  getAppUploadConfig,
  getApps,
  isAllowedInstaller,
  MAX_APP_BYTES,
  saveApp,
  saveUploadedBlobApp
} from "../lib/apps.js";

function basename(fileName) {
  return String(fileName || "").split(/[\\/]/).pop();
}

export default async function handler(req, res) {
  if (req.method === "GET") {
    const apps = await getApps();
    sendJson(res, 200, { ok: true, apps, upload: getAppUploadConfig() });
    return;
  }

  if (req.method !== "POST" && req.method !== "DELETE") {
    sendJson(res, 405, { ok: false, message: "Method not allowed." });
    return;
  }

  const session = readSession(req);

  if (!session) {
    sendJson(res, 401, { ok: false, message: "Unauthorized." });
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (req.method === "DELETE") {
    const id = String(url.searchParams.get("id") || "").trim();

    if (!id) {
      sendJson(res, 400, { ok: false, message: "Missing app id." });
      return;
    }

    const removed = await deleteApp(id);

    if (!removed) {
      sendJson(res, 404, { ok: false, message: "App not found." });
      return;
    }

    sendJson(res, 200, { ok: true, apps: await getApps() });
    return;
  }

  const contentTypeHeader = String(req.headers["content-type"] || "");

  if (contentTypeHeader.toLowerCase().startsWith("application/json")) {
    let body;

    try {
      body = await readJson(req);
    } catch {
      sendJson(res, 400, { ok: false, message: "Invalid JSON body." });
      return;
    }

    const directName = String(body?.name || "").trim();
    const directFileName = String(body?.fileName || "").trim();
    const directUrl = String(body?.url || "").trim();

    if (!directName) {
      sendJson(res, 400, { ok: false, message: "Missing app name." });
      return;
    }

    if (!directFileName || !isAllowedInstaller(directFileName)) {
      sendJson(res, 415, {
        ok: false,
        message: "仅支持上传安装包文件（apk、exe、msi、dmg、deb、rpm、zip 等）。"
      });
      return;
    }

    if (!directUrl) {
      sendJson(res, 400, { ok: false, message: "Missing blob url." });
      return;
    }

    try {
      const app = await saveUploadedBlobApp({
        name: directName,
        fileName: directFileName,
        url: directUrl
      });
      sendJson(res, 200, { ok: true, app, apps: await getApps() });
    } catch (error) {
      sendJson(res, 500, { ok: false, message: error.message || "保存应用信息失败" });
    }
    return;
  }

  const name = String(url.searchParams.get("name") || "").trim();
  const fileName = basename(
    url.searchParams.get("fileName") || req.headers["x-file-name"] || "installer"
  );
  const contentType = req.headers["content-type"] || "application/octet-stream";

  if (!name) {
    sendJson(res, 400, { ok: false, message: "Missing app name." });
    return;
  }

  if (!fileName || !isAllowedInstaller(fileName)) {
    sendJson(res, 415, {
      ok: false,
      message: "仅支持上传安装包文件（apk、exe、msi、dmg、deb、rpm、zip 等）。"
    });
    return;
  }

  const contentLength = Number(req.headers["content-length"] || 0);
  if (contentLength > MAX_APP_BYTES) {
    sendJson(res, 413, { ok: false, message: "安装包超过 200MB 限制。" });
    return;
  }

  const buffer = await readBody(req);

  if (!buffer.length) {
    sendJson(res, 400, { ok: false, message: "Missing file." });
    return;
  }

  if (buffer.length > MAX_APP_BYTES) {
    sendJson(res, 413, { ok: false, message: "安装包超过 200MB 限制。" });
    return;
  }

  const app = await saveApp({ name, fileName, buffer, contentType });
  sendJson(res, 200, { ok: true, app, apps: await getApps() });
}
