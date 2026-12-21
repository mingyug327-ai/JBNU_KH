import { adminDb } from "@/lib/firebase/admin";
import { CONTENT_COLLECTIONS } from "@/lib/content";
import { asCollection, validate } from "@/lib/server/content";
import { errorResponse, getCaller, requirePermission, writeAudit } from "@/lib/server/session";

/** 공지·제휴·회계 글 등록. 메뉴별 권한(홍보/대외/재정) 또는 최고관리자만. */
export async function POST(req: Request, ctx: RouteContext<"/api/content/[collection]">) {
  try {
    const col = asCollection((await ctx.params).collection);
    const caller = await getCaller(req);
    requirePermission(caller, CONTENT_COLLECTIONS[col].perm);

    const data = validate(col, await req.json().catch(() => ({})));
    const now = Date.now();
    const ref = adminDb().collection(col).doc();
    await ref.create({
      ...data,
      authorUid: caller.uid,
      authorName: caller.profile?.name ?? "",
      createdAt: now,
      updatedAt: now,
      ...(col === "ledger" ? { revisions: 0 } : {}),
    });
    await writeAudit(caller, `${col}.create`, `${col}/${ref.id}`, data);
    return Response.json({ id: ref.id });
  } catch (e) {
    return errorResponse(e);
  }
}
