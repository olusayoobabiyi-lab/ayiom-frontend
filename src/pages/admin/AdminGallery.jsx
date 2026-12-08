import { useState, useEffect, useMemo } from "react";
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaTimes,
  FaImages,
  FaVideo,
  FaUpload,
  FaChevronLeft,
  FaEye,
  FaStar,
  FaLink,
} from "react-icons/fa";
import api from "@/services/api";
import { useToast } from "@/context/ToastContext";
import { useConfirm } from "@/context/ConfirmContext";
import { motion } from "framer-motion";
import { getAlbumYear, parseVideoSource } from "@/utils/mediaHelpers";

export default function AdminGallery() {
  const [albums, setAlbums] = useState([]);
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [selectedYearFilter, setSelectedYearFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAlbumId, setEditingAlbumId] = useState(null);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();

  const [uploadProgress, setUploadProgress] = useState({
    active: false,
    label: "PHOTOS",
    current: 0,
    total: 0,
    percentage: 0,
    fileName: "",
  });

  const [albumForm, setAlbumForm] = useState({
    title: "",
    description: "",
    coverImage: "",
    date: "",
    year: new Date().getFullYear(),
  });

  const [videoForm, setVideoForm] = useState({
    url: "",
    title: "",
  });

  useEffect(() => {
    fetchAlbums();
  }, []);

  const fetchAlbums = async () => {
    try {
      setLoading(true);
      const res = await api.get("/gallery/albums");
      const list = (res.data.data || []).map((a) => ({
        ...a,
        year: getAlbumYear(a),
      }));
      setAlbums(list);
      if (selectedAlbum) {
        const refreshed = list.find((a) => a._id === selectedAlbum._id);
        if (refreshed) setSelectedAlbum(refreshed);
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load gallery albums");
    } finally {
      setLoading(false);
    }
  };

  const availableYears = useMemo(() => {
    const set = new Set(albums.map((a) => a.year));
    return Array.from(set).sort((a, b) => b - a);
  }, [albums]);

  const filteredAlbums = useMemo(() => {
    if (selectedYearFilter === "all") return albums;
    const yr = parseInt(selectedYearFilter, 10);
    return albums.filter((a) => a.year === yr);
  }, [albums, selectedYearFilter]);

  const openCreateModal = () => {
    setEditingAlbumId(null);
    setAlbumForm({
      title: "",
      description: "",
      coverImage: "",
      date: "",
      year: new Date().getFullYear(),
    });
    setModalOpen(true);
  };

  const openEditModal = (album, e) => {
    if (e) e.stopPropagation();
    setEditingAlbumId(album._id);
    setAlbumForm({
      title: album.title || "",
      description: album.description || "",
      coverImage: album.coverImage || "",
      date: album.date || "",
      year: getAlbumYear(album),
    });
    setModalOpen(true);
  };

  const handleCoverUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const form = new FormData();
    form.append("image", file);

    setUploading(true);
    try {
      const res = await api.post("/settings/upload", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setAlbumForm((prev) => ({ ...prev, coverImage: res.data.data.imageUrl }));
      toast.success("Cover image uploaded successfully!");
    } catch (err) {
      console.error(err);
      toast.error("Cover image upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSaveAlbum = async (e) => {
    e.preventDefault();
    if (!albumForm.title || !albumForm.description || !albumForm.coverImage || !albumForm.date) {
      toast.error("Please fill in all required fields");
      return;
    }

    const payload = {
      ...albumForm,
      year: parseInt(albumForm.year, 10) || getAlbumYear(albumForm),
    };

    try {
      if (editingAlbumId) {
        const res = await api.put(`/gallery/albums/${editingAlbumId}`, payload);
        toast.success("Program album updated successfully!");
        if (selectedAlbum?._id === editingAlbumId) {
          setSelectedAlbum(res.data.data);
        }
      } else {
        await api.post("/gallery/albums", payload);
        toast.success("Gallery album created successfully!");
      }
      setModalOpen(false);
      fetchAlbums();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Failed to save album");
    }
  };

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !selectedAlbum) return;

    setUploading(true);
    setUploadProgress({
      active: true,
      label: "PHOTOS",
      current: 0,
      total: files.length,
      percentage: 0,
      fileName: files[0]?.name || "",
    });

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const percentage = Math.round(((i + 1) / files.length) * 100);
      setUploadProgress({
        active: true,
        label: "PHOTOS",
        current: i + 1,
        total: files.length,
        percentage,
        fileName: file.name,
      });

      try {
        const form = new FormData();
        form.append("image", file);

        const uploadRes = await api.post("/settings/upload", form, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        const imageUrl = uploadRes.data.data.imageUrl;

        const albumRes = await api.post(`/gallery/albums/${selectedAlbum._id}/images`, { imageUrl });
        setSelectedAlbum(albumRes.data.data);
        successCount++;
      } catch (err) {
        console.error(`Failed to upload ${file.name}:`, err);
        failCount++;
      }
    }

    setUploading(false);
    setUploadProgress((p) => ({ ...p, active: false }));
    e.target.value = "";

    if (failCount === 0) {
      toast.success(`Successfully uploaded ${successCount} photo${successCount > 1 ? "s" : ""}!`);
    } else if (successCount > 0) {
      toast.success(`Uploaded ${successCount} photo${successCount > 1 ? "s" : ""}, ${failCount} failed.`);
    } else {
      toast.error("Failed to upload photos");
    }

    fetchAlbums();
  };

  const handleVideoFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !selectedAlbum) return;

    setUploading(true);
    setUploadProgress({
      active: true,
      label: "SHORT VIDEOS",
      current: 0,
      total: files.length,
      percentage: 0,
      fileName: files[0]?.name || "",
    });

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const percentage = Math.round(((i + 1) / files.length) * 100);
      setUploadProgress({
        active: true,
        label: "SHORT VIDEOS",
        current: i + 1,
        total: files.length,
        percentage,
        fileName: file.name,
      });

      try {
        const form = new FormData();
        form.append("media", file);

        const uploadRes = await api.post("/gallery/upload-media", form, {
          headers: { "Content-Type": "multipart/form-data" },
          timeout: 120000,
        });
        const videoUrl = uploadRes.data.data.url;
        const cleanTitle = file.name.replace(/\.[^/.]+$/, "");

        const albumRes = await api.post(`/gallery/albums/${selectedAlbum._id}/videos`, {
          url: videoUrl,
          title: cleanTitle,
        });
        setSelectedAlbum(albumRes.data.data);
        successCount++;
      } catch (err) {
        console.error(`Failed to upload video ${file.name}:`, err);
        failCount++;
      }
    }

    setUploading(false);
    setUploadProgress((p) => ({ ...p, active: false }));
    e.target.value = "";

    if (failCount === 0) {
      toast.success(`Successfully uploaded ${successCount} video${successCount > 1 ? "s" : ""}!`);
    } else if (successCount > 0) {
      toast.success(`Uploaded ${successCount} video${successCount > 1 ? "s" : ""}, ${failCount} failed.`);
    } else {
      toast.error("Failed to upload short video(s). Check file size (max 50MB).");
    }

    fetchAlbums();
  };

  const handleAddVideoByUrl = async (e) => {
    e.preventDefault();
    if (!videoForm.url.trim() || !selectedAlbum) {
      toast.error("Please enter a valid video URL");
      return;
    }

    try {
      const res = await api.post(`/gallery/albums/${selectedAlbum._id}/videos`, {
        url: videoForm.url.trim(),
        title: videoForm.title.trim(),
      });
      setSelectedAlbum(res.data.data);
      setVideoForm({ url: "", title: "" });
      setVideoModalOpen(false);
      toast.success("Short video added to program!");
      fetchAlbums();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Failed to add video");
    }
  };

  const handleSetAsCover = async (imageUrl) => {
    if (!selectedAlbum) return;
    try {
      const res = await api.put(`/gallery/albums/${selectedAlbum._id}`, {
        coverImage: imageUrl,
      });
      setSelectedAlbum(res.data.data);
      toast.success("Album cover image updated!");
      fetchAlbums();
    } catch (err) {
      console.error(err);
      toast.error("Failed to update cover image");
    }
  };

  const handleDeleteAlbum = async (id, e) => {
    e.stopPropagation();
    const isConfirmed = await confirm({
      title: "Delete Program Album",
      message: "Are you sure you want to delete this program album and all its photos and videos?",
      confirmText: "Delete",
      isDanger: true,
    });
    if (!isConfirmed) return;

    try {
      await api.delete(`/gallery/albums/${id}`);
      toast.success("Album deleted successfully!");
      if (selectedAlbum?._id === id) setSelectedAlbum(null);
      fetchAlbums();
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete album");
    }
  };

  const handleRemovePhoto = async (imageUrl) => {
    const isConfirmed = await confirm({
      title: "Remove Photo",
      message: "Are you sure you want to remove this photo from the album?",
      confirmText: "Remove",
      isDanger: true,
    });
    if (!isConfirmed) return;

    try {
      const res = await api.delete(`/gallery/images/remove`, {
        data: { url: imageUrl, albumId: selectedAlbum._id },
      });
      setSelectedAlbum(res.data.data);
      toast.success("Photo removed successfully!");
      fetchAlbums();
    } catch (err) {
      console.error(err);
      toast.error("Failed to remove photo");
    }
  };

  const handleRemoveVideo = async (videoId) => {
    const isConfirmed = await confirm({
      title: "Remove Short Video",
      message: "Are you sure you want to remove this video from the program?",
      confirmText: "Remove",
      isDanger: true,
    });
    if (!isConfirmed) return;

    try {
      const res = await api.delete(`/gallery/albums/${selectedAlbum._id}/videos/${videoId}`);
      setSelectedAlbum(res.data.data);
      toast.success("Video removed successfully!");
      fetchAlbums();
    } catch (err) {
      console.error(err);
      toast.error("Failed to remove video");
    }
  };

  if (loading && albums.length === 0) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-slate-400 font-bold uppercase tracking-wider animate-pulse">
          Loading gallery albums...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* View Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          {selectedAlbum ? (
            <button
              onClick={() => setSelectedAlbum(null)}
              className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-white mb-2 transition"
            >
              <FaChevronLeft /> Back to Program Albums
            </button>
          ) : null}
          <h1 className="text-2xl md:text-3.5xl font-black uppercase tracking-wider text-white">
            {selectedAlbum ? selectedAlbum.title : "GALLERY PROGRAMS & MEDIA"}
          </h1>
          <p className="text-slate-400 text-xs md:text-sm font-medium mt-1">
            {selectedAlbum
              ? `${selectedAlbum.date} (${getAlbumYear(selectedAlbum)}) — ${selectedAlbum.description}`
              : "Organize programs by year, edit existing album details, and upload photos & short videos."}
          </p>
        </div>

        {!selectedAlbum ? (
          <button
            onClick={openCreateModal}
            className="bg-maroon hover:bg-red-800 text-white font-bold text-xs uppercase tracking-widest px-6 py-4 rounded-xl flex items-center gap-2 border border-gold/15 transition shrink-0 self-start lg:self-auto"
          >
            <FaPlus className="text-gold" /> CREATE NEW PROGRAM
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={(e) => openEditModal(selectedAlbum, e)}
              className="bg-slate-900 hover:bg-slate-800 text-gold font-bold text-xs uppercase tracking-wider px-4 py-3.5 rounded-xl flex items-center gap-2 border border-slate-800 transition"
            >
              <FaEdit /> EDIT DETAILS
            </button>

            <label
              className={`cursor-pointer bg-maroon hover:bg-red-800 text-white font-bold text-xs uppercase tracking-wider px-4 py-3.5 rounded-xl flex items-center gap-2 border border-gold/15 transition ${uploading ? "opacity-60 pointer-events-none" : ""}`}
            >
              <FaUpload /> ADD PHOTOS
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoUpload}
                className="hidden"
                disabled={uploading}
              />
            </label>

            <label
              className={`cursor-pointer bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider px-4 py-3.5 rounded-xl flex items-center gap-2 border border-gold/25 transition ${uploading ? "opacity-60 pointer-events-none" : ""}`}
            >
              <FaVideo className="text-gold" /> UPLOAD SHORT VIDEO
              <input
                type="file"
                accept="video/*"
                multiple
                onChange={handleVideoFileUpload}
                className="hidden"
                disabled={uploading}
              />
            </label>

            <button
              type="button"
              onClick={() => {
                setVideoForm({ url: "", title: "" });
                setVideoModalOpen(true);
              }}
              className="bg-slate-900 hover:bg-slate-800 text-slate-200 font-bold text-xs uppercase tracking-wider px-4 py-3.5 rounded-xl flex items-center gap-2 border border-slate-800 transition"
            >
              <FaLink className="text-gold" /> LINK VIDEO URL
            </button>
          </div>
        )}
      </div>

      {/* Album Detail View */}
      {selectedAlbum ? (
        <div className="space-y-8">
          {/* Photos Section */}
          <div className="bg-slate-950 border border-slate-850 rounded-2xl p-6 md:p-8 shadow-md space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-850">
              <h3 className="font-extrabold text-sm uppercase tracking-widest text-white flex items-center gap-2">
                <FaImages className="text-gold" /> PROGRAM PHOTOS ({selectedAlbum.images?.length || 0})
              </h3>
              <span className="text-xs font-bold text-gold uppercase tracking-wider">
                {selectedAlbum.date} &bull; {getAlbumYear(selectedAlbum)}
              </span>
            </div>

            {selectedAlbum.images && selectedAlbum.images.length > 0 ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {selectedAlbum.images.map((url, idx) => {
                  const isCover = selectedAlbum.coverImage === url;
                  return (
                    <div
                      key={idx}
                      className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-inner group relative"
                    >
                      <img
                        src={url}
                        alt={`Album photo ${idx + 1}`}
                        className="w-full h-44 object-cover"
                      />
                      {isCover && (
                        <span className="absolute top-2 left-2 bg-gold text-slate-950 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider">
                          Cover
                        </span>
                      )}
                      <div className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center gap-2 transition-all duration-300 p-3">
                        {!isCover && (
                          <button
                            onClick={() => handleSetAsCover(url)}
                            className="bg-slate-800 hover:bg-slate-700 text-gold font-bold text-[10px] uppercase tracking-wider py-1.5 px-3 rounded border border-gold/25 transition flex items-center gap-1"
                          >
                            <FaStar /> Set as Cover
                          </button>
                        )}
                        <button
                          onClick={() => handleRemovePhoto(url)}
                          className="bg-red-750 hover:bg-red-850 text-white font-bold text-[10px] uppercase tracking-wider py-1.5 px-3 rounded border border-gold/15 transition"
                        >
                          Delete Photo
                        </button>
                      </div>
                      <div className="p-2.5 text-[10px] text-slate-500 font-semibold truncate">{url}</div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-12 text-center text-slate-500 text-xs font-semibold">
                No photos yet. Click "ADD PHOTOS" above to upload pictures to R2.
              </div>
            )}
          </div>

          {/* Short Videos Section */}
          <div className="bg-slate-950 border border-slate-850 rounded-2xl p-6 md:p-8 shadow-md space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-850">
              <h3 className="font-extrabold text-sm uppercase tracking-widest text-white flex items-center gap-2">
                <FaVideo className="text-gold" /> SHORT VIDEOS ({selectedAlbum.videos?.length || 0})
              </h3>
              <span className="text-[11px] font-semibold text-slate-400">
                Upload MP4/WebM clips (up to 50MB) or link YouTube/Vimeo shorts
              </span>
            </div>

            {selectedAlbum.videos && selectedAlbum.videos.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {selectedAlbum.videos.map((vid, idx) => {
                  const parsed = parseVideoSource(vid.url);
                  return (
                    <div
                      key={vid._id || idx}
                      className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col"
                    >
                      <div className="aspect-video bg-black relative">
                        {parsed.kind === "iframe" ? (
                          <iframe
                            src={parsed.src}
                            title={vid.title || `Video ${idx + 1}`}
                            className="w-full h-full"
                            allowFullScreen
                          />
                        ) : (
                          <video
                            src={parsed.src}
                            controls
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-contain"
                          />
                        )}
                      </div>
                      <div className="p-4 flex items-center justify-between gap-3">
                        <div className="overflow-hidden">
                          <p className="text-xs font-bold text-white truncate">
                            {vid.title || `Short Video ${idx + 1}`}
                          </p>
                          <p className="text-[10px] text-slate-500 truncate mt-0.5">{vid.url}</p>
                        </div>
                        <button
                          onClick={() => handleRemoveVideo(vid._id)}
                          className="shrink-0 bg-red-950/50 hover:bg-red-900 text-red-400 hover:text-white p-2 rounded-lg border border-red-900/40 transition"
                          title="Delete Video"
                        >
                          <FaTrash className="text-xs" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-12 text-center text-slate-500 text-xs font-semibold">
                No short videos yet. Use "UPLOAD SHORT VIDEO" or "LINK VIDEO URL" above to add videos.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Albums Grid List with Year Filter */
        <div className="space-y-6">
          {availableYears.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedYearFilter("all")}
                className={`px-4 py-2 rounded-lg text-xs font-extrabold uppercase tracking-wider border transition ${
                  selectedYearFilter === "all"
                    ? "bg-maroon text-white border-gold/25"
                    : "bg-slate-950 text-slate-400 border-slate-850 hover:text-white"
                }`}
              >
                All Years ({albums.length})
              </button>
              {availableYears.map((yr) => {
                const count = albums.filter((a) => a.year === yr).length;
                return (
                  <button
                    type="button"
                    key={yr}
                    onClick={() => setSelectedYearFilter(String(yr))}
                    className={`px-4 py-2 rounded-lg text-xs font-extrabold uppercase tracking-wider border transition ${
                      selectedYearFilter === String(yr)
                        ? "bg-maroon text-white border-gold/25"
                        : "bg-slate-950 text-slate-400 border-slate-850 hover:text-white"
                    }`}
                  >
                    {yr} ({count})
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredAlbums.map((album) => (
              <div
                key={album._id}
                onClick={() => setSelectedAlbum(album)}
                className="group cursor-pointer bg-slate-950 border border-slate-850 rounded-2xl overflow-hidden shadow-md hover:border-gold/30 transition flex flex-col justify-between"
              >
                <div className="aspect-video w-full bg-slate-900 relative">
                  <img
                    src={album.coverImage}
                    alt={album.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="bg-black/80 px-2.5 py-1 rounded text-[10px] font-extrabold text-gold uppercase tracking-wider">
                      {album.year}
                    </span>
                    <span className="bg-black/75 px-2.5 py-1 rounded text-[10px] font-extrabold text-white uppercase tracking-wider">
                      {album.images?.length || 0} Photos
                    </span>
                    {(album.videos?.length || 0) > 0 && (
                      <span className="bg-maroon/90 px-2.5 py-1 rounded text-[10px] font-extrabold text-white uppercase tracking-wider">
                        {album.videos.length} Videos
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-6 space-y-4">
                  <div>
                    <span className="text-[10px] font-extrabold text-gold uppercase tracking-wider">
                      {album.date}
                    </span>
                    <h4 className="font-bold text-white text-base leading-snug mt-1 uppercase tracking-wide group-hover:text-gold transition">
                      {album.title}
                    </h4>
                    <p className="text-xs text-slate-400 font-medium leading-relaxed mt-2 line-clamp-2">
                      {album.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-850 pt-4 text-[10px] font-bold uppercase tracking-wider">
                    <span className="text-gold flex items-center gap-1">
                      <FaEye /> MANAGE MEDIA
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={(e) => openEditModal(album, e)}
                        className="text-slate-300 hover:text-gold flex items-center gap-1"
                      >
                        <FaEdit /> Edit
                      </button>
                      <button
                        onClick={(e) => handleDeleteAlbum(album._id, e)}
                        className="text-red-400 hover:text-red-500 flex items-center gap-1"
                      >
                        <FaTrash /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create / Edit Album Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-6 z-50 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="font-extrabold text-base uppercase tracking-widest text-white flex items-center gap-2">
                <FaImages className="text-gold" />{" "}
                {editingAlbumId ? "EDIT PROGRAM ALBUM" : "CREATE PROGRAM ALBUM"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white text-lg"
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSaveAlbum} className="space-y-5">
              {/* Cover Image Upload */}
              <div>
                <label className="block text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
                  Program Cover Thumbnail (R2 Storage)
                </label>
                <div className="relative border border-slate-800 rounded-lg p-3 bg-slate-950 flex items-center gap-3">
                  {albumForm.coverImage ? (
                    <div className="w-16 h-12 rounded overflow-hidden border border-slate-800 shrink-0">
                      <img
                        src={albumForm.coverImage}
                        alt="Cover Preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="w-16 h-12 rounded border border-dashed border-slate-800 bg-slate-900/40 flex items-center justify-center text-slate-650 text-[10px]">
                      No Cover
                    </div>
                  )}
                  <div className="flex-grow space-y-1.5">
                    <input
                      type="text"
                      name="coverImage"
                      value={albumForm.coverImage}
                      onChange={(e) => setAlbumForm((p) => ({ ...p, coverImage: e.target.value }))}
                      placeholder="Cover image URL..."
                      className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white placeholder-slate-650 focus:outline-none"
                    />
                    <label className="cursor-pointer inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-white font-bold text-[9px] uppercase tracking-wider px-2.5 py-1.5 rounded transition">
                      <FaUpload /> {uploading ? "Uploading..." : "Browse R2 Cover"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleCoverUpload}
                        className="hidden"
                        disabled={uploading}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
                  Program Title
                </label>
                <input
                  type="text"
                  required
                  value={albumForm.title}
                  onChange={(e) => setAlbumForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Widows Care Outreach 2026"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-gold/45 rounded-lg px-4 py-3 text-xs text-white placeholder-slate-600 focus:outline-none transition"
                />
              </div>

              {/* Date & Year */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
                    Date / Period Label
                  </label>
                  <input
                    type="text"
                    required
                    value={albumForm.date}
                    onChange={(e) => {
                      const val = e.target.value;
                      const match = val.match(/\b(19|20)\d{2}\b/);
                      setAlbumForm((p) => ({
                        ...p,
                        date: val,
                        ...(match ? { year: parseInt(match[0], 10) } : {}),
                      }));
                    }}
                    placeholder="e.g. June 2026"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-gold/45 rounded-lg px-4 py-3 text-xs text-white placeholder-slate-600 focus:outline-none transition"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
                    Gallery Year
                  </label>
                  <input
                    type="number"
                    required
                    min={1990}
                    max={2100}
                    value={albumForm.year}
                    onChange={(e) => setAlbumForm((p) => ({ ...p, year: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-gold/45 rounded-lg px-4 py-3 text-xs text-white focus:outline-none transition"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
                  Program Description
                </label>
                <textarea
                  required
                  rows={3}
                  value={albumForm.description}
                  onChange={(e) => setAlbumForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Provide a brief summary of the program..."
                  className="w-full bg-slate-950 border border-slate-800 focus:border-gold/45 rounded-lg px-4 py-3 text-xs text-white placeholder-slate-600 focus:outline-none transition"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="bg-slate-950 border border-slate-800 text-slate-400 font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-lg hover:text-white transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-maroon hover:bg-red-800 text-white font-bold text-xs uppercase tracking-widest px-5 py-3 rounded-lg border border-gold/15 transition"
                >
                  {editingAlbumId ? "Save Changes" : "Create Program"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Link Video URL Modal */}
      {videoModalOpen && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-6 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8 shadow-2xl space-y-6"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="font-extrabold text-base uppercase tracking-widest text-white flex items-center gap-2">
                <FaVideo className="text-gold" /> ADD SHORT VIDEO URL
              </h3>
              <button
                onClick={() => setVideoModalOpen(false)}
                className="text-slate-400 hover:text-white text-lg"
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleAddVideoByUrl} className="space-y-5">
              <div>
                <label className="block text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
                  Video Title (Optional)
                </label>
                <input
                  type="text"
                  value={videoForm.title}
                  onChange={(e) => setVideoForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Praise & Worship Highlight"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-gold/45 rounded-lg px-4 py-3 text-xs text-white placeholder-slate-600 focus:outline-none transition"
                />
              </div>

              <div>
                <label className="block text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
                  Video URL (MP4 / YouTube / Vimeo)
                </label>
                <input
                  type="url"
                  required
                  value={videoForm.url}
                  onChange={(e) => setVideoForm((p) => ({ ...p, url: e.target.value }))}
                  placeholder="https://..."
                  className="w-full bg-slate-950 border border-slate-800 focus:border-gold/45 rounded-lg px-4 py-3 text-xs text-white placeholder-slate-600 focus:outline-none transition"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setVideoModalOpen(false)}
                  className="bg-slate-950 border border-slate-800 text-slate-400 font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-lg hover:text-white transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-maroon hover:bg-red-800 text-white font-bold text-xs uppercase tracking-widest px-5 py-3 rounded-lg border border-gold/15 transition"
                >
                  Add Video
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Batch Upload Progress Modal */}
      {uploadProgress.active && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8 shadow-2xl space-y-6 text-center"
          >
            <div className="w-12 h-12 rounded-full bg-maroon/30 border border-gold/30 flex items-center justify-center mx-auto text-gold animate-bounce">
              <FaUpload className="text-xl" />
            </div>

            <div>
              <h3 className="font-black text-lg text-white uppercase tracking-wider">
                UPLOADING {uploadProgress.label} ({uploadProgress.current} / {uploadProgress.total})
              </h3>
              <p className="text-slate-400 text-xs font-medium mt-1 truncate max-w-xs mx-auto">
                {uploadProgress.fileName}
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-full bg-slate-950 border border-slate-800 rounded-full h-3 overflow-hidden p-0.5">
                <div
                  className="bg-gradient-to-r from-maroon to-gold h-full rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress.percentage}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-[11px] font-bold text-slate-400">
                <span>Uploading to R2...</span>
                <span className="text-gold">{uploadProgress.percentage}%</span>
              </div>
            </div>

            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
              Please wait while media files are uploaded sequentially to R2...
            </p>
          </motion.div>
        </div>
      )}
    </div>
  );
}
