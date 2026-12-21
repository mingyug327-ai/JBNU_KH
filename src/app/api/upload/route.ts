import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { CONTENT_COLLECTIONS } from "@/lib/content";
import { asCollection } from "@/lib/server/content";
import { errorResponse, getCaller, HttpError, requirePermission } from "@/lib/server/session";

const MAX_BYTES = 20 * 1024 * 1024;
const ALLOWED = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "application/pdf",
  "application/haansofthwp",
  "application/x-hwp",
  "application/vnd.hancom.hwp",
  "application/vnd.hancom.hwpx",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/zip",
  "application/octet-stream",
];

/**
 * 브라우저에서 Vercel Blob으로 바로 올리는 업로드 토큰 발급.
 * clientPayload에 메뉴 이름(notices/partners/ledger)을 받아 그 메뉴 권한이 있는지 확인한다.
 */
export async function POST(req: Request) {
  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) throw new HttpError(503, "파일 저장소가 아직 연결되지 않았어요.");
    const body = (await req.json()) as HandleUploadBody;
    const result = await handleUpload({
      request: req,
      body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const col = asCollection(clientPayload ?? "");
        const caller = await getCaller(req);
        requirePermission(caller, CONTENT_COLLECTIONS[col].perm);
        if (!pathname.startsWith(`${col}/`)) throw new HttpError(400, "업로드 경로가 잘못됐어요.");
        return {
          allowedContentTypes: ALLOWED,
          maximumSizeInBytes: MAX_BYTES,
          addRandomSuffix: true,
        };
      },
    });
    return Response.json(result);
  } catch (e) {
    return errorResponse(e);
  }
}
