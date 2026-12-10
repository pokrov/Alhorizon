"use client";
import { useClassroomUpdates } from "./useClassroomUpdates";
import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Maximize } from "lucide-react";
import { ClassroomActivity, type ClassroomState } from "./ClassroomActivity";
import { liveRequest } from "@/lib/live-client";
type Presentation = ClassroomState;
export function ClassroomProjector({ id }: { id: string }) {
  const [data, setData] = useState<Presentation | null>(null),
    [error, setError] = useState(""),
    [connected, setConnected] = useState(false);
  const refresh = useCallback(
    () =>
      liveRequest<Presentation>(`/api/classroom/sessions/${id}?view=presenter`)
        .then((r) => {
          setData(r);
          setConnected(true);
          setError("");
        })
        .catch((e) => {
          setConnected(false);
          setError(e.message);
        }),
    [id],
  );
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useClassroomUpdates(id, refresh);
  return (
    <div className="classroom-projector">
      <header>
        <Image
          src="/ai-horizon-logo.png"
          width={210}
          height={66}
          alt="Alhorizon"
        />
        <div>
          <span>{connected ? "● En direct" : "Reconnexion…"}</span>
          <button
            aria-label="Plein écran"
            onClick={() =>
              document.documentElement
                .requestFullscreen()
                .catch(() =>
                  setError("Utilisez le mode plein écran de votre navigateur."),
                )
            }
          >
            <Maximize size={22} />
          </button>
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      {data ? (
        <main>
          <p className="eyebrow">{data.course.title}</p>
          {data.activity ? (
            <>
              <ClassroomActivity
                key={data.activity.id}
                id={id}
                data={data}
                mode="presenter"
                busy={false}
              />
            </>
          ) : (
            <>
              <h1>
                {data.session.state === "lobby"
                  ? "Bienvenue dans votre classe"
                  : data.session.state === "paused"
                    ? "Une pause pour mieux apprendre"
                    : "Merci de votre participation"}
              </h1>
              <p className="presentation-content">
                {data.count} participant(s)
              </p>
            </>
          )}
          {data.questions.map((q) => (
            <blockquote key={q.id}>{q.text}</blockquote>
          ))}
        </main>
      ) : (
        <p>Chargement de la présentation…</p>
      )}
      <footer>ALHORIZON · APPRENDRE, COMPRENDRE, PRATIQUER</footer>
    </div>
  );
}
