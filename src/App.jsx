import { useState, useEffect, useRef, useCallback } from "react";
import Navbar from "./components/Navbar";

// Simple debounce helper
const debounce = (fn, delay = 400) => {
  let timeout;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), delay);
  };
};

export default function App() {
  // Theme & font state - lazy initialization
  const [dark, setDark] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem("dark") === "true" : false
  );
  const [font, setFont] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem("font") || "sans-serif" : "sans-serif"
  );

  // Dictionary states
  const [word, setWord] = useState("");
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [inputError, setInputError] = useState(false);

  // Audio playback
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef(null);

  // Effect for theme & font
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("dark", dark);
    document.documentElement.style.fontFamily = font;
    localStorage.setItem("font", font);
  }, [dark, font]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  // Handle audio play/pause
  const handleAudio = () => {
    if (!data[0]) return;
    const audioUrl = data[0].phonetics.find((p) => p.audio)?.audio;
    if (!audioUrl) return;

    if (!audioRef.current) {
      audioRef.current = new Audio(audioUrl);
      audioRef.current.onended = () => setIsPlaying(false);
    }

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  // API fetch function
  const searchWord = useCallback(
    async (customWord) => {
      const query = customWord || word;
      if (!query.trim()) {
        setInputError(true);
        return;
      }

      // Reset audio when searching new word
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      setIsPlaying(false);

      setInputError(false);
      setLoading(true);
      try {
        // URL dagi bo'sh joy olib tashlandi
        const res = await fetch(
          `https://api.dictionaryapi.dev/api/v2/entries/en/${query}`
        );
        const result = await res.json();
        if (!res.ok) {
          setError(result);
          setData([]);
        } else {
          setData(result);
          setError(null);
        }
      } catch {
        setError({ message: "Network error" });
        setData([]);
      }
      setLoading(false);
    },
    [word]
  );

  // Fixed debounce - useRef bilan
  const debouncedSearch = useRef(
    debounce((val) => searchWord(val), 500)
  ).current;

  return (
    <div className="min-h-screen w-full max-w-4xl flex flex-col mx-auto px-10">
      <Navbar dark={dark} setDark={setDark} font={font} setFont={setFont} />

      <div className="relative w-full pt-14">
        {/* Search Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            searchWord();
          }}
          className="relative"
        >
          <input
            type="text"
            placeholder="Write a word..."
            value={word}
            onChange={(e) => {
              const val = e.target.value;
              setWord(val);
              if (!val.trim()) {
                setInputError(true);
              } else {
                setInputError(false);
                debouncedSearch(val);
              }
            }}
            className={`w-full rounded-2xl py-4 pl-4 pr-12 outline-none transition ${inputError
                ? "border border-red-500 bg-red-50 focus:ring-red-200"
                : "bg-gray-100 dark:bg-[#1F1F1F] focus:ring-2"
              }`}
          />
          <button
            type="submit"
            aria-label="Search word"
            className="absolute right-4 top-1/2 transform -translate-y-1/2 text-purple-700"
          >
            🔍
          </button>
          {inputError && (
            <p className="text-red-500 mt-2">Whoops, can't be empty...</p>
          )}
        </form>

        {/* Loading */}
        {loading && (
          <div className="flex flex-col gap-4 w-full items-center justify-center pt-20">
            <div className="w-16 h-16 border-4 border-transparent border-t-purple-600 rounded-full animate-spin" />
          </div>
        )}

        {/* Dictionary Data */}
        {data.length > 0 && (
          <div className="pt-12">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-5xl font-bold dark:text-white">{data[0].word}</h1>
                <p className="text-purple-600 text-xl mt-2">
                  {data[0].phonetic || ""}
                </p>
              </div>
              <button
                onClick={handleAudio}
                aria-label={isPlaying ? "Pause pronunciation" : "Play pronunciation"}
                className="w-14 h-14 bg-purple-100 dark:bg-purple-900 flex items-center justify-center rounded-full transition hover:scale-105 mt-4 sm:mt-0"
              >
                {isPlaying ? "⏸" : "▶"}
              </button>
            </div>

            {data[0].meanings.map((meaning) => (
              <div key={meaning.partOfSpeech} className="mt-10">
                <h3 className="font-semibold dark:text-white">{meaning.partOfSpeech}</h3>
                <p className="text-gray-400 mt-6">Meaning</p>
                <ul className="mt-4 space-y-3 list-disc pl-6 marker:text-purple-600">
                  {meaning.definitions.map((def, j) => (
                    <li key={j} className="dark:text-gray-200">
                      {def.definition}
                      {def.example && (
                        <p className="text-gray-400 mt-2">"{def.example}"</p>
                      )}
                    </li>
                  ))}
                </ul>

                {meaning.synonyms.length > 0 && (
                  <div className="flex gap-4 mt-6 flex-wrap">
                    <span className="text-gray-400">Synonyms:</span>
                    {meaning.synonyms.map((syn, index) => (
                      <span
                        key={index}
                        onClick={() => {
                          setWord(syn);
                          searchWord(syn);
                        }}
                        className="text-purple-600 font-semibold cursor-pointer hover:underline"
                        tabIndex={0}
                      >
                        {syn}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {data[0].sourceUrls && (
              <p className="mt-10 text-sm text-gray-400">
                Source:{" "}
                <a
                  href={data[0].sourceUrls[0]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  {data[0].sourceUrls[0]}
                </a>
              </p>
            )}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="text-center mt-20">
            <div className="text-5xl mb-6">😕</div>
            <h2 className="text-xl font-semibold dark:text-white">
              {error.title || "No Definitions Found"}
            </h2>
            <p className="text-gray-400 mt-4 max-w-md mx-auto">
              {error.message || error.resolution || "Sorry, we couldn't find definitions for the word you were looking for."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}