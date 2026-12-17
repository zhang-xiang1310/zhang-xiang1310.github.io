import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { del, head, list, put } from "@vercel/blob";

const LOCAL_APP_ROOT = path.join(
  process.cwd(),
  "public",
  "uploads",
  "personal-site",
  "apps"
);
const LOCAL_PUBLIC_PREFIX = "/uploads/personal-site/apps";
const BLOB_PREFIX = process.env.BLOB_PREFIX ?? "personal-intro-site";

export const MAX_APP_SLOTS = 4;
export const MAX_APP_BYTES = 200 * 1024 * 1024;

const ALLOWED_EXTENSIONS = [
  ".apk",
  ".exe",
  ".msi",
  ".msix",
  ".dmg",
  ".pkg",
  ".deb",
  ".rpm",
  ".appimage",
  ".ipa",
  ".zip",
  ".rar",
  ".7z",
  ".tar.gz",
  ".tgz"
];

const BLOB_APP_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function hasBlobStorage() {
  return Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
}

export function getAppUploadConfig() {
  return {
    direct: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
    prefix: BLOB_PREFIX
  };
}

export function parseBlobAppPathname(pathname) {
  const prefix = `${BLOB_PREFIX}/apps/`;

  if (typeof pathname !== "string" || !pathname.startsWith(prefix)) {
    return null;
  }

  const parts = pathname.slice(prefix.length).split("/");

  if (parts.length !== 2) {
    return null;
  }

  const [id, storedFileName] = parts;

  if (!BLOB_APP_ID_PATTERN.test(id) || !storedFileName) {
    return null;
  }

  return { id, storedFileName };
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

function getLocalMetaPath() {
  return path.join(LOCAL_APP_ROOT, "apps.json");
}

export function isAllowedInstaller(fileName) {
  const lower = String(fileName || "").toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

async function readLocalApps() {
  try {
    const raw = await fs.readFile(getLocalMetaPath(), "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error?.code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

async function writeLocalApps(apps) {
  await fs.mkdir(LOCAL_APP_ROOT, { recursive: true });
  await fs.writeFile(getLocalMetaPath(), JSON.stringify(apps, null, 2), "utf8");
}

async function saveLocalApp({ id, name, fileName, buffer, contentType }) {
  const storedFileName = `${Date.now()}-${id}-${sanitizeFileName(fileName)}`;
  await fs.mkdir(LOCAL_APP_ROOT, { recursive: true });
  const filePath = path.join(LOCAL_APP_ROOT, storedFileName);
  await fs.writeFile(filePath, buffer);

  const record = {
    id,
    name,
    fileName,
    contentType,
    size: buffer.length,
    uploadedAt: new Date().toISOString(),
    url: `${LOCAL_PUBLIC_PREFIX}/${encodeURIComponent(storedFileName)}`
  };

  const apps = await readLocalApps();
  apps.push(record);
  await writeLocalApps(apps);
  return record;
}

async function saveBlobApp({ id, name, fileName, buffer, contentType }) {
  const pathname = `${BLOB_PREFIX}/apps/${id}/${sanitizeFileName(fileName)}`;
  const blob = await put(pathname, new Blob([buffer], { type: contentType }), {
    access: "public",
    addRandomSuffix: false
  });

  const record = {
    id,
    name,
    fileName,
    contentType,
    size: buffer.length,
    uploadedAt: new Date().toISOString(),
    url: blob.url
  };

  const metaPathname = `${BLOB_PREFIX}/apps/${id}/meta.json`;
  await put(metaPathname, JSON.stringify(record), {
    access: "public",
    addRandomSuffix: false,
    contentType: "application/json"
  });

  return record;
}

export async function getApps() {
  let apps;
  if (hasBlobStorage()) {
    const result = await list({ prefix: `${BLOB_PREFIX}/apps/`, limit: 1000 });
    const metaBlobs = result.blobs.filter((blob) => blob.pathname.endsWith("/meta.json"));
    apps = await Promise.all(
      metaBlobs.map(async (blob) => {
        const response = await fetch(blob.url);
        if (!response.ok) {
          throw new Error(`读取应用元数据失败：${response.status}`);
        }
        return response.json();
      })
    );
  } else {
    apps = await readLocalApps();
  }

  return apps.slice().sort((left, right) => {
    const lt = new Date(left.uploadedAt || 0).getTime();
    const rt = new Date(right.uploadedAt || 0).getTime();
    if (lt !== rt) return lt - rt;
    return String(left.id).localeCompare(String(right.id));
  });
}

export async function saveUploadedBlobApp({ name, fileName, url }) {
  if (!hasBlobStorage()) {
    throw new Error("未配置 Blob 存储。");
  }

  const blob = await head(url);
  const parsed = parseBlobAppPathname(blob.pathname);

  if (!parsed) {
    throw new Error("上传文件的存储路径不合法。");
  }

  if (!isAllowedInstaller(fileName)) {
    throw new Error("仅支持上传安装包文件（apk、exe、msi、dmg、deb、rpm、zip 等）。");
  }

  if (parsed.storedFileName !== sanitizeFileName(fileName)) {
    throw new Error("上传文件名与存储路径不一致。");
  }

  if (blob.size > MAX_APP_BYTES) {
    throw new Error("安装包超过 200MB 限制。");
  }

  const record = {
    id: parsed.id,
    name,
    fileName,
    contentType: blob.contentType || "application/octet-stream",
    size: blob.size,
    uploadedAt: new Date(blob.uploadedAt).toISOString(),
    url: blob.url
  };

  const metaPathname = `${BLOB_PREFIX}/apps/${parsed.id}/meta.json`;
  await put(metaPathname, JSON.stringify(record), {
    access: "public",
    addRandomSuffix: false,
    contentType: "application/json"
  });

  return record;
}

export async function saveApp({ name, fileName, buffer, contentType }) {
  const id = crypto.randomUUID();
  const payload = {
    id,
    name,
    fileName,
    buffer,
    contentType: contentType || "application/octet-stream"
  };

  return hasBlobStorage() ? saveBlobApp(payload) : saveLocalApp(payload);
}

export async function deleteApp(id) {
  if (!id) {
    return null;
  }

  if (hasBlobStorage()) {
    const result = await list({ prefix: `${BLOB_PREFIX}/apps/${id}/`, limit: 1000 });
    if (!result.blobs.length) {
      return null;
    }
    await del(result.blobs.map((blob) => blob.url));
    return { id };
  }

  const apps = await readLocalApps();
  const index = apps.findIndex((app) => app.id === id);
  if (index === -1) {
    return null;
  }

  const [record] = apps.splice(index, 1);
  if (record.url && record.url.startsWith(`${LOCAL_PUBLIC_PREFIX}/`)) {
    const relative = decodeURIComponent(record.url.slice(LOCAL_PUBLIC_PREFIX.length + 1));
    const storedPath = path.join(LOCAL_APP_ROOT, path.basename(relative));
    await fs.rm(storedPath, { force: true });
  }
  await writeLocalApps(apps);
  return record;
}
