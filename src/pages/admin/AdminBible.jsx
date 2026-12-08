import { useState, useEffect } from "react";
import {
  FaBookOpen,
  FaPlus,
  FaEdit,
  FaTrash,
  FaTimes,
  FaCheck,
  FaStar,
  FaSearch,
  FaSync,
  FaHistory,
  FaToggleOn,
  FaToggleOff,
} from "react-icons/fa";
import { motion } from "framer-motion";
import api from "@/services/api";
import { useToast } from "@/context/ToastContext";
import { useConfirm } from "@/context/ConfirmContext";

export default function AdminBible() {
  const [activeTab, setActiveTab] = useState("versions"); // versions | activity
  const [versions, setVersions] = useState([]);
  const [loadingVersions, setLoadingVersions] = useState(true);

  // Add / Edit Version Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingVersion, setEditingVersion] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    translationId: "",
    shortName: "",
    name: "",
    language: "English",
    isActive: true,
    isDefault: false,
    sortOrder: 1,
  });

  // Catalog Browser inside Add Modal
  const [catalog, setCatalog] = useState([]);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogLanguage, setCatalogLanguage] = useState("eng");
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  // Reading Activity State
  const [activityLogs, setActivityLogs] = useState([]);
  const [activitySummary, setActivitySummary] = useState({
    totalActivities: 0,
    topVersions: [],
    topBooks: [],
  });
  const [activityPage, setActivityPage] = useState(1);
  const [activityPages, setActivityPages] = useState(1);
  const [activitySearch, setActivitySearch] = useState("");
  const [loadingActivity, setLoadingActivity] = useState(false);

  const toast = useToast();
  const confirm = useConfirm();

  useEffect(() => {
    fetchVersions();
  }, []);

  useEffect(() => {
    if (activeTab === "activity") {
      fetchActivity();
    }
  }, [activeTab, activityPage]);

  const fetchVersions = async () => {
    try {
      setLoadingVersions(true);
      const res = await api.get("/bible/admin/versions");
      setVersions(res.data.data || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load Bible versions");
    } finally {
      setLoadingVersions(false);
    }
  };

  const fetchCatalog = async (searchVal = catalogSearch, langVal = catalogLanguage) => {
    try {
      setLoadingCatalog(true);
      const res = await api.get("/bible/admin/catalog", {
        params: {
          search: searchVal,
          language: langVal,
        },
      });
      setCatalog(res.data.data?.translations || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load helloao.org translations catalog");
    } finally {
      setLoadingCatalog(false);
    }
  };

  const fetchActivity = async (searchOverride) => {
    try {
      setLoadingActivity(true);
      const res = await api.get("/bible/admin/activity", {
        params: {
          page: activityPage,
          limit: 15,
          search: searchOverride !== undefined ? searchOverride : activitySearch,
        },
      });
      const data = res.data.data || {};
      setActivityLogs(data.logs || []);
      setActivitySummary(
        data.summary || { totalActivities: 0, topVersions: [], topBooks: [] }
      );
      setActivityPages(data.pagination?.pages || 1);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load Bible reading activity");
    } finally {
      setLoadingActivity(false);
    }
  };

  const openAddModal = () => {
    setEditingVersion(null);
    setFormData({
      translationId: "",
      shortName: "",
      name: "",
      language: "English",
      isActive: true,
      isDefault: false,
      sortOrder: versions.length + 1,
    });
    setModalOpen(true);
    fetchCatalog("", "eng");
  };

  const openEditModal = (ver) => {
    setEditingVersion(ver);
    setFormData({
      translationId: ver.translationId,
      shortName: ver.shortName,
      name: ver.name,
      language: ver.language || "English",
      isActive: ver.isActive,
      isDefault: ver.isDefault,
      sortOrder: ver.sortOrder || 1,
    });
    setModalOpen(true);
  };

  const handleSelectFromCatalog = (item) => {
    setFormData((prev) => ({
      ...prev,
      translationId: item.id,
      shortName: item.shortName || item.id,
      name: item.name,
      language: item.language || "English",
    }));
  };

  const handleSaveVersion = async (e) => {
    e.preventDefault();
    if (!formData.translationId || !formData.shortName || !formData.name) {
      toast.error("Please fill in Translation ID, Short Name, and Full Name");
      return;
    }

    try {
      setSaving(true);
      if (editingVersion) {
        await api.put(`/bible/admin/versions/${editingVersion._id}`, {
          shortName: formData.shortName,
          name: formData.name,
          language: formData.language,
          isActive: formData.isActive,
          isDefault: formData.isDefault,
          sortOrder: Number(formData.sortOrder) || 1,
        });
        toast.success("Bible version updated!");
      } else {
        await api.post("/bible/admin/versions", formData);
        toast.success("Bible version added successfully!");
      }
      setModalOpen(false);
      fetchVersions();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Failed to save Bible version");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (ver) => {
    try {
      await api.put(`/bible/admin/versions/${ver._id}`, {
        isActive: !ver.isActive,
      });
      toast.success(
        `${ver.shortName} is now ${!ver.isActive ? "enabled" : "disabled"} for readers`
      );
      fetchVersions();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Failed to update version status");
    }
  };

  const handleSetDefault = async (ver) => {
    try {
      await api.put(`/bible/admin/versions/${ver._id}`, {
        isDefault: true,
      });
      toast.success(`${ver.shortName} set as default Bible version`);
      fetchVersions();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Failed to set default version");
    }
  };

  const handleDeleteVersion = async (ver) => {
    const isConfirmed = await confirm({
      title: "Remove Bible Version",
      message: `Are you sure you want to remove "${ver.name} (${ver.shortName})"?`,
      confirmText: "Remove",
      isDanger: true,
    });
    if (!isConfirmed) return;

    try {
      await api.delete(`/bible/admin/versions/${ver._id}`);
      toast.success("Bible version removed");
      fetchVersions();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Failed to remove version");
    }
  };

  const configuredIds = new Set(versions.map((v) => v.translationId));

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3.5xl font-black uppercase tracking-wider text-white">
            BIBLE VERSIONS &amp; ACTIVITY
          </h1>
          <p className="text-slate-400 text-xs md:text-sm font-medium mt-1">
            Configure available Bible translations from bible.helloao.org and monitor reading
            activity.
          </p>
        </div>

        {activeTab === "versions" && (
          <button
            onClick={openAddModal}
            className="bg-maroon hover:bg-red-800 text-white font-bold text-xs uppercase tracking-widest px-6 py-4 rounded-xl flex items-center gap-2 border border-gold/15 transition shrink-0 self-start sm:self-auto"
          >
            <FaPlus className="text-gold" /> ADD BIBLE VERSION
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-850 pb-4">
        <button
          type="button"
          onClick={() => setActiveTab("versions")}
          className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-extrabold uppercase tracking-wider transition ${
            activeTab === "versions"
              ? "bg-maroon text-white border border-gold/25"
              : "bg-slate-950 text-slate-400 border border-slate-850 hover:text-white"
          }`}
        >
          <FaBookOpen className="text-gold" /> Available Versions ({versions.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("activity")}
          className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-extrabold uppercase tracking-wider transition ${
            activeTab === "activity"
              ? "bg-maroon text-white border border-gold/25"
              : "bg-slate-950 text-slate-400 border border-slate-850 hover:text-white"
          }`}
        >
          <FaHistory className="text-gold" /> Reading Activity Log
        </button>
      </div>

      {activeTab === "versions" ? (
        /* Versions Management Table */
        <div className="bg-slate-950 border border-slate-850 rounded-2xl overflow-hidden shadow-md">
          <div className="p-6 border-b border-slate-850 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="font-extrabold text-sm uppercase tracking-widest text-white">
              CONFIGURED BIBLE VERSIONS
            </h3>
            <span className="text-xs text-slate-400 font-medium">
              Active versions appear on the public Read Bible page.
            </span>
          </div>

          {loadingVersions ? (
            <div className="py-16 text-center text-slate-400 text-xs font-bold uppercase tracking-wider animate-pulse">
              Loading configured versions...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 border-b border-slate-850 text-slate-400 font-extrabold uppercase tracking-wider">
                    <th className="p-5">Order</th>
                    <th className="p-5">Code</th>
                    <th className="p-5">Translation Name</th>
                    <th className="p-5">API ID</th>
                    <th className="p-5">Status</th>
                    <th className="p-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-850/60">
                  {versions.map((ver) => (
                    <tr
                      key={ver._id}
                      className="hover:bg-slate-900/30 transition-all font-medium text-slate-300"
                    >
                      <td className="p-5 font-bold text-slate-400">{ver.sortOrder}</td>
                      <td className="p-5">
                        <span className="inline-flex items-center gap-1.5 bg-slate-900 border border-slate-800 px-3 py-1 rounded-lg font-black text-gold uppercase">
                          {ver.shortName}
                          {ver.isDefault && <FaStar className="text-[10px]" title="Default" />}
                        </span>
                      </td>
                      <td className="p-5">
                        <p className="font-bold text-white">{ver.name}</p>
                        <p className="text-[10px] text-slate-500 uppercase tracking-wider mt-0.5">
                          {ver.language || "English"}
                        </p>
                      </td>
                      <td className="p-5 font-mono text-[11px] text-slate-400">
                        {ver.translationId}
                      </td>
                      <td className="p-5">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(ver)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider border transition ${
                            ver.isActive
                              ? "bg-green-950/50 text-green-400 border-green-900/50"
                              : "bg-slate-900 text-slate-500 border-slate-800"
                          }`}
                        >
                          {ver.isActive ? <FaToggleOn className="text-sm" /> : <FaToggleOff className="text-sm" />}
                          {ver.isActive ? "Active" : "Disabled"}
                        </button>
                      </td>
                      <td className="p-5 text-right whitespace-nowrap space-x-2">
                        {!ver.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleSetDefault(ver)}
                            className="bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-gold border border-slate-800 px-3 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition"
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(ver)}
                          className="bg-slate-900 hover:bg-slate-800 hover:text-gold border border-slate-800 text-slate-400 p-2.5 rounded-lg transition"
                          title="Edit Version"
                        >
                          <FaEdit />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVersion(ver)}
                          className="bg-slate-900 hover:bg-red-950/40 hover:text-red-400 border border-slate-800 text-slate-400 p-2.5 rounded-lg transition"
                          title="Remove Version"
                        >
                          <FaTrash />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* Reading Activity Tab */
        <div className="space-y-6">
          {/* Summary Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-slate-950 border-l-4 border-gold/60 rounded-xl p-5 shadow-md">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Total Reading Requests
              </p>
              <h3 className="text-3xl font-black text-white mt-1">
                {activitySummary.totalActivities}
              </h3>
            </div>

            <div className="bg-slate-950 border-l-4 border-maroon rounded-xl p-5 shadow-md">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Most Read Versions
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                {activitySummary.topVersions.length > 0 ? (
                  activitySummary.topVersions.map((v) => (
                    <span
                      key={v.name}
                      className="bg-slate-900 border border-slate-800 px-2.5 py-1 rounded text-xs font-bold text-gold"
                    >
                      {v.name}: {v.count}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">No data yet</span>
                )}
              </div>
            </div>

            <div className="bg-slate-950 border-l-4 border-sky-500/60 rounded-xl p-5 shadow-md">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Most Read Books
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                {activitySummary.topBooks.length > 0 ? (
                  activitySummary.topBooks.map((b) => (
                    <span
                      key={b.name}
                      className="bg-slate-900 border border-slate-800 px-2.5 py-1 rounded text-xs font-bold text-white"
                    >
                      {b.name}: {b.count}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">No data yet</span>
                )}
              </div>
            </div>
          </div>

          {/* Search & Refresh */}
          <div className="bg-slate-950 border border-slate-850 rounded-2xl p-5 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-grow">
              <FaSearch className="absolute left-4 top-3.5 text-slate-500 text-xs" />
              <input
                type="text"
                value={activitySearch}
                onChange={(e) => setActivitySearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setActivityPage(1);
                    fetchActivity(activitySearch);
                  }
                }}
                placeholder="Search by book, version, or action..."
                className="w-full bg-slate-900 text-slate-100 placeholder-slate-500 pl-10 pr-4 py-3 rounded-xl border border-slate-800 focus:outline-none focus:border-gold/50 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setActivityPage(1);
                fetchActivity(activitySearch);
              }}
              className="inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-gold border border-slate-800 px-5 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition"
            >
              <FaSync className={loadingActivity ? "animate-spin" : ""} /> Refresh
            </button>
          </div>

          {/* Activity Table */}
          <div className="bg-slate-950 border border-slate-850 rounded-2xl overflow-hidden shadow-md">
            {loadingActivity && activityLogs.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-xs font-bold uppercase tracking-wider animate-pulse">
                Loading reading activity...
              </div>
            ) : activityLogs.length === 0 ? (
              <div className="py-16 text-center text-slate-500 text-xs font-semibold">
                No Bible reading activity recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-900 border-b border-slate-850 text-slate-400 font-extrabold uppercase tracking-wider">
                      <th className="p-4.5">Action</th>
                      <th className="p-4.5">Version</th>
                      <th className="p-4.5">Passage</th>
                      <th className="p-4.5">IP Address</th>
                      <th className="p-4.5">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850/60">
                    {activityLogs.map((log) => (
                      <tr key={log._id} className="hover:bg-slate-900/30 text-slate-300">
                        <td className="p-4.5">
                          <span className="px-2.5 py-1 rounded bg-cyan-950/50 text-cyan-400 border border-cyan-900/50 text-[10px] font-black uppercase tracking-wider">
                            {log.action}
                          </span>
                        </td>
                        <td className="p-4.5 font-bold text-gold">
                          {log.translationShortName || log.translationId}
                        </td>
                        <td className="p-4.5 font-bold text-white">
                          {log.bookName || log.bookId} {log.chapter}
                          {log.verse ? `:${log.verse}` : ""}
                        </td>
                        <td className="p-4.5 text-slate-400 font-mono text-[11px]">
                          {log.ipAddress || "—"}
                        </td>
                        <td className="p-4.5 text-slate-400">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activityPages > 1 && (
              <div className="bg-slate-900/40 border-t border-slate-850 px-6 py-4 flex items-center justify-between text-xs font-bold text-slate-400">
                <span>
                  Page {activityPage} of {activityPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={activityPage <= 1}
                    onClick={() => setActivityPage((p) => Math.max(1, p - 1))}
                    className="px-3.5 py-2 rounded-lg bg-slate-950 border border-slate-850 disabled:opacity-40 text-gold uppercase text-[10px]"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={activityPage >= activityPages}
                    onClick={() => setActivityPage((p) => Math.min(activityPages, p + 1))}
                    className="px-3.5 py-2 rounded-lg bg-slate-950 border border-slate-850 disabled:opacity-40 text-gold uppercase text-[10px]"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Version Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 md:p-6 z-50 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="font-extrabold text-base uppercase tracking-widest text-white flex items-center gap-2">
                <FaBookOpen className="text-gold" />
                {editingVersion ? `EDIT ${editingVersion.shortName}` : "ADD BIBLE VERSION"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white text-lg"
              >
                <FaTimes />
              </button>
            </div>

            {/* Catalog Picker when adding */}
            {!editingVersion && (
              <div className="bg-slate-950 border border-slate-850 rounded-xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-gold">
                    Browse bible.helloao.org Catalog
                  </span>
                  <div className="flex items-center gap-2">
                    <select
                      value={catalogLanguage}
                      onChange={(e) => {
                        setCatalogLanguage(e.target.value);
                        fetchCatalog(catalogSearch, e.target.value);
                      }}
                      className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    >
                      <option value="eng">English</option>
                      <option value="all">All Languages (1,500+)</option>
                    </select>
                  </div>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        fetchCatalog(catalogSearch, catalogLanguage);
                      }
                    }}
                    placeholder="Search translations (e.g. NET, ASV, Darby, Yoruba...)"
                    className="flex-grow bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => fetchCatalog(catalogSearch, catalogLanguage)}
                    className="bg-slate-800 hover:bg-slate-700 text-white px-3.5 py-2 rounded-lg text-xs font-bold"
                  >
                    Search
                  </button>
                </div>

                <div className="max-h-44 overflow-y-auto divide-y divide-slate-850 border border-slate-850 rounded-lg bg-slate-900/50">
                  {loadingCatalog ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      Loading catalog...
                    </div>
                  ) : catalog.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-500">
                      No matching translations found.
                    </div>
                  ) : (
                    catalog.map((item) => {
                      const alreadyAdded = configuredIds.has(item.id);
                      const isSelected = formData.translationId === item.id;
                      return (
                        <button
                          type="button"
                          key={item.id}
                          disabled={alreadyAdded}
                          onClick={() => handleSelectFromCatalog(item)}
                          className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-3 text-xs transition ${
                            alreadyAdded
                              ? "opacity-45 cursor-not-allowed"
                              : isSelected
                                ? "bg-maroon/30 text-white"
                                : "hover:bg-slate-800/70 text-slate-300"
                          }`}
                        >
                          <div className="overflow-hidden">
                            <span className="font-black text-gold mr-2">{item.shortName}</span>
                            <span className="font-semibold text-white">{item.name}</span>
                            <span className="text-[10px] text-slate-500 ml-2">
                              ({item.id} • {item.language})
                            </span>
                          </div>
                          {alreadyAdded ? (
                            <span className="text-[10px] font-bold uppercase text-green-400 shrink-0">
                              Added
                            </span>
                          ) : isSelected ? (
                            <FaCheck className="text-gold shrink-0" />
                          ) : null}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            <form onSubmit={handleSaveVersion} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 text-xs font-bold uppercase tracking-wider mb-1.5">
                    helloao.org Translation ID
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingVersion)}
                    value={formData.translationId}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, translationId: e.target.value }))
                    }
                    placeholder="e.g. eng_net"
                    className="w-full bg-slate-950 border border-slate-800 disabled:opacity-60 rounded-lg px-4 py-2.5 text-xs text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-xs font-bold uppercase tracking-wider mb-1.5">
                    Short Code (Badge)
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.shortName}
                    onChange={(e) => setFormData((p) => ({ ...p, shortName: e.target.value }))}
                    placeholder="e.g. NET"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-slate-400 text-xs font-bold uppercase tracking-wider mb-1.5">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. New English Translation"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 text-xs text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-xs font-bold uppercase tracking-wider mb-1.5">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formData.sortOrder}
                    onChange={(e) => setFormData((p) => ({ ...p, sortOrder: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData((p) => ({ ...p, isActive: e.target.checked }))}
                    className="rounded bg-slate-950 border-slate-800 text-gold"
                  />
                  Active for Public Readers
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isDefault}
                    onChange={(e) => setFormData((p) => ({ ...p, isDefault: e.target.checked }))}
                    className="rounded bg-slate-950 border-slate-800 text-gold"
                  />
                  Set as Default Version
                </label>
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
                  disabled={saving}
                  className="bg-maroon hover:bg-red-800 disabled:opacity-50 text-white font-bold text-xs uppercase tracking-widest px-5 py-3 rounded-lg border border-gold/15 transition"
                >
                  {saving ? "Saving..." : editingVersion ? "Save Changes" : "Add Version"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
