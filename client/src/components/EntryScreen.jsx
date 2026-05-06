import { useState } from "react";
import { COUNTRIES, GENDER_SIGN } from "../countries.js";
import EnvBadge from "./EnvBadge.jsx";

export default function EntryScreen({ onSubmit }) {
  const [name, setName] = useState("");
  const [gender, setGender] = useState("Male");
  const [country, setCountry] = useState("");
  const [age, setAge] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    const n = name.trim();
    const a = Number(age);
    if (!n) return setErr("Name is required");
    if (!country) return setErr("Country is required");
    if (!a || a < 13 || a > 120) return setErr("Enter a valid age");
    setBusy(true);
    const resp = await onSubmit({ name: n, gender, country, age: a });
    setBusy(false);
    if (!resp?.ok) setErr(resp?.error || "Could not enter chat");
  };

  return (
    <div className="entry-bg min-h-full flex items-center justify-center p-6">
      <div className="w-full max-w-md animate-fade-in">
        <div className="bg-white border border-neutral-200/70 rounded-2xl shadow-soft p-8">
          <div className="mb-7 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent text-white flex items-center justify-center text-lg font-semibold tracking-tight">
              Oc
            </div>
            <div>
              <h1 className="text-[22px] font-semibold tracking-tight leading-tight flex items-center gap-2">
                <span>
                  OnlyChat<span className="text-neutral-400">.com</span>
                </span>
                <EnvBadge />
              </h1>
              <p className="mt-0.5 text-[13px] text-neutral-500">
                Ephemeral · anonymous · nothing saved.
              </p>
            </div>
          </div>

          <form onSubmit={submit} className="space-y-5">
            <Field label="Display name">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                placeholder="e.g. alex"
                className="w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm placeholder:text-neutral-400 transition-shadow focus:outline-none focus:border-accent focus:shadow-focus"
              />
            </Field>

            <Field label="Gender">
              <div className="grid grid-cols-3 gap-2">
                {["Male", "Female", "Other"].map((g) => {
                  const selected = gender === g;
                  return (
                    <button
                      type="button"
                      key={g}
                      onClick={() => setGender(g)}
                      className={
                        "flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-sm transition-all " +
                        (selected
                          ? "border-accent bg-accent-soft text-accent-ink font-medium"
                          : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 hover:border-neutral-300")
                      }
                    >
                      <span className={selected ? "text-accent" : "text-neutral-500"}>
                        {GENDER_SIGN[g]}
                      </span>
                      <span>{g}</span>
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field label="Country">
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="select-chev w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm transition-shadow focus:outline-none focus:border-accent focus:shadow-focus"
              >
                <option value="">Select country</option>
                {COUNTRIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.flag}  {c.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Age">
              <input
                type="number"
                min={13}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="e.g. 27"
                className="tabular w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm placeholder:text-neutral-400 transition-shadow focus:outline-none focus:border-accent focus:shadow-focus"
              />
            </Field>

            {err && (
              <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                {err}
              </div>
            )}

            <button
              disabled={busy}
              type="submit"
              className="w-full rounded-lg bg-accent text-white py-2.5 text-sm font-medium hover:bg-accent-hover active:translate-y-px transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-card"
            >
              {busy ? "Entering…" : "Enter chat →"}
            </button>
          </form>

          <p className="mt-6 text-[11.5px] text-neutral-500 leading-relaxed">
            Your session ends when you click Leave or close the tab. Reloading
            is safe — your messages stay with you.
          </p>
        </div>

        <p className="text-center text-[11px] text-neutral-400 mt-4">
          No accounts · no database · no history kept
        </p>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-neutral-700 mb-1.5 tracking-wide">
        {label}
      </span>
      {children}
    </label>
  );
}
