"use client";
import { useEffect, useRef, useState } from "react";
import { LiveQuestionInput } from "./LiveClient";
import type { state } from "@/lib/classroom";
export type ClassroomState = Awaited<ReturnType<typeof state>>;
export function PdfSlide({ url, label, allowZoom = true }: { url: string; label: string; allowZoom?: boolean }) {
  const ref = useRef<HTMLDivElement>(null),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0),
    [zoom, setZoom] = useState(1),
    [ready, setReady] = useState(false);
  useEffect(() => {
    let stopped = false;
    let destroy: (() => void) | undefined;
    const host = ref.current;
    const timer = setTimeout(() => {
      setReady(false);
      setError("");
    }, 0);
    async function render() {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc =
          "/vendor/pdfjs/pdf.worker.min.mjs";
        const loading = pdfjs.getDocument({
          url,

          disableFontFace: false,
        });
        destroy = () => {
          void loading.destroy();
        };
        const doc = await loading.promise,
          page = await doc.getPage(1);
        if (stopped || !host) return;
        const width = Math.min(host.clientWidth || 800, 1600),
          view = page.getViewport({ scale: 1 }),
          scale = width / view.width;
        const canvas = document.createElement("canvas"),
          viewport = page.getViewport({
            scale: scale * Math.min(devicePixelRatio || 1, 2),
          });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = "100%";
        canvas.style.height = "auto";
        canvas.setAttribute("aria-label", label);
        canvas.setAttribute("role", "img");
        host.replaceChildren(canvas);
        await page.render({ canvas, viewport }).promise;
        if (!stopped) setReady(true);
      } catch {
        if (!stopped)
          setError(
            "La page PDF n’a pas pu être affichée. Vérifiez la connexion et réessayez.",
          );
      }
    }
    void render();
    return () => {
      stopped = true;
      clearTimeout(timer);
      destroy?.();
      host?.replaceChildren();
    };
  }, [url, label, attempt, zoom]);
  return (
    <div>
      {allowZoom && <div className="classroom-pdf-tools mb-3"><div className="flex flex-wrap items-center gap-2"><button type="button" className="btn btn-outline" disabled={zoom <= 1} aria-label="Réduire le PDF" onClick={() => setZoom((v) => Math.max(1, v - 0.5))}>−</button><span aria-live="polite">{Math.round(zoom * 100)} %</span><button type="button" className="btn btn-outline" disabled={zoom >= 3} aria-label="Agrandir le PDF" onClick={() => setZoom((v) => Math.min(3, v + 0.5))}>+ Agrandir</button></div><p className="text-sm text-slate mt-2">Agrandissez puis faites glisser la page pour lire.</p></div>}
      <div className="classroom-pdf" style={{overflowX:"auto"}}>
      <div ref={ref} style={{width:`${zoom * 100}%`,minWidth:"100%"}} />
      {!ready && !error && <p role="status">Chargement de la page…</p>}
      {error && (
        <div role="alert" className="live-error"><p>{error}</p><button className="btn btn-outline mt-3" onClick={() => setAttempt((n) => n + 1)}>Réessayer l’affichage</button></div>
      )}
      </div>
    </div>
  );
}
export function ClassroomActivity({
  id,
  data,
  mode,
  busy,
  act,
  answer,
}: {
  id: string;
  data: ClassroomState;
  mode: "trainer" | "participant" | "presenter";
  busy: boolean;
  act?: (body: unknown) => void;
  answer?: (input: unknown) => void;
}) {
  const [browse, setBrowse] = useState<number | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const { activity, pdf, quiz } = data;
  if (!activity) return null;
  const admin = mode === "trainer";
  const page =
    pdf?.follow || browse === null
      ? pdf?.page
      : Math.min(browse, pdf?.released || 1);
  const run = quiz?.run,
    question = quiz?.question;
  const seconds = run?.deadline
    ? Math.max(0, Math.ceil((run.deadline - clock) / 1000))
    : null;
  return (
    <>
      <h2 className="text-3xl font-semibold my-5">{activity.title}</h2>
      {activity.type === "text" && (
        <p className="whitespace-pre-wrap text-xl leading-relaxed">
          {activity.content}
        </p>
      )}
      {activity.type === "link" &&
        (mode === "presenter" ? (
          <p>Une ressource est disponible sur vos appareils.</p>
        ) : (
          <a
            href={activity.content}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
          >
            Ouvrir la ressource
          </a>
        ))}
      {pdf && (
        <>
          <div className="flex flex-wrap gap-3 items-center mb-5">
            <strong>
              Page {page} / {pdf.pages}
            </strong>
            <span className="text-sm text-slate">
              {pdf.follow
                ? "Suivre le formateur"
                : "Exploration des pages publiées"}
            </span>
            {(admin || (!pdf.follow && mode === "participant")) && (
              <>
                <button
                  className="btn btn-outline"
                  disabled={busy || page === 1}
                  onClick={() =>
                    admin
                      ? act?.({ action: "slide", page: page! - 1 })
                      : setBrowse(page! - 1)
                  }
                >
                  Page précédente
                </button>
                <button
                  className="btn btn-outline"
                  disabled={busy || page === (admin ? pdf.pages : pdf.released)}
                  onClick={() =>
                    admin
                      ? act?.({ action: "slide", page: page! + 1 })
                      : setBrowse(page! + 1)
                  }
                >
                  Page suivante
                </button>
              </>
            )}
            {admin && (
              <button
                className="btn btn-outline"
                disabled={busy}
                onClick={() => act?.({ action: "follow", open: !pdf.follow })}
              >
                {pdf.follow
                  ? "Autoriser l’exploration"
                  : "Revenir au suivi formateur"}
              </button>
            )}
            {mode === "participant" && !pdf.follow && (
              <button
                className="btn btn-outline"
                onClick={() => setBrowse(null)}
              >
                Revenir au direct
              </button>
            )}
            {pdf.download && mode !== "presenter" && (
              <a
                className="btn btn-outline"
                href={`/api/classroom/sessions/${id}/pdf/${pdf.id}`}
              >
                Télécharger le PDF
              </a>
            )}
          </div>
          <PdfSlide
            allowZoom={mode !== "presenter"}
            url={`/api/classroom/sessions/${id}/pdf/${pdf.id}?page=${page}`}
            label={`Page ${page} : ${pdf.name}`}
          />
        </>
      )}
      {quiz && (
        <>
          <div className="flex justify-between gap-3 mb-5">
            <span>
              Question {(run?.index ?? 0) + 1} / {quiz.questionCount}
            </span>
            {seconds !== null && (
              <strong className="live-timer">{seconds}s</strong>
            )}
          </div>
          {question && (
            <>
              <h3 className="text-2xl font-semibold my-5">{question.text}</h3>
              {mode === "participant" && !quiz.answered && run?.state === "active" && seconds !== 0 && <p className="classroom-answer-hint mb-4">{["single","true_false","poll"].includes(question.type) ? "Touchez une réponse pour l’enregistrer." : question.type === "multiple" ? "Cochez vos réponses, puis appuyez sur « Valider mes réponses »." : "Prenez votre temps, puis envoyez votre réponse."}</p>}
              <LiveQuestionInput
                key={question.id}
                question={question}
                mode={mode}
                language={data.course.language}
                active={run?.state === "active" && seconds !== 0}
                answered={!!quiz.answered}
                busy={busy}
                revealed={run?.state === "results"}
                results={quiz.results}
                onAnswer={(input) => answer?.(input)}
              />
              {quiz.answered && mode === "participant" && (
                <p role="status" className="mt-5 font-semibold">
                  Réponse enregistrée.
                  {run?.state === "results"
                    ? ` ${quiz.points || 0} points.`
                    : ""}
                </p>
              )}
              {mode === "participant" && !quiz.answered && (seconds === 0 || run?.state === "locked") && <p role="status" className="live-notice mt-4">Les réponses sont fermées. Le formateur va afficher la correction.</p>}
              {run?.state === "results" && question.explanation && (
                <p className="mt-5 text-slate">{question.explanation}</p>
              )}
            </>
          )}
          {admin && (
            <div className="flex flex-wrap gap-3 mt-6">
              {!question && (
                <button
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={() => act?.({ action: "quiz-start" })}
                >
                  Lancer le quiz
                </button>
              )}
              {run?.state === "active" && (
                <button
                  className="btn btn-outline"
                  disabled={busy}
                  onClick={() => act?.({ action: "quiz-lock" })}
                >
                  Verrouiller les réponses
                </button>
              )}
              {["active", "locked"].includes(run?.state || "") && (
                <button
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={() => act?.({ action: "quiz-reveal" })}
                >
                  Révéler les résultats
                </button>
              )}
              {run?.state === "results" &&
                run.index + 1 < quiz.questionCount && (
                  <button
                    className="btn btn-primary"
                    disabled={busy}
                    onClick={() => act?.({ action: "quiz-next" })}
                  >
                    Question suivante
                  </button>
                )}
              <p>
                {quiz.answerCount || 0} / {data.count} réponses
              </p>
            </div>
          )}
          {!admin && !question && <p className="live-notice">Le quiz commencera bientôt. Gardez cette page ouverte : la première question apparaîtra ici.</p>}
          {admin &&
            quiz.pending?.map((r) => (
              <div key={r.id} className="border-t mt-4 pt-4">
                <p>{r.text}</p>
                <button
                  disabled={busy}
                  className="btn btn-outline mt-2"
                  onClick={() =>
                    act?.({ action: "moderate", questionId: r.id })
                  }
                >
                  Afficher cette réponse
                </button>
              </div>
            ))}
        </>
      )}
      {data.leaderboard?.length > 0 && (
        <div className="mt-6">
          <h3 className="font-semibold">Classement</h3>
          {data.leaderboard.slice(0, 10).map((p, i) => (
            <p key={i} className="flex justify-between py-2 border-b">
              <span>
                {i + 1}. {p.name}
              </span>
              <strong>{p.score} points</strong>
            </p>
          ))}
        </div>
      )}
    </>
  );
}
