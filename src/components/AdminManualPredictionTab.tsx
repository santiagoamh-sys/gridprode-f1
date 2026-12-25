"use client";

import React, { useEffect, useMemo, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import {
  guardarPrediccion,
  getPrediccionUsuario,
} from "@/lib/firebase/f1Service";
import {
  isValidTurboField,
  normalizeDnfCount,
  normalizeDriverList,
  normalizeSafetyCar,
} from "@/lib/scoringEngine";
import {
  Escuderia,
  GrandPrix,
  Piloto,
  RespuestasPrediccion,
  TURBO_FIELDS,
  TURBO_FIELD_LABELS,
  TurboField,
} from "@/types/f1";
import { GlassButton } from "@/components/GlassButton";
import { Loader2, Save, Search, UserCog } from "lucide-react";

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
  "w-full bg-[#0B0D12] border border-[#232A38] rounded-xl px-2.5 py-2 text-xs font-bold text-white focus:outline-none focus:border-[#38BDF8]";
const labelCls =
  "block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1";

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

  const [q3, setQ3] = useState<string[]>(emptySlots(10));
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [p3, setP3] = useState("");
  const [posicionColapinto, setPosicionColapinto] = useState<number>(10);
  const [dnfCount, setDnfCount] = useState<number>(2);
  const [vueltaRapida, setVueltaRapida] = useState("");
  const [pilotoDelDia, setPilotoDelDia] = useState("");
  const [escuderia, setEscuderia] = useState("");
  const [safetyCar, setSafetyCar] = useState<boolean>(false);
  const [turboField, setTurboField] = useState<TurboField | "">("");

  const [sprintPole, setSprintPole] = useState("");
  const [sprintP1, setSprintP1] = useState("");
  const [sprintP2, setSprintP2] = useState("");
  const [sprintP3, setSprintP3] = useState("");

  const [loadingPred, setLoadingPred] = useState(false);
  const [hasExisting, setHasExisting] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectedGp = grandPrixList.find((g) => g.id === gpId);
  const sortedPilotos = useMemo(
    () => [...pilotos].sort((a, b) => a.nombre.localeCompare(b.nombre)),
    [pilotos]
  );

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
        onNotify("error", "Error al cargar usuarios", err.message || "Error");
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
    setQ3(emptySlots(10));
    setP1("");
    setP2("");
    setP3("");
    setPosicionColapinto(10);
    setDnfCount(2);
    setVueltaRapida("");
    setPilotoDelDia("");
    setEscuderia("");
    setSafetyCar(false);
    setTurboField("");
    setSprintPole("");
    setSprintP1("");
    setSprintP2("");
    setSprintP3("");
  };

  useEffect(() => {
    if (!userId || !gpId) {
      setHasExisting(false);
      resetForm();
      return;
    }
    let active = true;
    setLoadingPred(true);
    getPrediccionUsuario(userId, gpId)
      .then((pred) => {
        if (!active) return;
        if (pred?.respuestas) {
          const r = pred.respuestas;
          setHasExisting(true);
          const q3List = normalizeDriverList(r.q3).slice(0, 10);
          setQ3(Array.from({ length: 10 }, (_, i) => q3List[i] || ""));
          setP1(r.p1 || "");
          setP2(r.p2 || "");
          setP3(r.p3 || "");
          setPosicionColapinto(
            r.posicion_colapinto !== null && r.posicion_colapinto !== undefined
              ? Number(r.posicion_colapinto)
              : 10
          );
          setDnfCount(normalizeDnfCount(r.dnfCount ?? r.dnf) ?? 2);
          setVueltaRapida(r.vuelta_rapida || "");
          setPilotoDelDia(r.piloto_del_dia || "");
          setEscuderia(r.escuderia || "");
          setSafetyCar(normalizeSafetyCar(r.safetyCar) ?? false);
          setTurboField(isValidTurboField(r.turboField) ? r.turboField : "");
          setSprintPole(r.sprintPole || "");
          setSprintP1(r.sprintP1 || "");
          setSprintP2(r.sprintP2 || "");
          setSprintP3(r.sprintP3 || "");
        } else {
          setHasExisting(false);
          resetForm();
        }
      })
      .finally(() => {
        if (active) setLoadingPred(false);
      });
    return () => {
      active = false;
    };
  }, [userId, gpId]);

  const handleQ3Change = (idx: number, val: string) => {
    setQ3((prev) => {
      const next = [...prev];
      if (val) {
        for (let i = 0; i < 10; i++) {
          if (next[i] === val) next[i] = "";
        }
      }
      next[idx] = val;
      return next;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !gpId || !selectedGp) return;
    const q3Clean = q3.filter(Boolean);
    if (q3Clean.length !== 10) {
      onNotify("error", "Qualy incompleta", "Completá los 10 puestos de Qualy.");
      return;
    }
    try {
      setSaving(true);
      const intDnf = Math.max(0, Math.min(22, Math.floor(Number(dnfCount) || 0)));
      const payload: RespuestasPrediccion = {
        q3: q3Clean,
        pole: q3Clean[0],
        p1: p1 || null,
        p2: p2 || null,
        p3: p3 || null,
        posicion_colapinto: posicionColapinto,
        dnfCount: intDnf,
        dnf: intDnf,
        vuelta_rapida: vueltaRapida || null,
        piloto_del_dia: pilotoDelDia || null,
        escuderia: escuderia || null,
        safetyCar,
        turboField: turboField || null,
        ...(selectedGp.isSprint
          ? {
              sprintPole: sprintPole || null,
              sprintP1: sprintP1 || null,
              sprintP2: sprintP2 || null,
              sprintP3: sprintP3 || null,
            }
          : {}),
      };
      await guardarPrediccion(userId, gpId, payload);
      setHasExisting(true);
      onNotify(
        "success",
        "Pronóstico Manual Guardado",
        `Guardado correctamente en predicciones/${userId}_${gpId}.`
      );
    } catch (err: any) {
      onNotify("error", "Error al guardar", err?.message || "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl bg-[#141820] border border-[#232A38] p-5 sm:p-6 shadow-xl space-y-5"
    >
      <div className="flex items-center gap-3 border-b border-[#232A38] pb-4">
        <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
          <UserCog className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-base font-black text-white">
            Carga Manual de Pronósticos (Esquema 2027)
          </h2>
          <p className="text-xs text-slate-400">
            Cargá o editá el pronóstico 2027 de cualquier usuario sin bloqueo horario.
          </p>
        </div>
      </div>

      {/* Selector Usuario y GP */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className={labelCls}>Buscar Usuario</label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Nombre, email o UID..."
              className={`${selectCls} pl-8`}
            />
          </div>
        </div>
        <div>
          <label className={labelCls}>Usuario</label>
          <select
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className={selectCls}
            disabled={loadingUsers}
          >
            <option value="">-- Elegir usuario --</option>
            {filteredUsers.map((u) => (
              <option key={u.uid} value={u.uid}>
                {u.nombre} ({u.email || u.uid})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>Gran Premio 2027</label>
          <select
            value={gpId}
            onChange={(e) => setGpId(e.target.value)}
            className={selectCls}
          >
            <option value="">-- Elegir GP --</option>
            {grandPrixList.map((gp) => (
              <option key={gp.id} value={gp.id}>
                R{gp.ronda} • {gp.bandera} {gp.nombre}
                {gp.isSprint ? " ⚡" : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loadingPred ? (
        <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin text-[#38BDF8]" />
          <span>Cargando pronóstico existente...</span>
        </div>
      ) : userId && gpId && selectedGp ? (
        <div className="space-y-5 pt-2">
          <div className="text-xs font-bold text-[#38BDF8]">
            {hasExisting
              ? "Editando pronóstico existente en Firestore."
              : "Creando nuevo pronóstico para este usuario y GP."}
          </div>

          {/* Qualy Top 10 */}
          <div>
            <h3 className="text-xs font-black uppercase text-[#38BDF8] mb-2">
              Qualy Top 10 (P1 Pole a P10)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {q3.map((val, idx) => (
                <div key={idx}>
                  <label className={labelCls}>
                    {idx === 0 ? "P1 (Pole)" : `P${idx + 1}`}
                  </label>
                  <select
                    value={val}
                    onChange={(e) => handleQ3Change(idx, e.target.value)}
                    className={selectCls}
                  >
                    <option value="">--</option>
                    {sortedPilotos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.id} - {p.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Carrera */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div>
              <label className={labelCls}>P1 Carrera</label>
              <select value={p1} onChange={(e) => setP1(e.target.value)} className={selectCls}>
                <option value="">--</option>
                {sortedPilotos.map((p) => (
                  <option key={p.id} value={p.id}>{p.id} - {p.nombre}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>P2 Carrera</label>
              <select value={p2} onChange={(e) => setP2(e.target.value)} className={selectCls}>
                <option value="">--</option>
                {sortedPilotos.map((p) => (
                  <option key={p.id} value={p.id}>{p.id} - {p.nombre}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>P3 Carrera</label>
              <select value={p3} onChange={(e) => setP3(e.target.value)} className={selectCls}>
                <option value="">--</option>
                {sortedPilotos.map((p) => (
                  <option key={p.id} value={p.id}>{p.id} - {p.nombre}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Posición Colapa</label>
              <select
                value={posicionColapinto}
                onChange={(e) => setPosicionColapinto(Number(e.target.value))}
                className={selectCls}
              >
                {Array.from({ length: 22 }, (_, i) => i + 1).map((pos) => (
                  <option key={pos} value={pos}>P{pos}</option>
                ))}
                <option value={0}>DNF</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Cantidad DNFs (entero)</label>
              <input
                type="number"
                min={0}
                max={22}
                step={1}
                value={dnfCount}
                onChange={(e) =>
                  setDnfCount(Math.max(0, Math.min(22, Math.floor(Number(e.target.value) || 0))))
                }
                className={selectCls}
              />
            </div>
            <div>
              <label className={labelCls}>Vuelta Rápida</label>
              <select value={vueltaRapida} onChange={(e) => setVueltaRapida(e.target.value)} className={selectCls}>
                <option value="">--</option>
                {sortedPilotos.map((p) => (
                  <option key={p.id} value={p.id}>{p.id} - {p.nombre}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Piloto del Día</label>
              <select value={pilotoDelDia} onChange={(e) => setPilotoDelDia(e.target.value)} className={selectCls}>
                <option value="">--</option>
                {sortedPilotos.map((p) => (
                  <option key={p.id} value={p.id}>{p.id} - {p.nombre}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Escudería Top</label>
              <select value={escuderia} onChange={(e) => setEscuderia(e.target.value)} className={selectCls}>
                <option value="">--</option>
                {escuderias.map((e) => (
                  <option key={e.id} value={e.id}>{e.nombre}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Safety Car</label>
              <select
                value={safetyCar ? "true" : "false"}
                onChange={(e) => setSafetyCar(e.target.value === "true")}
                className={selectCls}
              >
                <option value="true">Sí</option>
                <option value="false">No</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>⚡ Turbo (Opcional)</label>
              <select
                value={turboField}
                onChange={(e) => setTurboField(e.target.value as TurboField | "")}
                className={selectCls}
              >
                <option value="">Sin Turbo</option>
                {TURBO_FIELDS.map((f) => (
                  <option key={f} value={f}>{TURBO_FIELD_LABELS[f]}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Sprint */}
          {selectedGp.isSprint && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#232A38]">
              <div>
                <label className={labelCls}>Pole Sprint</label>
                <select value={sprintPole} onChange={(e) => setSprintPole(e.target.value)} className={selectCls}>
                  <option value="">--</option>
                  {sortedPilotos.map((p) => (
                    <option key={p.id} value={p.id}>{p.id} - {p.nombre}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>P1 Sprint</label>
                <select value={sprintP1} onChange={(e) => setSprintP1(e.target.value)} className={selectCls}>
                  <option value="">--</option>
                  {sortedPilotos.map((p) => (
                    <option key={p.id} value={p.id}>{p.id} - {p.nombre}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>P2 Sprint</label>
                <select value={sprintP2} onChange={(e) => setSprintP2(e.target.value)} className={selectCls}>
                  <option value="">--</option>
                  {sortedPilotos.map((p) => (
                    <option key={p.id} value={p.id}>{p.id} - {p.nombre}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>P3 Sprint</label>
                <select value={sprintP3} onChange={(e) => setSprintP3(e.target.value)} className={selectCls}>
                  <option value="">--</option>
                  {sortedPilotos.map((p) => (
                    <option key={p.id} value={p.id}>{p.id} - {p.nombre}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-3 border-t border-[#232A38]">
            <GlassButton type="submit" variant="emerald" size="md" disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? "Guardando..." : "Guardar Pronóstico del Usuario"}</span>
            </GlassButton>
          </div>
        </div>
      ) : null}
    </form>
  );
};
