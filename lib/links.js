import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { del, list, put } from "@vercel/blob";

const LOCAL_LINK_ROOT = path.join(
  process.cwd(),
  "public",
  "uploads",
  "personal-site",
  "links"
);
const BLOB_PREFIX = process.env.BLOB_PREFIX ?? "personal-intro-site";

function hasBlobStorage() {
  return Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
}

function getLocalMetaPath() {
  return path.join(LOCAL_LINK_ROOT, "links.json");
}

async function readLocalLinks() {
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

async function writeLocalLinks(links) {
  await fs.mkdir(LOCAL_LINK_ROOT, { recursive: true });
  await fs.writeFile(getLocalMetaPath(), JSON.stringify(links, null, 2), "utf8");
}

export async function getLinks() {
  let links;
  if (hasBlobStorage()) {
    const result = await list({ prefix: `${BLOB_PREFIX}/links/`, limit: 1000 });
    const metaBlobs = result.blobs.filter((blob) => blob.pathname.endsWith("/meta.json"));
    links = await Promise.all(
      metaBlobs.map(async (blob) => {
        const response = await fetch(blob.url);
        if (!response.ok) {
          throw new Error(`读取链接元数据失败：${response.status}`);
        }
        return response.json();
      })
    );
  } else {
    links = await readLocalLinks();
  }

  return links.slice().sort((left, right) => {
    const lt = new Date(left.uploadedAt || 0).getTime();
    const rt = new Date(right.uploadedAt || 0).getTime();
    if (lt !== rt) return lt - rt;
    return String(left.id).localeCompare(String(right.id));
  });
}

export async function saveLink({ name, url }) {
  const record = {
    id: crypto.randomUUID(),
    name,
    url,
    uploadedAt: new Date().toISOString()
  };

  if (hasBlobStorage()) {
    const metaPathname = `${BLOB_PREFIX}/links/${record.id}/meta.json`;
    await put(metaPathname, JSON.stringify(record), {
      access: "public",
      addRandomSuffix: false,
      contentType: "application/json"
    });
  } else {
    const links = await readLocalLinks();
    links.push(record);
    await writeLocalLinks(links);
  }

  return record;
}

export async function deleteLink(id) {
  if (!id) {
    return null;
  }

  if (hasBlobStorage()) {
    const metaPathname = `${BLOB_PREFIX}/links/${id}/meta.json`;
    const result = await list({ prefix: metaPathname, limit: 10 });
    if (!result.blobs.length) {
      return null;
    }
    await del(result.blobs.map((blob) => blob.url));
    return { id };
  }

  const links = await readLocalLinks();
  const index = links.findIndex((link) => link.id === id);
  if (index === -1) {
    return null;
  }

  const [record] = links.splice(index, 1);
  await writeLocalLinks(links);
  return record;
}
