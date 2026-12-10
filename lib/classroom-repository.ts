import { notifyClassroom } from "./classroom-realtime";
import "server-only";
import { localDb, localDatabaseEnabled } from "./local-database";
import { configured, service } from "./server";
import { LiveDomainError } from "./live-errors";
export type Kind = "course" | "session" | "material";
type RecordRow<T> = { id: string; kind: Kind; data: T; revision: number };
function db() {
  if (!localDatabaseEnabled)
    throw new LiveDomainError(
      "UNAVAILABLE",
      "Configurez Supabase pour utiliser les classes.",
      503,
    );
  const d = localDb();
  d.exec(
    "create table if not exists classroom_records(id text primary key,kind text not null,data text not null,revision integer not null default 0,invite_hash text unique);create index if not exists classroom_records_kind on classroom_records(kind)",
  );
  return d;
}
function failed(error: unknown) {
  console.error("Classroom storage failure", error);
  throw new LiveDomainError(
    "UNAVAILABLE",
    "Le stockage de la classe est temporairement indisponible.",
    503,
  );
}
export async function readRecord<T>(
  kind: Kind,
  id: string,
): Promise<RecordRow<T> | null> {
  if (configured) {
    const r = await service()
      .from("classroom_records")
      .select("id,kind,data,revision")
      .eq("kind", kind)
      .eq("id", id)
      .maybeSingle();
    if (r.error) failed(r.error);
    return r.data as RecordRow<T> | null;
  }
  const row = db()
    .prepare("select * from classroom_records where kind=? and id=?")
    .get(kind, id) as { data: string; revision: number } | undefined;
  if (row)
    return { id, kind, data: JSON.parse(row.data), revision: row.revision };
  return null;
}
export async function listRecords<T>(kind: Kind) {
  if (configured) {
    const r = await service()
      .from("classroom_records")
      .select("id,kind,data,revision")
      .eq("kind", kind)
      .order("created_at", { ascending: false })
      .limit(500);
    if (r.error) failed(r.error);
    return r.data as RecordRow<T>[];
  }
  return (
    db()
      .prepare(
        "select * from classroom_records where kind=? order by rowid desc",
      )
      .all(kind) as { id: string; data: string; revision: number }[]
  ).map((r) => ({
    id: r.id,
    kind,
    data: JSON.parse(r.data) as T,
    revision: r.revision,
  }));
}
export async function findInvitation<T>(hash: string) {
  if (configured) {
    const r = await service()
      .from("classroom_records")
      .select("id,kind,data,revision")
      .eq("kind", "session")
      .eq("invite_hash", hash)
      .maybeSingle();
    if (r.error) failed(r.error);
    return r.data as RecordRow<T> | null;
  }
  const row = db()
    .prepare("select id from classroom_records where invite_hash=?")
    .get(hash) as { id: string } | undefined;
  return row ? readRecord<T>("session", row.id) : null;
}
export async function insertRecord<T>(
  kind: Kind,
  id: string,
  data: T,
  inviteHash?: string,
) {
  if (configured) {
    const r = await service()
      .from("classroom_records")
      .insert({ id, kind, data, invite_hash: inviteHash || null });
    if (r.error) failed(r.error);
  } else
    db()
      .prepare(
        "insert into classroom_records(id,kind,data,invite_hash) values(?,?,?,?)",
      )
      .run(id, kind, JSON.stringify(data), inviteHash || null);
}
export async function mutateRecord<T, R>(
  kind: Kind,
  id: string,
  fn: (data: T) => R,
): Promise<R> {
  for (let n = 0; n < 30; n++) {
    const record = await readRecord<T>(kind, id);
    if (!record)
      throw new LiveDomainError("NOT_FOUND", "Ressource introuvable.", 404);
    const result = fn(record.data);
    const inviteHash =
      (record.data as { inviteHash?: string }).inviteHash || null;
    let ok = false;
    if (configured) {
      const r = await service().rpc("classroom_compare_swap", {
        p_id: id,
        p_revision: record.revision,
        p_data: record.data,
        p_invite_hash: inviteHash,
      });
      if (r.error) failed(r.error);
      ok = r.data === true;
    } else
      ok =
        db()
          .prepare(
            "update classroom_records set data=?,revision=revision+1,invite_hash=? where id=? and revision=?",
          )
          .run(JSON.stringify(record.data), inviteHash, id, record.revision)
          .changes === 1;
    if (ok) {
      if (kind === "session") await notifyClassroom(id);
      return result;
    }
    await new Promise((r) => setTimeout(r, 5 + Math.random() * 30));
  }
  throw new LiveDomainError(
    "CONFLICT",
    "La classe reçoit beaucoup de réponses. Réessayez.",
    409,
  );
}
