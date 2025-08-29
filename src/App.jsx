import React, { useEffect, useMemo, useRef, useState } from "react";
import './App.css';
const TURN_SECONDS = 12;
const MIN_LEN = 4;

function useLocalStorage(key, initialValue) {
  const [state, setState] = useState(() => {
    try {
      const v = localStorage.getItem(key);
      return v != null ? JSON.parse(v) : initialValue;
    } catch {
      return initialValue;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {}
  }, [key, state]);
  return [state, setState];
}

async function isValidEnglishWord(word) {
  
  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(
        word
      )}`
    );
    if (!res.ok) return false;
    const data = await res.json();
    return Array.isArray(data) && data.length > 0;
  } catch (e) {
    return false;
  }
}

function sanitize(input) {
  return input.trim().toLowerCase();
}

function lastLetter(word) {
  if (!word) return "";
  for (let i = word.length - 1; i >= 0; i--) {
    const ch = word[i].toLowerCase();
    if (ch >= "a" && ch <= "z") return ch;
  }
  return "";
}

export default function App() {
  const [players] = useState(["Player 1", "Player 2"]);
  const [current, setCurrent] = useLocalStorage("sh_current", 0); 
  const [scores, setScores] = useLocalStorage("sh_scores", [0, 0]);
  const [history, setHistory] = useLocalStorage("sh_history", []);
  const [lastWord, setLastWord] = useLocalStorage("sh_lastWord", "");
  const [input, setInput] = useState("");
  const [seconds, setSeconds] = useState(TURN_SECONDS);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const inputRef = useRef(null);

  const needLetter = useMemo(() => lastLetter(lastWord), [lastWord]);

  useEffect(() => {
    setSeconds(TURN_SECONDS);
  }, [current]);

  useEffect(() => {
    const t = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          clearInterval(t);
          handleTimeout();
          return TURN_SECONDS; 
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [current]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [current]);

  function nextTurn() {
    setCurrent((c) => (c === 0 ? 1 : 0));
  }

  function updateScore(playerIndex, delta) {
    setScores((prev) => {
      const s = [...prev];
      s[playerIndex] += delta;
      return s;
    });
  }

  function handleTimeout() {
    setMessage(`${players[current]} ran out of time! -1 point.`);
    updateScore(current, -1);
    nextTurn();
  }

  function violatesStructure(word) {
    if (word.length < MIN_LEN) return `Word must be at least ${MIN_LEN} letters.`;
    if (!/^[a-zA-Z]+$/.test(word)) return "Letters only (A–Z).";
    if (history.includes(word)) return "This word was already used.";
    if (lastWord) {
      const required = needLetter;
      if (word[0] !== required) return `Must start with \"${required.toUpperCase()}\".`;
    }
    return "";
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (loading) return;

    const word = sanitize(input);
    setMessage("");

    const structureMsg = violatesStructure(word);
    if (structureMsg) {
      setMessage(`Invalid: ${structureMsg}`);
      updateScore(current, -1);
      setInput("");
      nextTurn();
      return;
    }

    setLoading(true);
    const ok = await isValidEnglishWord(word);
    setLoading(false);

    if (!ok) {
      setMessage("Invalid: Not a valid English word.");
      updateScore(current, -1);
      setInput("");
      nextTurn();
      return;
    }

   
    setHistory((h) => [...h, word]);
    setLastWord(word);
    updateScore(current, +1);
    setMessage("Nice!");
    setInput("");
    nextTurn();
  }

  function resetGame() {
    setScores([0, 0]);
    setHistory([]);
    setLastWord("");
    setCurrent(0);
    setInput("");
    setMessage("");
    setSeconds(TURN_SECONDS);
    inputRef.current?.focus();
  }

  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid gap-4">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">Shiritori — 2 Player</h1>
          <button
            className="px-4 py-2 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700"
            onClick={resetGame}
            aria-label="Reset game"
          >
            Reset
          </button>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className={`p-4 rounded-2xl border ${current === 0 ? "border-emerald-500" : "border-slate-800"} bg-slate-900`}>
            <div className="text-sm opacity-80">Player 1</div>
            <div className="text-3xl font-bold">{scores[0]}</div>
            {current === 0 && (
              <div className="mt-2 text-xs uppercase tracking-wide">Your turn</div>
            )}
          </div>

          <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900 flex flex-col items-center justify-center">
            <div className="text-sm opacity-80">Timer</div>
            <div className={`text-4xl font-extrabold ${seconds <= 3 ? "text-red-400" : ""}`}>{seconds}s</div>
            <div className="mt-2 text-xs opacity-70">per turn</div>
          </div>

          <div className={`p-4 rounded-2xl border ${current === 1 ? "border-emerald-500" : "border-slate-800"} bg-slate-900`}>
            <div className="text-sm opacity-80">Player 2</div>
            <div className="text-3xl font-bold">{scores[1]}</div>
            {current === 1 && (
              <div className="mt-2 text-xs uppercase tracking-wide">Your turn</div>
            )}
          </div>
        </section>

        <section className="grid md:grid-cols-3 gap-4">
          <div className="md:col-span-2 p-4 rounded-2xl bg-slate-900 border border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm opacity-80">Last word</div>
                <div className="text-xl font-semibold min-h-[1.5rem]">{lastWord || "—"}</div>
              </div>
              <div>
                <div className="text-sm opacity-80">Required start</div>
                <div className="text-xl font-semibold min-h-[1.5rem]">{needLetter ? needLetter.toUpperCase() : "Any"}</div>
              </div>
            </div>

            <form onSubmit={onSubmit} className="mt-4 flex gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`$${players[current]}: type your word…`}
                className="flex-1 px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 outline-none focus:ring-2 focus:ring-emerald-500"
                disabled={loading}
                aria-label="Enter word"
                maxLength={30}
                autoComplete="off"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60"
              >
                {loading ? "Checking…" : "Submit"}
              </button>
            </form>

            {message && (
              <div className="mt-3 text-sm">
                <span className="opacity-80">{message}</span>
              </div>
            )}

            <ul className="mt-4 text-sm space-y-1 opacity-80 list-disc list-inside">
              <li>Rules: ≥{MIN_LEN} letters, English words only, no repeats, must start with the last letter.</li>
              <li>Scoring: +1 correct; -1 invalid or timeout. Turn auto-switches.</li>
            </ul>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 max-h-72 overflow-auto">
            <div className="text-sm opacity-80 mb-2">Word History</div>
            {history.length === 0 ? (
              <div className="text-sm opacity-60">No words yet.</div>
            ) : (
              <ol className="text-sm space-y-1">
                {history.map((w, i) => (
                  <li key={w + i} className="flex items-center justify-between gap-2">
                    <span className="opacity-90">{i + 1}. {w}</span>
                    <span className="text-xs opacity-60">→ {lastLetter(w).toUpperCase()}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        <footer className="text-xs opacity-60 mt-2">
          Built for Nyntax Assessment — DictionaryAPI source: dictionaryapi.dev
        </footer>
      </div>
    </div>
  );
}
