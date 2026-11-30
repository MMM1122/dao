"use client";

import { useMemo, useState } from "react";
import { LabShell } from "@/components/layout/LabShell";
import { Button, Panel, Select, Empty, Mono, Flash, useFlash, Limitations } from "@/components/ui";
import { useNotebook, type ModuleId, type NotebookEntry } from "@/stores/notebook";
import { useT } from "@/lib/i18n";
import { downloadCSV, downloadJSON, stamp } from "@/lib/storage/export";

const MODULES: (ModuleId | "all")[] = ["all", "iching", "wuxing", "ziwei", "runtime", "agency", "cognition", "civilization", "reflection"];

function EntryCard({ e }: { e: NotebookEntry }) {
  const { t } = useT();
  const { update, remove } = useNotebook();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(e.title);
  const [obs, setObs] = useState(e.observations);
  const [tags, setTags] = useState(e.tags.join(", "));
  const [showConfig, setShowConfig] = useState(false);
  const [confirm, setConfirm] = useState(false);

  return (
    <article className="border border-line bg-bg2/60 p-4" data-testid="nb-entry">
      <header className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1">
          {editing ? (
            <input value={title} onChange={(x) => setTitle(x.target.value)} className="h-8 w-full border border-line bg-bg px-2 text-sm text-ink" aria-label={t("标题", "Title")} />
          ) : (
            <h3 className="font-serif text-base text-ink">{e.title}</h3>
          )}
          <div className="mt-0.5 flex flex-wrap gap-2 font-mono text-[10px] text-ink2">
            <span className="border border-line px-1">{e.module}</span>
            <span>{new Date(e.timestamp).toLocaleString()}</span>
            {e.tags.map((g) => <span key={g} className="text-gold">#{g}</span>)}
          </div>
        </div>
        <div className="flex gap-1">
          {editing ? (
            <>
              <Button size="sm" variant="primary" onClick={() => { update(e.id, { title, observations: obs, tags: tags.split(",").map((s) => s.trim()).filter(Boolean) }); setEditing(false); }}>{t("保存", "Save")}</Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>{t("取消", "Cancel")}</Button>
            </>
          ) : (
            <>
              <Button size="sm" onClick={() => setEditing(true)} data-testid="nb-edit">{t("编辑", "Edit")}</Button>
              {confirm ? (
                <Button size="sm" variant="danger" onClick={() => remove(e.id)} data-testid="nb-delete-confirm">{t("确认删除", "Confirm")}</Button>
              ) : (
                <Button size="sm" variant="danger" onClick={() => setConfirm(true)} data-testid="nb-delete">{t("删除", "Delete")}</Button>
              )}
            </>
          )}
        </div>
      </header>
      {editing ? (
        <div className="mt-3 space-y-2">
          <textarea value={obs} onChange={(x) => setObs(x.target.value)} rows={4} className="w-full border border-line bg-bg px-2 py-1 text-sm text-ink" aria-label={t("观察记录", "Observations")} />
          <input value={tags} onChange={(x) => setTags(x.target.value)} className="h-8 w-full border border-line bg-bg px-2 text-sm text-ink" aria-label={t("标签", "Tags")} />
        </div>
      ) : (
        e.observations && <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink2">{e.observations}</p>
      )}
      {e.configuration !== null && e.configuration !== undefined && (
        <div className="mt-3">
          <button type="button" onClick={() => setShowConfig((s) => !s)} className="text-xs text-gold hover:underline" aria-expanded={showConfig}>
            {showConfig ? "▾" : "▸"} {t("配置", "Configuration")}
          </button>
          {showConfig && <Mono maxH="260px" className="mt-2">{JSON.stringify(e.configuration, null, 2)}</Mono>}
        </div>
      )}
    </article>
  );
}

export function NotebookView() {
  const { t } = useT();
  const { entries, add, clear } = useNotebook();
  const [q, setQ] = useState("");
  const [mod, setMod] = useState<ModuleId | "all">("all");
  const [confirmClear, setConfirmClear] = useState(false);
  const [reflection, setReflection] = useState("");
  const [msg, flash] = useFlash();

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return entries.filter(
      (e) =>
        (mod === "all" || e.module === mod) &&
        (!s || e.title.toLowerCase().includes(s) || e.observations.toLowerCase().includes(s) || e.tags.some((g) => g.toLowerCase().includes(s))),
    );
  }, [entries, q, mod]);

  return (
    <LabShell
      index="NB"
      title={{ zh: "实验笔记", en: "Experiment Notebook" }}
      subtitle={{
        zh: "浏览器本地的研究笔记。条目只保存在本设备的 localStorage 中；出生信息只有在你明确同意后才会写入。",
        en: "A browser-local research notebook. Entries live only in this device's localStorage; birth data is stored only with your explicit opt-in.",
      }}
      layer={{ zh: "经验层", en: "Experience" }}
      tags={["empirical"]}
      toolbar={
        <>
          <Button size="sm" onClick={() => { downloadJSON(`notebook-${stamp()}.json`, entries); flash(t("已导出 JSON", "JSON exported")); }} disabled={!entries.length} data-testid="nb-export-json">⇩ JSON</Button>
          <Button size="sm" onClick={() => downloadCSV(`notebook-${stamp()}.csv`, entries.map((e) => ({ id: e.id, title: e.title, timestamp: e.timestamp, module: e.module, tags: e.tags.join("|"), observations: e.observations, configuration: JSON.stringify(e.configuration) })), ["id", "title", "timestamp", "module", "tags", "observations", "configuration"])} disabled={!entries.length} data-testid="nb-export-csv">⇩ CSV</Button>
          {confirmClear ? (
            <>
              <Button size="sm" variant="danger" onClick={() => { clear(); setConfirmClear(false); flash(t("已清除全部本地笔记", "All local notes cleared")); }} data-testid="nb-clear-confirm">{t("确认清除全部", "Confirm clear all")}</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmClear(false)}>{t("取消", "Cancel")}</Button>
            </>
          ) : (
            <Button size="sm" variant="danger" onClick={() => setConfirmClear(true)} disabled={!entries.length} data-testid="nb-clear">{t("清除全部本地数据", "Clear all local data")}</Button>
          )}
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="min-w-0 space-y-6">
          <Panel kicker="FILTER" title={t("检索", "Search")}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("标题 / 观察 / 标签", "title / observations / tags")} className="h-9 w-full border border-line bg-bg px-2 text-sm text-ink" aria-label={t("检索笔记", "Search notes")} data-testid="nb-search" />
            <Select className="mt-3" label={t("模块", "Module")} value={mod} onChange={setMod} options={MODULES.map((m) => ({ value: m, label: m }))} />
            <p className="mt-3 font-mono text-[11px] text-ink2">{filtered.length} / {entries.length}</p>
          </Panel>
          <Panel kicker="REFLECTION" title={t("写下一段反思", "Write a reflection")}>
            <textarea value={reflection} onChange={(e) => setReflection(e.target.value)} rows={5} className="w-full border border-line bg-bg px-2 py-1 text-sm text-ink" placeholder={t("规则、不确定性与选择……", "Rules, uncertainty and choice…")} aria-label={t("反思", "Reflection")} data-testid="nb-reflection" />
            <Button size="sm" variant="primary" className="mt-2" disabled={!reflection.trim()} onClick={() => { add({ title: reflection.trim().slice(0, 40), module: "reflection", configuration: null, observations: reflection.trim(), tags: ["reflection"] }); setReflection(""); flash(t("已保存", "Saved")); }} data-testid="nb-add-reflection">
              {t("保存反思", "Save reflection")}
            </Button>
          </Panel>
          <Limitations items={[t("清除浏览器数据会删除笔记；请定期导出。", "Clearing browser data deletes notes; export regularly."), t("笔记不会同步到其他设备。", "Notes do not sync across devices.")]} />
        </div>
        <div className="space-y-3" data-testid="nb-list">
          {!entries.length ? (
            <Empty title={t("笔记为空", "The notebook is empty")}>{t("在任一实验室点击“存入笔记”，或在左侧写一段反思。", "Click \"Save to notebook\" in any lab, or write a reflection on the left.")}</Empty>
          ) : !filtered.length ? (
            <Empty title={t("没有匹配的条目", "No matching entries")} />
          ) : (
            filtered.map((e) => <EntryCard key={e.id} e={e} />)
          )}
        </div>
      </div>
      <Flash msg={msg} />
    </LabShell>
  );
}
