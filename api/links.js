import { readSession } from "../lib/auth.js";
import { readJson, sendJson } from "../lib/http.js";
import { deleteLink, getLinks, saveLink } from "../lib/links.js";

export default async function handler(req, res) {
  if (req.method === "GET") {
    const links = await getLinks();
    sendJson(res, 200, { ok: true, links });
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

  if (req.method === "DELETE") {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const id = String(url.searchParams.get("id") || "").trim();

    if (!id) {
      sendJson(res, 400, { ok: false, message: "Missing link id." });
      return;
    }

    const removed = await deleteLink(id);

    if (!removed) {
      sendJson(res, 404, { ok: false, message: "Link not found." });
      return;
    }

    sendJson(res, 200, { ok: true, links: await getLinks() });
    return;
  }

  const body = await readJson(req).catch(() => null);
  const name = String(body?.name || "").trim();
  const rawUrl = String(body?.url || "").trim();

  if (!name) {
    sendJson(res, 400, { ok: false, message: "Missing link name." });
    return;
  }

  let url;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Unsupported protocol");
    }
    url = parsed.href;
  } catch {
    sendJson(res, 400, {
      ok: false,
      message: "链接地址格式无效，请输入 http:// 或 https:// 开头的地址。"
    });
    return;
  }

  const link = await saveLink({ name, url });
  sendJson(res, 200, { ok: true, link, links: await getLinks() });
}
