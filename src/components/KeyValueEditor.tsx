import { GripVertical, Plus, Trash2 } from "lucide-react";
import type { KeyValueRow } from "../types";
import { blankRow } from "../lib/defaults";
import { IconButton } from "./ui";

export function KeyValueEditor({ rows, onChange, valueLabel = "Valor", compact = false }: { rows: KeyValueRow[]; onChange: (rows: KeyValueRow[]) => void; valueLabel?: string; compact?: boolean }) {
  const update = (id: string, patch: Partial<KeyValueRow>) => onChange(rows.map((row) => row.id === id ? { ...row, ...patch } : row));
  const remove = (id: string) => {
    const next = rows.filter((row) => row.id !== id);
    onChange(next.length ? next : [blankRow()]);
  };

  return (
    <div className={`kv-editor ${compact ? "is-compact" : ""}`}>
      <div className="kv-header"><span /><span>Chave</span><span>{valueLabel}</span>{!compact && <span>Descrição</span>}<span /></div>
      {rows.map((row) => (
        <div className="kv-row" key={row.id}>
          <label className="check-cell">
            <input type="checkbox" checked={row.enabled} onChange={(event) => update(row.id, { enabled: event.target.checked })} />
            <GripVertical size={12} />
          </label>
          <input value={row.key} placeholder="chave" onChange={(event) => update(row.id, { key: event.target.value })} />
          <input value={row.value} placeholder="valor" onChange={(event) => update(row.id, { value: event.target.value })} />
          {!compact && <input value={row.description ?? ""} placeholder="descrição opcional" onChange={(event) => update(row.id, { description: event.target.value })} />}
          <IconButton icon={Trash2} label="Remover linha" size="sm" onClick={() => remove(row.id)} />
        </div>
      ))}
      <button type="button" className="kv-add" onClick={() => onChange([...rows, blankRow()])}><Plus size={13} /> Adicionar linha</button>
    </div>
  );
}
