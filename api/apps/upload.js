import { handleUpload } from "@vercel/blob/client";
import { readSession } from "../../lib/auth.js";
import { readBody, sendJson } from "../../lib/http.js";
import {
  getAppUploadConfig,
  isAllowedInstaller,
  MAX_APP_BYTES,
  parseBlobAppPathname
} from "../../lib/apps.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    sendJson(res, 405, { ok: false, message: "Method not allowed." });
    return;
  }

  const session = readSession(req);

  if (!session) {
    sendJson(res, 401, { ok: false, message: "Unauthorized." });
    return;
  }

  const uploadConfig = getAppUploadConfig();

  if (!uploadConfig.direct) {
    sendJson(res, 400, {
      ok: false,
      message: "未配置 Vercel Blob 上传凭证（BLOB_READ_WRITE_TOKEN）。"
    });
    return;
  }

  let body;

  try {
    const raw = await readBody(req);
    body = JSON.parse(raw.toString("utf8"));
  } catch {
    sendJson(res, 400, { ok: false, message: "Invalid JSON body." });
    return;
  }

  if (body?.type !== "blob.generate-client-token") {
    sendJson(res, 400, { ok: false, message: "Invalid upload event." });
    return;
  }

  try {
    const result = await handleUpload({
      request: req,
      body,
      onBeforeGenerateToken: async (pathname) => {
        const parsed = parseBlobAppPathname(pathname);

        if (!parsed || !isAllowedInstaller(parsed.storedFileName)) {
          throw new Error(
            "仅支持上传安装包文件（apk、exe、msi、dmg、deb、rpm、zip 等）。"
          );
        }

        return {
          addRandomSuffix: false,
          allowOverwrite: false,
          maximumSizeInBytes: MAX_APP_BYTES
        };
      }
    });

    sendJson(res, 200, result);
  } catch (error) {
    sendJson(res, 400, {
      ok: false,
      message: error.message || "生成上传凭证失败"
    });
  }
}
