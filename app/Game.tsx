"use client";

import { useState } from "react";
import Quiz from "./Quiz";
import Scene3D, { type Mood, type Pulse } from "./Scene3D";

/** The quiz with its 3D backdrop: the quiz reports its screen and each answer, the scene reacts. */
export default function Game({ aiAvailable }: { aiAvailable: boolean }) {
  const [mood, setMood] = useState<Mood>("home");
  const [pulse, setPulse] = useState<Pulse>({ kind: null, n: 0 });
  return (
    <>
      <Scene3D mood={mood} pulse={pulse} />
      <Quiz aiAvailable={aiAvailable} onMood={setMood} onPulse={(kind) => setPulse((p) => ({ kind, n: p.n + 1 }))} />
    </>
  );
}
