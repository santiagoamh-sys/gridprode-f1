"use client";

import React, { useEffect, useMemo, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import {
  guardarPrediccion,
  getPrediccionUsuario,
} from "@/lib/firebase/f1Service";
import { normalizeDriverList, normalizeDnfCount } from "@/lib/scoringEngine";
import { Escuderia, GrandPrix, Piloto, RespuestasPrediccion } from "@/types/f1";
import { Loader2, Save, Search, UserCog, AlertCircle } from "lucide-react";

interface AdminUserOption {
  uid: string;
  nombre: string;
  email: string;
}

interface AdminManualPredictionTabProps {
  grandPrixList: GrandPrix[];
  pilotos: Piloto[];
  escuderias: Escuderia[];
  onNotify: (type: "success" | "error", title: string, message: string) => void;
}

const emptySlots = (n: number) => Array<string>(n).fill("");

const selectCls =
  "w-full bg-[#15151E] border border-[#2D2D38] rounded-lg px-2.5 py-2 text-xs font-bold text-white focus:outline-none focus:border-[#E10600]";
const labelCls =
  "block text-[10px] font-black uppercase tracking-wider text-[#8E8E93] mb-1";

/**
 * Herramienta exclusiva del Administrador para cargar o editar el pronóstico
 * de cualquier usuario en cualquier Gran Premio, sin bloqueo horario.
 * Guarda con el mismo servicio (guardarPrediccion) y el mismo esquema que el Wizard público.
 */
export const AdminManualPredictionTab: React.FC<AdminManualPredictionTabProps> = ({
  grandPrixList,
  pilotos,
  escuderias,
  onNotify,
}) => {
  const [users, setUsers] = useState<AdminUserOption[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userSearch, setUserSearch] = useState("");
  const [userId, setUserId] = useState("");
  const [gpId, setGpId] = useState("");

  const [q1, setQ1] = useState<string[]>(emptySlots(6));
  const [q2, setQ2] = useState<string[]>(emptySlots(6));
  const [q3, setQ3] = useState<string[]>(emptySlots(10));
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [p3, setP3] = useState("");
  const [escuderia, setEscuderia] = useState("");
  const [pilotoDelDia, setPilotoDelDia] = useState("");
  const [dnf, setDnf] = useState<number>(2);
  const [posicionColapinto, setPosicionColapinto] = useState<number>(10);
  const [sprintPole, setSprintPole] = useState("");
  const [sprintP1, setSprintP1] = useState("");
  const [sprintP2, setSprintP2] = useState("");
  const [sprintP3, setSprintP3] = useState("");

  const [loadingPred, setLoadingPred] = useState(false);
  const [hasExisting, setHasExisting] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectedGp = grandPrixList.find((g) => g.id === gpId);
  const selectedUser = users.find((u) => u.uid === userId);
  const sortedPilotos = useMemo(
    () => [...pilotos].sort((a, b) => a.nombre.localeCompare(b.nombre)),
    [pilotos]
  );

  // 1. Cargar todos los usuarios registrados
  useEffect(() => {
    const load = async () => {
      if (!db) {
        setLoadingUsers(false);
        return;
      }
      try {
        const snap = await getDocs(collection(db, "users"));
        const list: AdminUserOption[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: d.id,
            nombre: data.nombre || data.displayName || "(sin nombre)",
            email: data.email || "",
          };
        });
        list.sort((a, b) => a.nombre.localeCompare(b.nombre));
        setUsers(list);
      } catch (err: any) {
        console.error("Error al cargar usuarios:", err);
        onNotify("error", "Error al cargar usuarios", err.message || "No se pudo leer la colección users.");
      } finally {
        setLoadingUsers(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredUsers = useMemo(() => {
    const term = userSearch.trim().toLowerCase();
    if (!term) return users;
    return users.filter(
      (u) =>
        u.uid.toLowerCase().includes(term) ||
        u.nombre.toLowerCase().includes(term) ||
        u.email.toLowerCase().includes(term)
    );
  }, [users, userSearch]);

  const resetForm = () => {
    setQ1(emptySlots(6));
    setQ2(emptySlots(6));
    setQ3(emptySlots(10));
    setP1("");
    setP2("");
    setP3("");
    setEscuderia("");
    setPilotoDelDia("");
    setDnf(2);
    setPosicionColapinto(10);
    setSprintPole("");
    setSprintP1("");
    setSprintP2("");
    setSprintP3("");
  };

  const fillSlots = (list: string[], n: number) =>
    Array.from({ length: n }, (_, i) => list[i] || "");

  // 2. Pre-carga inteligente del documento {userId}_{gpId}
  useEffect(() => {
    if (!userId || !gpId) {
      resetForm();
      setHasExisting(false);
      return;
    }
    let cancelled = false;
    const load = async () => {
      setLoadingPred(true);
      try {
        const pred = await getPrediccionUsuario(userId, gpId);
        if (cancelled) return;
        resetForm();
        const r = pred?.respuestas;
        if (!r) {
          setHasExisting(false);
          return;
        }
        setHasExisting(true);
        setQ1(fillSlots(normalizeDriverList(r.q1), 6));
        setQ2(fillSlots(normalizeDriverList(r.q2), 6));
        setQ3(fillSlots(normalizeDriverList(r.q3), 10));
        setP1(r.p1 || "");
        setP2(r.p2 || "");
        setP3(r.p3 || "");
        setEscuderia(r.escuderia || "");
        setPilotoDelDia(r.piloto_del_dia || "");
        setDnf(normalizeDnfCount(r.dnf) ?? 2);
        setPosicionColapinto(
          r.posicion_colapinto !== null && r.posicion_colapinto !== undefined
            ? Number(r.posicion_colapinto)
            : 10
        );
        setSprintPole(r.sprintPole || "");
        setSprintP1(r.sprintP1 || "");
        setSprintP2(r.sprintP2 || "");
        setSprintP3(r.sprintP3 || "");
      } catch (err: any) {
        console.error("Error al cargar predicción existente:", err);
        onNotify("error", "Error al cargar pronóstico", err.message || "No se pudo leer el documento.");
      } finally {
        if (!cancelled) setLoadingPred(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, gpId]);

  // Un piloto solo puede estar en UNA instancia de clasificación (Q1, Q2 o Q3), sin repetirse.
  const usedInQualy = useMemo(
    () => new Set([...q1, ...q2, ...q3].filter(Boolean)),
    [q1, q2, q3]
  );

  const qualyOptions = (current: string) =>
    sortedPilotos.filter((p) => p.id === current || !usedInQualy.has(p.id));

  const updateSlot = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    index: number,
    value: string
  ) => {
    setter((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const podiumOptions = (current: string, others: string[]) =>
    sortedPilotos.filter((p) => p.id === current || !others.includes(p.id));

  const renderDriverSelect = (
    value: string,
    onChange: (v: string) => void,
    options: Piloto[],
    placeholder = "— Elegir piloto —"
  ) => (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={selectCls}>
      <option value="">{placeholder}</option>
      {options.map((p) => (
        <option key={p.id} value={p.id}>
          {p.id} • {p.nombre}
        </option>
      ))}
    </select>
  );

  const validationError = (): string | null => {
    if (!userId) return "Seleccioná un usuario.";
    if (!gpId) return "Seleccioná un Gran Premio.";
    if (q1.some((v) => !v)) return "Completá los 6 eliminados de Q1.";
    if (q2.some((v) => !v)) return "Completá los 6 eliminados de Q2.";
    if (q3.some((v) => !v)) return "Completá la grilla Q3 del 1º al 10º.";
    if (!p1 || !p2 || !p3) return "Completá el podio de carrera (P1, P2 y P3).";
    if (!escuderia) return "Elegí la escudería ganadora.";
    if (!pilotoDelDia) return "Elegí el piloto del día.";
    if (selectedGp?.isSprint && (!sprintPole || !sprintP1 || !sprintP2 || !sprintP3))
      return "Este GP es Sprint: completá Pole, P1, P2 y P3 de la Sprint.";
    return null;
  };

  // 3. Guardado con el mismo servicio y esquema que el formulario público
  const handleSave = async () => {
    const error = validationError();
    if (error) {
      onNotify("error", "Faltan datos", error);
      return;
    }
    try {
      setSaving(true);
      const payload: RespuestasPrediccion = {
        q1: [...q1],
        q2: [...q2],
        q3: [...q3],
        p1,
        p2,
        p3,
        dnf: Number(dnf),
        escuderia,
        piloto_del_dia: pilotoDelDia,
        posicion_colapinto: Number(posicionColapinto),
      };
      if (selectedGp?.isSprint) {
        payload.sprintPole = sprintPole;
        payload.sprintP1 = sprintP1;
        payload.sprintP2 = sprintP2;
        payload.sprintP3 = sprintP3;
      }
      await guardarPrediccion(userId, gpId, payload);
      setHasExisting(true);
      onNotify(
        "success",
        "¡Pronóstico guardado!",
        `Documento ${userId}_${gpId} guardado para ${selectedUser?.nombre || userId}. Queda listo para sumar puntos.`
      );
    } catch (err: any) {
      console.error("Error al guardar pronóstico manual:", err);
      onNotify("error", "Error al guardar", err.message || "No se pudo escribir en Firestore.");
    } finally {
      setSaving(false);
    }
  };

  const formReady = Boolean(userId && gpId) && !loadingPred;

  return (
    <div className="space-y-6">
      {/* Selectores principales */}
      <div className="rounded-2xl bg-[#1F1F27] border border-[#2D2D38] p-5 shadow-xl space-y-4">
        <div className="flex items-center gap-2.5">
          <UserCog className="w-5 h-5 text-[#E10600]" />
          <h2 className="text-base font-black text-white">📥 Carga Manual de Pronósticos</h2>
        </div>
        <p className="text-xs text-[#8E8E93]">
          Herramienta exclusiva del Administrador. No aplica el cierre horario: permite cargar o editar el
          pronóstico de cualquier usuario en cualquier Gran Premio.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className={labelCls}>Usuario</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8E8E93] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Buscar por nombre, email o uid..."
                className={`${selectCls} pl-8`}
              />
            </div>
            <select
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className={selectCls}
              disabled={loadingUsers}
            >
              <option value="">
                {loadingUsers ? "Cargando usuarios..." : `— Elegir usuario (${filteredUsers.length}) —`}
              </option>
              {filteredUsers.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.nombre} • {u.email || "sin email"} • {u.uid}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className={labelCls}>Gran Premio (sin bloqueo horario)</label>
            <select value={gpId} onChange={(e) => setGpId(e.target.value)} className={selectCls}>
              <option value="">— Elegir Gran Premio —</option>
              {grandPrixList.map((gp) => (
                <option key={gp.id} value={gp.id}>
                  {gp.bandera} {gp.nombre} ({gp.estado.toUpperCase()}) {gp.isSprint ? "• SPRINT ⚡" : ""}
                </option>
              ))}
            </select>
            {userId && gpId && (
              <p className="text-[11px] font-bold">
                {loadingPred ? (
                  <span className="text-[#8E8E93]">Buscando pronóstico existente...</span>
                ) : hasExisting ? (
                  <span className="text-amber-300">
                    ✏️ Ya tiene un pronóstico guardado: se precargó para editarlo.
                  </span>
                ) : (
                  <span className="text-emerald-300">🆕 Sin pronóstico previo: formulario vacío.</span>
                )}
              </p>
            )}
          </div>
        </div>

        {selectedGp?.estado === "finalizado" && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex items-start gap-2 text-xs text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Este GP ya está finalizado. Guardar acá no recalcula puntos: para que el pronóstico sume, volvé a
              ejecutar &quot;Guardar y Calcular&quot; en la pestaña de Resultados Oficiales.
            </span>
          </div>
        )}
      </div>

      {formReady && (
        <div className="rounded-2xl bg-[#1F1F27] border border-[#2D2D38] p-5 shadow-xl space-y-6">
          {/* Clasificación */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="space-y-2">
              <h3 className="text-xs font-black uppercase text-white">Eliminados Q1 (6)</h3>
              {q1.map((v, i) => (
                <div key={`q1-${i}`}>
                  {renderDriverSelect(v, (val) => updateSlot(setQ1, i, val), qualyOptions(v))}
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-black uppercase text-white">Eliminados Q2 (6)</h3>
              {q2.map((v, i) => (
                <div key={`q2-${i}`}>
                  {renderDriverSelect(v, (val) => updateSlot(setQ2, i, val), qualyOptions(v))}
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-black uppercase text-white">Grilla Q3 (P1 a P10)</h3>
              {q3.map((v, i) => (
                <div key={`q3-${i}`} className="flex items-center gap-2">
                  <span className="w-8 text-[11px] font-black text-[#E10600]">P{i + 1}</span>
                  {renderDriverSelect(v, (val) => updateSlot(setQ3, i, val), qualyOptions(v))}
                </div>
              ))}
            </div>
          </div>

          {/* Carrera */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-[#2D2D38]">
            <div>
              <label className={labelCls}>Carrera P1</label>
              {renderDriverSelect(p1, setP1, podiumOptions(p1, [p2, p3]))}
            </div>
            <div>
              <label className={labelCls}>Carrera P2</label>
              {renderDriverSelect(p2, setP2, podiumOptions(p2, [p1, p3]))}
            </div>
            <div>
              <label className={labelCls}>Carrera P3</label>
              {renderDriverSelect(p3, setP3, podiumOptions(p3, [p1, p2]))}
            </div>
          </div>

          {/* Especiales */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className={labelCls}>Escudería ganadora</label>
              <select value={escuderia} onChange={(e) => setEscuderia(e.target.value)} className={selectCls}>
                <option value="">— Elegir escudería —</option>
                {escuderias.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.id} • {e.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Piloto del día</label>
              {renderDriverSelect(pilotoDelDia, setPilotoDelDia, sortedPilotos)}
            </div>
            <div>
              <label className={labelCls}>Cantidad de DNF</label>
              <select value={dnf} onChange={(e) => setDnf(Number(e.target.value))} className={selectCls}>
                {Array.from({ length: 23 }, (_, n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Posición Colapinto</label>
              <select
                value={posicionColapinto}
                onChange={(e) => setPosicionColapinto(Number(e.target.value))}
                className={selectCls}
              >
                {Array.from({ length: 22 }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    P{n}
                  </option>
                ))}
                <option value={0}>DNF</option>
              </select>
            </div>
          </div>

          {/* Sprint (solo si el GP es Sprint, igual que el Wizard público) */}
          {selectedGp?.isSprint && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-4 border-t border-[#2D2D38]">
              <div>
                <label className={labelCls}>Sprint Pole</label>
                {renderDriverSelect(sprintPole, setSprintPole, sortedPilotos)}
              </div>
              <div>
                <label className={labelCls}>Sprint P1</label>
                {renderDriverSelect(sprintP1, setSprintP1, podiumOptions(sprintP1, [sprintP2, sprintP3]))}
              </div>
              <div>
                <label className={labelCls}>Sprint P2</label>
                {renderDriverSelect(sprintP2, setSprintP2, podiumOptions(sprintP2, [sprintP1, sprintP3]))}
              </div>
              <div>
                <label className={labelCls}>Sprint P3</label>
                {renderDriverSelect(sprintP3, setSprintP3, podiumOptions(sprintP3, [sprintP1, sprintP2]))}
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-[#2D2D38]">
            <code className="text-[11px] text-[#8E8E93] font-mono break-all">
              predicciones/{userId}_{gpId}
            </code>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#E10600] hover:bg-[#b80500] text-xs font-black uppercase tracking-wider text-white disabled:opacity-50 transition-all cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>💾 Guardar Pronóstico del Usuario</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminManualPredictionTab;
