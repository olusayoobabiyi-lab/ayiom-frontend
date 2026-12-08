import { useState, useEffect, useMemo, useRef } from "react";
import { motion } from "framer-motion";
import {
  FaBookOpen,
  FaChevronLeft,
  FaChevronRight,
  FaCopy,
  FaCheck,
  FaFont,
} from "react-icons/fa";
import headerBg from "@/assets/images/hero.png";
import api from "@/services/api";

const STORAGE_BIBLE_PREF = "ayw_bible_reader_pref";

function extractPlainVerseText(content = []) {
  return content
    .map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part.text === "string") return part.text;
      return "";
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

export default function BiblePage() {
  const [versions, setVersions] = useState([]);
  const [selectedVersionId, setSelectedVersionId] = useState("");
  const [books, setBooks] = useState([]);
  const [selectedBookId, setSelectedBookId] = useState("GEN");
  const [selectedChapter, setSelectedChapter] = useState(1);
  const [selectedVerse, setSelectedVerse] = useState("");
  const [chapterData, setChapterData] = useState(null);

  const [loadingVersions, setLoadingVersions] = useState(true);
  const [loadingBooks, setLoadingBooks] = useState(false);
  const [loadingChapter, setLoadingChapter] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [fontSize, setFontSize] = useState("md"); // sm | md | lg
  const [fontFamily, setFontFamily] = useState("serif"); // serif | sans
  const [activeNoteId, setActiveNoteId] = useState(null);
  const [copiedVerse, setCopiedVerse] = useState(null);

  const pendingVerseScrollRef = useRef(null);

  // Load saved reader preference once
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_BIBLE_PREF);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.bookId) setSelectedBookId(parsed.bookId);
        if (parsed.chapter) setSelectedChapter(parsed.chapter);
        if (parsed.fontSize) setFontSize(parsed.fontSize);
        if (parsed.fontFamily) setFontFamily(parsed.fontFamily);
      }
    } catch {
      // Ignore invalid localStorage
    }
  }, []);

  // Save reader preferences
  useEffect(() => {
    if (!selectedVersionId) return;
    try {
      localStorage.setItem(
        STORAGE_BIBLE_PREF,
        JSON.stringify({
          translationId: selectedVersionId,
          bookId: selectedBookId,
          chapter: selectedChapter,
          fontSize,
          fontFamily,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [selectedVersionId, selectedBookId, selectedChapter, fontSize, fontFamily]);

  // 1. Load active Bible versions configured by Admin
  useEffect(() => {
    async function loadVersions() {
      try {
        setLoadingVersions(true);
        setErrorMsg("");
        const res = await api.get("/bible/versions");
        const list = res.data.data || [];
        setVersions(list);

        if (list.length > 0) {
          let initialId = "";
          try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_BIBLE_PREF) || "{}");
            if (saved.translationId && list.some((v) => v.translationId === saved.translationId)) {
              initialId = saved.translationId;
            }
          } catch {
            // Ignore
          }
          if (!initialId) {
            const def = list.find((v) => v.isDefault) || list[0];
            initialId = def.translationId;
          }
          setSelectedVersionId(initialId);
        }
      } catch (err) {
        console.error("Failed to load Bible versions:", err);
        setErrorMsg("Unable to load Bible versions right now. Please try again later.");
      } finally {
        setLoadingVersions(false);
      }
    }
    loadVersions();
  }, []);

  // 2. Load books whenever selectedVersionId changes
  useEffect(() => {
    if (!selectedVersionId) return;
    let cancelled = false;

    async function loadBooks() {
      try {
        setLoadingBooks(true);
        setErrorMsg("");
        const res = await api.get(`/bible/${encodeURIComponent(selectedVersionId)}/books`);
        if (cancelled) return;
        const bookList = res.data.data?.books || [];
        setBooks(bookList);

        if (bookList.length > 0) {
          const matchedBook = bookList.find((b) => b.id === selectedBookId) || bookList[0];
          if (matchedBook.id !== selectedBookId) {
            setSelectedBookId(matchedBook.id);
            setSelectedChapter(matchedBook.firstChapterNumber || 1);
          } else if (selectedChapter > matchedBook.numberOfChapters) {
            setSelectedChapter(matchedBook.firstChapterNumber || 1);
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load books:", err);
          setErrorMsg("Unable to load Bible books for the selected version.");
        }
      } finally {
        if (!cancelled) setLoadingBooks(false);
      }
    }
    loadBooks();

    return () => {
      cancelled = true;
    };
  }, [selectedVersionId]);

  // 3. Load chapter content via backend proxy (records activity)
  useEffect(() => {
    if (!selectedVersionId || !selectedBookId || !selectedChapter) return;
    let cancelled = false;

    async function loadChapter() {
      try {
        setLoadingChapter(true);
        setErrorMsg("");
        setActiveNoteId(null);
        const verseQuery = pendingVerseScrollRef.current
          ? `?verse=${pendingVerseScrollRef.current}`
          : "";
        const res = await api.get(
          `/bible/${encodeURIComponent(selectedVersionId)}/books/${encodeURIComponent(selectedBookId)}/chapters/${selectedChapter}${verseQuery}`
        );
        if (cancelled) return;
        setChapterData(res.data.data);

        if (pendingVerseScrollRef.current) {
          const targetVerse = pendingVerseScrollRef.current;
          pendingVerseScrollRef.current = null;
          setTimeout(() => scrollToVerse(targetVerse, false), 120);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load chapter:", err);
          setErrorMsg(
            err.response?.data?.message || "Unable to load this Bible chapter. Please try another."
          );
          setChapterData(null);
        }
      } finally {
        if (!cancelled) setLoadingChapter(false);
      }
    }
    loadChapter();

    return () => {
      cancelled = true;
    };
  }, [selectedVersionId, selectedBookId, selectedChapter]);

  const activeVersion = useMemo(
    () => versions.find((v) => v.translationId === selectedVersionId) || null,
    [versions, selectedVersionId]
  );

  const activeBook = useMemo(
    () => books.find((b) => b.id === selectedBookId) || null,
    [books, selectedBookId]
  );

  const { oldTestament, newTestament, otherBooks } = useMemo(() => {
    const ot = [];
    const nt = [];
    const other = [];
    for (const b of books) {
      if (b.order >= 1 && b.order <= 39) ot.push(b);
      else if (b.order >= 40 && b.order <= 66) nt.push(b);
      else other.push(b);
    }
    return { oldTestament: ot, newTestament: nt, otherBooks: other };
  }, [books]);

  const chapterNumbers = useMemo(() => {
    if (!activeBook) return [1];
    const start = activeBook.firstChapterNumber || 1;
    const total = activeBook.numberOfChapters || 1;
    const list = [];
    for (let i = start; i <= total; i++) list.push(i);
    return list;
  }, [activeBook]);

  const verseItems = useMemo(() => {
    const content = chapterData?.chapter?.content || [];
    return content.filter((item) => item.type === "verse");
  }, [chapterData]);

  const verseNumbers = useMemo(() => verseItems.map((v) => v.number), [verseItems]);

  const footnotesMap = useMemo(() => {
    const map = new Map();
    const notes = chapterData?.chapter?.footnotes || [];
    for (const fn of notes) {
      map.set(fn.noteId, fn);
    }
    return map;
  }, [chapterData]);

  const scrollToVerse = (verseNum, shouldLog = true) => {
    const numStr = String(verseNum);
    setSelectedVerse(numStr);

    if (!verseNum) {
      window.scrollTo({ top: 320, behavior: "smooth" });
      return;
    }

    const el = document.getElementById(`verse-${verseNum}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    if (shouldLog && selectedVersionId && selectedBookId) {
      api
        .post("/bible/activity", {
          translationId: selectedVersionId,
          bookId: selectedBookId,
          bookName: activeBook?.commonName || activeBook?.name || selectedBookId,
          chapter: selectedChapter,
          verse: Number(verseNum),
        })
        .catch(() => {});
    }
  };

  const handleBookChange = (newBookId) => {
    const targetBook = books.find((b) => b.id === newBookId);
    setSelectedBookId(newBookId);
    setSelectedChapter(targetBook?.firstChapterNumber || 1);
    setSelectedVerse("");
  };

  const handleChapterChange = (newChapter) => {
    setSelectedChapter(Number(newChapter));
    setSelectedVerse("");
    window.scrollTo({ top: 320, behavior: "smooth" });
  };

  const handlePrevChapter = () => {
    if (chapterData?.previousChapterReference) {
      const ref = chapterData.previousChapterReference;
      setSelectedBookId(ref.book);
      setSelectedChapter(ref.chapter);
      setSelectedVerse("");
      window.scrollTo({ top: 320, behavior: "smooth" });
    } else if (selectedChapter > 1) {
      handleChapterChange(selectedChapter - 1);
    }
  };

  const handleNextChapter = () => {
    if (chapterData?.nextChapterReference) {
      const ref = chapterData.nextChapterReference;
      setSelectedBookId(ref.book);
      setSelectedChapter(ref.chapter);
      setSelectedVerse("");
      window.scrollTo({ top: 320, behavior: "smooth" });
    } else if (activeBook && selectedChapter < activeBook.numberOfChapters) {
      handleChapterChange(selectedChapter + 1);
    }
  };

  const handleCopyVerse = async (verseNum, content) => {
    const plain = extractPlainVerseText(content);
    const refLabel = `${activeBook?.commonName || selectedBookId} ${selectedChapter}:${verseNum} (${activeVersion?.shortName || selectedVersionId})`;
    const textToCopy = `"${plain}" — ${refLabel}`;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedVerse(verseNum);
      setTimeout(() => setCopiedVerse(null), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const fontSizeClasses =
    fontSize === "sm"
      ? "text-sm md:text-base leading-relaxed"
      : fontSize === "lg"
        ? "text-lg md:text-xl leading-loose"
        : "text-base md:text-lg leading-relaxed";

  const fontFamilyClass = fontFamily === "serif" ? "font-serif" : "font-sans";

  return (
    <div className="flex flex-col w-full bg-slate-50 min-h-screen">
      {/* Hero Banner */}
      <section className="relative w-full min-h-[280px] lg:h-[340px] bg-slate-950 flex items-center overflow-hidden pb-12 pt-16">
        <img
          src={headerBg}
          alt="Read Your Bible"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/85 to-black/60" />

        <div className="relative z-10 w-full max-w-[1700px] mx-auto px-6 md:px-12 lg:px-16 text-white pt-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="max-w-2xl space-y-3"
          >
            <span className="text-gold font-bold uppercase tracking-wider text-xs md:text-sm block">
              — THE HOLY SCRIPTURES
            </span>
            <h1 className="text-4xl md:text-5xl font-black uppercase tracking-wider leading-none">
              READ YOUR BIBLE
            </h1>
            <p className="text-slate-300 text-xs md:text-sm xl:text-base leading-relaxed font-medium">
              Study and meditate on the Word of God. Choose your preferred Bible version, book,
              chapter, and verse to read at your own pace.
            </p>
          </motion.div>
        </div>

        {/* Wave SVG */}
        <div className="absolute bottom-0 left-0 w-full overflow-hidden leading-none z-10 pointer-events-none">
          <svg
            viewBox="0 0 1440 120"
            preserveAspectRatio="none"
            className="relative block w-full h-[40px] md:h-[60px]"
          >
            <path fill="#B91C1C" d="M0,50 C320,118 1120,2 1440,60 L1440,120 L0,120Z" />
            <path fill="#f8fafc" d="M0,60 C320,120 1120,10 1440,70 L1440,120 L0,120Z" />
          </svg>
        </div>
      </section>

      {/* Main Reader Container */}
      <section className="w-full py-10 md:py-14">
        <div className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 md:px-10 space-y-6">
          {/* Sticky / Elevated Control Bar */}
          <div className="bg-white border border-slate-200/80 shadow-md rounded-2xl p-4 md:p-6 space-y-4">
            {/* Version Quick Pills (if <= 6 versions) & Controls Grid */}
            {versions.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mr-1">
                    Version:
                  </span>
                  {versions.map((ver) => (
                    <button
                      type="button"
                      key={ver.translationId}
                      onClick={() => setSelectedVersionId(ver.translationId)}
                      title={ver.name}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wider transition ${
                        ver.translationId === selectedVersionId
                          ? "bg-[#B91C1C] text-white shadow-sm"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {ver.shortName}
                    </button>
                  ))}
                </div>

                {/* Typography Controls */}
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center bg-slate-100 rounded-lg p-1 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setFontSize("sm")}
                      className={`px-2 py-1 rounded ${
                        fontSize === "sm" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                      }`}
                      title="Small Text"
                    >
                      A-
                    </button>
                    <button
                      type="button"
                      onClick={() => setFontSize("md")}
                      className={`px-2 py-1 rounded ${
                        fontSize === "md" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                      }`}
                      title="Normal Text"
                    >
                      A
                    </button>
                    <button
                      type="button"
                      onClick={() => setFontSize("lg")}
                      className={`px-2 py-1 rounded ${
                        fontSize === "lg" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                      }`}
                      title="Large Text"
                    >
                      A+
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setFontFamily((f) => (f === "serif" ? "sans" : "serif"))}
                    className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-bold transition"
                    title="Toggle Serif / Sans-serif"
                  >
                    <FaFont /> {fontFamily === "serif" ? "Serif" : "Sans"}
                  </button>
                </div>
              </div>
            )}

            {/* Selectors Row: Version, Book, Chapter, Verse */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Version Dropdown */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                  Translation / Version
                </label>
                <select
                  value={selectedVersionId}
                  onChange={(e) => setSelectedVersionId(e.target.value)}
                  disabled={loadingVersions || versions.length === 0}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-slate-800 focus:outline-none focus:border-[#B91C1C]"
                >
                  {versions.map((ver) => (
                    <option key={ver.translationId} value={ver.translationId}>
                      {ver.shortName} — {ver.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Book Dropdown */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                  Book
                </label>
                <select
                  value={selectedBookId}
                  onChange={(e) => handleBookChange(e.target.value)}
                  disabled={loadingBooks || books.length === 0}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-slate-800 focus:outline-none focus:border-[#B91C1C]"
                >
                  {oldTestament.length > 0 && (
                    <optgroup label="Old Testament">
                      {oldTestament.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.commonName || b.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {newTestament.length > 0 && (
                    <optgroup label="New Testament">
                      {newTestament.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.commonName || b.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {otherBooks.length > 0 && (
                    <optgroup label="Other Books">
                      {otherBooks.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.commonName || b.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              {/* Chapter Dropdown */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                  Chapter
                </label>
                <select
                  value={selectedChapter}
                  onChange={(e) => handleChapterChange(e.target.value)}
                  disabled={loadingBooks || chapterNumbers.length === 0}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-slate-800 focus:outline-none focus:border-[#B91C1C]"
                >
                  {chapterNumbers.map((num) => (
                    <option key={num} value={num}>
                      Chapter {num}
                    </option>
                  ))}
                </select>
              </div>

              {/* Verse Jump Dropdown */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                  Jump to Verse
                </label>
                <select
                  value={selectedVerse}
                  onChange={(e) => scrollToVerse(e.target.value)}
                  disabled={loadingChapter || verseNumbers.length === 0}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-slate-800 focus:outline-none focus:border-[#B91C1C]"
                >
                  <option value="">All Verses (Start of Chapter)</option>
                  {verseNumbers.map((num) => (
                    <option key={num} value={num}>
                      Verse {num}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Reading Surface */}
          <div className="bg-white border border-slate-200/80 shadow-card rounded-2xl overflow-hidden">
            {/* Chapter Header + Prev/Next Bar */}
            <div className="bg-slate-950 text-white px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-[#B91C1C]/30 border border-gold/30 flex items-center justify-center text-gold shrink-0">
                  <FaBookOpen />
                </span>
                <div>
                  <h2 className="text-xl md:text-2xl font-black uppercase tracking-wide leading-tight">
                    {activeBook?.commonName || activeBook?.name || selectedBookId} {selectedChapter}
                  </h2>
                  <p className="text-xs text-slate-400 font-semibold">
                    {activeVersion ? `${activeVersion.name} (${activeVersion.shortName})` : ""}
                    {chapterData?.numberOfVerses ? ` • ${chapterData.numberOfVerses} Verses` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrevChapter}
                  disabled={
                    loadingChapter ||
                    (!chapterData?.previousChapterReference && selectedChapter <= 1)
                  }
                  className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-lg border border-slate-700 transition"
                >
                  <FaChevronLeft /> Prev
                </button>
                <button
                  type="button"
                  onClick={handleNextChapter}
                  disabled={
                    loadingChapter ||
                    (!chapterData?.nextChapterReference &&
                      activeBook &&
                      selectedChapter >= activeBook.numberOfChapters)
                  }
                  className="inline-flex items-center gap-1.5 bg-[#B91C1C] hover:bg-red-800 disabled:opacity-40 text-white font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-lg transition"
                >
                  Next <FaChevronRight />
                </button>
              </div>
            </div>

            {/* Scripture Body */}
            <div className="p-6 sm:p-10 md:p-12">
              {loadingVersions || loadingChapter ? (
                <div className="py-20 text-center space-y-3">
                  <div className="w-8 h-8 border-4 border-[#B91C1C]/30 border-t-[#B91C1C] rounded-full animate-spin mx-auto" />
                  <p className="text-slate-400 text-xs font-bold uppercase tracking-wider">
                    Loading scripture...
                  </p>
                </div>
              ) : errorMsg ? (
                <div className="py-16 text-center space-y-3">
                  <p className="text-red-600 font-bold text-sm">{errorMsg}</p>
                </div>
              ) : chapterData?.chapter?.content ? (
                <div className={`space-y-3 text-slate-800 ${fontFamilyClass} ${fontSizeClasses}`}>
                  {chapterData.chapter.content.map((item, idx) => {
                    if (item.type === "heading") {
                      return (
                        <h3
                          key={`heading-${idx}`}
                          className="font-sans font-extrabold text-slate-900 text-base md:text-lg uppercase tracking-wide pt-5 pb-1 border-b border-slate-100"
                        >
                          {(item.content || []).join(" ")}
                        </h3>
                      );
                    }

                    if (item.type === "hebrew_subtitle") {
                      return (
                        <p
                          key={`sub-${idx}`}
                          className="italic text-slate-500 text-sm md:text-base pb-2"
                        >
                          {(item.content || []).join(" ")}
                        </p>
                      );
                    }

                    if (item.type === "line_break") {
                      return <div key={`lb-${idx}`} className="h-2" />;
                    }

                    if (item.type === "verse") {
                      const isHighlighted = String(item.number) === String(selectedVerse);
                      return (
                        <div
                          key={`verse-${item.number}`}
                          id={`verse-${item.number}`}
                          onClick={() => setSelectedVerse(String(item.number))}
                          className={`scroll-mt-32 rounded-xl px-3 py-2 transition-colors group relative cursor-pointer ${
                            isHighlighted
                              ? "bg-amber-50 border-l-4 border-[#D4AF37]"
                              : "hover:bg-slate-50/90"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="flex-grow">
                              <sup className="font-sans font-black text-[#B91C1C] text-xs mr-2 select-none">
                                {item.number}
                              </sup>
                              {(item.content || []).map((part, pIdx) => {
                                if (typeof part === "string") {
                                  return <span key={pIdx}>{part} </span>;
                                }
                                if (part && part.lineBreak) {
                                  return <br key={pIdx} />;
                                }
                                if (part && part.noteId !== undefined) {
                                  const note = footnotesMap.get(part.noteId);
                                  if (!note) return null;
                                  const isOpen = activeNoteId === part.noteId;
                                  return (
                                    <button
                                      type="button"
                                      key={pIdx}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveNoteId(isOpen ? null : part.noteId);
                                      }}
                                      title="View study footnote"
                                      className="inline-flex items-center justify-center font-sans text-[10px] font-bold bg-slate-200 hover:bg-[#D4AF37] text-slate-700 hover:text-slate-950 rounded px-1.5 py-0.5 mx-1 align-super transition"
                                    >
                                      {note.caller || "*"}
                                    </button>
                                  );
                                }
                                if (part && typeof part.text === "string") {
                                  return (
                                    <span
                                      key={pIdx}
                                      className={`${part.wordsOfJesus ? "text-[#991B1B]" : ""} ${
                                        part.poem && part.poem > 1 ? "pl-4 inline-block" : ""
                                      }`}
                                    >
                                      {part.text}{" "}
                                    </span>
                                  );
                                }
                                return null;
                              })}
                            </p>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyVerse(item.number, item.content);
                              }}
                              title="Copy verse"
                              className="opacity-0 group-hover:opacity-100 focus:opacity-100 shrink-0 text-slate-400 hover:text-[#B91C1C] p-1.5 rounded-lg transition font-sans text-xs"
                            >
                              {copiedVerse === item.number ? (
                                <FaCheck className="text-green-600" />
                              ) : (
                                <FaCopy />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return null;
                  })}

                  {/* Active Footnote Popover Banner */}
                  {activeNoteId !== null && footnotesMap.get(activeNoteId) && (
                    <div className="mt-6 p-4 rounded-xl bg-amber-50 border border-amber-200 font-sans text-xs md:text-sm text-slate-700 flex items-start justify-between gap-4">
                      <div>
                        <span className="font-extrabold text-[#B91C1C] uppercase tracking-wider text-[10px] block mb-1">
                          Study Footnote ({footnotesMap.get(activeNoteId).caller || "*"})
                        </span>
                        <p>{footnotesMap.get(activeNoteId).text}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveNoteId(null)}
                        className="text-slate-400 hover:text-slate-800 font-bold text-xs"
                      >
                        Close
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-16 text-center text-slate-400 text-sm">
                  Select a Bible version, book, and chapter to begin reading.
                </div>
              )}
            </div>

            {/* Bottom Chapter Navigation Footer */}
            {chapterData && (
              <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={handlePrevChapter}
                  disabled={!chapterData?.previousChapterReference && selectedChapter <= 1}
                  className="inline-flex items-center gap-2 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-800 font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-lg border border-slate-200 transition"
                >
                  <FaChevronLeft /> Previous Chapter
                </button>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider hidden sm:inline">
                  {activeBook?.commonName || selectedBookId} {selectedChapter} •{" "}
                  {activeVersion?.shortName}
                </span>
                <button
                  type="button"
                  onClick={handleNextChapter}
                  disabled={
                    !chapterData?.nextChapterReference &&
                    activeBook &&
                    selectedChapter >= activeBook.numberOfChapters
                  }
                  className="inline-flex items-center gap-2 bg-[#B91C1C] hover:bg-red-800 disabled:opacity-40 text-white font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-lg transition"
                >
                  Next Chapter <FaChevronRight />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
