import { NextRequest, NextResponse } from "next/server";
import { currentLocalAdmin } from "@/lib/local-auth";
import { admin, configured, liveTrainer } from "@/lib/server";
import { sameOrigin } from "@/lib/same-origin";
import { LiveDomainError, liveErrorResponse } from "@/lib/live-errors";
import { liveAvailable,liveStore } from "@/lib/live-store";
import { pdfBytes, uploadPdf } from "@/lib/classroom-materials";
import * as classroom from "@/lib/classroom";
export const runtime = "nodejs";
async function identity() {
  if (configured) return liveTrainer();
  const local = await currentLocalAdmin();
  if (local)
    return { id: local, isAdmin: true, organizationIds: [] as string[] };
  const remote = await admin();
  return remote
    ? { id: remote.user.id, isAdmin: true, organizationIds: [] as string[] }
    : null;
}
async function requireAdmin() {
  const value = await identity();
  if (!value)
    throw new LiveDomainError(
      "UNAUTHORIZED",
      "Connectez-vous à l’administration.",
      401,
    );
  return value;
}
const cookie = (id: string) => `alh_class_${id.replaceAll("-", "")}`;
const failure = (e: unknown) => {
  const r = liveErrorResponse(e);
  return NextResponse.json(r.body, {
    status: r.status,
    headers: { "Cache-Control": "no-store" },
  });
};
const missing = (): never => {
  throw new LiveDomainError("NOT_FOUND", "Ressource introuvable.", 404);
};
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  try {
    const p = (await params).path;
    let result;
    if (p[0] === "sessions" && p.length === 1) {
      await requireAdmin();
      result = { sessions: await classroom.sessions() };
    } else if (p[0] === "courses" && p.length === 1) {
      await requireAdmin();
      result = { courses: await classroom.courses() };
    } else if (p[0] === "materials" && p.length === 1) {
      await requireAdmin();
      result = { materials: await classroom.materials() };
    } else if (p[0] === "quizzes" && p.length === 1) {
      const user = await requireAdmin();
      if(!liveAvailable)throw new LiveDomainError('UNAVAILABLE','Configurez Supabase pour utiliser les quiz et les classes en ligne.',503);
      const quizzes = await liveStore.listQuizzes(configured ? user : null);
      result = {
        quizzes: quizzes
          .filter((q) => q.status === "published")
          .map((q) => ({ id: q.id, title: q.title })),
      };
    } else if (p[0] === "invitation" && p.length === 2) {
      const s = await classroom.invitation(p[1]);
      result = { id: s.id, title: s.course.title };
    } else if (p[0] === "sessions" && p[2] === "pdf" && p.length === 4) {
      const isAdmin = !!(await identity()),
        raw = req.nextUrl.searchParams.get("page"),
        page = raw === null ? null : Number(raw);
      if (page !== null && (!Number.isInteger(page) || page < 1)) missing();
      const m = await classroom.authorizePdf(
        p[1],
        p[3],
        page,
        isAdmin,
        req.cookies.get(cookie(p[1]))?.value,
      );
      return new Response(Buffer.from(await pdfBytes(m, page)), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition":
            page === null
              ? 'attachment; filename="support-alhorizon.pdf"'
              : 'inline; filename="slide.pdf"',
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
        },
      });
    } else if (p[0] === "sessions" && p.length === 2) {
      const presenter = req.nextUrl.searchParams.get("view") === "presenter";
      const isAdmin =
        presenter || req.nextUrl.searchParams.get("admin") === "1";
      if (isAdmin) await requireAdmin();
      result = presenter
        ? await classroom.presentation(p[1])
        : await classroom.state(
            p[1],
            isAdmin,
            req.cookies.get(cookie(p[1]))?.value,
          );
    } else missing();
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  try {
    if (!sameOrigin(req))
      throw new LiveDomainError("FORBIDDEN", "Requête non autorisée.", 403);
    const p = (await params).path;
    if (p[0] === "materials" && p.length === 1) {
      await requireAdmin();
      const form = await req.formData(),
        file = form.get("file");
      if (!(file instanceof File))
        throw new LiveDomainError(
          "VALIDATION_ERROR",
          "Choisissez un fichier PDF.",
          400,
        );
      return NextResponse.json(await uploadPdf(file), { status: 201 });
    }
    let body;
    try {
      body = await req.json();
    } catch {
      throw new LiveDomainError(
        "VALIDATION_ERROR",
        "Vérifiez les informations saisies.",
        400,
      );
    }
    if (p[0] === "join" && p.length === 1) {
      const s = await classroom.invitation(body.token);
      const joined = await classroom.joinClass(
        body.token,
        body.name,
        req.cookies.get(cookie(s.id))?.value,
      );
      const res = NextResponse.json({ id: joined.id });
      res.cookies.set(cookie(s.id), joined.credential, {
        httpOnly: true,
        sameSite: "strict",
        secure: req.nextUrl.protocol === "https:",
        path: "/api/classroom",
        maxAge: 86400,
      });
      return res;
    }
    if (p[0] === "sessions" && p.length === 3 && p[2] === "questions")
      return NextResponse.json(
        await classroom.ask(
          p[1],
          req.cookies.get(cookie(p[1]))?.value || "",
          body.text,
        ),
      );
    if (p[0] === "sessions" && p.length === 3 && p[2] === "answer")
      return NextResponse.json(
        await classroom.answer(
          p[1],
          req.cookies.get(cookie(p[1]))?.value || "",
          body,
        ),
      );
    const user = await requireAdmin();
    if (p[0] === "courses" && p.length === 1)
      return NextResponse.json(await classroom.saveCourse(body), {
        status: 201,
      });
    if (p[0] === "sessions" && p.length === 1)
      return NextResponse.json(
        await classroom.startClass(body.courseId, (id) =>
          Promise.resolve(liveStore.getQuiz(configured ? user : null, id)),
        ),
        { status: 201 },
      );
    if (p[0] === "sessions" && p[2] === "control" && p.length === 3)
      return NextResponse.json(await classroom.control(p[1], body));
    missing();
  } catch (e) {
    return failure(e);
  }
}
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  try {
    if (!sameOrigin(req))
      throw new LiveDomainError("FORBIDDEN", "Requête non autorisée.", 403);
    await requireAdmin();
    const p = (await params).path;
    if (p[0] !== "courses" || p.length !== 2) missing();
    return NextResponse.json(
      await classroom.saveCourse(await req.json(), p[1]),
    );
  } catch (e) {
    return failure(e);
  }
}
