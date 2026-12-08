import { useParams, Link } from "react-router-dom";
import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FaArrowLeft,
  FaChevronLeft,
  FaChevronRight,
  FaTimes,
  FaCalendarAlt,
  FaImages,
  FaVideo,
  FaPlay,
} from "react-icons/fa";
import api from "@/services/api";
import { getAlbumYear, parseVideoSource } from "@/utils/mediaHelpers";

export default function GalleryAlbumPage() {
  const { id } = useParams();
  const [album, setAlbum] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mediaFilter, setMediaFilter] = useState("all"); // all | photos | videos
  const [activeMediaIndex, setActiveMediaIndex] = useState(null);

  useEffect(() => {
    async function fetchAlbumDetails() {
      try {
        setLoading(true);
        const res = await api.get(`/gallery/albums/${id}`);
        setAlbum(res.data.data);
      } catch (err) {
        console.error("Failed to load album details:", err);
        setAlbum(null);
      } finally {
        setLoading(false);
      }
    }
    fetchAlbumDetails();
  }, [id]);

  const photos = useMemo(() => album?.images || [], [album]);
  const videos = useMemo(() => album?.videos || [], [album]);

  const allMedia = useMemo(() => {
    const photoItems = photos.map((url, idx) => ({
      id: `photo-${idx}`,
      kind: "photo",
      url,
      title: `${album?.title || "Program"} - Photo ${idx + 1}`,
    }));
    const videoItems = videos.map((vid, idx) => {
      const parsed = parseVideoSource(vid.url);
      return {
        id: vid._id || `video-${idx}`,
        kind: "video",
        url: vid.url,
        title: vid.title || `Short Video ${idx + 1}`,
        thumbnail: vid.thumbnail || parsed.thumbnail,
        parsed,
      };
    });

    if (mediaFilter === "photos") return photoItems;
    if (mediaFilter === "videos") return videoItems;
    return [...photoItems, ...videoItems];
  }, [photos, videos, album?.title, mediaFilter]);

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (activeMediaIndex === null || allMedia.length === 0) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setActiveMediaIndex(null);
      if (e.key === "ArrowRight") {
        setActiveMediaIndex((prev) => (prev + 1) % allMedia.length);
      }
      if (e.key === "ArrowLeft") {
        setActiveMediaIndex((prev) => (prev - 1 + allMedia.length) % allMedia.length);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeMediaIndex, allMedia.length]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-white">
        <p className="text-slate-400 font-bold uppercase tracking-wider animate-pulse">
          Loading program media...
        </p>
      </div>
    );
  }

  if (!album) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
        <h2 className="text-3xl font-extrabold text-slate-800 mb-4">Program Album Not Found</h2>
        <p className="text-slate-600 mb-6">
          The gallery program you are looking for does not exist or has been removed.
        </p>
        <Link
          to="/gallery"
          className="bg-[#B91C1C] hover:bg-red-800 text-white font-bold text-xs uppercase tracking-wider px-6 py-3.5 rounded flex items-center gap-2 transition"
        >
          <FaArrowLeft /> BACK TO GALLERY
        </Link>
      </div>
    );
  }

  const albumYear = getAlbumYear(album);
  const activeItem = activeMediaIndex !== null ? allMedia[activeMediaIndex] : null;

  const handleNextMedia = () => {
    setActiveMediaIndex((prev) => (prev + 1) % allMedia.length);
  };

  const handlePrevMedia = () => {
    setActiveMediaIndex((prev) => (prev - 1 + allMedia.length) % allMedia.length);
  };

  return (
    <div className="flex flex-col w-full bg-white">
      {/* Album Header Section */}
      <section className="relative w-full min-h-[280px] md:h-[320px] bg-slate-950 flex items-center overflow-hidden pb-12 pt-16">
        <img
          src={album.coverImage}
          alt={album.title}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/85 to-black/60" />

        <div className="relative z-10 w-full max-w-[1700px] mx-auto px-6 md:px-12 lg:px-16 text-white pt-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold uppercase tracking-wider">
              <Link
                to={`/gallery?year=${albumYear}`}
                className="inline-flex items-center gap-2 text-slate-300 hover:text-white transition"
              >
                <FaArrowLeft /> BACK TO {albumYear} PROGRAMS
              </Link>
              <span className="text-slate-600">/</span>
              <Link to="/gallery" className="text-gold hover:underline">
                ALL YEARS
              </Link>
            </div>

            <div className="space-y-2 max-w-3xl">
              <div className="flex flex-wrap items-center gap-3 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                <span className="inline-flex items-center gap-1.5">
                  <FaCalendarAlt className="text-gold" />
                  {album.date}
                </span>
                <span>&bull;</span>
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <FaImages className="text-gold" /> {photos.length} Photo
                  {photos.length === 1 ? "" : "s"}
                </span>
                {videos.length > 0 && (
                  <>
                    <span>&bull;</span>
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                      <FaVideo className="text-gold" /> {videos.length} Short Video
                      {videos.length === 1 ? "" : "s"}
                    </span>
                  </>
                )}
              </div>
              <h1 className="text-2xl md:text-4xl font-black uppercase tracking-wider leading-tight">
                {album.title}
              </h1>
              <p className="text-slate-300 text-xs md:text-sm font-medium leading-relaxed">
                {album.description}
              </p>
            </div>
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
            <path fill="#ffffff" d="M0,60 C320,120 1120,10 1440,70 L1440,120 L0,120Z" />
          </svg>
        </div>
      </section>

      {/* Media Filter & Grid Section */}
      <section className="w-full py-16 bg-white">
        <div className="w-full max-w-[1700px] mx-auto px-6 md:px-12 lg:px-16 space-y-8">
          {/* Filter Tabs */}
          {(photos.length > 0 || videos.length > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMediaFilter("all");
                    setActiveMediaIndex(null);
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-extrabold uppercase tracking-wider transition ${
                    mediaFilter === "all"
                      ? "bg-[#B91C1C] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  All Media ({photos.length + videos.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMediaFilter("photos");
                    setActiveMediaIndex(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold uppercase tracking-wider transition ${
                    mediaFilter === "photos"
                      ? "bg-[#B91C1C] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <FaImages /> Photos ({photos.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMediaFilter("videos");
                    setActiveMediaIndex(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold uppercase tracking-wider transition ${
                    mediaFilter === "videos"
                      ? "bg-[#B91C1C] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <FaVideo /> Short Videos ({videos.length})
                </button>
              </div>
              <p className="text-xs text-slate-400 font-semibold">
                Click any photo or video to open fullscreen viewer
              </p>
            </div>
          )}

          {allMedia.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6">
              {allMedia.map((item, index) => (
                <motion.div
                  key={item.id}
                  whileHover={{ scale: 1.02 }}
                  onClick={() => setActiveMediaIndex(index)}
                  className="aspect-square bg-slate-900 rounded-xl overflow-hidden shadow-sm border border-slate-100 cursor-pointer relative group"
                >
                  {item.kind === "photo" ? (
                    <>
                      <img
                        src={item.url}
                        alt={item.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-all duration-300 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 font-extrabold text-xs tracking-widest uppercase">
                        View Photo
                      </div>
                    </>
                  ) : (
                    <>
                      {item.thumbnail ? (
                        <img
                          src={item.thumbnail}
                          alt={item.title}
                          className="w-full h-full object-cover opacity-85 transition-transform duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : item.parsed.kind === "video" ? (
                        <video
                          src={item.parsed.src}
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover opacity-85"
                        />
                      ) : (
                        <div className="w-full h-full bg-slate-900 flex items-center justify-center text-slate-500">
                          <FaVideo className="text-4xl" />
                        </div>
                      )}

                      <div className="absolute inset-0 bg-black/30 group-hover:bg-black/45 transition-all flex flex-col items-center justify-center gap-2 p-4">
                        <span className="w-14 h-14 rounded-full bg-[#B91C1C] text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform pl-1">
                          <FaPlay />
                        </span>
                        {item.title && (
                          <span className="text-white text-xs font-bold text-center line-clamp-2 drop-shadow">
                            {item.title}
                          </span>
                        )}
                      </div>

                      <div className="absolute top-3 left-3 bg-black/75 text-gold px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                        <FaVideo /> Short Video
                      </div>
                    </>
                  )}
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="py-16 text-center text-slate-400 font-medium">
              No {mediaFilter === "videos" ? "videos" : mediaFilter === "photos" ? "photos" : "media"}{" "}
              available for this program yet.
            </div>
          )}
        </div>
      </section>

      {/* Lightbox Pop-up Overlay (Photos & Videos) */}
      <AnimatePresence>
        {activeItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/95 backdrop-blur-sm z-[99999] flex flex-col items-center justify-center p-6"
          >
            {/* Header / Close button */}
            <div className="absolute top-6 left-6 right-6 flex items-center justify-between text-white">
              <span className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                {activeItem.kind === "video" ? <FaVideo className="text-gold" /> : <FaImages className="text-gold" />}
                Item {activeMediaIndex + 1} of {allMedia.length}
                {activeItem.title ? ` — ${activeItem.title}` : ""}
              </span>
              <button
                onClick={() => setActiveMediaIndex(null)}
                className="text-white hover:text-red-500 transition p-2 bg-white/10 rounded-full"
                aria-label="Close Lightbox"
              >
                <FaTimes size={18} />
              </button>
            </div>

            {/* Navigation Left */}
            {allMedia.length > 1 && (
              <button
                onClick={handlePrevMedia}
                className="absolute left-4 md:left-6 text-white hover:text-gold transition p-3 bg-white/10 rounded-full select-none z-10"
                aria-label="Previous Item"
              >
                <FaChevronLeft size={22} />
              </button>
            )}

            {/* Main Media View */}
            <motion.div
              key={activeItem.id}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-[85vw] max-h-[75vh] flex items-center justify-center overflow-hidden"
            >
              {activeItem.kind === "photo" ? (
                <img
                  src={activeItem.url}
                  alt={activeItem.title}
                  className="max-w-full max-h-[75vh] object-contain rounded-lg border border-slate-800 shadow-2xl"
                />
              ) : activeItem.parsed.kind === "iframe" ? (
                <div className="w-full max-w-4xl aspect-video rounded-lg overflow-hidden border border-slate-800 shadow-2xl bg-black">
                  <iframe
                    src={activeItem.parsed.src}
                    title={activeItem.title}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <video
                  src={activeItem.parsed.src}
                  controls
                  autoPlay
                  playsInline
                  className="max-w-full max-h-[75vh] rounded-lg border border-slate-800 shadow-2xl bg-black"
                />
              )}
            </motion.div>

            {/* Navigation Right */}
            {allMedia.length > 1 && (
              <button
                onClick={handleNextMedia}
                className="absolute right-4 md:right-6 text-white hover:text-gold transition p-3 bg-white/10 rounded-full select-none z-10"
                aria-label="Next Item"
              >
                <FaChevronRight size={22} />
              </button>
            )}

            {/* Bottom Caption indicator */}
            <div className="absolute bottom-6 text-center text-slate-400 text-xs font-medium max-w-lg px-4">
              {album.title} — use &larr; / &rarr; keys to browse, ESC to exit.
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
