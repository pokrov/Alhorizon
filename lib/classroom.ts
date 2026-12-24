import "server-only";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { z } from "zod";
import { LiveDomainError } from "./live-errors";
import {
  answerSchema,
  quizSchema,
  type Question,
  type AnswerInput,
} from "./live-schema";
import { aggregate, evaluateAnswer } from "./live-questions";
import {
  readRecord,
  listRecords,
  insertRecord,
  mutateRecord,
  findInvitation,
} from "./classroom-repository";
import { localDb, localDatabaseEnabled } from "./local-database";
import { configured } from "./server";
const activity = z
  .object({
    id: z.uuid(),
    title: z.string().trim().min(3).max(160),
    type: z.enum(["text", "link", "questions", "pdf", "quiz"]),
    content: z.string().max(20000).default(""),
    materialId: z.uuid().optional(),
    quizId: z.uuid().optional(),
    download: z.boolean().default(false),
  })
  .superRefine((a, c) => {
    if (a.type === "link") {
      try {
        if (new URL(a.content).protocol !== "https:") throw Error();
      } catch {
        c.addIssue({
          code: "custom",
          path: ["content"],
          message: "Utilisez une adresse HTTPS.",
        });
      }
    }
    if (a.type === "pdf" && !a.materialId)
      c.addIssue({
        code: "custom",
        path: ["materialId"],
        message: "Sélectionnez un PDF.",
      });
    if (a.type === "quiz" && !a.quizId)
      c.addIssue({
        code: "custom",
        path: ["quizId"],
        message: "Sélectionnez un quiz publié.",
      });
  });
export const courseSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().max(4000).default(""),
  language: z.enum(["fr", "ar", "en"]).default("fr"),
  activities: z.array(activity).min(1).max(100),
});
export type Course = z.infer<typeof courseSchema> & { id: string };
export type Material = {
  id: string;
  name: string;
  pages: number;
  bytes: number;
  path: string;
};
type Person = {
  id: string;
  name: string;
  credentialHash: string;
  joinedAt: string;
};
type Response = {
  id: string;
  activityId: string;
  questionIndex: number;
  participant_id: string;
  option_index: number;
  payload: AnswerInput;
  points: number;
  elapsed_ms: number;
  approved: boolean;
};
type Q = {
  id: string;
  text: string;
  participantId: string;
  visible: boolean;
  answered: boolean;
  createdAt: number;
};
type QuizRun = {
  index: number;
  state: "waiting" | "active" | "locked" | "results";
  deadline: number | null;
  remaining?: number;
};
export type ClassSession = {
  id: string;
  courseId: string;
  course: Course;
  state: "lobby" | "live" | "paused" | "completed";
  activityIndex: number;
  slide: number;
  follow: boolean;
  released: number;
  joining: boolean;
  inviteHash: string;
  expires: number;
  createdAt: string;
  people: Person[];
  questions: Q[];
  answers: Response[];
  quizzes: Record<string, z.infer<typeof quizSchema>>;
  runs: Record<string, QuizRun>;
  events: { event: string; at: string }[];
};
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
function fail(message: string, status = 409): never {
  throw new LiveDomainError(
    status === 404
      ? "NOT_FOUND"
      : status === 401
        ? "UNAUTHORIZED"
        : status === 403
          ? "FORBIDDEN"
          : "CONFLICT",
    message,
    status,
  );
}
function event(s: ClassSession, value: string) {
  s.events.push({ event: value, at: new Date().toISOString() });
}
// Import local legacy data lazily, without modifying/deleting the old tables.
async function legacyCourse(id: string) {
  if (configured || !localDatabaseEnabled) return null;
  const db = localDb();
  if (
    !db
      .prepare("select name from sqlite_master where name='classroom_courses'")
      .get()
  )
    return null;
  const row = db
    .prepare("select data from classroom_courses where id=?")
    .get(id) as { data: string } | undefined;
  if (!row) return null;
  const data = { ...JSON.parse(row.data), id } as Course;
  await insertRecord("course", id, data);
  return data;
}
export async function course(id: string) {
  return (
    (await readRecord<Course>("course", id))?.data ||
    (await legacyCourse(id)) ||
    fail("Cours introuvable.", 404)
  );
}
export async function courses() {
  if (!configured && localDatabaseEnabled) {
    const db = localDb();
    if (
      db
        .prepare(
          "select name from sqlite_master where name='classroom_courses'",
        )
        .get()
    ) {
      for (const row of db
        .prepare("select id from classroom_courses")
        .all() as { id: string }[])
        if (!(await readRecord("course", row.id))) await legacyCourse(row.id);
    }
  }
  return (await listRecords<Course>("course")).map((r) => r.data);
}
export async function material(id: string) {
  return (
    (await readRecord<Material>("material", id))?.data ||
    fail("PDF introuvable.", 404)
  );
}
export async function materials() {
  return (await listRecords<Material>("material")).map((r) => ({
    id: r.id,
    name: r.data.name,
    pages: r.data.pages,
    bytes: r.data.bytes,
  }));
}
// Only expose a summary: invitation and participant credentials stay server-side.
export async function sessions() {
  return (await listRecords<ClassSession>("session")).map(({ data: s }) => ({
    id: s.id, title: s.course.title, state: s.state,
    count: s.people.length, createdAt: s.createdAt,
  }));
}
export async function saveCourse(input: unknown, id?: string) {
  const data = courseSchema.parse(input);
  for (const a of data.activities)
    if (a.type === "pdf") await material(a.materialId!);
  const key = id || randomUUID(),
    value = { ...data, id: key };
  if (id)
    await mutateRecord<Course, void>("course", id, (c) => {
      Object.assign(c, value);
    });
  else await insertRecord("course", key, value);
  return value;
}
async function session(id: string) {
  const found = await readRecord<ClassSession>("session", id);
  if (found) return found.data;
  if (!configured && localDatabaseEnabled) {
    const db = localDb();
    if (
      db
        .prepare(
          "select name from sqlite_master where name='classroom_sessions'",
        )
        .get()
    ) {
      const row = db
        .prepare("select * from classroom_sessions where id=?")
        .get(id) as
        | {
            course_id: string;
            course_snapshot?: string;
            state: ClassSession["state"];
            activity_index: number;
            invite_hash: string;
            expires: number;
            joining: number;
            created_at: string;
          }
        | undefined;
      if (row) {
        const people = db
          .prepare("select * from classroom_people where session_id=?")
          .all(id) as {
          id: string;
          name: string;
          credential_hash: string;
          joined_at: string;
        }[];
        const questions = db
          .prepare("select * from classroom_questions where session_id=?")
          .all(id) as {
          id: string;
          text: string;
          participant_id: string;
          visible: number;
          answered: number;
          created_at: string;
        }[];
        const s: ClassSession = {
          id,
          courseId: row.course_id,
          course: row.course_snapshot
            ? JSON.parse(row.course_snapshot)
            : await course(row.course_id),
          state: row.state,
          activityIndex: row.activity_index,
          slide: 1,
          follow: true,
          released: 1,
          joining: !!row.joining,
          inviteHash: row.invite_hash,
          expires: row.expires,
          createdAt: row.created_at,
          people: people.map((p) => ({
            id: p.id,
            name: p.name,
            credentialHash: p.credential_hash,
            joinedAt: p.joined_at,
          })),
          questions: questions.map((q) => ({
            id: q.id,
            text: q.text,
            participantId: q.participant_id,
            visible: !!q.visible,
            answered: !!q.answered,
            createdAt: Date.parse(q.created_at),
          })),
          answers: [],
          quizzes: {},
          runs: {},
          events: [],
        };
        await insertRecord("session", id, s, s.inviteHash);
        return s;
      }
    }
  }
  return fail("Classe introuvable.", 404);
}
export async function startClass(
  courseId: string,
  getQuiz: (id: string) => Promise<unknown>,
) {
  const c = await course(courseId),
    quizzes: ClassSession["quizzes"] = {};
  for (const a of c.activities) {
    if (a.type === "quiz") {
      const quiz = await getQuiz(a.quizId!);
      if ((quiz as { status?: string })?.status !== "published")
        fail("Publiez le quiz avant de démarrer la classe.");
      quizzes[a.id] = quizSchema.parse(quiz);
    }
    if (a.type === "pdf") await material(a.materialId!);
  }
  const id = randomUUID(),
    token = randomBytes(32).toString("base64url");
  const s: ClassSession = {
    id,
    courseId,
    course: c,
    state: "lobby",
    activityIndex: 0,
    slide: 1,
    follow: true,
    released: 1,
    joining: true,
    inviteHash: hash(token),
    expires: Date.now() + 86400000,
    createdAt: new Date().toISOString(),
    people: [],
    questions: [],
    answers: [],
    quizzes,
    runs: {},
    events: [],
  };
  event(s, "created");
  await insertRecord("session", id, s, s.inviteHash);
  return { id, token };
}
export async function invitation(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) fail("Invitation introuvable.", 404);
  let found = await findInvitation<ClassSession>(hash(token));
  if (!found && !configured && localDatabaseEnabled) {
    const db = localDb();
    if (
      db
        .prepare(
          "select name from sqlite_master where name='classroom_sessions'",
        )
        .get()
    ) {
      const r = db
        .prepare("select id from classroom_sessions where invite_hash=?")
        .get(hash(token)) as { id: string } | undefined;
      if (r) {
        await session(r.id);
        found = await findInvitation(hash(token));
      }
    }
  }
  const s = found?.data;
  if (!s || s.expires < Date.now() || !s.joining || s.state === "completed")
    return fail("Cette invitation est fermée ou expirée.", 403);
  return s;
}
function person(s: ClassSession, key?: string) {
  return key ? s.people.find((p) => p.credentialHash === hash(key)) : undefined;
}
export async function joinClass(
  token: string,
  name: string,
  credential?: string,
) {
  const initial = await invitation(token),
    key = randomBytes(32).toString("base64url"),
    checked = z.string().trim().min(2).max(40).parse(name);
  return mutateRecord<ClassSession, { id: string; credential: string }>(
    "session",
    initial.id,
    (s) => {
      if (
        s.inviteHash !== hash(token) ||
        s.expires < Date.now() ||
        !s.joining ||
        s.state === "completed"
      )
        fail("Cette invitation est fermée ou expirée.", 403);
      if (person(s, credential)) return { id: s.id, credential: credential! };
      if (s.people.length >= 100)
        fail("La classe a atteint sa capacité de 100 participants.");
      s.people.push({
        id: randomUUID(),
        name: checked,
        credentialHash: hash(key),
        joinedAt: new Date().toISOString(),
      });
      event(s, "joined");
      return { id: s.id, credential: key };
    },
  );
}
const active = (s: ClassSession) => s.course.activities[s.activityIndex];
const score = (s: ClassSession, id: string) =>
  s.answers
    .filter((a) => a.participant_id === id)
    .reduce((n, a) => n + a.points, 0);
export async function state(
  id: string,
  admin: boolean,
  credential?: string,
  presenter = false,
) {
  const s = await session(id),
    p = person(s, credential);
  if (!admin && !p) fail("Rejoignez la classe avec votre invitation.", 401);
  const a = s.state === "live" ? active(s) : null;
  const run = a?.type === "quiz" ? s.runs[a.id] : undefined;
  const q = run && a ? s.quizzes[a.id]?.questions[run.index] : undefined;
  const revealed = run?.state === "results";
  const answers =
    q && a
      ? s.answers.filter(
          (r) => r.activityId === a.id && r.questionIndex === run!.index,
        )
      : [];
  const own = p ? answers.find((r) => r.participant_id === p.id) : undefined;
  let pdf = null;
  if (a?.type === "pdf") {
    const m = await material(a.materialId!);
    pdf = {
      id: m.id,
      name: m.name,
      pages: m.pages,
      page: s.slide,
      follow: s.follow,
      released: s.released,
      download: a.download,
    };
  }
  const sanitized = q
    ? {
        ...q,
        correct: revealed || (admin && !presenter) ? q.correct : undefined,
        correctAnswers:
          revealed || (admin && !presenter) ? q.correctAnswers : undefined,
        correctOrder:
          revealed || (admin && !presenter) ? q.correctOrder : undefined,
        correctNumber:
          revealed || (admin && !presenter) ? q.correctNumber : undefined,
        explanation: revealed ? q.explanation : "",
      }
    : null;
  return {
    session: {
      id: s.id,
      state: s.state,
      activity_index: s.activityIndex,
      joining: s.joining,
    },
    course: { title: s.course.title, language: s.course.language },
    activity: a
      ? { id: a.id, type: a.type, title: a.title, content: a.content }
      : null,
    timeline: admin && !presenter ? s.course.activities : undefined,
    person: p
      ? {
          name: p.name,
          score:
            revealed || s.state === "completed" ? score(s, p.id) : undefined,
        }
      : undefined,
    count: s.people.length,
    pdf,
    quiz: q
      ? {
          question: sanitized,
          run,
          questionCount: s.quizzes[a!.id].questions.length,
          answerCount: answers.length,
          answered: !!own,
          points: revealed ? own?.points : undefined,
          results: revealed
            ? aggregate(
                q,
                answers.filter((r) => r.approved),
              )
            : undefined,
          pending:
            admin && !presenter
              ? answers
                  .filter((r) => !r.approved)
                  .map((r) => ({ id: r.id, text: r.payload.text }))
              : undefined,
        }
      : a?.type === "quiz"
        ? {
            run: { index: 0, state: "waiting", deadline: null },
            question: null,
            questionCount: s.quizzes[a.id]?.questions.length || 0,
          }
        : null,
    questions: s.questions
      .filter((q) => (admin && !presenter) || q.visible)
      .map((q) => ({ id: q.id, text: q.text, answered: q.answered })),
    leaderboard:
      s.state === "completed" || revealed
        ? s.people
            .map((p) => ({ name: p.name, score: score(s, p.id) }))
            .sort((a, b) => b.score - a.score)
        : [],
  };
}
export async function presentation(id: string) {
  return state(id, true, undefined, true);
}
export async function control(id: string, input: unknown) {
  const d = z
    .object({
      action: z.enum([
        "start",
        "pause",
        "resume",
        "end",
        "activity",
        "joining",
        "rotate",
        "approve",
        "answered",
        "slide",
        "follow",
        "quiz-start",
        "quiz-next",
        "quiz-lock",
        "quiz-reveal",
        "moderate",
      ]),
      index: z.number().int().min(0).optional(),
      page: z.number().int().min(1).optional(),
      open: z.boolean().optional(),
      questionId: z.uuid().optional(),
    })
    .parse(input);
  await session(id);
  const current = await session(id),
    a = active(current),
    pages = a.type === "pdf" ? (await material(a.materialId!)).pages : 0;
  return mutateRecord<ClassSession, { ok: true; token?: string }>(
    "session",
    id,
    (s) => {
      const a = active(s),
        run = s.runs[a.id];
      if (d.action === "activity") {
        if (
          s.state !== "live" ||
          d.index === undefined ||
          d.index >= s.course.activities.length
        )
          fail("Activité indisponible.");
        if (run?.state === "active")
          fail("Verrouillez la question avant de changer d’activité.");
        s.activityIndex = d.index;
        s.slide = 1;
        s.released = 1;
        s.follow = true;
      } else if (d.action === "joining") s.joining = !!d.open;
      else if (d.action === "rotate") {
        const token = randomBytes(32).toString("base64url");
        s.inviteHash = hash(token);
        s.expires = Date.now() + 86400000;
        event(s, "invitation_rotated");
        return { ok: true, token };
      } else if (d.action === "approve" || d.action === "answered") {
        const q = s.questions.find((q) => q.id === d.questionId);
        if (!q) fail("Question introuvable.", 404);
        if (d.action === "approve") q.visible = true;
        else q.answered = true;
      } else if (d.action === "moderate") {
        const r = s.answers.find((r) => r.id === d.questionId);
        if (!r) fail("Réponse introuvable.", 404);
        r.approved = true;
      } else if (d.action === "slide" || d.action === "follow") {
        if (
          s.state !== "live" ||
          a.type !== "pdf" ||
          active(current).id !== a.id
        )
          fail("Présentation indisponible.");
        if (d.action === "slide") {
          if (!d.page || d.page > pages) fail("Page invalide.");
          s.slide = d.page;
          s.released = Math.max(s.released, s.slide);
        } else s.follow = d.open !== false;
      } else if (d.action.startsWith("quiz-")) {
        if (s.state !== "live" || a.type !== "quiz") fail("Quiz indisponible.");
        const quiz = s.quizzes[a.id];
        if (d.action === "quiz-start" || d.action === "quiz-next") {
          const index = d.action === "quiz-start" ? 0 : (run?.index ?? -1) + 1;
          if (
            (d.action === "quiz-start" && run) ||
            (d.action === "quiz-next" && run?.state !== "results") ||
            index >= quiz.questions.length
          )
            fail("Révélez les résultats avant de continuer.");
          s.runs[a.id] = {
            index,
            state: "active",
            deadline: Date.now() + quiz.questions[index].seconds * 1000,
          };
        } else {
          if (!run) fail("Démarrez le quiz.");
          if (d.action === "quiz-lock" && run.state === "active")
            run.state = "locked";
          else if (
            d.action === "quiz-reveal" &&
            ["active", "locked"].includes(run.state)
          )
            run.state = "results";
          else fail("Commande indisponible.");
        }
      } else {
        if (d.action === "start" && s.state === "lobby") s.state = "live";
        else if (d.action === "pause" && s.state === "live") {
          if (run?.state === "active") {
            run.remaining = Math.max(0, (run.deadline || 0) - Date.now());
            run.deadline = null;
          }
          s.state = "paused";
        } else if (d.action === "resume" && s.state === "paused") {
          if (run?.state === "active") {
            run.deadline = Date.now() + (run.remaining || 0);
            delete run.remaining;
          }
          s.state = "live";
        } else if (d.action === "end" && s.state !== "completed") {
          s.state = "completed";
          s.joining = false;
        } else fail("Action indisponible à cette étape.");
      }
      event(s, d.action);
      return { ok: true };
    },
  );
}
export async function ask(id: string, key: string, text: unknown) {
  const value = z.string().trim().min(5).max(1000).parse(text);
  return mutateRecord<ClassSession, { ok: true }>("session", id, (s) => {
    const p = person(s, key);
    if (!p) fail("Rejoignez la classe.", 401);
    if (s.state !== "live")
      fail("La classe ne reçoit pas de questions actuellement.");
    if (
      s.questions.some(
        (q) => q.participantId === p.id && q.createdAt > Date.now() - 30000,
      )
    )
      throw new LiveDomainError(
        "RATE_LIMITED",
        "Patientez 30 secondes avant une autre question.",
        429,
      );
    s.questions.push({
      id: randomUUID(),
      text: value,
      participantId: p.id,
      visible: false,
      answered: false,
      createdAt: Date.now(),
    });
    event(s, "question_submitted");
    return { ok: true };
  });
}
export async function answer(id: string, key: string, input: unknown) {
  const value = answerSchema.parse(input);
  return mutateRecord<ClassSession, { ok: true }>("session", id, (s) => {
    const p = person(s, key);
    if (!p) fail("Rejoignez la classe.", 401);
    const a = active(s),
      run = s.runs[a.id];
    if (
      s.state !== "live" ||
      a.type !== "quiz" ||
      !run ||
      run.state !== "active" ||
      !run.deadline ||
      Date.now() > run.deadline
    )
      fail("Le temps de réponse est terminé.");
    if (
      s.answers.some(
        (r) =>
          r.activityId === a.id &&
          r.questionIndex === run.index &&
          r.participant_id === p.id,
      )
    )
      fail("Votre réponse a déjà été enregistrée.");
    const q = s.quizzes[a.id].questions[run.index],
      evaluated = evaluateAnswer(q, value);
    s.answers.push({
      id: randomUUID(),
      activityId: a.id,
      questionIndex: run.index,
      participant_id: p.id,
      option_index: evaluated.optionIndex,
      payload: evaluated.payload,
      points: evaluated.points,
      elapsed_ms: Math.max(0, q.seconds * 1000 - (run.deadline - Date.now())),
      approved: !["word_cloud", "open_text"].includes(q.type),
    });
    return { ok: true };
  });
}
export async function authorizePdf(
  id: string,
  materialId: string,
  page: number | null,
  admin: boolean,
  key?: string,
) {
  const s = await session(id);
  if (admin) return material(materialId);
  if (!person(s, key)) fail("Rejoignez la classe.", 401);
  const a = active(s);
  if (s.state !== "live" || a.type !== "pdf" || a.materialId !== materialId)
    fail("Ce support n’est pas disponible.", 403);
  if (page === null && !a.download)
    fail("Le téléchargement n’est pas autorisé.", 403);
  if (page !== null && (s.follow ? page !== s.slide : page > s.released))
    fail("Cette page n’est pas encore publiée.", 403);
  return material(materialId);
}
