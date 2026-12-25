"use client";
import { useClassroomUpdates } from "./useClassroomUpdates";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import QRCode from "qrcode";
import { liveRequest } from "@/lib/live-client";
import { ClassroomActivity, type ClassroomState } from "./ClassroomActivity";
import type { Course } from "@/lib/classroom";
const post = <T,>(path: string, body: unknown) =>
  liveRequest<T>("/api/classroom/" + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
function Brand() {
  return (
    <Image
      src="/ai-horizon-logo.png"
      width={180}
      height={57}
      alt="Alhorizon"
      className="mb-8"
    />
  );
}
export function ClassroomWorkspace() {
  const router = useRouter();
  const [courses, setCourses] = useState<Course[]>([]),
    [sessions, setSessions] = useState<{id:string;title:string;state:string;count:number;createdAt:string}[]>([]),
    [loaded,setLoaded]=useState(false),
    [materials, setMaterials] = useState<
      { id: string; name: string; pages: number }[]
    >([]),
    [quizzes, setQuizzes] = useState<{ id: string; title: string }[]>([]),
    [editing, setEditing] = useState(false),
    [editId, setEditId] = useState(""),
    [title, setTitle] = useState(""),
    [description, setDescription] = useState(""),
    [activities, setActivities] = useState<Course["activities"]>([]),
    [error, setError] = useState(""),
    [uploadMessage, setUploadMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const load = useCallback(
    () =>
      liveRequest<{ courses: Course[] }>("/api/classroom/courses")
        .then((r) => {setCourses(r.courses);setLoaded(true);setError('')})
        .catch((e) => setError(e.message)),
    [],
  );
  useEffect(() => {
    void load();
    void liveRequest<{sessions:typeof sessions}>("/api/classroom/sessions")
      .then((r) => setSessions(r.sessions)).catch((e) => setError(e.message));
    void liveRequest<{ materials: typeof materials }>(
      "/api/classroom/materials",
    )
      .then((r) => setMaterials(r.materials))
      .catch((e) => setError(e.message));
    void liveRequest<{ quizzes: typeof quizzes }>("/api/classroom/quizzes")
      .then((r) => setQuizzes(r.quizzes))
      .catch((e) => setError(e.message));
  }, [load]);
  async function upload(file: File) {
    setUploadMessage("");
    if (!file.size || file.size > 3 * 1024 * 1024) {
      setError(`Le PDF « ${file.name} » fait ${(file.size / 1024 / 1024).toFixed(1)} Mo. Choisissez un PDF non vide de 3 Mo maximum, ou compressez-le avant de l’ajouter.`);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.set("file", file);
      const m = await liveRequest<{ id: string; name: string; pages: number }>(
        "/api/classroom/materials",
        { method: "POST", body },
      );
      setMaterials((v) => [...v, m]);
      addPdfActivity(m);
      setUploadMessage(`« ${m.name} » importé (${m.pages} pages) et ajouté à la chronologie. Enregistrez le cours pour conserver cette activité.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function addPdfActivity(material: { id: string; name: string }) {
    setActivities((v) => v.some((a) => a.type === "pdf" && a.materialId === material.id) ? v : [...v, {
      id: crypto.randomUUID(), title: material.name.replace(/\.pdf$/i, "").trim().length >= 3 ? material.name.replace(/\.pdf$/i, "").slice(0, 160) : "Présentation PDF",
      type: "pdf", content: "", materialId: material.id, download: false,
    }]);
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (editId)
        await liveRequest("/api/classroom/courses/" + editId, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title,
            description,
            language: "fr",
            activities,
          }),
        });
      else
        await post("courses", {
          title,
          description,
          language: "fr",
          activities,
        });
      setEditId("");
      setEditing(false);
      setTitle("");
      setDescription("");
      setActivities([]);
      setUploadMessage("");
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function start(id: string) {
    setBusy(true);
    try {
      const result = await post<{ id: string; token: string }>("sessions", {
        courseId: id,
      });
      sessionStorage.setItem("class-invite-" + result.id, result.token);
      router.push("/admin/live/sessions/" + result.id);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="container max-w-6xl py-10">
      <Brand />
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <p className="eyebrow text-blue">ESPACE PRIVÉ · ADMINISTRATEUR</p>
          <h1 className="h2 mt-3">Vos classes Alhorizon</h1>
          <p className="text-slate mt-3">
            Préparez un cours, puis invitez votre groupe avec son QR code.
          </p>
        </div>
        <button
          className="btn btn-primary"
          disabled={!loaded}
          onClick={() => {
            setUploadMessage("");
            setEditId("");
            setTitle("");
            setDescription("");
            setActivities([]);
            setEditing(true);
          }}
        >
          Créer un cours
        </button>
      </div>
      <nav className="flex gap-5 my-7">
        <Link href="/dashboard/live">Bibliothèque de quiz existants</Link>
        <Link href="/admin">Administration</Link>
      </nav>
      {error && (
        <div className="live-error"><p role="alert">{error}</p>{!loaded&&<button className="btn btn-outline mt-3" onClick={()=>void load()}>Réessayer le chargement</button>}</div>
      )}
      {!editing && <div className="classroom-start-guide mt-7" aria-label="Les étapes de votre séance">
        <div><span>1</span><strong>Choisir un cours</strong><p>Vos PDF et quiz sont réunis dans sa chronologie.</p></div>
        <div><span>2</span><strong>Inviter le groupe</strong><p>Affichez le QR code. Un prénom suffit pour rejoindre.</p></div>
        <div><span>3</span><strong>Animer à votre rythme</strong><p>Présentez les pages, lancez un quiz, puis échangez.</p></div>
      </div>}
      {!editing && sessions.some((s) => s.state !== "completed") && <section className="live-card mt-7" aria-label="Classes à retrouver">
        <h2 className="text-xl font-semibold">Retrouver une classe</h2>
        <p className="text-slate mt-2">Reprenez votre séance après avoir fermé un onglet.</p>
        {sessions.filter((s) => s.state !== "completed").slice(0, 6).map((s) => <div key={s.id} className="classroom-session-row"><div><strong>{s.title}</strong><p className="text-sm text-slate">{s.state === "lobby" ? "En attente" : s.state === "paused" ? "En pause" : "En direct"} · {s.count} participant(s)</p></div><Link className="btn btn-outline" href={"/admin/live/sessions/"+s.id}>Ouvrir la classe</Link></div>)}
      </section>}
      {editing && (
        <form onSubmit={save} className="live-card my-8 space-y-5">
          <h2 className="text-2xl font-semibold">Préparer un cours</h2>
          <label className="block">
            Titre du cours
            <input
              className="field mt-2"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label className="block">
            Description
            <textarea
              className="field mt-2"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <div className="border p-5">
            <label className="block">
              <span className="block font-semibold mb-2">Ajouter un support PDF</span>
              <span className="btn btn-outline">Importer un PDF</span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                disabled={busy}
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void upload(file);
                  e.target.value = "";
                }}
              />
            </label>
            <p className="text-sm text-slate mt-2">
              PDF uniquement · 3 Mo maximum · 100 pages. Le support reste privé.
            </p>
            <p role="status" className="text-sm mt-2 text-green-800">{uploadMessage}</p>
            <p className="text-sm text-slate mt-3">PDF disponibles : ajoutez un support à la chronologie pour le présenter en classe.</p>
            {materials.map((m) => (
              <div key={m.id} className="text-sm mt-3 flex flex-wrap items-center justify-between gap-2">
                <span>{m.name} · {m.pages} pages</span>
                <button type="button" className="btn btn-outline" disabled={busy || activities.some((a) => a.type === "pdf" && a.materialId === m.id)} onClick={() => addPdfActivity(m)}>
                  {activities.some((a) => a.type === "pdf" && a.materialId === m.id) ? "Ajouté au cours" : "Ajouter au cours"}
                </button>
              </div>
            ))}
          </div>
          <h3 className="font-semibold">Chronologie des activités</h3>
          {activities.map((a, i) => (
            <div key={a.id} className="border p-5 space-y-3">
              <label className="block">
                Titre de l’activité
                <input
                  required
                  minLength={3}
                  className="field"
                  value={a.title}
                  onChange={(e) =>
                    setActivities((v) =>
                      v.map((x, n) =>
                        n === i ? { ...x, title: e.target.value } : x,
                      ),
                    )
                  }
                />
              </label>
              <label className="block">
                Format
                <select
                  className="field"
                  value={a.type}
                  onChange={(e) =>
                    setActivities((v) =>
                      v.map((x, n) =>
                        n === i
                          ? { ...x, type: e.target.value as typeof a.type }
                          : x,
                      ),
                    )
                  }
                >
                  <option value="text">Présentation texte / annonce</option>
                  <option value="link">Lien pédagogique HTTPS</option>
                  <option value="questions">Discussion et questions</option>
                  <option value="pdf">Présentation PDF</option>
                  <option value="quiz">Quiz ou sondage</option>
                </select>
              </label>
              {a.type === "pdf" && (
                <>
                  <label className="block">
                    Support PDF
                    <select
                      required
                      className="field"
                      value={a.materialId || ""}
                      onChange={(e) =>
                        setActivities((v) =>
                          v.map((x, n) =>
                            n === i ? { ...x, materialId: e.target.value } : x,
                          ),
                        )
                      }
                    >
                      <option value="">Choisir un PDF</option>
                      {materials.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <input
                      type="checkbox"
                      checked={!!a.download}
                      onChange={(e) =>
                        setActivities((v) =>
                          v.map((x, n) =>
                            n === i ? { ...x, download: e.target.checked } : x,
                          ),
                        )
                      }
                    />{" "}
                    Autoriser le téléchargement complet
                  </label>
                </>
              )}
              {a.type === "quiz" && (
                <label className="block">
                  Quiz publié
                  <select
                    required
                    className="field"
                    value={a.quizId || ""}
                    onChange={(e) =>
                      setActivities((v) =>
                        v.map((x, n) =>
                          n === i ? { ...x, quizId: e.target.value } : x,
                        ),
                      )
                    }
                  >
                    <option value="">Choisir un quiz</option>
                    {quizzes.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.title}
                      </option>
                    ))}
                  </select>
                  <span className="text-sm text-slate">
                    Créez ou publiez un quiz dans la bibliothèque avant de
                    l’ajouter.
                  </span>
                </label>
              )}
              {["text", "link"].includes(a.type) && (
                <label className="block">
                  {a.type === "link" ? "Adresse HTTPS" : "Contenu"}
                  <textarea
                    className="field"
                    value={a.content}
                    onChange={(e) =>
                      setActivities((v) =>
                        v.map((x, n) =>
                          n === i ? { ...x, content: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </label>
              )}
              <div className="flex gap-4">
                <button
                  type="button"
                  disabled={i === 0}
                  onClick={() =>
                    setActivities((v) => {
                      const n = [...v];
                      [n[i - 1], n[i]] = [n[i], n[i - 1]];
                      return n;
                    })
                  }
                >
                  ↑ Monter
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActivities((v) => v.filter((x) => x.id !== a.id))
                  }
                >
                  Retirer
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-outline"
            onClick={() =>
              setActivities((v) => [
                ...v,
                {
                  id: crypto.randomUUID(),
                  title: "",
                  type: "text",
                  content: "",
                  download: false,
                },
              ])
            }
          >
            Ajouter une activité
          </button>
          <div className="flex gap-4">
            <button
              className="btn btn-primary"
              disabled={busy || !activities.length}
            >
              {busy ? "Enregistrement…" : "Enregistrer le cours"}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setEditing(false)}
            >
              Fermer
            </button>
          </div>
        </form>
      )}
      <div id="formations" className="grid md:grid-cols-2 gap-6 mt-8">
        {courses.map((c) => (
          <article className="live-card" key={c.id}>
            <p className="eyebrow text-blue">{c.activities.length} activités</p>
            <h2 className="text-2xl font-semibold my-4">{c.title}</h2>
            <p className="text-slate mb-6">{c.description}</p>
            <div className="flex flex-wrap gap-3">
              <button
                className="btn btn-primary"
                disabled={busy}
                onClick={() => start(c.id)}
              >
                Démarrer une classe
              </button>
              <button
                className="btn btn-outline"
                onClick={() => {
                  setEditId(c.id);
                  setTitle(c.title);
                  setDescription(c.description);
                  setActivities(c.activities);
                  setEditing(true);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                Modifier
              </button>
            </div>
          </article>
        ))}
      </div>
      {loaded && !courses.length && !editing && (
        <div className="live-card mt-8">
          <h2 className="text-2xl font-semibold">Votre premier cours</h2>
          <p className="text-slate mt-3">
            Ajoutez une présentation, des liens et une discussion pour
            accueillir votre groupe.
          </p>
        </div>
      )}
    </div>
  );
}
type State = ClassroomState;
export function ClassroomJoin({ token }: { token: string }) {
  const [invite, setInvite] = useState<{ id: string; title: string } | null>(
      null,
    ),
    [joined, setJoined] = useState(""),
    [name, setName] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const restored = sessionStorage.getItem("class-session-" + token);
    if (restored) {
      const t = setTimeout(() => setJoined(restored), 0);
      return () => clearTimeout(t);
    }
    liveRequest<{ id: string; title: string }>(
      "/api/classroom/invitation/" + token,
    )
      .then(setInvite)
      .catch((e) => setError(e.message));
  }, [token]);
  if (joined) return <ClassroomRoom id={joined} />;
  async function join(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await post<{ id: string }>("join", { token, name });
      sessionStorage.setItem("class-session-" + token, r.id);
      setJoined(r.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="container max-w-lg py-14">
      <Brand />
      <p className="eyebrow text-blue">VOTRE CLASSE PRIVÉE</p>
      <h1 className="h2 mt-4">{invite?.title || "Bienvenue"}</h1>
      {error && (
        <p role="alert" className="live-error mt-6">
          {error}
        </p>
      )}
      {invite && (
        <form onSubmit={join} className="live-card mt-8 space-y-5">
          <label className="block">
            Prénom ou pseudonyme
            <input
              className="field mt-3"
              required
              minLength={2}
              maxLength={40}
              autoComplete="given-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button disabled={busy} className="btn btn-primary w-full">
            {busy ? "Connexion…" : "Rejoindre la classe"}
          </button>
          <p className="text-sm text-slate">Aucun compte nécessaire.</p>
        </form>
      )}
    </div>
  );
}
export function ClassroomRoom({
  id,
  admin = false,
}: {
  id: string;
  admin?: boolean;
}) {
  const activityRef = useRef<HTMLElement>(null);
  const [state, setState] = useState<State | null>(null),
    [error, setError] = useState(""),
    [connectionError, setConnectionError] = useState(""),
    [connected, setConnected] = useState(false),
    [busy, setBusy] = useState(false),
    [token, setToken] = useState(""),
    [qr, setQr] = useState(""),
    [text, setText] = useState(""),
    [notice, setNotice] = useState("");
  const refresh = useCallback(
    () =>
      liveRequest<State>(
        `/api/classroom/sessions/${id}${admin ? "?admin=1" : ""}`,
      )
        .then((r) => {
          setState(r);
          setConnected(true);
          setConnectionError("");
        })
        .catch((e) => {
          setConnected(false);
          setConnectionError(e.message);
        }),
    [id, admin],
  );
  useEffect(() => {
    void refresh();

    const restore = setTimeout(() => {
      if (admin) setToken(sessionStorage.getItem("class-invite-" + id) || "");
    }, 0);
    return () => {
      clearTimeout(restore);
    };
  }, [refresh, id, admin]);
  useEffect(() => {
    if (token)
      void QRCode.toDataURL(location.origin + "/class/" + token).then(setQr);
  }, [token]);
  useClassroomUpdates(id, refresh);
  const activityId = state?.activity?.id, questionId = state?.quiz?.question?.id;
  useEffect(() => {
    if (admin || !activityId) return;
    const frame = requestAnimationFrame(() => {
      activityRef.current?.focus({ preventScroll: true });
      activityRef.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [admin, activityId, questionId]);
  async function act(body: unknown) {
    setBusy(true);
    setError("");
    try {
      const r = await post<{ token?: string }>(`sessions/${id}/control`, body);
      if (r.token) {
        setToken(r.token);
        sessionStorage.setItem("class-invite-" + id, r.token);
      }
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await post(`sessions/${id}/questions`, { text });
      setText("");
      setNotice("Question envoyée à l’administrateur pour validation.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="container py-8">
      <Brand />
      {error && (
        <p role="alert" className="live-error">
          {error}
        </p>
      )}
      {connectionError && <p role="status" className="live-notice mb-4">Connexion en cours de rétablissement. {connectionError}</p>}
      {!state ? (
        <p role="status">Chargement de la classe…</p>
      ) : (
        <>
          <header className="flex flex-wrap justify-between gap-5">
            <div>
              <p className="eyebrow text-blue">
                {connected ? "● Connecté" : "Reconnexion…"} ·{" "}
                {state.person?.name || "Administration"}
              </p>
              <h1 className="h2 mt-3">{state.course.title}</h1>
            </div>
            <p className="classroom-count">{state.count} participant(s)</p>
          </header>
          {admin && (
            <div className="live-card mt-6 flex flex-wrap gap-3">
              {state.session.state === "lobby" && (
                <button
                  disabled={busy}
                  className="btn btn-primary"
                  onClick={() => act({ action: "start" })}
                >
                  Commencer
                </button>
              )}
              {state.session.state === "live" && (
                <button
                  disabled={busy}
                  className="btn btn-outline"
                  onClick={() => act({ action: "pause" })}
                >
                  Pause
                </button>
              )}
              {state.session.state === "paused" && (
                <button
                  disabled={busy}
                  className="btn btn-primary"
                  onClick={() => act({ action: "resume" })}
                >
                  Reprendre
                </button>
              )}
              {state.session.state !== "completed" && (
                <button
                  disabled={busy}
                  className="btn btn-outline"
                  onClick={() => {
                    if (confirm("Terminer cette classe ?"))
                      void act({ action: "end" });
                  }}
                >
                  Terminer
                </button>
              )}
              <button
                disabled={busy}
                className="btn btn-outline"
                onClick={() =>
                  act({ action: "joining", open: !state.session.joining })
                }
              >
                {state.session.joining
                  ? "Fermer les invitations"
                  : "Ouvrir les invitations"}
              </button>
              <button
                disabled={busy}
                className="btn btn-outline"
                onClick={() => act({ action: "rotate" })}
              >
                Régénérer l’invitation
              </button>
            </div>
          )}
          <div
            className={`grid ${admin ? "xl:grid-cols-[minmax(0,1fr)_280px]" : ""} gap-6 mt-7`}
          >
            {admin && (
              <aside className="live-card classroom-timeline xl:col-span-2">
                <h2 className="font-semibold mb-4">Chronologie</h2>
                <div className="classroom-timeline-items">
                {state.timeline?.map((a, i) => (
                  <button
                    key={a.id}
                    disabled={busy || state.session.state !== "live"}
                    aria-current={i === state.session.activity_index ? "step" : undefined}
                    className={`text-left p-3 border ${i === state.session.activity_index ? "text-blue font-semibold" : ""}`}
                    onClick={() => act({ action: "activity", index: i })}
                  >
                    {i + 1}. {a.title}
                  </button>
                ))}
                </div>
              </aside>
            )}
            <section
              ref={activityRef}
              tabIndex={-1}
              aria-label="Activité de la classe"
              className="live-card min-h-64"
              dir={state.course.language === "ar" ? "rtl" : "ltr"}
            >
              {state.activity ? (
                <>
                  <p className="eyebrow text-blue">EN DIRECT</p>
                  <ClassroomActivity
                    key={state.activity.id}
                    id={id}
                    data={state}
                    mode={admin ? "trainer" : "participant"}
                    busy={busy}
                    act={act}
                    answer={async (input) => {
                      setBusy(true);
                      setError("");
                      try {
                        await post(`sessions/${id}/answer`, input);
                        await refresh();
                      } catch (e) {
                        setError((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                </>
              ) : (
                <>
                  <h2 className="text-3xl font-semibold">
                    {state.session.state === "lobby"
                      ? "Bienvenue dans votre classe"
                      : state.session.state === "paused"
                        ? "La classe est en pause"
                        : "Merci de votre participation"}
                  </h2>
                  <p className="text-slate mt-5">
                    {state.session.state === "lobby"
                      ? "Vous êtes bien connecté. Gardez cette page ouverte : le formateur va commencer."
                      : state.session.state === "paused"
                        ? "La présentation reprendra dans un instant."
                        : "La séance est terminée."}
                  </p>
                  {state.session.state === "completed" && <div className="classroom-completion mt-6"><strong>Bravo pour ce premier pas !</strong><p className="mt-2">Retenez trois gestes : demander clairement, vérifier, protéger vos données.</p>{state.person && <p className="mt-3">Votre score : {state.person.score || 0} points. Le plus important reste ce que vous avez appris.</p>}{admin && <Link className="btn btn-primary mt-4" href="/admin/live">Retour aux cours</Link>}</div>}
                </>
              )}
              {admin && state.session.state === "live" && state.timeline && state.session.activity_index + 1 < state.timeline.length && <div className="classroom-next-activity"><div><p className="text-sm text-slate">Étape suivante</p><strong>{state.timeline[state.session.activity_index + 1].title}</strong></div><button className="btn btn-primary" disabled={busy} onClick={() => act({action:"activity",index:state.session.activity_index + 1})}>Activité suivante</button></div>}
              {state.questions.map((q) => (
                <blockquote
                  key={q.id}
                  className="border-l-4 border-blue pl-4 mt-6"
                >
                  {q.text}
                  {q.answered ? " · Répondu" : ""}
                  {admin && (
                    <div className="flex gap-4 mt-2">
                      <button
                        disabled={busy}
                        onClick={() =>
                          act({ action: "approve", questionId: q.id })
                        }
                      >
                        Publier
                      </button>
                      <button
                        disabled={busy}
                        onClick={() =>
                          act({ action: "answered", questionId: q.id })
                        }
                      >
                        Marquer répondue
                      </button>
                    </div>
                  )}
                </blockquote>
              ))}
              {!admin && state.session.state === "live" && (
                <form onSubmit={ask} className="border-t mt-8 pt-6">
                  <label>
                    Une question ?
                    <textarea
                      required
                      minLength={5}
                      maxLength={1000}
                      className="field mt-3"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                    />
                  </label>
                  <button className="btn btn-primary mt-3" disabled={busy}>
                    Envoyer
                  </button>
                  <p role="status" className="mt-3 text-sm">
                    {notice}
                  </p>
                </form>
              )}
            </section>
            {admin && (
              <aside className="live-card">
                <h2 className="font-semibold">Inviter le groupe</h2>
                <a
                  className="btn btn-outline mt-4"
                  href={"/present/" + id}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Ouvrir le projecteur
                </a>
                {qr && (
                  <Image
                    unoptimized
                    src={qr}
                    width={240}
                    height={240}
                    alt="Invitation QR de la classe"
                  />
                )}
                {token && (
                  <><button type="button" className="btn btn-primary mt-3 w-full" onClick={async () => {try {await navigator.clipboard.writeText(location.origin+"/class/"+token);setNotice("Lien d’invitation copié.");}catch {setNotice("Ouvrez l’invitation puis copiez son adresse.");}}}>Copier le lien d’invitation</button><a
                    className="text-blue break-all text-sm"
                    href={"/class/" + token}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Ouvrir l’invitation
                  </a><p role="status" className="text-sm mt-2">{notice}</p></>
                )}
                {!token && state.session.state !== "completed" && <p className="live-notice mt-4">Pour afficher un nouveau QR code, cliquez sur « Régénérer l’invitation ». Les personnes déjà connectées restent dans la classe.</p>}
                <p className="mt-4 text-sm text-slate">
                  L’invitation expire après 24 heures. Sa régénération révoque
                  l’ancien QR.
                </p>
                <Link href="/admin/live" className="block mt-6 text-blue">
                  Vos cours
                </Link>
              </aside>
            )}
          </div>
        </>
      )}
    </div>
  );
}
