import { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  FaImages,
  FaVideo,
  FaCalendarAlt,
  FaFolderOpen,
  FaArrowLeft,
  FaLayerGroup,
} from "react-icons/fa";
import headerBg from "@/assets/images/hero.png";
import api from "@/services/api";
import { getAlbumYear } from "@/utils/mediaHelpers";

export default function GalleryPage() {
  const [albums, setAlbums] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();

  const selectedYearParam = searchParams.get("year");
  const selectedYear = selectedYearParam ? parseInt(selectedYearParam, 10) : null;

  useEffect(() => {
    async function loadAlbums() {
      try {
        setLoading(true);
        const res = await api.get("/gallery/albums");
        const mapped = (res.data.data || []).map((a) => ({
          ...a,
          id: a._id,
          year: getAlbumYear(a),
          photosCount: a.images?.length || 0,
          videosCount: a.videos?.length || 0,
        }));
        setAlbums(mapped);
      } catch (err) {
        console.error("Failed to load albums:", err);
        setAlbums([]);
      } finally {
        setLoading(false);
      }
    }
    loadAlbums();
  }, []);

  // Group albums by year (descending)
  const yearGroups = useMemo(() => {
    const groupsMap = new Map();
    for (const album of albums) {
      const y = album.year;
      if (!groupsMap.has(y)) {
        groupsMap.set(y, {
          year: y,
          albums: [],
          totalPhotos: 0,
          totalVideos: 0,
        });
      }
      const group = groupsMap.get(y);
      group.albums.push(album);
      group.totalPhotos += album.photosCount;
      group.totalVideos += album.videosCount;
    }

    return Array.from(groupsMap.values()).sort((a, b) => b.year - a.year);
  }, [albums]);

  const activeGroup = useMemo(() => {
    if (!selectedYear) return null;
    return yearGroups.find((g) => g.year === selectedYear) || null;
  }, [yearGroups, selectedYear]);

  const handleSelectYear = (year) => {
    setSearchParams({ year: String(year) });
    window.scrollTo({ top: 260, behavior: "smooth" });
  };

  const handleClearYear = () => {
    setSearchParams({});
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.08 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100 } },
  };

  return (
    <div className="flex flex-col w-full bg-white">
      {/* Hero Section */}
      <section className="relative w-full min-h-[300px] lg:h-[380px] bg-slate-950 flex items-center overflow-hidden pb-12 pt-16">
        <img
          src={headerBg}
          alt="Gallery Banner"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/80 to-black/60" />

        <div className="relative z-10 w-full max-w-[1700px] mx-auto px-6 md:px-12 lg:px-16 text-white pt-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="max-w-2xl space-y-3"
          >
            <span className="text-gold font-bold uppercase tracking-wider text-xs md:text-sm block">
              — PHOTO &amp; VIDEO ARCHIVE
            </span>
            <h1 className="text-4xl md:text-5xl font-black uppercase tracking-wider leading-none">
              {activeGroup ? `${activeGroup.year} GALLERY` : "OUR MINISTRY GALLERY"}
            </h1>
            <p className="text-slate-300 text-xs md:text-sm xl:text-base leading-relaxed font-medium">
              {activeGroup
                ? `Explore ${activeGroup.albums.length} ministry program${activeGroup.albums.length === 1 ? "" : "s"} recorded in ${activeGroup.year}, featuring photos and short videos.`
                : "Browse our ministry's visual timeline organized by year. Select a year to view program albums, photos, and short video highlights."}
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
            <path fill="#ffffff" d="M0,60 C320,120 1120,10 1440,70 L1440,120 L0,120Z" />
          </svg>
        </div>
      </section>

      {/* Main Gallery Content */}
      <section className="w-full py-16 bg-white">
        <div className="w-full max-w-[1700px] mx-auto px-6 md:px-12 lg:px-16">
          {loading ? (
            <div className="py-24 text-center text-slate-400 font-bold uppercase tracking-wider animate-pulse">
              Loading gallery archive...
            </div>
          ) : yearGroups.length === 0 ? (
            <div className="text-center py-20 text-slate-400 font-medium">
              No gallery materials found yet.
            </div>
          ) : !activeGroup ? (
            /* Level 1: Years Grouping View */
            <div className="space-y-10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-100 pb-6">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#B91C1C]">
                    SELECT A YEAR
                  </span>
                  <h2 className="text-2xl md:text-3xl font-black text-slate-900 uppercase tracking-wide mt-1">
                    Gallery Archive by Year
                  </h2>
                </div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {yearGroups.length} Year{yearGroups.length === 1 ? "" : "s"} &bull; {albums.length}{" "}
                  Program{albums.length === 1 ? "" : "s"}
                </p>
              </div>

              <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="show"
                className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8"
              >
                {yearGroups.map((group) => {
                  const previewAlbums = group.albums.slice(0, 3);
                  const mainCover = previewAlbums[0]?.coverImage;

                  return (
                    <motion.button
                      type="button"
                      key={group.year}
                      variants={itemVariants}
                      onClick={() => handleSelectYear(group.year)}
                      className="text-left bg-white border border-slate-200/70 shadow-card hover:shadow-xl hover:border-[#B91C1C]/40 rounded-2xl overflow-hidden flex flex-col h-full group transition-all duration-300"
                    >
                      {/* Visual Thumbnail Collage Header */}
                      <div className="relative h-60 bg-slate-900 overflow-hidden w-full shrink-0">
                        {previewAlbums.length >= 3 ? (
                          <div className="grid grid-cols-3 grid-rows-2 gap-0.5 w-full h-full">
                            <img
                              src={previewAlbums[0].coverImage}
                              alt={`${group.year} highlight 1`}
                              className="col-span-2 row-span-2 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                              loading="lazy"
                            />
                            <img
                              src={previewAlbums[1].coverImage}
                              alt={`${group.year} highlight 2`}
                              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                              loading="lazy"
                            />
                            <img
                              src={previewAlbums[2].coverImage}
                              alt={`${group.year} highlight 3`}
                              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                              loading="lazy"
                            />
                          </div>
                        ) : (
                          <img
                            src={mainCover}
                            alt={`${group.year} Gallery`}
                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                            loading="lazy"
                          />
                        )}

                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />

                        {/* Year Stamp */}
                        <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between">
                          <div>
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-gold mb-1">
                              <FaFolderOpen /> ARCHIVE YEAR
                            </span>
                            <h3 className="text-4xl font-black text-white tracking-tight leading-none">
                              {group.year}
                            </h3>
                          </div>
                          <span className="bg-[#B91C1C] text-white px-3 py-1.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider shadow">
                            {group.albums.length} Program{group.albums.length === 1 ? "" : "s"}
                          </span>
                        </div>
                      </div>

                      {/* Year Summary Footer */}
                      <div className="p-6 flex-grow flex flex-col justify-between space-y-4 w-full">
                        <div className="space-y-2">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            Featured Programs
                          </p>
                          <p className="text-slate-600 text-xs md:text-sm font-medium leading-relaxed line-clamp-2">
                            {group.albums.map((a) => a.title).join(" • ")}
                          </p>
                        </div>

                        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-3 text-xs font-bold text-slate-500">
                            <span className="inline-flex items-center gap-1.5">
                              <FaImages className="text-[#B91C1C]" />
                              {group.totalPhotos} Photo{group.totalPhotos === 1 ? "" : "s"}
                            </span>
                            {group.totalVideos > 0 && (
                              <span className="inline-flex items-center gap-1.5">
                                <FaVideo className="text-[#D4AF37]" />
                                {group.totalVideos} Video{group.totalVideos === 1 ? "" : "s"}
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-extrabold uppercase tracking-wider text-[#B91C1C] group-hover:translate-x-1 transition-transform">
                            OPEN &rarr;
                          </span>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </motion.div>
            </div>
          ) : (
            /* Level 2: Programs for Selected Year */
            <div className="space-y-10">
              {/* Navigation & Year Switcher Bar */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={handleClearYear}
                    className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-xs uppercase tracking-wider px-4 py-2.5 rounded-lg transition"
                  >
                    <FaArrowLeft /> All Years
                  </button>
                  <div>
                    <h2 className="text-xl md:text-2xl font-black text-slate-900 uppercase tracking-wide flex items-center gap-2">
                      <FaLayerGroup className="text-[#B91C1C] text-lg" />
                      {activeGroup.year} Programs ({activeGroup.albums.length})
                    </h2>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      Click any program thumbnail below to view all photos and short videos.
                    </p>
                  </div>
                </div>

                {/* Quick Year Pills */}
                <div className="flex flex-wrap items-center gap-2">
                  {yearGroups.map((g) => (
                    <button
                      type="button"
                      key={g.year}
                      onClick={() => handleSelectYear(g.year)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-extrabold uppercase tracking-wider transition ${
                        g.year === activeGroup.year
                          ? "bg-[#B91C1C] text-white shadow-sm"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {g.year}
                    </button>
                  ))}
                </div>
              </div>

              {/* Program Thumbnails Grid */}
              <motion.div
                key={activeGroup.year}
                variants={containerVariants}
                initial="hidden"
                animate="show"
                className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8"
              >
                {activeGroup.albums.map((album) => (
                  <motion.div
                    key={album.id}
                    variants={itemVariants}
                    className="bg-white border border-slate-100/80 shadow-card hover:shadow-lg rounded-2xl overflow-hidden flex flex-col h-full group"
                  >
                    {/* Cover Thumbnail */}
                    <Link
                      to={`/gallery/${album.id}`}
                      className="relative h-56 bg-slate-900 overflow-hidden shrink-0 block"
                    >
                      <img
                        src={album.coverImage}
                        alt={album.title}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        loading="lazy"
                      />

                      {/* Media counts indicator */}
                      <div className="absolute top-4 right-4 flex items-center gap-2">
                        <div className="bg-black/65 backdrop-blur-sm text-white px-3 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-bold shadow-sm">
                          <FaImages className="text-gold" />
                          <span>{album.photosCount}</span>
                        </div>
                        {album.videosCount > 0 && (
                          <div className="bg-[#B91C1C]/90 backdrop-blur-sm text-white px-3 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-bold shadow-sm">
                            <FaVideo className="text-gold" />
                            <span>{album.videosCount}</span>
                          </div>
                        )}
                      </div>
                    </Link>

                    {/* Program Info */}
                    <div className="p-6 flex-grow flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                          <FaCalendarAlt />
                          <span>{album.date}</span>
                        </div>
                        <Link to={`/gallery/${album.id}`}>
                          <h3 className="font-extrabold text-slate-800 text-base md:text-lg uppercase hover:text-[#B91C1C] transition cursor-pointer">
                            {album.title}
                          </h3>
                        </Link>
                        <p className="text-slate-500 text-xs md:text-sm font-medium leading-relaxed line-clamp-3">
                          {album.description}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-slate-50 flex items-center justify-between">
                        <Link
                          to={`/gallery/${album.id}`}
                          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B91C1C] hover:opacity-80"
                        >
                          VIEW PROGRAM DETAILS &rarr;
                        </Link>
                        <span className="text-[11px] font-bold text-slate-400">
                          {album.photosCount} Photo{album.photosCount === 1 ? "" : "s"}
                          {album.videosCount > 0
                            ? ` • ${album.videosCount} Video${album.videosCount === 1 ? "" : "s"}`
                            : ""}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
