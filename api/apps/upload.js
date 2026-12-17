import { handleUploadPresigned } from "@vercel/blob/client";
import { issueSignedToken } from "@vercel/blob";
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
      message: "未配置 Vercel Blob 存储。"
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

  if (body?.type !== "blob.generate-presigned-url") {
    sendJson(res, 400, { ok: false, message: "Invalid upload event." });
    return;
  }

  try {
    const result = await handleUploadPresigned({
      request: req,
      body,
      // 只处理生成预签名 URL，不使用回调分支，这里不需要真实的 webhook 公钥
      webhookPublicKey: process.env.BLOB_WEBHOOK_PUBLIC_KEY || "unused",
      getSignedToken: async (pathname) => {
        const parsed = parseBlobAppPathname(pathname);

        if (!parsed || !isAllowedInstaller(parsed.storedFileName)) {
          throw new Error(
            "仅支持上传安装包文件（apk、exe、msi、dmg、deb、rpm、zip 等）。"
          );
        }

        const token = await issueSignedToken({
          pathname,
          operations: ["put"],
          maximumSizeInBytes: MAX_APP_BYTES
        });

        return {
          token,
          urlOptions: {
            maximumSizeInBytes: MAX_APP_BYTES,
            allowOverwrite: false,
            addRandomSuffix: false
          }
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
